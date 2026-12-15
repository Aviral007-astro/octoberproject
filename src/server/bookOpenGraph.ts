import fs from 'fs';
import { BoundedLookupCache } from './boundedLookupCache';
import path from 'path';
import { SEED_LIBRARY_DOCUMENTS } from '../data/seedData';
import { isLegacyAiAssetUrl, pickBookclothForBook } from '../utils/bookclothPalette';

export interface BookOgMetadata {
  slug: string;
  title: string;
  authorName: string;
  synopsis: string;
  coverUrl: string;
  clothBgHex: string;
  clothTextHex: string;
  clothAccentHex: string;
  wordCount?: number;
  formatLabel?: string;
}

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  apiKey?: string;
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

interface FirestoreDocResponse {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

export function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXmlText(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function stripHtmlToExcerpt(html: string, maxLength = 190): string {
  const plain = String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return '';
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}

export function sanitizePublicOgImageUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || isLegacyAiAssetUrl(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function buildRequestOrigin(
  headers: Record<string, string | string[] | undefined>,
  envAppUrl?: string
): string {
  if (envAppUrl) {
    try {
      const parsed = new URL(envAppUrl.trim());
      return parsed.origin;
    } catch {
      // Fall through to request headers
    }
  }
  const forwardedProto = Array.isArray(headers['x-forwarded-proto'])
    ? headers['x-forwarded-proto'][0]
    : headers['x-forwarded-proto'];
  const forwardedHost = Array.isArray(headers['x-forwarded-host'])
    ? headers['x-forwarded-host'][0]
    : headers['x-forwarded-host'];
  const host = Array.isArray(headers.host) ? headers.host[0] : headers.host;
  const resolvedHost = (forwardedHost || host || 'localhost:3000').split(',')[0].trim();
  const resolvedProto = (forwardedProto || (resolvedHost.includes('localhost') ? 'http' : 'https'))
    .split(',')[0]
    .trim();
  return `${resolvedProto}://${resolvedHost}`;
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) break;
      }
      current = word.length > maxCharsPerLine ? `${word.slice(0, maxCharsPerLine - 1)}…` : word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    const joinedWords = words.join(' ');
    const joinedLines = lines.join(' ');
    if (joinedLines.length < joinedWords.length && !lines[maxLines - 1].endsWith('…')) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:!?-]*$/, '')}…`;
    }
  }

  return lines;
}

/**
 * Generates a 1200x630 Open Graph SVG preview card styled like an independent clothbound book
 * resting on warm October parchment.
 */
export function renderBookCoverOgSvg(meta: BookOgMetadata): string {
  const titleLines = wrapLines(meta.title || 'Untitled Book', 17, 4);
  const rightTitleLines = wrapLines(meta.title || 'Untitled Book', 26, 2);
  const synopsisLines = wrapLines(
    meta.synopsis || 'Read this clothbound edition and leave margin highlights in October.',
    48,
    3
  );
  const author = meta.authorName || 'October Writer';
  const formatLine = meta.formatLabel || 'OCTOBER EDITION';
  const wordMeta =
    typeof meta.wordCount === 'number' && meta.wordCount > 0
      ? `${meta.wordCount.toLocaleString()} words · Read on October`
      : 'Read on October';

  const bookTitleTspans = titleLines
    .map(
      (line, idx) =>
        `<tspan x="148" dy="${idx === 0 ? 0 : 40}">${escapeXmlText(line)}</tspan>`
    )
    .join('');

  const rightTitleTspans = rightTitleLines
    .map(
      (line, idx) =>
        `<tspan x="506" dy="${idx === 0 ? 0 : 56}">${escapeXmlText(line)}</tspan>`
    )
    .join('');

  const synopsisTspans = synopsisLines
    .map(
      (line, idx) =>
        `<tspan x="506" dy="${idx === 0 ? 0 : 34}">${escapeXmlText(line)}</tspan>`
    )
    .join('');

  const rightSynopsisY = rightTitleLines.length > 1 ? 334 : 284;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#F7F1E6"/>
  <rect x="28" y="28" width="1144" height="574" rx="8" fill="#FFFDF9" stroke="#DDD1C0" stroke-width="1.5"/>

  <!-- Stacked Cream Page Block -->
  <rect x="108" y="96" width="332" height="452" rx="6" fill="#E8DFD0" stroke="#C8B9A4" stroke-width="1.5"/>

  <!-- Clothbound Hardcover Book (2:3) -->
  <g filter="url(#bookShadow)">
    <rect x="96" y="88" width="330" height="454" rx="5" fill="${escapeXmlText(meta.clothBgHex)}"/>
    <rect x="96" y="88" width="22" height="454" fill="#000000" fill-opacity="0.16"/>
    <line x1="118" y1="88" x2="118" y2="542" stroke="#000000" stroke-opacity="0.24" stroke-width="1.5"/>
    <rect x="132" y="112" width="274" height="406" rx="2" stroke="${escapeXmlText(meta.clothTextHex)}" stroke-opacity="0.22" stroke-width="1.2"/>
    <rect x="148" y="142" width="46" height="2.5" fill="${escapeXmlText(meta.clothAccentHex)}" fill-opacity="0.82"/>
    <text x="148" y="206" fill="${escapeXmlText(meta.clothTextHex)}" font-family="Georgia, 'Times New Roman', serif" font-size="33" font-weight="600">${bookTitleTspans}</text>
    <text x="148" y="492" fill="${escapeXmlText(meta.clothTextHex)}" fill-opacity="0.78" font-family="system-ui, -apple-system, sans-serif" font-size="16" letter-spacing="1.6">${escapeXmlText(author.toUpperCase())}</text>
  </g>

  <!-- Editorial Right Column -->
  <text x="506" y="148" fill="#C25224" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600" letter-spacing="2.8">${escapeXmlText(formatLine.toUpperCase())}</text>
  <text x="506" y="218" fill="#231914" font-family="Georgia, 'Times New Roman', serif" font-size="46" font-weight="600">${rightTitleTspans}</text>
  <text x="506" y="${rightTitleLines.length > 1 ? 290 : 254}" fill="#6A574B" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="22">by ${escapeXmlText(author)}</text>
  <text x="506" y="${rightSynopsisY}" fill="#4A3C34" font-family="Georgia, 'Times New Roman', serif" font-size="22">${synopsisTspans}</text>

  <line x1="506" y1="494" x2="1104" y2="494" stroke="#E4D8C7" stroke-width="1.5"/>
  <text x="506" y="534" fill="#6A574B" font-family="system-ui, -apple-system, sans-serif" font-size="16">${escapeXmlText(wordMeta)}</text>
  <text x="1104" y="534" text-anchor="end" fill="#231914" font-family="Georgia, 'Times New Roman', serif" font-size="20" font-weight="600">October</text>

  <defs>
    <filter id="bookShadow" x="80" y="78" width="366" height="492" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="12" stdDeviation="10" flood-color="#231914" flood-opacity="0.22"/>
    </filter>
  </defs>
</svg>`;
}

