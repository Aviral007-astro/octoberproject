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

export interface IslandSprintParticipant {
  id: string;
  name: string;
  color: string;
  seatIndex: number;
}

export type IslandSprintLocation = 'bonfire' | 'cider-mill' | 'library';

export interface IslandSharedSprintState {
  id: string;
  location: IslandSprintLocation;
  locationName: string;
  startedAtMs: number;
  endsAtMs: number;
  durationMinutes: number;
  participants: IslandSprintParticipant[];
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
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-studio';
      type: 'october:set-paused';
      payload: {
        paused: boolean;
      };
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-studio';
      type: 'october:ping';
      payload: Record<string, never>;
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-studio';
      type: 'october:sprint-action';
      payload: {
        action: 'join' | 'leave';
        location?: IslandSprintLocation;
        durationMinutes?: number;
        displayName?: string;
        avatarColor?: string;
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
      type: 'october:island-error';
      payload: { message: string };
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
        location: IslandSprintLocation;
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
    }
  | {
      channel: typeof ISLAND_BRIDGE_CHANNEL;
      source: 'october-island';
      type: 'october:sprint-state';
      payload: {
        sprint: IslandSharedSprintState | null;
        onlineCount: number;
        selfId?: string | null;
      };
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

  if (type === 'october:island-error') {
    const message =
      typeof payload.message === 'string' && payload.message.trim().length > 0
        ? payload.message.trim().slice(0, 240)
        : 'October Island encountered a graphics error.';
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { message },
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
    const location: IslandSprintLocation =
      payload.location === 'cider-mill'
        ? 'cider-mill'
        : payload.location === 'library'
          ? 'library'
          : 'bonfire';
    const locationName =
      typeof payload.locationName === 'string' && payload.locationName.trim()
        ? payload.locationName.trim().slice(0, 80)
        : location === 'cider-mill'
          ? 'Cider Mill & Pumpkin Bakery'
          : location === 'library'
            ? 'Grand October Library'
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

  if (type === 'october:sprint-state') {
    const onlineCount =
      typeof payload.onlineCount === 'number' && Number.isFinite(payload.onlineCount)
        ? Math.max(1, Math.min(999, Math.round(payload.onlineCount)))
        : 1;
    const rawSprint = payload.sprint;
    let sprint: IslandSharedSprintState | null = null;
    if (rawSprint && typeof rawSprint === 'object') {
      const sp = rawSprint as Record<string, unknown>;
      const loc: IslandSprintLocation =
        sp.location === 'cider-mill'
          ? 'cider-mill'
          : sp.location === 'library'
            ? 'library'
            : 'bonfire';
      const participants: IslandSprintParticipant[] = Array.isArray(sp.participants)
        ? sp.participants
            .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
            .map((p, idx) => ({
              id: typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 64) : `writer-${idx}`,
              name:
                typeof p.name === 'string' && p.name.trim()
                  ? p.name.trim().slice(0, 24)
                  : 'October Writer',
              color:
                typeof p.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(p.color.trim())
                  ? p.color.trim()
                  : '#C25224',
              seatIndex:
                typeof p.seatIndex === 'number' && Number.isFinite(p.seatIndex)
                  ? Math.max(0, Math.trunc(p.seatIndex))
                  : idx,
            }))
        : [];
      const startedAtMs =
        typeof sp.startedAtMs === 'number' && Number.isFinite(sp.startedAtMs)
          ? sp.startedAtMs
          : Date.now();
      const durationMinutes =
        typeof sp.durationMinutes === 'number' && Number.isFinite(sp.durationMinutes)
          ? Math.max(5, Math.min(90, Math.round(sp.durationMinutes)))
          : 25;
      const endsAtMs =
        typeof sp.endsAtMs === 'number' && Number.isFinite(sp.endsAtMs)
          ? sp.endsAtMs
          : startedAtMs + durationMinutes * 60_000;
      sprint = {
        id: typeof sp.id === 'string' && sp.id.trim() ? sp.id.trim().slice(0, 64) : 'sprint-live',
        location: loc,
        locationName:
          typeof sp.locationName === 'string' && sp.locationName.trim()
            ? sp.locationName.trim().slice(0, 80)
            : loc === 'cider-mill'
              ? 'Cider Mill & Pumpkin Bakery'
              : loc === 'library'
                ? 'Grand October Library'
                : 'October Bonfire Ring',
        startedAtMs,
        endsAtMs,
        durationMinutes,
        participants,
      };
    }
    const selfId =
      typeof payload.selfId === 'string' && payload.selfId.trim()
        ? payload.selfId.trim().slice(0, 64)
        : null;
    return {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type,
      payload: { sprint, onlineCount, selfId },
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

export function buildSetPausedMessage(paused: boolean): ParentToIslandMessage {
  return {
    channel: ISLAND_BRIDGE_CHANNEL,
    source: 'october-studio',
    type: 'october:set-paused',
    payload: { paused: Boolean(paused) },
  };
}

export function buildPingMessage(): ParentToIslandMessage {
  return {
    channel: ISLAND_BRIDGE_CHANNEL,
    source: 'october-studio',
    type: 'october:ping',
    payload: {},
  };
}

export function buildSprintActionMessage(params: {
  action: 'join' | 'leave';
  location?: IslandSprintLocation;
  durationMinutes?: number;
  displayName?: string;
  avatarColor?: string;
}): ParentToIslandMessage {
  return {
    channel: ISLAND_BRIDGE_CHANNEL,
    source: 'october-studio',
    type: 'october:sprint-action',
    payload: {
      action: params.action,
      ...(params.location ? { location: params.location } : {}),
      ...(typeof params.durationMinutes === 'number'
        ? { durationMinutes: Math.max(5, Math.min(90, Math.round(params.durationMinutes))) }
        : {}),
      ...(params.displayName ? { displayName: params.displayName.slice(0, 24) } : {}),
      ...(params.avatarColor ? { avatarColor: params.avatarColor.slice(0, 24) } : {}),
    },
  };
}

/**
 * Places a writer's avatar evenly along a cozy ring around a sprint landmark
 * (Bonfire Ring or Cider Mill), facing inward toward the center fire.
 */
export function computeBonfireSeatPosition(
  centerX: number,
  centerZ: number,
  seatIndex: number,
  totalSeats = 8,
  radius = 3.8
): { x: number; z: number; yaw: number } {
  const safeTotal = Math.max(1, Math.min(24, Math.round(totalSeats)));
  const safeIndex = ((Math.trunc(seatIndex) % safeTotal) + safeTotal) % safeTotal;
  const safeRadius = Math.max(1.5, Math.min(12, radius));
  const angle = (safeIndex / safeTotal) * Math.PI * 2 + 0.35;
  const x = Math.round((centerX + Math.sin(angle) * safeRadius) * 1000) / 1000;
  const z = Math.round((centerZ + Math.cos(angle) * safeRadius) * 1000) / 1000;
  const yaw = Math.round(Math.atan2(centerX - x, centerZ - z) * 1000) / 1000;
  return { x, z, yaw };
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
