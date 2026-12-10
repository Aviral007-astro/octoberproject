import test from 'node:test';
import assert from 'node:assert/strict';
import { setActiveStorageScope } from './localFirstStore';
import {
  classifyDocumentMutation,
  loadLocalAnalytics,
  recordConfirmedBookPublication,
  recordConfirmedManuscriptSave,
  recordEditingActivity,
  recordFeedbackReceived,
  recordImportActivity,
  recordMeaningfulWritingActivity,
  recordOriginalWritingActivity,
  recordReadingActivity,
} from './analyticsService';

function makeMockLocalStorage() {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(idx: number) {
      return Array.from(store.keys())[idx] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

test('analytics records genuine writing, confirmed saves, confirmed publication, cross-user feedback, and true calendar-day retention', async () => {
  const originalLs = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = makeMockLocalStorage();
  setActiveStorageScope(null);

  try {
    const day0 = Date.UTC(2026, 9, 1, 10, 0, 0);

    // 1. Opening the app without writing does NOT fire first_writing_session
    const initial = loadLocalAnalytics(day0);
    assert.equal(initial.events.first_writing_session, undefined);
    assert.equal(initial.writingSessionDates.length, 0);

    // 2. Typing only 8 words does NOT fire first_writing_session (threshold is 15 words)
    const tooSmall = await recordMeaningfulWritingActivity({
      addedWords: 8,
      uid: null,
      nowMs: day0,
    });
    assert.deepEqual(tooSmall, []);
    assert.equal(loadLocalAnalytics(day0).events.first_writing_session, undefined);

    // 3. Adding 10 more words (18 total on Day 0) fires first_writing_session ONCE
    const day0Events = await recordOriginalWritingActivity({
      addedWords: 10,
      uid: null,
      nowMs: day0 + 60_000,
    });
    assert.deepEqual(day0Events, ['first_writing_session']);

    // Adding more words on the SAME day does NOT fire second_writing_session
    const sameDayMore = await recordOriginalWritingActivity({
      addedWords: 40,
      uid: null,
      nowMs: day0 + 120_000,
    });
    assert.deepEqual(sameDayMore, []);

    // 4. Blank, unconfirmed, or imported saves do NOT fire first_saved_manuscript
    assert.equal(
      await recordConfirmedManuscriptSave({ persisted: false, wordCount: 50, uid: null, nowMs: day0 }),
      false
    );
    assert.equal(
      await recordConfirmedManuscriptSave({ persisted: true, wordCount: 4, uid: null, nowMs: day0 }),
      false
    );
    assert.equal(
      await recordConfirmedManuscriptSave({
        persisted: true,
        wordCount: 500,
        isImported: true,
        uid: null,
        nowMs: day0,
      }),
      false
    );
    assert.equal(
      await recordConfirmedManuscriptSave({
        persisted: true,
        wordCount: 25,
        isImported: false,
        uid: null,
        nowMs: day0,
      }),
      true
    );

    // 5. Failed publish does NOT fire first_published_book; confirmed publish DOES; subsequent edition fires edition_published
    assert.equal(
      await recordConfirmedBookPublication({ publishedOk: false, uid: null, nowMs: day0 }),
      false
    );
    assert.equal(
      await recordConfirmedBookPublication({ publishedOk: true, uid: null, nowMs: day0 }),
      true
    );
    assert.equal(
      await recordConfirmedBookPublication({
        publishedOk: true,
        isNewEdition: true,
        editionNumber: 2,
        uid: null,
        nowMs: day0 + 5000,
      }),
      true
    );
    const afterPub = loadLocalAnalytics(day0 + 5000);
    assert.equal(afterPub.counts.first_published_book, 1);
    assert.equal(afterPub.counts.edition_published, 1);

    // 6. Self-feedback does NOT fire feedback_received; feedback from ANOTHER writer DOES
    assert.equal(
      await recordFeedbackReceived({
        actorId: 'uid-alice',
        recipientUid: 'uid-alice',
        kind: 'critique',
        uid: null,
        nowMs: day0,
      }),
      false
    );
    assert.equal(
      await recordFeedbackReceived({
        actorId: 'uid-bob',
        recipientUid: 'uid-alice',
        kind: 'critique',
        uid: null,
        nowMs: day0,
      }),
      true
    );

    // 7. Distinct later calendar day (+1 day) fires second_writing_session
    const day1 = day0 + 86_400_000;
    const day1Events = await recordOriginalWritingActivity({
      addedWords: 20,
      uid: null,
      nowMs: day1,
    });
    assert.deepEqual(day1Events, ['second_writing_session']);

    // 8. +7 calendar days fires return_7d
    const day7 = day0 + 7 * 86_400_000;
    const day7Events = await recordOriginalWritingActivity({
      addedWords: 18,
      uid: null,
      nowMs: day7,
    });
    assert.deepEqual(day7Events, ['return_7d']);

    // 9. +30 calendar days fires return_30d
    const day30 = day0 + 30 * 86_400_000;
    const day30Events = await recordOriginalWritingActivity({
      addedWords: 18,
      uid: null,
      nowMs: day30,
    });
    assert.deepEqual(day30Events, ['return_30d']);
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = originalLs;
    setActiveStorageScope(null);
  }
});

test('separates original writing analytics from import, editing, and reading analytics', async () => {
  const originalLs = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = makeMockLocalStorage();
  setActiveStorageScope('analytics-separation-test');

  try {
    const day0 = Date.UTC(2026, 9, 10, 12, 0, 0);

    // Classification checks
    assert.equal(
      classifyDocumentMutation({ prevWordCount: 100, nextWordCount: 130, source: 'typed-writing' }),
      'original-writing'
    );
    assert.equal(
      classifyDocumentMutation({ prevWordCount: 0, nextWordCount: 4500, source: 'import' }),
      'import'
    );
    assert.equal(
      classifyDocumentMutation({ prevWordCount: 100, nextWordCount: 400, source: 'restore-version' }),
      'edit'
    );
    assert.equal(
      classifyDocumentMutation({ prevWordCount: 100, nextWordCount: 92, source: 'typed-writing' }),
      'edit'
    );
    assert.equal(
      classifyDocumentMutation({ prevWordCount: 100, nextWordCount: 100, source: 'typed-writing', contentChanged: true }),
      'edit'
    );
    assert.equal(
      classifyDocumentMutation({ prevWordCount: 100, nextWordCount: 100, source: 'reading' }),
      'none'
    );

    // Import 50,000 words -> MUST emit writing_imported ONLY, NEVER writing sessions or retention
    assert.equal(
      await recordImportActivity({ fileCount: 2, totalWords: 50_000, uid: null, nowMs: day0 }),
      true
    );
    // Editing (restore-version, deletion, accepted suggestion) -> emits manuscript_edited ONLY
    assert.equal(
      await recordEditingActivity({ editKind: 'restore-version', deltaWords: 800, uid: null, nowMs: day0 + 1000 }),
      true
    );
    assert.equal(
      await recordEditingActivity({ editKind: 'deletion', deltaWords: -45, uid: null, nowMs: day0 + 2000 }),
      true
    );
    // Reading (flipbook, public reader, restricted invite) -> emits reading_session ONLY
    assert.equal(
      await recordReadingActivity({ surface: 'flipbook', wordCount: 4000, uid: null, nowMs: day0 + 3000 }),
      true
    );
    assert.equal(
      await recordReadingActivity({ surface: 'public-reader', wordCount: 4000, uid: null, nowMs: day0 + 4000 }),
      true
    );

    const rec = loadLocalAnalytics(day0 + 5000);
    assert.equal(rec.events.first_writing_session, undefined);
    assert.equal(rec.events.second_writing_session, undefined);
    assert.equal(rec.events.first_saved_manuscript, undefined);
    assert.equal(rec.writingSessionDates.length, 0);
    assert.equal(rec.counts.writing_imported, 1);
    assert.equal(rec.counts.manuscript_edited, 2);
    assert.equal(rec.counts.reading_session, 2);
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = originalLs;
    setActiveStorageScope(null);
  }
});