/**
 * Injects dynamic book title, description, Open Graph, Twitter Card, canonical link,
 * and Schema.org Book JSON-LD into the SPA HTML shell for /book/:slug routes.
 */
export function injectBookOpenGraphHtml(
  baseHtml: string,
  meta: BookOgMetadata,
  canonicalUrl: string,
  ogImageUrl: string
): string {
  const pageTitle = `${meta.title} by ${meta.authorName} | October`;
  const description =
    meta.synopsis ||
    `Read ${meta.title} by ${meta.authorName} on October with page spreads and margin highlights.`;

  let html = baseHtml;

  // Replace existing default tags cleanly
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(pageTitle)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="book" />`
  );

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: meta.title,
    author: {
      '@type': 'Person',
      name: meta.authorName,
    },
    description,
    url: canonicalUrl,
    image: ogImageUrl,
    ...(typeof meta.wordCount === 'number' && meta.wordCount > 0
      ? { numberOfWords: meta.wordCount }
      : {}),
  };

  const extraHeadTags = [
    `    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `    <meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `    <meta property="og:image:width" content="1200" />`,
    `    <meta property="og:image:height" content="630" />`,
    `    <meta property="og:image:alt" content="${escapeHtmlAttr(`${meta.title} by ${meta.authorName} cover`)}" />`,
    `    <meta property="book:author" content="${escapeHtmlAttr(meta.authorName)}" />`,
    `    <meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `    <meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`,
    `    <meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `    <script type="application/ld+json">${safeJsonLdStringify(jsonLd)}</script>`,
  ].join('\n');

  return html.replace(/<\/head>/i, `${extraHeadTags}\n  </head>`);
}

function readFirestoreString(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string
): string {
  const val = fields?.[key];
  return typeof val?.stringValue === 'string' ? val.stringValue : '';
}

function readFirestoreNumber(
  fields: Record<string, FirestoreFieldValue> | undefined,
  key: string
): number | undefined {
  const val = fields?.[key];
  if (typeof val?.integerValue === 'string') {
    const n = Number(val.integerValue);
    return Number.isFinite(n) ? n : undefined;
  }
  if (typeof val?.doubleValue === 'number' && Number.isFinite(val.doubleValue)) {
    return val.doubleValue;
  }
  return undefined;
}

function mapFirestorePublicBook(
  slugOrId: string,
  doc: FirestoreDocResponse
): BookOgMetadata | null {
  const fields = doc.fields;
  if (!fields) return null;

  const visibility = readFirestoreString(fields, 'visibility');
  const isPublic = fields.isPublic?.booleanValue;
  // Never leak restricted or explicitly private books in Open Graph previews
  if (visibility === 'private' || visibility === 'restricted' || isPublic === false) {
    return null;
  }

  const title = readFirestoreString(fields, 'title') || 'Untitled Book';
  const authorName = readFirestoreString(fields, 'ownerName') || 'October Writer';
  const rawSynopsis = readFirestoreString(fields, 'synopsis');
  const contentHtml = readFirestoreString(fields, 'contentHtml');
  const synopsis = rawSynopsis || stripHtmlToExcerpt(contentHtml);
  const slug = readFirestoreString(fields, 'slug') || slugOrId;
  const coverUrl = sanitizePublicOgImageUrl(readFirestoreString(fields, 'coverUrl'));
  const wordCount = readFirestoreNumber(fields, 'wordCount');

  const coverDesignFields = fields.coverDesign?.mapValue?.fields;
  const swatch = pickBookclothForBook(title);
  const clothBgHex = readFirestoreString(coverDesignFields, 'bgHex') || swatch.bgHex;
  const clothTextHex = readFirestoreString(coverDesignFields, 'textHex') || swatch.textHex;
  const clothAccentHex = readFirestoreString(coverDesignFields, 'accentHex') || swatch.accentHex;

  return {
    slug,
    title,
    authorName,
    synopsis,
    coverUrl,
    clothBgHex,
    clothTextHex,
    clothAccentHex,
    wordCount,
    formatLabel: 'October Edition',
  };
}

function readFirebaseConfig(projectRootDir: string): FirebaseAppletConfig | null {
  try {
    const configPath = path.join(projectRootDir, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return null;
  }
}

const publicBookLookups = new BoundedLookupCache<BookOgMetadata>({
  maxEntries: 500, maxConcurrent: 8, ttlMs: 15_000, missTtlMs: 5_000,
});

async function fetchPublicBookFromFirestore(slugOrId: string, projectRootDir: string): Promise<BookOgMetadata | null> {
  return publicBookLookups.get(projectRootDir + ':' + slugOrId, () => loadPublicBookFromFirestore(slugOrId, projectRootDir));
}

async function loadPublicBookFromFirestore(
  slugOrId: string,
  projectRootDir: string
): Promise<BookOgMetadata | null> {
  const cfg = readFirebaseConfig(projectRootDir);
  if (!cfg?.projectId) return null;

  const dbId = cfg.firestoreDatabaseId || '(default)';
  const baseDocsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
  const keyParam = cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : '';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);

  try {
    // 1. Direct lookup by document ID in publicBooks
    const directRes = await fetch(
      `${baseDocsUrl}/publicBooks/${encodeURIComponent(slugOrId)}${keyParam}`,
      { signal: controller.signal }
    );
    if (directRes.ok) {
      const json = (await directRes.json()) as FirestoreDocResponse;
      const mapped = mapFirestorePublicBook(slugOrId, json);
      if (mapped) return mapped;
    }

    // 2. Query publicBooks where slug == slugOrId
    const queryRes = await fetch(`${baseDocsUrl}:runQuery${keyParam}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'publicBooks' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'slug' },
              op: 'EQUAL',
              value: { stringValue: slugOrId },
            },
          },
          limit: 1,
        },
      }),
    });

    if (queryRes.ok) {
      const rows = (await queryRes.json()) as { document?: FirestoreDocResponse }[];
      const match = rows.find((row) => row.document?.fields)?.document;
      if (match) {
        return mapFirestorePublicBook(slugOrId, match);
      }
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }

  return null;
}

