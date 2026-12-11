import type { AppTheme, StoryCard, WritingDocument } from '../types';

export type IslandAtmosphere = 'day' | 'dusk';

export const ISLAND_BRIDGE_CHANNEL = 'october-island-bridge-v1' as const;

export interface IslandPublishedBookSummary {
  id: string;
  title: string;
  authorName: string;
  mood: string;
  wordCount: number;
  synopsis: string;
  coverUrl?: string;
}

export interface IslandWritingProgress {
  todayWords: number;
  dailyWordGoal: number;
  goalMet: boolean;
  progressPercent: number;
  streakDays: number;
  totalWords: number;
}

export interface IslandSyncPayload {
  theme: AppTheme;
  atmosphere: IslandAtmosphere;
  profile: {
    displayName: string;
    handle: string;
    avatarColor: string;
  };
  writingProgress: IslandWritingProgress;
  publishedBooks: IslandPublishedBookSummary[];
  featuredBooks: IslandPublishedBookSummary[];
}

export type ParentToIslandMessage =
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-studio';
      type: 'october:sync-state';
      payload: IslandSyncPayload;
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-studio';
      type: 'october:place-story-cottage';
      payload: {
        book: IslandPublishedBookSummary;
      };
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-studio';
      type: 'october:focus-landmark';
      payload: {
        landmarkId: string;
      };
    };

export type IslandToParentMessage =
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-island';
      type: 'october:island-ready';
      payload: { atmosphere: IslandAtmosphere; onlineCount: number };
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-island';
      type: 'october:atmosphere-changed';
      payload: { atmosphere: IslandAtmosphere };
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-island';
      type: 'october:open-library';
      payload: { source: 'grand-library' | 'bookshop' | 'island'; bookId?: string };
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-island';
      type: 'october:open-book';
      payload: { bookId: string; title?: string };
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-island';
      type: 'october:start-sprint';
      payload: {
        location: 'bonfire' | 'cider-mill';
        locationName: string;
        onlineCount: number;
        durationMinutes: number;
      };
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-island';
      type: 'october:online-count';
      payload: { onlineCount: number };
    };

const LEGACY_LIGHT_THEMES = new Set(['autumn-folio', 'paper', 'sepia', 'nordic']);
const LEGACY_DARK_THEMES = new Set([
  'hearth-dusk',
  'obsidian',
  'espresso',
  'velvet',
  'matcha',
  'twilight',
]);

/**
 * Gracefully migrates any legacy 8-theme persisted value into October's
 * 2 signature palettes: 'autumn-folio' (Light) and 'hearth-dusk' (Dark).
 */
export function normalizeAppTheme(raw?: unknown, fallback: AppTheme = 'autumn-folio'): AppTheme {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (LEGACY_LIGHT_THEMES.has(trimmed)) return 'autumn-folio';
  if (LEGACY_DARK_THEMES.has(trimmed)) return 'hearth-dusk';
  return fallback;
}

export function isLightTheme(theme: AppTheme): boolean {
  return normalizeAppTheme(theme) === 'autumn-folio';
}

export function themeToIslandAtmosphere(theme: AppTheme): IslandAtmosphere {
  return isLightTheme(theme) ? 'day' : 'dusk';
}

export function islandAtmosphereToTheme(atmosphere: IslandAtmosphere): AppTheme {
  return atmosphere === 'dusk' ? 'hearth-dusk' : 'autumn-folio';
}

export function isSameOriginEvent(eventOrigin: string, expectedOrigin: string): boolean {
  return Boolean(eventOrigin && expectedOrigin && eventOrigin === expectedOrigin);
}

export function parseIslandToParentMessage(raw: unknown): IslandToParentMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.channel !== ISLAND_BRIDGE_CHANNEL || obj.source !== 'october-island') {
    return null;
  }
  const type = obj.type;
  const payload = (obj.payload && typeof obj.payload === 'object'
    ? obj.payload
    : {}) as Record<string, unknown>;

  if (type === 'october:island-ready') {
    const atmosphere: IslandAtmosphere = payload.atmosphere === 'dusk' ? 'dusk' : 'day';
    const onlineCount =
      typeof payload.onlineCount === 'number' && Number.isFinite(payload.onlineCount)
        ? Math.max(1, Math.min(999, Math.round(payload.onlineCount)))
        : 1;
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { atmosphere, onlineCount },
    };
  }

  if (type === 'october:atmosphere-changed') {
    const atmosphere: IslandAtmosphere = payload.atmosphere === 'dusk' ? 'dusk' : 'day';
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { atmosphere },
    };
  }

  if (type === 'october:open-library') {
    const src =
      payload.source === 'grand-library' || payload.source === 'bookshop'
        ? payload.source
        : 'island';
    const bookId =
      typeof payload.bookId === 'string' && payload.bookId.trim().length > 0
        ? payload.bookId.trim().slice(0, 120)
        : undefined;
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { source: src, ...(bookId ? { bookId } : {}) },
    };
  }

  if (type === 'october:open-book') {
    if (typeof payload.bookId !== 'string' || !payload.bookId.trim()) return null;
    const title =
      typeof payload.title === 'string' && payload.title.trim()
        ? payload.title.trim().slice(0, 160)
        : undefined;
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { bookId: payload.bookId.trim().slice(0, 120), ...(title ? { title } : {}) },
    };
  }

  if (type === 'october:start-sprint') {
    const location = payload.location === 'cider-mill' ? 'cider-mill' : 'bonfire';
    const locationName =
      typeof payload.locationName === 'string' && payload.locationName.trim()
        ? payload.locationName.trim().slice(0, 80)
        : location === 'cider-mill'
          ? 'Cider Mill & Pumpkin Bakery'
          : 'October Bonfire Ring';
    const onlineCount =
      typeof payload.onlineCount === 'number' && Number.isFinite(payload.onlineCount)
        ? Math.max(1, Math.min(999, Math.round(payload.onlineCount)))
        : 1;
    const durationMinutes =
      typeof payload.durationMinutes === 'number' && Number.isFinite(payload.durationMinutes)
        ? Math.max(5, Math.min(90, Math.round(payload.durationMinutes)))
        : 25;
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { location, locationName, onlineCount, durationMinutes },
    };
  }

  if (type === 'october:online-count') {
    const onlineCount =
      typeof payload.onlineCount === 'number' && Number.isFinite(payload.onlineCount)
        ? Math.max(1, Math.min(999, Math.round(payload.onlineCount)))
        : 1;
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { onlineCount },
    };
  }

  return null;
}

