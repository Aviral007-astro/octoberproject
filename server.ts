import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import crypto from 'crypto';
import { screenContentForSafety, type SafetyContext } from './src/utils/safetyModeration.ts';
import {
  buildRequestOrigin,
  injectBookOpenGraphHtml,
  renderBookCoverOgSvg,
  resolvePublicBookForOg,
  verifyPublicBookExists,
} from './src/server/bookOpenGraph.ts';
import { GuestBookNoteStore } from './src/server/guestBookNotes.ts';
import {
  DISABLED_AI_PAYLOAD,
  resolveTrustedClientIp,
  SafetyReportStore,
  SVG_SANDBOX_CSP,
} from './src/server/serverSecurity.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_PINTEREST_HOSTS = [
  'pinterest.com',
  'www.pinterest.com',
  'in.pinterest.com',
  'uk.pinterest.com',
  'ca.pinterest.com',
  'au.pinterest.com',
  'de.pinterest.com',
  'fr.pinterest.com',
  'jp.pinterest.com',
  'pin.it',
  'i.pinimg.com',
];

function isBlockedPrivateHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::'
  ) {
    return true;
  }
  // IPv6 link-local / unique-local / loopback / IPv4-mapped private ranges
  if (
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe8') ||
    host.startsWith('fe9') ||
    host.startsWith('fea') ||
    host.startsWith('feb') ||
    host.startsWith('::ffff:')
  ) {
    return true;
  }
  // IPv4 dotted quad checks
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

function isAllowedPinterestHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (isBlockedPrivateHost(lower)) return false;
  return (
    ALLOWED_PINTEREST_HOSTS.includes(lower) ||
    lower.endsWith('.pinterest.com') ||
    lower.endsWith('.pinimg.com')
  );
}

function safePublicHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !isBlockedPrivateHost(parsed.hostname)
    ) {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function extractMetaTag(html: string, propertyName: string): string {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${propertyName}["'][^>]+content=["']([^"']+)["']`,
      'i'
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${propertyName}["']`,
      'i'
    ),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) {
      return m[1]
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
    }
  }
  return '';
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Defensive security headers (intentionally omitting X-Frame-Options so iframe preview remains functional)
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Per-IP sliding-window rate limiting for /api/* routes (uses Express trust proxy req.ip, never raw spoofable headers)
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const apiRateLimit = (maxRequests: number, windowMs: number) => {
    return (req: Request, res: Response, next: () => void) => {
      const clientIp = resolveTrustedClientIp(req);
      const bucketKey = `${req.path}:${clientIp}`;
      const now = Date.now();
      const existing = rateBuckets.get(bucketKey);

      if (!existing || now >= existing.resetAt) {
        rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
        if (rateBuckets.size > 2000) {
          for (const [k, v] of rateBuckets.entries()) {
            if (now >= v.resetAt) rateBuckets.delete(k);
          }
        }
        next();
        return;
      }

      if (existing.count >= maxRequests) {
        const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
        res.setHeader('Retry-After', String(retrySec));
        res.status(429).json({
          ok: false,
          error: 'Too many requests right now. Please pause for a moment and try again.',
        });
        return;
      }

      existing.count += 1;
      next();
    };
  };

  app.use('/api', apiRateLimit(60, 60_000));
  app.use('/api/safety/report', apiRateLimit(15, 60_000));
  app.use('/api/pinterest/resolve', apiRateLimit(20, 60_000));
  app.use('/api/public-books', apiRateLimit(30, 60_000));
  // Public HTML previews also reach Firestore and need the same abuse boundary.
  app.use('/book', apiRateLimit(30, 60_000));
  app.use('/api/og/book', apiRateLimit(30, 60_000));

  const guestNoteStore = new GuestBookNoteStore(
    path.resolve(__dirname, '.october-data', 'guest-book-notes.json'),
    { maxBooks: 300, maxNotesPerBook: 100 }
  );

  app.get('/api/public-books/:slug/guest-notes', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '');
    const verified = await verifyPublicBookExists(slug, __dirname);
    if (!verified.exists) {
      res.status(404).json({ ok: false, error: 'Public book not found.', notes: [] });
      return;
    }
    const notes = guestNoteStore.listNotes(verified.canonicalKey);
    res.status(200).json({ ok: true, notes });
  });

  app.post('/api/public-books/:slug/guest-notes', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '');
    const verified = await verifyPublicBookExists(slug, __dirname);
    if (!verified.exists) {
      res.status(404).json({
        ok: false,
        error: 'Margin notes can only be added to published public books.',
      });
      return;
    }
    const payload = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const result = guestNoteStore.addNote({
      bookKey: verified.canonicalKey,
      authorName: typeof payload.authorName === 'string' ? payload.authorName : undefined,
      quoteText: typeof payload.quoteText === 'string' ? payload.quoteText : undefined,
      body: typeof payload.body === 'string' ? payload.body : '',
      pageIndex: typeof payload.pageIndex === 'number' ? payload.pageIndex : 0,
    });
    if (!result.ok || !result.note) {
      res.status(result.status || 400).json({
        ok: false,
        error: result.error || 'Could not save margin note.',
      });
      return;
    }
    res.status(201).json({ ok: true, note: result.note });
  });

  app.get('/api/pinterest/resolve', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1000) {
      res.status(400).json({ ok: false, error: 'Missing Pinterest URL' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid URL format' });
      return;
    }

    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      isBlockedPrivateHost(parsed.hostname) ||
      !isAllowedPinterestHost(parsed.hostname)
    ) {
      res.status(400).json({
        ok: false,
        error: 'Please enter a valid pinterest.com, pin.it, or i.pinimg.com URL.',
      });
      return;
    }

    if (parsed.hostname.toLowerCase().endsWith('pinimg.com')) {
      res.json({
        ok: true,
        title: 'Pinterest Visual Pin',
        description: 'Direct Pinterest image reference',
        imageUrl: parsed.toString(),
        sourceUrl: parsed.toString(),
        pinId: null,
      });
      return;
    }

    try {
      // Manually follow up to 3 redirects, validating protocol, non-private host, and Pinterest domain BEFORE every hop
      let currentUrl = parsed;
      let pageRes: globalThis.Response | null = null;
      const MAX_REDIRECT_HOPS = 3;

      for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
        if (
          !['http:', 'https:'].includes(currentUrl.protocol) ||
          isBlockedPrivateHost(currentUrl.hostname) ||
          !isAllowedPinterestHost(currentUrl.hostname)
        ) {
          res.status(400).json({ ok: false, error: 'Resolved URL is not a permitted Pinterest domain.' });
          return;
        }

        const resp = await fetch(currentUrl.toString(), {
          redirect: 'manual',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/json',
          },
          signal: AbortSignal.timeout(7500),
        });

        if (resp.status >= 300 && resp.status < 400) {
          const location = resp.headers.get('location');
          if (!location || hop === MAX_REDIRECT_HOPS) {
            res.status(400).json({ ok: false, error: 'Too many redirects while resolving Pinterest link.' });
            return;
          }
          try {
            currentUrl = new URL(location, currentUrl);
          } catch {
            res.status(400).json({ ok: false, error: 'Invalid redirect target returned by upstream host.' });
            return;
          }
          continue;
        }

        pageRes = resp;
        break;
      }

      if (!pageRes) {
        res.status(502).json({ ok: false, error: 'Could not resolve Pinterest link.' });
        return;
      }

      const finalUrl = currentUrl.toString();
      const pinMatch = finalUrl.match(/\/pin\/(?:[^/]+--)?(\d+)/);
      const pinId = pinMatch?.[1] || null;
      const html = (await pageRes.text()).slice(0, 500_000);

      let title = extractMetaTag(html, 'og:title') || extractMetaTag(html, 'twitter:title');
      let description =
        extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
      let imageUrl = safePublicHttpUrl(
        extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image')
      );

      if (!imageUrl || !title) {
        try {
          const oembedRes = await fetch(
            `https://www.pinterest.com/oembed.json?url=${encodeURIComponent(finalUrl)}`,
            { redirect: 'manual', signal: AbortSignal.timeout(5000) }
          );
          if (oembedRes.ok) {
            const data = (await oembedRes.json()) as {
              title?: string;
              thumbnail_url?: string;
              author_name?: string;
            };
            if (!title && data.title) title = data.title;
            if (!imageUrl && data.thumbnail_url) imageUrl = safePublicHttpUrl(data.thumbnail_url);
            if (!description && data.author_name) description = `Pinned by ${data.author_name}`;
          }
        } catch {
          // Non-fatal fallback
        }
      }

      res.json({
        ok: true,
        title: (title || (pinId ? `Pinterest Pin #${pinId}` : 'Pinterest Board Pin')).slice(0, 200),
        description: (description || finalUrl).slice(0, 400),
        imageUrl: imageUrl || '',
        sourceUrl: safePublicHttpUrl(finalUrl),
        pinId,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Could not reach Pinterest right now. You can still attach a cover or image URL manually.',
      });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, status: 'healthy' });
  });

  // Unused AI endpoints are disabled to keep October 100% human-made
  app.get('/api/october-ai/status', (_req: Request, res: Response) => {
    res.status(410).json(DISABLED_AI_PAYLOAD);
  });

  // Server-side content safety & anti-grooming check (Indian IT Rules 2021 / POCSO / BNS / DPDP)
  const VALID_SAFETY_CONTEXTS: SafetyContext[] = [
    'forum_post',
    'forum_reply',
    'critique_note',
    'critique_excerpt',
    'guestbook',
    'corner_profile',
    'corner_html',
    'public_publish',
    'comment_or_chat',
    'circle_create',
    'bookshelf_or_skin',
  ];

  app.post('/api/safety/screen', (req: Request, res: Response) => {
    const body = req.body as { text?: unknown; context?: unknown };
    const text = typeof body.text === 'string' ? body.text.slice(0, 20000) : '';
    const context: SafetyContext = VALID_SAFETY_CONTEXTS.includes(body.context as SafetyContext)
      ? (body.context as SafetyContext)
      : 'forum_post';

    const verdict = screenContentForSafety(text, context);
    res.json({ ok: true, verdict });
  });

  // IT Rules 2021 Grievance Officer & Child Safety Report intake
  const VALID_REPORT_REASONS = [
    'child_safety_grooming',
    'harassment_hate_speech',
    'non_consensual_obscene',
    'doxxing_privacy',
    'self_harm',
    'copyright_impersonation',
    'unlawful_india_it_rules',
    'other',
  ] as const;

  const VALID_TARGET_TYPES = [
    'forum_post',
    'critique_piece',
    'corner',
    'document',
    'user',
    'general_grievance',
  ] as const;

  const safetyReportStore = new SafetyReportStore(
    path.resolve(__dirname, '.october-data', 'safety-reports.jsonl'),
    {
      maxRecords: 2000,
      webhookUrl: process.env.SAFETY_REPORT_WEBHOOK_URL,
      validateWebhookUrl: safePublicHttpUrl,
    }
  );

  app.post('/api/safety/report', (req: Request, res: Response) => {
    const body = req.body as {
      reason?: unknown;
      details?: unknown;
      targetType?: unknown;
      targetId?: unknown;
      targetTitle?: unknown;
    };

    const reason = VALID_REPORT_REASONS.includes(body.reason as (typeof VALID_REPORT_REASONS)[number])
      ? (body.reason as (typeof VALID_REPORT_REASONS)[number])
      : 'other';
    const targetType = VALID_TARGET_TYPES.includes(
      body.targetType as (typeof VALID_TARGET_TYPES)[number]
    )
      ? (body.targetType as (typeof VALID_TARGET_TYPES)[number])
      : 'general_grievance';
    const details = typeof body.details === 'string' ? body.details.trim().slice(0, 2000) : '';

    if (details.length < 8) {
      res.status(400).json({
        ok: false,
        error: 'Please include at least a brief description (8+ characters) so our safety team can review this.',
      });
      return;
    }

    const urgent =
      reason === 'child_safety_grooming' ||
      reason === 'non_consensual_obscene' ||
      reason === 'self_harm';
    const ticketCode = `OCT-GRV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const slaLabel = urgent
      ? 'Urgent Priority — Reviewed within 24 hours (IT Rules 2021 / POCSO Escalation)'
      : 'Acknowledged within 24 hours · Resolved within 15 days (IT Rules 2021 Rule 3(2))';
    const createdAt = Date.now();
    const status = urgent ? 'priority-review' : 'received';

    safetyReportStore.addReport({
      ticketCode,
      reason,
      targetType,
      targetId: typeof body.targetId === 'string' ? body.targetId.slice(0, 120) : '',
      targetTitle: typeof body.targetTitle === 'string' ? body.targetTitle.slice(0, 160) : undefined,
      details,
      createdAt,
      urgent,
      status,
      slaLabel,
    });

    res.status(201).json({
      ok: true,
      ticketCode,
      urgent,
      status,
      slaLabel,
      receivedAt: createdAt,
    });
  });

  // Retired AI endpoints — October stays 100% human-made
  app.post('/api/october-ai/think', (_req: Request, res: Response) => {
    res.status(410).json(DISABLED_AI_PAYLOAD);
  });

  app.post('/api/october-ai/skin', (_req: Request, res: Response) => {
    res.status(410).json(DISABLED_AI_PAYLOAD);
  });

  app.post('/api/october-ai/image', (_req: Request, res: Response) => {
    res.status(410).json(DISABLED_AI_PAYLOAD);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');

  if (process.env.NODE_ENV !== 'production') {
    // Self-unregister any stale Service Worker that may have been registered on the preview host
    app.get('/sw.js', (_req: Request, res: Response) => {
      res
        .status(200)
        .type('application/javascript')
        .set('Cache-Control', 'no-store, max-age=0')
        .send(
          "self.addEventListener('install',()=>self.skipWaiting());" +
            "self.addEventListener('activate',(e)=>{e.waitUntil((async()=>{" +
            "try{const ks=await caches.keys();await Promise.all(ks.map((k)=>caches.delete(k)));}catch{}" +
            "let cs=[];try{await self.clients.claim();cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});}catch{}" +
            "try{await self.registration.unregister();}catch{}" +
            "for(const c of cs){try{c.navigate(c.url);}catch{}}" +
            "})());});"
        );
    });

    // If a stale cached dist index.html requests an old hashed bundle in dev mode, clean SW/caches and reload once
    app.get(/^\/assets\/index-[^/]+\.js$/, (_req: Request, res: Response) => {
      res
        .status(200)
        .type('application/javascript')
        .set('Cache-Control', 'no-store, max-age=0')
        .send(
          "(async()=>{try{" +
            "if('serviceWorker'in navigator){const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map((r)=>r.unregister()));}" +
            "if('caches'in window){const ks=await caches.keys();await Promise.all(ks.map((k)=>caches.delete(k)));}" +
            "}finally{if(!sessionStorage.getItem('__oct_sw_recovered')){sessionStorage.setItem('__oct_sw_recovered','1');location.reload();}}})();"
        );
    });

    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const safeClient = result.code
          .replace(
            'let isConnected = !invokeableTransport.connect;',
            'let isConnected = true;'
          )
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            /send\(data\)\s*\{\s*ws\.send\(JSON\.stringify\(data\)\);\s*\}/,
            'send() {}'
          );
        res
          .status(200)
          .type('application/javascript')
          .set('Cache-Control', 'no-cache')
          .send(safeClient);
      } catch {
        next();
      }
    });

    // Dynamic Open Graph SVG card for clothbound book links (/api/og/book/:slug.svg)
    app.get('/api/og/book/:slug.svg', async (req: Request, res: Response) => {
      try {
        const meta = await resolvePublicBookForOg(String(req.params.slug || ''), __dirname);
        const svg = renderBookCoverOgSvg(meta);
        res
          .status(200)
          .set('Content-Type', 'image/svg+xml; charset=utf-8')
          .set('Content-Security-Policy', SVG_SANDBOX_CSP)
          .set('Cache-Control', 'public, max-age=300')
          .send(svg);
      } catch {
        res.status(500).type('text/plain').send('Could not render preview card');
      }
    });

    // Dynamic Open Graph HTML previews for /book/:slug in dev mode
    app.get(/^\/book\/([^/]+)\/?$/, async (req: Request, res: Response, next) => {
      try {
        const slug = String(req.params[0] || '');
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const origin = buildRequestOrigin(req.headers, process.env.APP_URL);
        const meta = await resolvePublicBookForOg(slug, __dirname);
        const canonicalUrl = `${origin}/book/${encodeURIComponent(meta.slug || slug)}`;
        const ogImageUrl =
          meta.coverUrl || `${origin}/api/og/book/${encodeURIComponent(meta.slug || slug)}.svg`;
        const withOg = injectBookOpenGraphHtml(rawHtml, meta, canonicalUrl, ogImageUrl);
        const transformed = await vite.transformIndexHtml(req.originalUrl, withOg);
        res.status(200).type('text/html').set('Cache-Control', 'no-cache').send(transformed);
      } catch (err) {
        next(err);
      }
    });

    // Serve SPA shell for public /@handle and /@handle/books routes without colliding with Vite's internal /@vite, /@fs, /@id, /@react-refresh routes
    app.get(/^\/@(?!vite(?:\/|$)|fs(?:\/|$)|id(?:\/|$)|react-refresh(?:\/|$))[^/]+(?:\/books)?\/?$/, async (req: Request, res: Response, next) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).type('text/html').send(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.get('/api/og/book/:slug.svg', async (req: Request, res: Response) => {
      try {
        const meta = await resolvePublicBookForOg(String(req.params.slug || ''), __dirname);
        const svg = renderBookCoverOgSvg(meta);
        res
          .status(200)
          .set('Content-Type', 'image/svg+xml; charset=utf-8')
          .set('Content-Security-Policy', SVG_SANDBOX_CSP)
          .set('Cache-Control', 'public, max-age=600')
          .send(svg);
      } catch {
        res.status(500).type('text/plain').send('Could not render preview card');
      }
    });

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );

    // Dynamic Open Graph HTML previews for /book/:slug in production mode
    app.get(/^\/book\/([^/]+)\/?$/, async (req: Request, res: Response) => {
      if (!fs.existsSync(distIndexPath)) {
        res.status(404).send('Build not found');
        return;
      }
      try {
        const slug = String(req.params[0] || '');
        const rawHtml = fs.readFileSync(distIndexPath, 'utf-8');
        const origin = buildRequestOrigin(req.headers, process.env.APP_URL);
        const meta = await resolvePublicBookForOg(slug, __dirname);
        const canonicalUrl = `${origin}/book/${encodeURIComponent(meta.slug || slug)}`;
        const ogImageUrl =
          meta.coverUrl || `${origin}/api/og/book/${encodeURIComponent(meta.slug || slug)}.svg`;
        const withOg = injectBookOpenGraphHtml(rawHtml, meta, canonicalUrl, ogImageUrl);
        res.status(200).type('text/html').set('Cache-Control', 'no-cache').send(withOg);
      } catch {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(distIndexPath);
      }
    });

    app.get('*', (req: Request, res: Response) => {
      if (
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/src/') ||
        /\.(?:js|mjs|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|json|webmanifest)$/i.test(req.path)
      ) {
        res.status(404).type('text/plain').send('Not found');
        return;
      }
      if (fs.existsSync(distIndexPath)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(distIndexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const islandEntry = path.resolve(__dirname, 'october-island', 'server.ts');
  const islandPrefix = '/october-island';
  const island = fs.existsSync(islandEntry)
    ? await import(pathToFileURL(islandEntry).href).then(({ startServer }) =>
        startServer(undefined, { mounted: true, basePath: islandPrefix })
      )
    : null;

  const server = createServer((req, res) => {
    const requestUrl = req.url || '/';
    if (requestUrl === islandPrefix) {
      res.writeHead(308, { Location: islandPrefix + '/' }).end();
      return;
    }
    if (!requestUrl.startsWith(islandPrefix + '/')) {
      app(req, res);
      return;
    }
    if (!island) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('October Island is unavailable.');
      return;
    }

    island.httpServer.emit('request', req, res);
  });

  server.on('upgrade', (req, socket, head) => {
    if (!island || req.url?.split('?')[0] !== islandPrefix + '/ws') {
      socket.destroy();
      return;
    }
    island.httpServer.emit('upgrade', req, socket, head);
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`October server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