const VERIFIED_BOOK_CACHE = new Map<
  string,
  { exists: boolean; canonicalKey: string; expiresAt: number }
>();
const VERIFY_CACHE_TTL_MS = 60_000;
const VERIFY_CACHE_MAX_ENTRIES = 500;

/**
 * Verifies whether a slug or book ID corresponds to an actual public book
 * (either a bundled seed library edition or a public Firestore `publicBooks` record).
 * Explicitly rejects unknown, private, or restricted slugs.
 */
export async function verifyPublicBookExists(
  rawSlugOrId: string,
  projectRootDir: string
): Promise<{ exists: boolean; canonicalKey: string }> {
  let slugOrId = '';
  try {
    slugOrId = decodeURIComponent(String(rawSlugOrId || '').trim()).slice(0, 140);
  } catch {
    return { exists: false, canonicalKey: '' };
  }
  if (!slugOrId) return { exists: false, canonicalKey: '' };

  const seedMatch = SEED_LIBRARY_DOCUMENTS.find(
    (doc) =>
      doc.id === slugOrId ||
      doc.slug === slugOrId ||
      doc.id.replace(/^lib-/, '') === slugOrId
  );
  if (seedMatch) {
    return { exists: true, canonicalKey: seedMatch.id };
  }

  const now = Date.now();
  const cacheKey = slugOrId.toLowerCase();
  const cached = VERIFIED_BOOK_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return { exists: cached.exists, canonicalKey: cached.canonicalKey };
  }

  const remoteBook = await fetchPublicBookFromFirestore(slugOrId, projectRootDir);
  const result = remoteBook
    ? { exists: true, canonicalKey: remoteBook.slug || slugOrId }
    : { exists: false, canonicalKey: '' };

  if (VERIFIED_BOOK_CACHE.size >= VERIFY_CACHE_MAX_ENTRIES) {
    for (const [k, entry] of VERIFIED_BOOK_CACHE.entries()) {
      if (entry.expiresAt <= now) VERIFIED_BOOK_CACHE.delete(k);
    }
    if (VERIFIED_BOOK_CACHE.size >= VERIFY_CACHE_MAX_ENTRIES) {
      const oldestKey = VERIFIED_BOOK_CACHE.keys().next().value;
      if (oldestKey) VERIFIED_BOOK_CACHE.delete(oldestKey);
    }
  }
  VERIFIED_BOOK_CACHE.set(cacheKey, {
    ...result,
    expiresAt: now + VERIFY_CACHE_TTL_MS,
  });

  return result;
}

