import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { db as defaultDb } from '../firebase';
import { makeId, readScopedJson, writeScopedJson } from './localFirstStore';

let db: Firestore = defaultDb;

export function setAnalyticsDbForTesting(customDb: Firestore | null): void {
  db = customDb || defaultDb;
}

export type ProductEventName =
  | 'first_writing_session'
  | 'first_saved_manuscript'
  | 'writing_imported'
  | 'manuscript_edited'
  | 'reading_session'
  | 'first_published_book'
  | 'edition_published'
  | 'book_link_shared'
  | 'feedback_received'
  | 'second_writing_session'
  | 'return_7d'
  | 'return_30d';

export type DocumentMutationSource =
  | 'typed-writing'
  | 'import'
  | 'restore-version'
  | 'suggestion-accepted'
  | 'metadata-only'
  | 'reading';

export type ClassifiedActivityKind = 'original-writing' | 'import' | 'edit' | 'none';

export interface ProductAnalyticsRecord {
  firstSeenAt: number;
  firstWritingAt: number | null;
  writingSessionDates: string[];
  sessionWordsByDate: Record<string, number>;
  events: Record<string, number>;
  counts: Record<string, number>;
}

const STORAGE_KEY = 'product_analytics_v2';
export const MIN_WORDS_FOR_WRITING_SESSION = 15;
export const MIN_WORDS_FOR_SAVED_MANUSCRIPT = 10;

function dateKeyFromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Pure classification helper separating genuine new writing from file imports,
 * editing/revisions (deletions, restores, accepted suggestions), and non-prose changes.
 */
export function classifyDocumentMutation(params: {
  prevWordCount: number;
  nextWordCount: number;
  source: DocumentMutationSource;
  contentChanged?: boolean;
}): ClassifiedActivityKind {
  if (params.source === 'import') return 'import';
  if (params.source === 'reading' || params.source === 'metadata-only') return 'none';
  if (params.source === 'restore-version' || params.source === 'suggestion-accepted') {
    return 'edit';
  }
  const delta = Math.floor(params.nextWordCount) - Math.floor(params.prevWordCount);
  if (delta > 0) return 'original-writing';
  if (delta < 0 || params.contentChanged) return 'edit';
  return 'none';
}

export function loadLocalAnalytics(nowMs: number = Date.now()): ProductAnalyticsRecord {
  const raw = readScopedJson<Partial<ProductAnalyticsRecord>>(STORAGE_KEY, {});
  return {
    firstSeenAt: typeof raw.firstSeenAt === 'number' ? raw.firstSeenAt : nowMs,
    firstWritingAt: typeof raw.firstWritingAt === 'number' ? raw.firstWritingAt : null,
    writingSessionDates: Array.isArray(raw.writingSessionDates) ? raw.writingSessionDates : [],
    sessionWordsByDate:
      raw.sessionWordsByDate && typeof raw.sessionWordsByDate === 'object'
        ? raw.sessionWordsByDate
        : {},
    events: raw.events && typeof raw.events === 'object' ? raw.events : {},
    counts: raw.counts && typeof raw.counts === 'object' ? raw.counts : {},
  };
}

/**
 * Privacy-conscious product telemetry: records ONLY milestone event names and
 * non-content metadata (never manuscript text, titles, or personal data).
 */