export function buildSyncStateMessage(payload: IslandSyncPayload): ParentToIslandMessage {
  return {
    channel: ISLAND_BRIDGE_CHANNEL,
    source: 'october-studio',
    type: 'october:sync-state',
    payload,
  };
}

export function buildPlaceStoryCottageMessage(
  book: IslandPublishedBookSummary
): ParentToIslandMessage {
  return {
    channel: ISLAND_BRIDGE_CHANNEL,
    source: 'october-studio',
    type: 'october:place-story-cottage',
    payload: { book },
  };
}

export function summarizeBookForIsland(doc: WritingDocument): IslandPublishedBookSummary {
  return {
    id: doc.id,
    title: doc.title || 'Untitled Story',
    authorName: doc.ownerName || 'October Writer',
    mood: doc.mood || 'novel',
    wordCount: Math.max(0, Math.round(doc.wordCount || 0)),
    synopsis: (doc.synopsis || '').slice(0, 180),
    coverUrl: doc.coverUrl,
  };
}

/**
 * Computes today's writing progress, streak days, and daily lantern status
 * from the writer's notebook documents.
 */
export function computeWritingProgress(
  documents: WritingDocument[],
  dailyWordGoal = 500,
  nowMs = Date.now()
): IslandWritingProgress {
  const safeGoal = Math.max(100, Math.min(20000, Math.round(dailyWordGoal || 500)));
  const dayStart = new Date(nowMs);
  dayStart.setHours(0, 0, 0, 0);
  const startOfTodayMs = dayStart.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  let totalWords = 0;
  let todayWords = 0;
  const activeDayBuckets = new Set<number>();

  for (const d of documents) {
    const wc = Math.max(0, Math.round(d.wordCount || 0));
    totalWords += wc;
    const updatedAt = typeof d.updatedAt === 'number' ? d.updatedAt : 0;
    if (updatedAt >= startOfTodayMs) {
      todayWords += wc;
    }
    if (updatedAt > 0 && wc > 0) {
      const bucket = new Date(updatedAt);
      bucket.setHours(0, 0, 0, 0);
      activeDayBuckets.add(bucket.getTime());
    }
  }

  let streakDays = 0;
  let cursor = startOfTodayMs;
  if (!activeDayBuckets.has(cursor) && activeDayBuckets.has(cursor - dayMs)) {
    cursor -= dayMs;
  }
  while (activeDayBuckets.has(cursor) && streakDays < 365) {
    streakDays += 1;
    cursor -= dayMs;
  }

  const progressPercent = Math.min(100, Math.round((todayWords / safeGoal) * 100));
  return {
    todayWords,
    dailyWordGoal: safeGoal,
    goalMet: todayWords >= safeGoal,
    progressPercent,
    streakDays,
    totalWords,
  };
}

/**
 * Extracts an active `@query` mention token right before the cursor for
 * inline @character / @location quick-peek autocomplete.
 */
export function extractMentionQuery(textBeforeCaret: string): { query: string; startIndex: number } | null {
  if (!textBeforeCaret) return null;
  const match = /(?:^|[\s(\["'])@([A-Za-z0-9' -]{0,28})$/.exec(textBeforeCaret);
  if (!match) return null;
  const query = match[1];
  const atOffset = textBeforeCaret.lastIndexOf('@' + query);
  if (atOffset < 0) return null;
  return { query, startIndex: atOffset };
}

/**
 * Filters Story Bible cards for `@mention` autocomplete, prioritizing
 * character and location entries whose title matches the query.
 */
export function filterMentionCards(cards: StoryCard[], query: string, limit = 6): StoryCard[] {
  const q = query.trim().toLowerCase();
  const scored = cards
    .map((card) => {
      const title = (card.title || '').toLowerCase();
      const subtitle = (card.subtitle || '').toLowerCase();
      const kind = (card.wikiCategory || card.cardType || '').toLowerCase();
      const isPrimaryKind = kind === 'character' || kind === 'location' || kind === 'scene';
      const aliasHit = (card.aliases || []).some((a) => a.toLowerCase().includes(q));
      if (!q) {
        return { card, score: isPrimaryKind ? 2 : 1 };
      }
      if (title.startsWith(q)) return { card, score: isPrimaryKind ? 10 : 8 };
      if (title.includes(q)) return { card, score: isPrimaryKind ? 6 : 5 };
      if (aliasHit || subtitle.includes(q) || (card.traits || []).some((t) => t.toLowerCase().includes(q))) {
        return { card, score: 3 };
      }
      return { card, score: 0 };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.card.title.localeCompare(b.card.title));

  return scored.slice(0, limit).map((e) => e.card);
}
