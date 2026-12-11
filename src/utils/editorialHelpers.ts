import { WritingDocument } from '../types';

/**
 * Strips HTML markup cleanly into plain readable prose for previews and quotes.
 */
export function stripHtmlToProse(html: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rsquo;/gi, '’')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '…')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts a crisp, inviting last-sentence preview from a manuscript's most recent
 * chapter or body so the writer immediately remembers where they left off.
 */
export function extractLastSentencePreview(
  doc: WritingDocument | null,
  maxChars = 165
): string {
  if (!doc) return '';
  const storySections = (doc.sections || []).filter(
    (s) => s.kind === 'chapter' || s.kind === 'scene'
  );
  const rawHtml =
    storySections.length > 0
      ? storySections[storySections.length - 1]?.contentHtml || doc.contentHtml || ''
      : doc.contentHtml || '';

  const plain = stripHtmlToProse(rawHtml);
  if (!plain) {
    return (doc.synopsis || '').trim().slice(0, maxChars);
  }

  // Split into sentence-like segments while respecting ellipses and quotes
  const segments = plain
    .split(/(?<=[.!?]["”’']?)\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  let chosen = segments.length > 0 ? segments[segments.length - 1] : plain;
  if (chosen.length < 36 && segments.length > 1) {
    chosen = `${segments[segments.length - 2]} ${chosen}`;
  }

  if (chosen.length <= maxChars) return chosen;
  const sliced = chosen.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

/**
 * Builds the canonical clean share URL for an October book or restricted beta link.
 */
export function buildBookShareUrl(doc: WritingDocument, origin: string): string {
  const safeOrigin = (origin || '').replace(/\/+$/, '');
  const slugOrId = doc.slug || doc.id;
  const base = `${safeOrigin}/book/${encodeURIComponent(slugOrId)}`;
  if (doc.publication?.visibility === 'restricted-link' && doc.publication.restrictedCode) {
    return `${base}?code=${encodeURIComponent(doc.publication.restrictedCode)}`;
  }
  return base;
}

/**
 * Formats an encouraging reader highlight notification for the author's inbox.
 */
export function buildHighlightNotificationTitle(
  readerName: string,
  bookTitle: string,
  chapterOrPageLabel?: string
): string {
  const who = (readerName || 'A reader').trim().slice(0, 40) || 'A reader';
  const title = (bookTitle || 'your story').trim().slice(0, 60) || 'your story';
  if (chapterOrPageLabel && chapterOrPageLabel.trim()) {
    return `${who} highlighted your line in ${chapterOrPageLabel.trim()} of “${title}”`;
  }
  return `${who} highlighted your line in “${title}”`;
}
