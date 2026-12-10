import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  MANUSCRIPT_CHUNK_SIZE,
  ManuscriptLimitError,
  buildChunkedPublicChapters,
  buildSanitizedPublicBookSnapshot,
  clampInviteExpiryDays,
  computeChaptersContentHash,
  computeContentHash,
  detectSyncConflict,
  generateSecureInviteCode,
  reassembleAndValidateChapters,
  reassembleAndValidateChunks,
  reassembleChunks,
  reassemblePublicChapters,
  splitContentIntoChunks,
} from './manuscriptSyncEngine';
import {
  dequeuePendingDocSync,
  enqueuePendingDocSync,
  getPendingDocSyncIds,
  readFromSpecificScope,
  readScopedJson,
  setActiveStorageScope,
  writeScopedJsonConfirmed,
} from '../services/localFirstStore';
import {
  markdownToHtml,
  parseAndValidateWorkspaceBackup,
  plainTextToHtml,
} from './importExportEngine';
import type { WritingDocument } from '../types';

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

function makeSampleDoc(overrides?: Partial<WritingDocument>): WritingDocument {
  const now = 1_760_000_000_000;
  return {
    id: 'doc-long-test',
    slug: 'long-manuscript-test',
    ownerId: 'uid-alice',
    ownerName: 'Alice',
    ownerHandle: 'alice_writer',
    title: 'The Saltwater Harbor',
    mood: 'novel',
    contentHtml: '<p>Chapter one begins by the pier.</p>',
    synopsis: 'A literary mystery by the lighthouse.',
    coverUrl: '',
    wordCount: 4200,
    wordGoal: 50000,
    isPublic: true,
    visibility: 'public-library',
    readingCircleEnabled: true,
    collaboratorIds: ['uid-bob'],
    tags: ['novel', 'mystery'],
    stickers: [],
    marginNotes: 'PRIVATE AUTHOR SECRET: Kill the harbor master in Act III.',
    betaInvites: [
      {
        id: 'inv-1',
        name: 'Secret Beta',
        role: 'beta-reader',
        inviteCode: 'OCT-AAAAA-BBBBB-CCCCC-DDDDD',
        createdAt: now,
        expiresAt: now + 14 * 86_400_000,
        revoked: false,
      },
    ],
    cuttings: [
      {
        id: 'cut-1',
        sectionId: 'sec-1',
        sectionTitle: 'Chapter 1',
        text: 'Deleted secret draft paragraph',
        savedAt: now,
      },
    ],
    writingRoom: {
      paperTexture: 'linen',
      typography: 'editorial',
      lighting: 'candlelight',
      ambientSound: 'rain',
      ambientVolume: 0.4,
      cursorStyle: 'block',
      fontSizePx: 17,
      lineHeight: 1.75,
    },
    publication: {
      format: 'novel',
      pageLayout: 'classic-book',
      paperTexture: 'cream',
      showIllustrations: true,
      readingModeDefault: 'flipbook',
      visibility: 'public-library',
      restrictedCode: 'OCT-TOPSECRET-CODE-99999',
    },
    sections: [
      {
        id: 'sec-ch1',
        title: 'Chapter 1: Low Tide',
        kind: 'chapter',
        contentHtml: '<p>The tide slipped out before dawn.</p>',
        wordCount: 6,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sec-notes',
        title: 'Private Research Notes',
        kind: 'research',
        contentHtml: '<p>CONFIDENTIAL: Real neighbor name and address.</p>',
        wordCount: 7,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sec-ch2',
        title: 'Chapter 2: The Lantern',
        kind: 'chapter',
        contentHtml: '<p>A brass lantern flickered across the breakwater.</p>',
        wordCount: 7,
        createdAt: now,
        updatedAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

test('losslessly chunks and reassembles a 650,000-character manuscript without truncation', () => {
  const paragraph = '<p>Every winter the lighthouse keeper recorded the salt tide in amber ink.</p>';
  const hugeHtml = paragraph.repeat(Math.ceil(650_000 / paragraph.length));
  assert.ok(hugeHtml.length > 650_000, 'fixture should exceed 650k chars');

  const chunks = splitContentIntoChunks(hugeHtml, MANUSCRIPT_CHUNK_SIZE);
  assert.ok(chunks.length >= 3, 'should split across multiple Firestore-safe chunks');
  for (const chunk of chunks) {
    assert.ok(chunk.length <= MANUSCRIPT_CHUNK_SIZE);
  }

  // Reassemble even if Firestore returns chunks out of order
  const indexed = chunks.map((contentChunk, chunkIndex) => ({ chunkIndex, contentChunk })).reverse();
  const reassembled = reassembleChunks(indexed);
  assert.equal(reassembled.length, hugeHtml.length);
  assert.equal(reassembled, hugeHtml);
  assert.equal(computeContentHash(reassembled), computeContentHash(hugeHtml));
});

test('chunks and reassembles multi-chapter public editions losslessly', () => {
  const longCh1 = '<p>Chapter one prose. </p>'.repeat(16_000); // ~384k chars
  const longCh2 = '<p>Chapter two prose. </p>'.repeat(14_000); // ~336k chars
  const doc = makeSampleDoc({
    sections: [
      {
        id: 'ch-1',
        title: 'Chapter 1',
        kind: 'chapter',
        contentHtml: longCh1,
        wordCount: 48_000,
        createdAt: 1000,
        updatedAt: 1000,
      },
      {
        id: 'note-1',
        title: 'Private Outline',
        kind: 'note',
        contentHtml: '<p>SECRET OUTLINE NEVER PUBLISH</p>',
        wordCount: 4,
        createdAt: 1000,
        updatedAt: 1000,
      },
      {
        id: 'ch-2',
        title: 'Chapter 2',
        kind: 'chapter',
        contentHtml: longCh2,
        wordCount: 42_000,
        createdAt: 1000,
        updatedAt: 1000,
      },
    ],
  });

  const publicChunks = buildChunkedPublicChapters(doc.id, doc);
  assert.ok(publicChunks.length >= 4, 'long chapters must be split into multiple chapter chunks');
  assert.equal(
    publicChunks.some((c) => c.contentHtml.includes('SECRET OUTLINE')),
    false,
    'private research/note sections must never enter public chapter chunks'
  );

  const rebuilt = reassemblePublicChapters(publicChunks);
  assert.equal(rebuilt.length, 2);
  assert.equal(rebuilt[0].id, 'ch-1');
  assert.equal(rebuilt[0].contentHtml, longCh1);
  assert.equal(rebuilt[1].id, 'ch-2');
  assert.equal(rebuilt[1].contentHtml, longCh2);
});

test('buildSanitizedPublicBookSnapshot strips all private manuscript fields', () => {
  const doc = makeSampleDoc();
  const snapshot = buildSanitizedPublicBookSnapshot({
    docItem: doc,
    uid: 'uid-alice',
    slug: 'the-saltwater-harbor',
    safeCoverUrl: '',
    ownerHandle: 'alice_writer',
  });
  const record = snapshot as unknown as Record<string, unknown>;

  assert.equal(snapshot.id, doc.id);
  assert.equal(snapshot.ownerId, 'uid-alice');
  assert.equal(snapshot.title, doc.title);
  assert.equal(snapshot.chapterCount, 2);

  // Private fields MUST NOT exist on the public book snapshot
  assert.equal('marginNotes' in record, false);
  assert.equal('betaInvites' in record, false);
  assert.equal('cuttings' in record, false);
  assert.equal('writingRoom' in record, false);
  assert.equal('collaboratorIds' in record, false);
  assert.equal('sections' in record, false);

  const pub = (snapshot.publication || {}) as Record<string, unknown>;
  assert.equal('restrictedCode' in pub, false, 'restricted beta code must be stripped from public book');
  assert.equal(pub.visibility, 'public-library');
});

test('detectSyncConflict detects genuine concurrent revisions while ignoring identical hashes', () => {
  const hashA = computeContentHash('<p>Version A</p>');
  const hashB = computeContentHash('<p>Version B</p>');
  const now = 1_760_000_000_000;

  // Same base revision -> local is ahead (safe to increment to rev 4)
  assert.equal(
    detectSyncConflict({
      localRevision: 3,
      localLastSyncedRevision: 3,
      localHash: hashB,
      localUpdatedAt: now,
      remoteRevision: 3,
      remoteHash: hashA,
      remoteUpdatedAt: now - 5000,
    }),
    'local-ahead'
  );

  // Remote moved ahead to rev 4 with DIFFERENT content -> true conflict!
  assert.equal(
    detectSyncConflict({
      localRevision: 3,
      localLastSyncedRevision: 3,
      localHash: hashB,
      localUpdatedAt: now,
      remoteRevision: 4,
      remoteHash: hashA,
      remoteUpdatedAt: now - 1000,
    }),
    'conflict'
  );

  // Remote moved ahead to rev 4 with IDENTICAL content -> idempotent, no conflict
  assert.equal(
    detectSyncConflict({
      localRevision: 3,
      localLastSyncedRevision: 3,
      localHash: hashA,
      localUpdatedAt: now,
      remoteRevision: 4,
      remoteHash: hashA,
      remoteUpdatedAt: now - 1000,
    }),
    'no-conflict'
  );

  // Brand-new doc not yet in cloud -> local-ahead
  assert.equal(
    detectSyncConflict({
      localRevision: 1,
      localLastSyncedRevision: 0,
      localHash: hashA,
      localUpdatedAt: now,
      remoteRevision: 0,
    }),
    'local-ahead'
  );
});

test('generateSecureInviteCode produces high-entropy unique codes and clamps expiry days', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const code = generateSecureInviteCode();
    assert.ok(code.length >= 24, `code too short: ${code}`);
    assert.match(code, /^OCT-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    assert.equal(seen.has(code), false, 'invite codes must not collide');
    seen.add(code);
  }

  assert.equal(clampInviteExpiryDays(undefined), 14);
  assert.equal(clampInviteExpiryDays(0), 1);
  assert.equal(clampInviteExpiryDays(-10), 1);
  assert.equal(clampInviteExpiryDays(365), 90);
  assert.equal(clampInviteExpiryDays(30), 30);
});

test('account storage scopes isolate guest, Account A, and Account B and queue offline sync per account', async () => {
  const originalLs = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = makeMockLocalStorage();

  try {
    // Guest writes a private draft
    setActiveStorageScope(null);
    const guestPersisted = await writeScopedJsonConfirmed('docs_v1', [
      { id: 'guest-doc', title: 'Guest Draft', wordCount: 42 },
    ]);
    assert.equal(guestPersisted, true);

    // Account A signs in — must NOT see Guest Draft automatically and writes Account A draft
    setActiveStorageScope('uid-account-a');
    assert.deepEqual(readScopedJson('docs_v1', []), []);
    await writeScopedJsonConfirmed('docs_v1', [
      { id: 'a-doc', title: 'Alice Private Novel', wordCount: 1200 },
    ]);
    enqueuePendingDocSync('a-doc');
    assert.deepEqual(getPendingDocSyncIds(), ['a-doc']);

    // Account B signs in — must NOT see Guest Draft OR Account A's draft OR Account A's offline queue
    setActiveStorageScope('uid-account-b');
    assert.deepEqual(readScopedJson('docs_v1', []), []);
    assert.deepEqual(getPendingDocSyncIds(), []);

    // Explicit guest migration read can inspect guest scope cleanly without polluting Account B
    const guestDocs = readFromSpecificScope<Array<{ id: string }>>('guest', 'docs_v1', []);
    assert.equal(guestDocs.length, 1);
    assert.equal(guestDocs[0].id, 'guest-doc');

    // Switching back to Account A restores Account A's isolated docs and offline queue
    setActiveStorageScope('uid-account-a');
    const aDocs = readScopedJson<Array<{ id: string }>>('docs_v1', []);
    assert.equal(aDocs.length, 1);
    assert.equal(aDocs[0].id, 'a-doc');
    dequeuePendingDocSync('a-doc');
    assert.deepEqual(getPendingDocSyncIds(), []);
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = originalLs;
    setActiveStorageScope(null);
  }
});

test('validates and restores complete workspace backups, Markdown/text imports, and JSZip archive round-trips', async () => {
  const doc = makeSampleDoc();
  const backupJson = JSON.stringify({
    exportedAt: new Date().toISOString(),
    version: 3,
    documents: [doc],
    drafts: { [doc.id]: [] },
    comments: { [doc.id]: [] },
    versions: { [doc.id]: [] },
    cards: [],
    moodboard: [],
    moodboardConnections: [],
    timelineEvents: [],
    profile: { uid: 'uid-alice', displayName: 'Alice', handle: 'alice_writer' },
  });

  const parsed = parseAndValidateWorkspaceBackup(backupJson);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data?.documents?.length, 1);
  assert.equal(parsed.data?.documents?.[0].title, 'The Saltwater Harbor');
  assert.equal(parsed.data?.documents?.[0].sections?.length, 3);

  // Reject malformed backup cleanly
  const bad = parseAndValidateWorkspaceBackup('{"notAValidBackup": true}');
  assert.equal(bad.ok, false);

  // Markdown & Plaintext manuscript conversion
  const mdHtml = markdownToHtml('# Autumn Harbor\n\nThe **rain** settled softly.');
  assert.ok(mdHtml.includes('<h1>Autumn Harbor</h1>'));
  assert.ok(mdHtml.includes('<strong>rain</strong>'));
  const txtHtml = plainTextToHtml('First line\n\nSecond paragraph');
  assert.ok(txtHtml.includes('<p>First line</p>'));
  assert.ok(txtHtml.includes('<p>Second paragraph</p>'));

  // Verify JSZip dependency is bundled & functional for .docx / .epub packaging
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file('OEBPS/chapter1.xhtml', '<h1>Autumn Harbor</h1><p>Cedar dock prose.</p>');
  const archiveBytes = await zip.generateAsync({ type: 'uint8array' });
  const reloaded = await JSZip.loadAsync(archiveBytes);
  const extracted = await reloaded.file('OEBPS/chapter1.xhtml')?.async('string');
  assert.equal(extracted, '<h1>Autumn Harbor</h1><p>Cedar dock prose.</p>');
});

test('preserves >250 chapters (270 chapters) without silent truncation and validates chunk completeness, ordering, and hashes', () => {
  const sections = Array.from({ length: 270 }, (_, idx) => ({
    id: `ch-${idx + 1}`,
    title: `Chapter ${idx + 1}`,
    kind: 'chapter' as const,
    contentHtml: `<p>Chapter ${idx + 1} prose body.</p>`,
    wordCount: 5,
    createdAt: 1000 + idx,
    updatedAt: 1000 + idx,
  }));
  const doc = makeSampleDoc({ sections });
  const chunks = buildChunkedPublicChapters(doc.id, doc);
  assert.equal(chunks.length, 270, 'Must NOT silently cap chapters at 250');

  const expectedHash = computeChaptersContentHash(
    sections.map((s) => ({
      id: s.id,
      title: s.title,
      kind: s.kind,
      contentHtml: s.contentHtml,
    }))
  );

  // Valid out-of-order reconstruction succeeds with matching hash
  const validRes = reassembleAndValidateChapters([...chunks].reverse(), {
    expectedChapterCount: 270,
    expectedContentHash: expectedHash,
  });
  assert.equal(validRes.ok, true);
  assert.equal(validRes.sections.length, 270);
  assert.equal(validRes.sections[269].title, 'Chapter 270');

  // Missing chunk MUST fail explicitly (never silently return partial prose)
  const missingChunk = reassembleAndValidateChunks(
    [
      { chunkIndex: 0, contentChunk: '<p>Part 1</p>', totalChunks: 3 },
      { chunkIndex: 2, contentChunk: '<p>Part 3</p>', totalChunks: 3 },
    ],
    { expectedTotalChunks: 3 }
  );
  assert.equal(missingChunk.ok, false);
  assert.equal(missingChunk.code, 'MISSING_CHUNK');

  // Duplicate chunk index MUST fail explicitly
  const dupChunk = reassembleAndValidateChunks(
    [
      { chunkIndex: 0, contentChunk: '<p>A</p>', totalChunks: 2 },
      { chunkIndex: 0, contentChunk: '<p>B</p>', totalChunks: 2 },
    ],
    { expectedTotalChunks: 2 }
  );
  assert.equal(dupChunk.ok, false);
  assert.equal(dupChunk.code, 'DUPLICATE_CHUNK');

  // Corrupted content hash MUST fail explicitly
  const badHash = reassembleAndValidateChunks(
    [{ chunkIndex: 0, contentChunk: '<p>Tampered</p>', totalChunks: 1 }],
    { expectedTotalChunks: 1, expectedHash: computeContentHash('<p>Original</p>') }
  );
  assert.equal(badHash.ok, false);
  assert.equal(badHash.code, 'HASH_MISMATCH');

  // Missing chapter in edition MUST fail explicitly
  const missingChapter = reassembleAndValidateChapters(chunks.slice(0, 269), {
    expectedChapterCount: 270,
    expectedContentHash: expectedHash,
  });
  assert.equal(missingChapter.ok, false);
  assert.equal(missingChapter.code, 'CHAPTER_COUNT_MISMATCH');

  // Explicit ManuscriptLimitError when chunk cap (>5000 chunks) is exceeded
  assert.throws(
    () => splitContentIntoChunks('a'.repeat(1024 * 5001), 1024),
    (err: unknown) => err instanceof ManuscriptLimitError
  );
});

