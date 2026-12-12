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

export interface InitialLandingInput {
  hasPublicRoute: boolean;
  hasSprintInvite: boolean;
  search: string;
  hasVisitedBefore: boolean;
  documents: Pick<WritingDocument, 'id' | 'isDemoSample' | 'updatedAt'>[];
}

export interface InitialLandingDecision {
  initialTab: 'notebook' | 'island';
  initialEditorDocId: string | null;
}

/**
 * Resolves where a visitor lands when opening October:
 * - Sprint invite links drop straight into October Island.
 * - First-time visitors land straight on one open, editable page (zero onboarding wall).
 * - Returning visitors (or `?view=desk`) land calmly on their Desk.
 */
export function resolveInitialLandingView(input: InitialLandingInput): InitialLandingDecision {
  if (input.hasSprintInvite) {
    return { initialTab: 'island', initialEditorDocId: null };
  }
  if (input.hasPublicRoute) {
    return { initialTab: 'notebook', initialEditorDocId: null };
  }

  const params = new URLSearchParams(input.search || '');
  const explicitView = params.get('view');
  if (explicitView === 'desk') {
    return { initialTab: 'notebook', initialEditorDocId: null };
  }

  if (!input.hasVisitedBefore || explicitView === 'page') {
    const ownedDocs = input.documents
      .filter((d) => !d.isDemoSample)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (ownedDocs.length > 0) {
      return { initialTab: 'notebook', initialEditorDocId: ownedDocs[0].id };
    }
    const starterDocs = [...input.documents].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (starterDocs.length > 0) {
      return { initialTab: 'notebook', initialEditorDocId: starterDocs[0].id };
    }
  }

  return { initialTab: 'notebook', initialEditorDocId: null };
}

/**
 * Side-quest tools (Indie-Web CSS Studio, Stickers, Moodboard) stay hidden
 * unless explicitly toggled on under Settings -> Optional Studio Extras.
 */
export function isExtrasEnabled(profile?: { extrasEnabled?: boolean } | null): boolean {
  return Boolean(profile?.extrasEnabled);
}