export async function resolvePublicBookForOg(
  rawSlugOrId: string,
  projectRootDir: string
): Promise<BookOgMetadata> {
  let slugOrId = '';
  try {
    slugOrId = decodeURIComponent(String(rawSlugOrId || '').trim()).slice(0, 140);
  } catch {
    slugOrId = '';
  }

  // 1. Check built-in public Library editions first (instant, zero network latency)
  const seedMatch = SEED_LIBRARY_DOCUMENTS.find(
    (doc) =>
      doc.id === slugOrId ||
      doc.slug === slugOrId ||
      doc.id.replace(/^lib-/, '') === slugOrId
  );

  if (seedMatch) {
    const swatch = pickBookclothForBook(seedMatch.title);
    return {
      slug: seedMatch.slug || seedMatch.id,
      title: seedMatch.title,
      authorName: seedMatch.ownerName || 'October Writer',
      synopsis: seedMatch.synopsis || stripHtmlToExcerpt(seedMatch.contentHtml),
      coverUrl: sanitizePublicOgImageUrl(seedMatch.coverUrl),
      clothBgHex: seedMatch.coverDesign?.bgHex || swatch.bgHex,
      clothTextHex: seedMatch.coverDesign?.textHex || swatch.textHex,
      clothAccentHex: seedMatch.coverDesign?.accentHex || swatch.accentHex,
      wordCount: seedMatch.wordCount,
      formatLabel: seedMatch.publication?.format
        ? `October ${seedMatch.publication.format}`
        : 'October Edition',
    };
  }

  // 2. Look up published user books in Firestore publicBooks collection
  const remoteBook = await fetchPublicBookFromFirestore(slugOrId, projectRootDir);
  if (remoteBook) return remoteBook;

  // 3. Clean generic fallback (never leaks private or unknown book details)
  const fallbackSwatch = pickBookclothForBook(slugOrId || 'october');
  return {
    slug: slugOrId || 'book',
    title: 'Shared Book on October',
    authorName: 'October Writer',
    synopsis: 'Read this edition in October with clothbound page spreads and margin highlights.',
    coverUrl: '',
    clothBgHex: fallbackSwatch.bgHex,
    clothTextHex: fallbackSwatch.textHex,
    clothAccentHex: fallbackSwatch.accentHex,
    formatLabel: 'October Edition',
  };
}