export async function trackProductEvent(
  eventName: ProductEventName,
  uid?: string | null,
  meta?: Record<string, string | number | boolean>,
  nowMs: number = Date.now()
): Promise<boolean> {
  const rec = loadLocalAnalytics(nowMs);
  const onceOnly: ProductEventName[] = [
    'first_writing_session',
    'first_saved_manuscript',
    'first_published_book',
    'second_writing_session',
    'return_7d',
    'return_30d',
  ];

  if (onceOnly.includes(eventName) && rec.events[eventName]) {
    return false;
  }

  rec.events[eventName] = nowMs;
  rec.counts[eventName] = (rec.counts[eventName] || 0) + 1;
  writeScopedJson(STORAGE_KEY, rec);

  if (uid && uid !== 'local-writer') {
    const eventId = makeId('evt');
    try {
      await setDoc(doc(db, 'analyticsEvents', eventId), {
        id: eventId,
        uid,
        eventName,
        meta: meta || {},
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal; never interrupts writing
    }
  }
  return true;
}

/**
 * Measures ORIGINAL writing activity ONLY (typed additions by the author).
 * Imports, version restores, edits/deletions, and reading sessions MUST use
 * their dedicated separate recorders so they never inflate writing retention.
 */
export async function recordOriginalWritingActivity(params: {
  addedWords: number;
  uid?: string | null;
  nowMs?: number;
}): Promise<ProductEventName[]> {
  const added = Math.floor(params.addedWords || 0);
  if (added <= 0) return [];
  const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const today = dateKeyFromMs(nowMs);
  const rec = loadLocalAnalytics(nowMs);

  const prevTodayWords = Number(rec.sessionWordsByDate[today] || 0);
  const nextTodayWords = prevTodayWords + added;
  rec.sessionWordsByDate[today] = nextTodayWords;

  // Keep only the last 60 date keys to keep local storage compact
  const dateKeys = Object.keys(rec.sessionWordsByDate).sort();
  if (dateKeys.length > 60) {
    dateKeys.slice(0, dateKeys.length - 60).forEach((k) => {
      delete rec.sessionWordsByDate[k];
    });
  }

  const emitted: ProductEventName[] = [];

  if (nextTodayWords >= MIN_WORDS_FOR_WRITING_SESSION) {
    if (!rec.writingSessionDates.includes(today)) {
      rec.writingSessionDates = [...rec.writingSessionDates, today].sort().slice(-60);
    }
    if (rec.firstWritingAt === null) {
      rec.firstWritingAt = nowMs;
    }
  }

  writeScopedJson(STORAGE_KEY, rec);

  if (rec.writingSessionDates.length >= 1) {
    const firedFirst = await trackProductEvent(
      'first_writing_session',
      params.uid,
      { wordsInSession: nextTodayWords },
      nowMs
    );
    if (firedFirst) emitted.push('first_writing_session');
  }

  if (rec.writingSessionDates.length >= 2) {
    const firedSecond = await trackProductEvent(
      'second_writing_session',
      params.uid,
      { sessionCount: rec.writingSessionDates.length },
      nowMs
    );
    if (firedSecond) emitted.push('second_writing_session');
  }

  if (rec.firstWritingAt !== null && nextTodayWords >= MIN_WORDS_FOR_WRITING_SESSION) {
    const firstDateMs = Date.parse(`${dateKeyFromMs(rec.firstWritingAt)}T00:00:00Z`);
    const todayDateMs = Date.parse(`${today}T00:00:00Z`);
    const daysSinceFirst = Math.floor((todayDateMs - firstDateMs) / 86_400_000);
    if (daysSinceFirst >= 7) {
      const fired7 = await trackProductEvent('return_7d', params.uid, { daysSinceFirst }, nowMs);
      if (fired7) emitted.push('return_7d');
    }
    if (daysSinceFirst >= 30) {
      const fired30 = await trackProductEvent('return_30d', params.uid, { daysSinceFirst }, nowMs);
      if (fired30) emitted.push('return_30d');
    }
  }

  return emitted;
}

/** Backwards-compatible alias for original writing activity. */
export const recordMeaningfulWritingActivity = recordOriginalWritingActivity;

/**
 * Records file imports separately (`writing_imported`). NEVER increments original
 * writing session dates, word-retention metrics, or `first_saved_manuscript`.
 */
export async function recordImportActivity(params: {
  fileCount: number;
  totalWords: number;
  uid?: string | null;
  nowMs?: number;
}): Promise<boolean> {
  if (params.fileCount <= 0) return false;
  return trackProductEvent(
    'writing_imported',
    params.uid,
    {
      fileCount: Math.floor(params.fileCount),
      totalWords: Math.max(0, Math.floor(params.totalWords || 0)),
    },
    params.nowMs
  );
}

/**
 * Records editing/revision activity (`manuscript_edited`) such as deletions,
 * version restores, and accepted suggestions. NEVER counts as a new original
 * writing session or retention day.
 */
export async function recordEditingActivity(params: {
  editKind: 'revision' | 'restore-version' | 'suggestion-accepted' | 'deletion';
  deltaWords?: number;
  uid?: string | null;
  nowMs?: number;
}): Promise<boolean> {
  return trackProductEvent(
    'manuscript_edited',
    params.uid,
    {
      editKind: params.editKind,
      deltaWords: Math.floor(params.deltaWords || 0),
    },
    params.nowMs
  );
}

/**
 * Records reading sessions (`reading_session`) separately from writing/editing.
 */
export async function recordReadingActivity(params: {
  surface: 'flipbook' | 'public-reader' | 'restricted-invite';
  wordCount?: number;
  uid?: string | null;
  nowMs?: number;
}): Promise<boolean> {
  return trackProductEvent(
    'reading_session',
    params.uid,
    {
      surface: params.surface,
      wordCount: Math.max(0, Math.floor(params.wordCount || 0)),
    },
    params.nowMs
  );
}

/**
 * Only records `first_saved_manuscript` AFTER persistent storage confirms the write
 * AND the manuscript has real originally-written content (>= 10 words, not imported).
 */
export async function recordConfirmedManuscriptSave(params: {
  persisted: boolean;
  wordCount: number;
  isImported?: boolean;
  uid?: string | null;
  nowMs?: number;
}): Promise<boolean> {
  if (!params.persisted || params.isImported) return false;
  if (Math.floor(params.wordCount || 0) < MIN_WORDS_FOR_SAVED_MANUSCRIPT) return false;
  return trackProductEvent(
    'first_saved_manuscript',
    params.uid,
    { wordCount: Math.floor(params.wordCount) },
    params.nowMs
  );
}

/**
 * Only records `first_published_book` / `edition_published` AFTER `publishBookToCloud`
 * confirms atomic publication succeeded.
 */
export async function recordConfirmedBookPublication(params: {
  publishedOk: boolean;
  isNewEdition?: boolean;
  editionNumber?: number;
  uid?: string | null;
  nowMs?: number;
}): Promise<boolean> {
  if (!params.publishedOk) return false;
  if (params.isNewEdition) {
    return trackProductEvent(
      'edition_published',
      params.uid,
      { confirmed: true, editionNumber: Math.max(1, Math.floor(params.editionNumber || 1)) },
      params.nowMs
    );
  }
  const firedFirst = await trackProductEvent(
    'first_published_book',
    params.uid,
    { confirmed: true },
    params.nowMs
  );
  if (!firedFirst) {
    return trackProductEvent(
      'edition_published',
      params.uid,
      { confirmed: true, editionNumber: Math.max(1, Math.floor(params.editionNumber || 1)) },
      params.nowMs
    );
  }
  return true;
}

/**
 * Only records `feedback_received` when real feedback arrives from ANOTHER writer
 * (never when the current user submits a critique for someone else or comments on
 * their own work!).
 */
export async function recordFeedbackReceived(params: {
  actorId?: string | null;
  recipientUid?: string | null;
  kind: 'critique' | 'highlight' | 'comment' | 'reply' | 'guestbook';
  uid?: string | null;
  nowMs?: number;
}): Promise<boolean> {
  if (!params.actorId || !params.recipientUid) return false;
  if (params.actorId === params.recipientUid) return false;
  return trackProductEvent('feedback_received', params.uid, { kind: params.kind }, params.nowMs);
}
