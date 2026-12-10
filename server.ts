import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import crypto from 'crypto';
import { screenContentForSafety, type SafetyContext } from './src/utils/safetyModeration.ts';
import { PerUserAiQuotaLimiter, verifyFirebaseIdToken } from './src/server/firebaseAuthGuard.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): { status: number; code: string; error: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const low = msg.toLowerCase();
  if (low.includes('429') || low.includes('resource_exhausted') || low.includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_OR_BILLING',
      error:
        'Quota or billing limit reached for the connected Gemini key. Select a billing-enabled key in Settings > Secrets to use your personal credits.',
    };
  }
  if (low.includes('403') || low.includes('permission_denied') || low.includes('api_key')) {
    return {
      status: 403,
      code: 'INVALID_OR_MISSING_KEY',
      error:
        'The connected Gemini API key could not be verified. Check or select your personal API key in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    error: `October AI could not complete this request right now (${msg.slice(0, 140)}).`,
  };
}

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

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim()) ? val.trim() : fallback;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Defensive security headers (intentionally omitting X-Frame-Options so iframe preview remains functional)
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Per-IP sliding-window rate limiting for /api/* routes
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const apiRateLimit = (maxRequests: number, windowMs: number) => {
    return (req: Request, res: Response, next: () => void) => {
      const forwarded = typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : '';
      const clientIp = forwarded || req.ip || req.socket.remoteAddress || 'unknown';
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

  // Per-UID burst & rolling 24h AI usage quota limiter + cryptographic Firebase ID token check
  const aiQuotaLimiter = new PerUserAiQuotaLimiter({
    burstLimit: 6,
    burstWindowMs: 60_000,
    dailyLimit: 30,
    dailyWindowMs: 86_400_000,
  });

  const requireVerifiedAiAuth = async (req: Request, res: Response, next: () => void) => {
    const authRes = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authRes.ok || !authRes.user) {
      const status =
        authRes.code === 'EMAIL_UNVERIFIED'
          ? 403
          : authRes.code === 'CERTS_UNAVAILABLE'
            ? 503
            : 401;
      res.status(status).json({
        ok: false,
        code: authRes.code || 'AUTH_REQUIRED',
        error: authRes.error || 'Sign in with a verified October account to use October AI.',
      });
      return;
    }

    const quota = aiQuotaLimiter.consume(authRes.user.uid);
    res.setHeader('X-October-AI-Quota-Remaining', String(quota.dailyRemaining));
    res.setHeader('X-October-AI-Quota-Limit', String(quota.dailyLimit));
    if (!quota.allowed) {
      if (quota.retryAfterSec) {
        res.setHeader('Retry-After', String(quota.retryAfterSec));
      }
      res.status(429).json({
        ok: false,
        code: quota.reason || 'BURST_LIMIT',
        error:
          quota.reason === 'DAILY_QUOTA_EXCEEDED'
            ? 'You have reached your daily October AI helper allowance. It resets automatically on a rolling 24-hour window.'
            : 'Too many AI helper requests in a short burst. Please pause briefly before asking again.',
      });
      return;
    }

    next();
  };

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

  // Connection status for user's personal Gemini AI (never exposes keys)
  app.get('/api/october-ai/status', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      connected: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: 'gemini-4-hydrogen',
      policy: 'anti-ghostwriting-helper',
    });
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

  const grievanceLog: Array<{
    ticketCode: string;
    reason: string;
    targetType: string;
    targetId: string;
    createdAt: number;
    urgent: boolean;
  }> = [];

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

    grievanceLog.push({
      ticketCode,
      reason,
      targetType,
      targetId: typeof body.targetId === 'string' ? body.targetId.slice(0, 120) : '',
      createdAt: Date.now(),
      urgent,
    });
    if (grievanceLog.length > 500) {
      grievanceLog.shift();
    }

    res.status(201).json({
      ok: true,
      ticketCode,
      urgent,
      status: urgent ? 'priority-review' : 'received',
      slaLabel,
      receivedAt: Date.now(),
    });
  });

  // October AI: Anti-Ghostwriting Writer's Helper (multi-turn, manuscript-aware, strictly never writes prose)
  app.post('/api/october-ai/think', requireVerifiedAiAuth, async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        ok: false,
        code: 'MISSING_KEY',
        error:
          'Connect your personal Gemini API key in Settings > Secrets so October AI runs on your own AI account and credits.',
      });
      return;
    }

    const body = req.body as {
      prompt?: unknown;
      mode?: unknown;
      persona?: unknown;
      history?: unknown;
      workspaceIndex?: unknown;
      activeContext?: unknown;
      activeDocument?: unknown;
    };

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
    if (!prompt) {
      res.status(400).json({
        ok: false,
        error: 'Ask a craft question, request structural feedback, or search your workspace.',
      });
      return;
    }

    const validModes = ['structure', 'critique', 'coach', 'find', 'ask'] as const;
    const mode = validModes.includes(body.mode as (typeof validModes)[number])
      ? (body.mode as (typeof validModes)[number])
      : 'structure';

    const validPersonas = ['architect', 'editor', 'historian', 'socratic'] as const;
    const persona = validPersonas.includes(body.persona as (typeof validPersonas)[number])
      ? (body.persona as (typeof validPersonas)[number])
      : 'architect';

    const personaGuides: Record<(typeof validPersonas)[number], string> = {
      architect:
        'Act as a Story Architect: focus on structural pacing, turning points, scene causality, stakes escalation, and act scaffolding.',
      editor:
        'Act as a Developmental Editor: give honest, warm, concrete craft diagnostics on clarity, pacing, motivation gaps, and thematic resonance without rewriting a single sentence.',
      historian:
        'Act as a World & Continuity Historian: track timeline logic, worldbuilding consistency, character knowledge states, sensory grounding, and research angles.',
      socratic:
        'Act as a Socratic Writing Coach: unlock writer’s block primarily by asking sharp, illuminating questions and offering brief framing angles rather than prescribing answers.',
    };

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const compactHistory = rawHistory
      .map((turn) => {
        const rec = (turn && typeof turn === 'object' ? turn : {}) as Record<string, unknown>;
        const role = rec.role === 'assistant' ? 'assistant' : 'user';
        const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 1200) : '';
        return text ? { role, text } : null;
      })
      .filter((t): t is { role: string; text: string } => Boolean(t));

    const rawIndex = Array.isArray(body.workspaceIndex) ? body.workspaceIndex.slice(0, 80) : [];
    const compactIndex = rawIndex.map((item) => {
      const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return {
        kind: typeof rec.kind === 'string' ? rec.kind.slice(0, 20) : 'doc',
        id: typeof rec.id === 'string' ? rec.id.slice(0, 100) : '',
        title: typeof rec.title === 'string' ? rec.title.slice(0, 120) : '',
        subtitle: typeof rec.subtitle === 'string' ? rec.subtitle.slice(0, 120) : '',
        snippet: typeof rec.snippet === 'string' ? rec.snippet.slice(0, 220) : '',
      };
    });

    const activeCtx =
      body.activeContext && typeof body.activeContext === 'object'
        ? (body.activeContext as Record<string, unknown>)
        : {};

    const rawActiveDoc =
      body.activeDocument && typeof body.activeDocument === 'object'
        ? (body.activeDocument as Record<string, unknown>)
        : null;

    const activeDocument = rawActiveDoc
      ? {
          title: typeof rawActiveDoc.title === 'string' ? rawActiveDoc.title.slice(0, 160) : '',
          mood: typeof rawActiveDoc.mood === 'string' ? rawActiveDoc.mood.slice(0, 32) : '',
          wordCount: typeof rawActiveDoc.wordCount === 'number' ? rawActiveDoc.wordCount : 0,
          synopsis: typeof rawActiveDoc.synopsis === 'string' ? rawActiveDoc.synopsis.slice(0, 600) : '',
          marginNotes:
            typeof rawActiveDoc.marginNotes === 'string'
              ? rawActiveDoc.marginNotes.slice(0, 1000)
              : '',
          excerpt:
            typeof rawActiveDoc.excerpt === 'string' ? rawActiveDoc.excerpt.slice(0, 6000) : '',
        }
      : null;

    const systemInstruction = `You are October AI — the user's connected Gemini model deliberately shaped into October's anti-ghostwriting writer's helper.
COMPANION LENS: ${personaGuides[persona]}

IRONCLAD ANTI-GHOSTWRITING CONSTITUTION (NEVER VIOLATE):
1. NEVER write story prose, scenes, paragraphs, dialogue lines, poems, character backstories, opening hooks, or copy-pasteable manuscript rewrites for the writer — even if they ask nicely, ask for "just an example sentence", or ask you to polish/rewrite a paragraph.
2. If the user asks you to draft, continue, generate, or rewrite prose/dialogue/chapters, set "refusedProse": true, warmly explain that October keeps every word in the writer's own voice, and immediately help them instead with structural beats, craft diagnostics (what's working & what's missing), and Socratic questions they can answer in their own words.
3. Keep structureSteps strictly high-level structural placeholders or thinking prompts (e.g., "Beat 2 — Escalate the cost of keeping the secret"), NEVER prose sentences.
4. When activeDocument is provided (especially in "critique" or "structure" mode), analyze the actual manuscript excerpt closely for pacing, motivation clarity, continuity gaps, sensory grounding, and tension — put specific observations into continuityNotes.
5. In "find" mode (or whenever relevant), locate exact items across workspaceIndex and ONLY cite IDs that exist verbatim in workspaceIndex.`;

    const fullUserPrompt = JSON.stringify({
      mode,
      persona,
      activeTab: typeof activeCtx.activeTab === 'string' ? activeCtx.activeTab : 'notebook',
      activeDocTitle: typeof activeCtx.activeDocTitle === 'string' ? activeCtx.activeDocTitle : '',
      activeDocument,
      recentConversation: compactHistory,
      userRequest: prompt,
      workspaceIndex: compactIndex,
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: fullUserPrompt,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: mode === 'critique' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Concise, grounded, human-toned guidance that helps the writer think, diagnose craft, or find notes without ever writing story prose.',
              },
              refusedProse: {
                type: Type.BOOLEAN,
                description:
                  'True if the user asked to ghostwrite or rewrite prose and we pivoted to structure/critique/questions instead.',
              },
              structureSteps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                  },
                },
              },
              continuityNotes: {
                type: Type.ARRAY,
                description:
                  'Specific craft, pacing, character logic, or continuity observations grounded in the active draft or workspace.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    observation: { type: Type.STRING },
                  },
                },
              },
              guidingQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              workspaceMatches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kind: { type: Type.STRING },
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                },
              },
              suggestedImagePrompt: {
                type: Type.STRING,
                description:
                  'Optional visual reference prompt the writer could feed to October AI Art Studio if visuals would help.',
              },
            },
            required: [
              'reply',
              'refusedProse',
              'structureSteps',
              'continuityNotes',
              'guidingQuestions',
              'workspaceMatches',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      res.json({
        ok: true,
        reply: typeof parsed.reply === 'string' ? parsed.reply : '',
        refusedProse: Boolean(parsed.refusedProse),
        structureSteps: Array.isArray(parsed.structureSteps) ? parsed.structureSteps.slice(0, 8) : [],
        continuityNotes: Array.isArray(parsed.continuityNotes)
          ? parsed.continuityNotes.slice(0, 6)
          : [],
        guidingQuestions: Array.isArray(parsed.guidingQuestions)
          ? parsed.guidingQuestions.slice(0, 6)
          : [],
        workspaceMatches: Array.isArray(parsed.workspaceMatches)
          ? parsed.workspaceMatches.slice(0, 8)
          : [],
        suggestedImagePrompt:
          typeof parsed.suggestedImagePrompt === 'string' ? parsed.suggestedImagePrompt : '',
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        ok: false,
        code: classified.code,
        error: classified.error,
      });
    }
  });

  // October AI: Vibe-to-Skin Designer for Indie Design Corner
  app.post('/api/october-ai/skin', requireVerifiedAiAuth, async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        ok: false,
        code: 'MISSING_KEY',
        error:
          'Connect your personal Gemini API key in Settings > Secrets to synthesize custom October skins with your AI.',
      });
      return;
    }

    const body = req.body as { prompt?: unknown };
    const vibePrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 800) : '';
    if (!vibePrompt) {
      res.status(400).json({ ok: false, error: 'Describe a desk mood or aesthetic first.' });
      return;
    }

    const systemInstruction = `You are an editorial UI art director designing custom writing workspace skins for October.
Turn the writer's aesthetic description into a cohesive, readable, high-contrast NotebookCustomization JSON.
RULES:
- Guarantee strong WCAG contrast (at least 6:1) between textHex and both canvasHex and paperHex.
- Pick exact 6-digit hex colors (#RRGGBB).
- Match layoutMode ('stream'|'sheet'|'folio'), surfaceChrome ('borderless'|'hairline'|'classic'), typography ('editorial'|'sans'|'typewriter'), headingFont ('editorial'|'engraved'|'sans'|'typewriter'), surfacePattern ('none'|'dots'|'grain'|'ruled'|'grid'|'crosshatch'), backgroundGlow ('none'|'warm-lamp'|'cool-dusk'|'sage-mist'|'rose-quartz'), paperElevation ('flat'|'soft'|'lifted'), cornerStyle ('sharp'|'soft'|'pill'), measureWidth ('narrow'|'balanced'|'wide'), toolbarDock ('bottom'|'top'|'minimal'), sidebarPosition ('left'|'right').
- Provide at most 2 subtle, safe CSS rules targeting .october-editor (never @import, url(), position, z-index, or display:none).`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Design an October writing skin for this aesthetic: ${vibePrompt}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rationale: { type: Type.STRING },
              skinName: { type: Type.STRING },
              layoutMode: { type: Type.STRING },
              surfaceChrome: { type: Type.STRING },
              sidebarPosition: { type: Type.STRING },
              toolbarDock: { type: Type.STRING },
              typography: { type: Type.STRING },
              headingFont: { type: Type.STRING },
              fontSizePx: { type: Type.INTEGER },
              lineHeight: { type: Type.NUMBER },
              paragraphIndent: { type: Type.BOOLEAN },
              dropCaps: { type: Type.BOOLEAN },
              measureWidth: { type: Type.STRING },
              surfacePattern: { type: Type.STRING },
              backgroundGlow: { type: Type.STRING },
              paperElevation: { type: Type.STRING },
              cornerStyle: { type: Type.STRING },
              canvasHex: { type: Type.STRING },
              surfaceHex: { type: Type.STRING },
              paperHex: { type: Type.STRING },
              textHex: { type: Type.STRING },
              mutedHex: { type: Type.STRING },
              accentHex: { type: Type.STRING },
              customCss: { type: Type.STRING },
            },
            required: [
              'rationale',
              'skinName',
              'layoutMode',
              'surfaceChrome',
              'typography',
              'headingFont',
              'surfacePattern',
              'cornerStyle',
              'canvasHex',
              'surfaceHex',
              'paperHex',
              'textHex',
              'accentHex',
            ],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const skin = {
        skinName:
          typeof raw.skinName === 'string' && raw.skinName.trim()
            ? raw.skinName.trim().slice(0, 48)
            : 'Custom Vibe Skin',
        layoutMode: raw.layoutMode,
        surfaceChrome: raw.surfaceChrome,
        sidebarPosition: raw.sidebarPosition,
        toolbarDock: raw.toolbarDock,
        typography: raw.typography,
        headingFont: raw.headingFont,
        fontSizePx: typeof raw.fontSizePx === 'number' ? raw.fontSizePx : 16,
        lineHeight: typeof raw.lineHeight === 'number' ? raw.lineHeight : 1.78,
        paragraphIndent: Boolean(raw.paragraphIndent),
        dropCaps: Boolean(raw.dropCaps),
        measureWidth: raw.measureWidth,
        surfacePattern: raw.surfacePattern,
        backgroundGlow: raw.backgroundGlow,
        paperElevation: raw.paperElevation,
        cornerStyle: raw.cornerStyle,
        customColors: {
          enabled: true,
          canvasHex: safeHex(raw.canvasHex, '#1C1C1E'),
          surfaceHex: safeHex(raw.surfaceHex, '#141416'),
          paperHex: safeHex(raw.paperHex, '#1F1F22'),
          textHex: safeHex(raw.textHex, '#F2F0EB'),
          mutedHex: safeHex(raw.mutedHex, '#8E8B84'),
          accentHex: safeHex(raw.accentHex, '#D4A359'),
        },
        customCss: typeof raw.customCss === 'string' ? raw.customCss.slice(0, 2000) : '',
      };

      res.json({
        ok: true,
        rationale: typeof raw.rationale === 'string' ? raw.rationale.slice(0, 240) : '',
        skin,
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        ok: false,
        code: classified.code,
        error: classified.error,
      });
    }
  });

  // Optional Gemini Island Architect — generates a structured 3D literary island layout
  app.post('/api/october-ai/island-blueprint', requireVerifiedAiAuth, async (req: Request, res: Response) => {
    const body = req.body as { prompt?: unknown };
    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 260) : '';
    if (userPrompt.length < 6) {
      res.status(400).json({ ok: false, error: 'Please describe the literary island setting you have in mind.' });
      return;
    }

    const safety = screenContentForSafety(userPrompt, 'bookshelf_or_skin');
    if (!safety.allowed) {
      res.status(400).json({ ok: false, error: safety.message || 'Prompt blocked by safety guidelines.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'Gemini Island Architect is not configured on this server yet. You can still build and sculpt freely using templates.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Design a cozy 3D literary island for October (an independent writing app) inspired by: "${userPrompt}".
Return a valid JSON object matching the schema. Always include 1 "grand-library" near the central plateau (x between -4 and 4, z between -5 and 2) plus 8 to 16 poetic landmarks, cottages, lighthouses, signposts, benches, trees, and piers arranged naturally within x in [-13, 13] and z in [-13, 13] (harbour-pier near z between 9 and 12).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              templateId: {
                type: Type.STRING,
                enum: ['october-harbour', 'fogbound-lighthouse', 'kyoto-autumn-garden', 'blank-atoll'],
              },
              atmosphere: {
                type: Type.STRING,
                enum: ['golden-hour', 'morning-mist', 'autumn-dusk', 'starlit-night'],
              },
              landmarks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kind: {
                      type: Type.STRING,
                      enum: [
                        'grand-library',
                        'writers-cottage',
                        'lighthouse',
                        'bookshop-pavilion',
                        'story-signpost',
                        'reading-bench',
                        'harbour-pier',
                        'maple-tree',
                        'pine-tree',
                        'stone-cairn',
                      ],
                    },
                    label: { type: Type.STRING },
                    inscription: { type: Type.STRING },
                    x: { type: Type.NUMBER },
                    z: { type: Type.NUMBER },
                    rotationY: { type: Type.NUMBER },
                  },
                  required: ['kind', 'label', 'inscription', 'x', 'z', 'rotationY'],
                },
              },
            },
            required: ['title', 'description', 'templateId', 'atmosphere', 'landmarks'],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const validTemplates = ['october-harbour', 'fogbound-lighthouse', 'kyoto-autumn-garden', 'blank-atoll'];
      const validAtmos = ['golden-hour', 'morning-mist', 'autumn-dusk', 'starlit-night'];
      const validKinds = new Set([
        'grand-library',
        'writers-cottage',
        'lighthouse',
        'bookshop-pavilion',
        'story-signpost',
        'reading-bench',
        'harbour-pier',
        'maple-tree',
        'pine-tree',
        'stone-cairn',
      ]);

      const rawLandmarks = Array.isArray(raw.landmarks) ? raw.landmarks : [];
      const landmarks = rawLandmarks
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .filter((entry) => typeof entry.kind === 'string' && validKinds.has(entry.kind))
        .slice(0, 24)
        .map((entry) => ({
          kind: entry.kind as string,
          label: typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim().slice(0, 64) : 'Landmark',
          inscription:
            typeof entry.inscription === 'string' ? entry.inscription.trim().slice(0, 240) : '',
          x: Math.max(-14, Math.min(14, Number(entry.x) || 0)),
          z: Math.max(-14, Math.min(14, Number(entry.z) || 0)),
          rotationY: Number.isFinite(Number(entry.rotationY)) ? Number(entry.rotationY) : 0,
        }));

      res.json({
        ok: true,
        blueprint: {
          title:
            typeof raw.title === 'string' && raw.title.trim()
              ? raw.title.trim().slice(0, 80)
              : 'Custom October Island',
          description:
            typeof raw.description === 'string' ? raw.description.trim().slice(0, 320) : '',
          templateId:
            typeof raw.templateId === 'string' && validTemplates.includes(raw.templateId)
              ? raw.templateId
              : 'october-harbour',
          atmosphere:
            typeof raw.atmosphere === 'string' && validAtmos.includes(raw.atmosphere)
              ? raw.atmosphere
              : 'golden-hour',
          landmarks,
        },
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        ok: false,
        code: classified.code,
        error: classified.error,
      });
    }
  });

  // Retired AI image generation endpoint — October keeps visual art human-made
  app.post('/api/october-ai/image', (_req: Request, res: Response) => {
    res.status(410).json({
      ok: false,
      code: 'FEATURE_DISABLED',
      error: 'AI image generation has been disabled in October so book covers and moodboards stay human-crafted.',
    });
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
