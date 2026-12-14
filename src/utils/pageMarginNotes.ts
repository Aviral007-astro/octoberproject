export interface PageMarginNote {
  id: string;
  text: string;
  createdAt: number;
}

interface PageMarginNotesEnvelope {
  __octPageMarginNotes: 1;
  pages: Record<string, PageMarginNote[]>;
}

const MAX_SERIALIZED_LENGTH = 28500;

/**
 * Parses `docItem.marginNotes` into a per-page map keyed by `sectionId`.
 * Backward-compatible: plain legacy strings are preserved on `fallbackPageId`.
 */
export function parsePageMarginNotes(
  raw: string | undefined | null,
  fallbackPageId: string
): Record<string, PageMarginNote[]> {
  if (!raw || !raw.trim()) return {};
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<PageMarginNotesEnvelope>;
      if (
        parsed &&
        parsed.__octPageMarginNotes === 1 &&
        parsed.pages &&
        typeof parsed.pages === 'object'
      ) {
        const clean: Record<string, PageMarginNote[]> = {};
        for (const [pageId, list] of Object.entries(parsed.pages)) {
          if (!Array.isArray(list)) continue;
          const valid = list
            .filter(
              (item): item is PageMarginNote =>
                Boolean(item) &&
                typeof item.id === 'string' &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0
            )
            .map((item) => ({
              id: item.id,
              text: item.text,
              createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
            }));
          if (valid.length > 0) {
            clean[pageId] = valid;
          }
        }
        return clean;
      }
    } catch {
      // Fall through to plain text fallback
    }
  }

  return {
    [fallbackPageId]: [
      {
        id: 'legacy-margin-note',
        text: raw,
        createdAt: 0,
      },
    ],
  };
}

/**
 * Serializes per-page margin notes back into a compact string that fits
 * comfortably within Firestore's 30,000-character `marginNotes` rule.
 */
export function serializePageMarginNotes(
  pages: Record<string, PageMarginNote[]>
): string {
  const cleaned: Record<string, PageMarginNote[]> = {};
  let hasAny = false;
  for (const [pageId, list] of Object.entries(pages)) {
    const valid = list.filter((n) => n.text.trim().length > 0);
    if (valid.length > 0) {
      cleaned[pageId] = valid;
      hasAny = true;
    }
  }
  if (!hasAny) return '';
  const envelope: PageMarginNotesEnvelope = {
    __octPageMarginNotes: 1,
    pages: cleaned,
  };
  const serialized = JSON.stringify(envelope);
  if (serialized.length <= MAX_SERIALIZED_LENGTH) {
    return serialized;
  }
  // Gracefully trim oldest note text if approaching limit
  const trimmedPages: Record<string, PageMarginNote[]> = {};
  for (const [pageId, list] of Object.entries(cleaned)) {
    trimmedPages[pageId] = list.map((n) => ({
      ...n,
      text: n.text.slice(0, 600),
    }));
  }
  return JSON.stringify({
    __octPageMarginNotes: 1,
    pages: trimmedPages,
  }).slice(0, MAX_SERIALIZED_LENGTH);
}

export function getNotesForPage(
  raw: string | undefined | null,
  pageId: string,
  fallbackPageId: string
): PageMarginNote[] {
  const map = parsePageMarginNotes(raw, fallbackPageId);
  return map[pageId] || [];
}

export function addNoteToPage(
  raw: string | undefined | null,
  pageId: string,
  fallbackPageId: string,
  text: string
): string {
  const cleanText = text.trim();
  if (!cleanText) return raw || '';
  const map = parsePageMarginNotes(raw, fallbackPageId);
  const existing = map[pageId] || [];
  const next: PageMarginNote = {
    id: `mn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: cleanText,
    createdAt: Date.now(),
  };
  map[pageId] = [...existing, next];
  return serializePageMarginNotes(map);
}

export function updateNoteOnPage(
  raw: string | undefined | null,
  pageId: string,
  fallbackPageId: string,
  noteId: string,
  text: string
): string {
  const map = parsePageMarginNotes(raw, fallbackPageId);
  const existing = map[pageId] || [];
  const cleanText = text.trim();
  if (!cleanText) {
    map[pageId] = existing.filter((n) => n.id !== noteId);
  } else {
    map[pageId] = existing.map((n) => (n.id === noteId ? { ...n, text: cleanText } : n));
  }
  return serializePageMarginNotes(map);
}

export function deleteNoteFromPage(
  raw: string | undefined | null,
  pageId: string,
  fallbackPageId: string,
  noteId: string
): string {
  const map = parsePageMarginNotes(raw, fallbackPageId);
  const existing = map[pageId] || [];
  map[pageId] = existing.filter((n) => n.id !== noteId);
  return serializePageMarginNotes(map);
}
