/**
 * Comprehensive Live Firestore Emulator Integration & Security Rules Suite for October
 *
 * Tests BOTH direct security rules boundaries AND the ACTUAL application service
 * functions (storageService.ts + schemaMigrationService.ts) across two independent
 * accounts (Alice, Bob), a third collaborator/reader (Carol), and a signed-out visitor.
 *
 * Run reproducibly via pinned local firebase-tools:
 *   npm run test:rules
 */
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  appendCritiqueFeedbackInCloud,
  fetchCloudDocumentById,
  fetchCloudDocumentsWithDiagnostics,
  fetchDocumentComments,
  fetchDocumentDrafts,
  fetchDocumentInviteByCode,
  fetchDocumentVersions,
  fetchPublicCornerByHandle,
  fetchPublicDocumentByIdOrSlug,
  publishBookToCloud,
  revokeDocumentInvite,
  setFirestoreDbForTesting,
  signCornerGuestbookInCloud,
  syncCommentReplyToCloud,
  syncCommentToCloud,
  syncCritiqueItemToCloud,
  syncDocumentInviteToCloud,
  syncDocumentToCloud,
  syncDraftToCloud,
  syncIslandToCloud,
  syncPublicCornerToCloud,
  syncVersionToCloud,
  toggleLikeIslandInCloud,
  unpublishBookFromCloud,
} from './src/services/storageService';
import { migrateLegacyUserWorkspace } from './src/services/schemaMigrationService';
import { DEFAULT_WRITER_CORNER } from './src/data/seedData';
import { createIslandFromTemplate } from './src/utils/islandTerrain';
import { generateSecureInviteCode } from './src/utils/manuscriptSyncEngine';
import type {
  CritiqueExchangeItem,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  UserProfile,
  WritingDocument,
} from './src/types';

const PROJECT_ID = 'october-security-test';
const ALICE_UID = 'user_alice_001';
const BOB_UID = 'user_bob_002';
const CAROL_UID = 'user_carol_003';
const ADMIN_EMAIL = 'theoct.berproject@gmail.com';

let testEnv: RulesTestEnvironment;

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

function asFirestore(ctx: ReturnType<RulesTestEnvironment['authenticatedContext']>): Firestore {
  return ctx.firestore() as unknown as Firestore;
}

function aliceDb(): Firestore {
  return asFirestore(
    testEnv.authenticatedContext(ALICE_UID, { email: 'alice@example.com', email_verified: true })
  );
}

function bobDb(): Firestore {
  return asFirestore(
    testEnv.authenticatedContext(BOB_UID, { email: 'bob@example.com', email_verified: true })
  );
}

function carolDb(): Firestore {
  return asFirestore(
    testEnv.authenticatedContext(CAROL_UID, { email: 'carol@example.com', email_verified: true })
  );
}

function unverifiedAdminSpoofDb(): Firestore {
  return asFirestore(
    testEnv.authenticatedContext('spoof_uid', { email: ADMIN_EMAIL, email_verified: false })
  );
}

function guestDb(): Firestore {
  return testEnv.unauthenticatedContext().firestore() as unknown as Firestore;
}

function makeDocFixture(overrides: Partial<WritingDocument> = {}): WritingDocument {
  const now = Date.now();
  return {
    id: 'doc-harbour-01',
    slug: 'the-quiet-harbour',
    ownerId: ALICE_UID,
    ownerName: 'Alice',
    ownerHandle: 'alice_writes',
    title: 'The Quiet Harbour',
    mood: 'novel',
    contentHtml: '<p>Chapter one begins in salt rain beside the cedar pier.</p>',
    synopsis: 'A literary coastal novel.',
    coverUrl: '',
    wordCount: 11,
    wordGoal: 50000,
    isPublic: false,
    visibility: 'private',
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['novel'],
    stickers: [],
    marginNotes: 'PRIVATE SECRET: The lighthouse keeper is her brother.',
    publication: {
      format: 'novel',
      pageLayout: 'classic-book',
      paperTexture: 'cream',
      showIllustrations: true,
      readingModeDefault: 'flipbook',
      visibility: 'private',
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

before(async () => {
  if (!(globalThis as { localStorage?: unknown }).localStorage) {
    (globalThis as { localStorage?: unknown }).localStorage = makeMockLocalStorage();
  }
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const emulatorHostEnv = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8088';
  const [host, portRaw] = emulatorHostEnv.split(':');
  const port = Number(portRaw) || 8088;
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: host || '127.0.0.1',
      port,
    },
  });
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
  setFirestoreDbForTesting(null);
});

after(async () => {
  setFirestoreDbForTesting(null);
  if (testEnv) {
    await testEnv.cleanup();
  }
});

test('Audit #1: Actual service functions create brand-new docs, invites, and comments cleanly without nonexistent-read permission errors', async () => {
  const adb = aliceDb();
  const bdb = bobDb();
  const gdb = guestDb();

  setFirestoreDbForTesting(adb);

  // 1. Brand-new document via real syncDocumentToCloud() (calls tx.get on nonexistent doc first!)
  const newDoc = makeDocFixture({ id: 'doc-brand-new-01', collaboratorIds: [BOB_UID] });
  const syncRes = await syncDocumentToCloud(newDoc, ALICE_UID);
  assert.equal(syncRes.ok, true, `syncDocumentToCloud failed: ${syncRes.error}`);
  assert.equal(syncRes.revision, 1);
  assert.ok(syncRes.activeRevisionId);
  assert.ok(syncRes.contentHash);

  // Unauthorized user (Carol) is STILL strictly blocked from reading Alice's existing private doc!
  const cdb = carolDb();
  await assertFails(getDoc(doc(cdb, 'documents', 'doc-brand-new-01')));
  await assertFails(getDoc(doc(gdb, 'documents', 'doc-brand-new-01')));

  // 2. Brand-new restricted invite via real syncDocumentInviteToCloud() (calls getDoc on nonexistent invite first!)
  const code = generateSecureInviteCode();
  const invRes = await syncDocumentInviteToCloud(newDoc, code, 'Beta Reader Link', ALICE_UID, {
    expiresInDays: 14,
  });
  assert.equal(invRes.ok, true, `syncDocumentInviteToCloud failed: ${invRes.error}`);

  // Guest reads active invite via real fetchDocumentInviteByCode()
  setFirestoreDbForTesting(gdb);
  const fetchedInvite = await fetchDocumentInviteByCode(code);
  assert.ok(fetchedInvite);
  assert.equal(fetchedInvite.title, 'The Quiet Harbour');
  assert.ok(fetchedInvite.contentHtml.includes('cedar pier'));

  // 3. Brand-new comment via real syncCommentToCloud() (calls getDoc on nonexistent comment first!)
  setFirestoreDbForTesting(bdb);
  const bobComment: DocumentComment = {
    id: 'cmt-bob-first',
    docId: 'doc-brand-new-01',
    authorId: BOB_UID,
    authorName: 'Bob',
    quoteText: 'cedar pier',
    body: 'Strong opening image.',
    pageIndex: 0,
    isPrivate: false,
    resolved: false,
    replies: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const cmtRes = await syncCommentToCloud(bobComment, BOB_UID, 'documents');
  assert.equal(cmtRes.ok, true, `syncCommentToCloud failed: ${cmtRes.error}`);

  // Carol (not a collaborator) cannot create comments on Alice's private document
  setFirestoreDbForTesting(cdb);
  const carolCmtRes = await syncCommentToCloud(
    { ...bobComment, id: 'cmt-carol-intrude', authorId: CAROL_UID, authorName: 'Carol' },
    CAROL_UID,
    'documents'
  );
  assert.equal(carolCmtRes.ok, false);
});

test('Audit #2: Lossless >250 chapters (265 chapters), >500k-char chapter, and >350k-char draft & version round-trip without truncation', async () => {
  const adb = aliceDb();
  setFirestoreDbForTesting(adb);

  const now = Date.now();
  const longProse = '<p>Every October the brass harbour bell chimed across the mist.</p>'.repeat(8_500); // ~544,000 chars
  assert.ok(longProse.length > 500_000);

  const sections = Array.from({ length: 265 }, (_, idx) => ({
    id: `sec-${String(idx + 1).padStart(3, '0')}`,
    title: `Chapter ${idx + 1}`,
    kind: 'chapter' as const,
    contentHtml:
      idx === 0
        ? longProse
        : `<p>Chapter ${idx + 1} prose preserved verbatim without truncation.</p>`,
    wordCount: idx === 0 ? 85_000 : 8,
    createdAt: now + idx,
    updatedAt: now + idx,
  }));

  const hugeDoc = makeDocFixture({
    id: 'doc-epic-265',
    title: 'The 265-Chapter Chronicle',
    contentHtml: longProse,
    wordCount: 87_120,
    sections,
  });

  const syncRes = await syncDocumentToCloud(hugeDoc, ALICE_UID);
  assert.equal(syncRes.ok, true, `syncDocumentToCloud failed for 265 chapters: ${syncRes.error}`);

  // Fetch back via actual fetchCloudDocumentById() on a "second device"
  const restoredRes = await fetchCloudDocumentById('doc-epic-265');
  assert.equal(restoredRes.ok, true, `fetchCloudDocumentById failed: ${restoredRes.error}`);
  const restored = restoredRes.data!;
  assert.equal(restored.sections?.length, 265, 'Must restore all 265 chapters with ZERO silent cap');
  assert.equal(restored.sections?.[0].contentHtml, longProse, '544k-char Chapter 1 must match char-for-char');
  assert.equal(restored.sections?.[264].title, 'Chapter 265');
  assert.ok(restored.sections?.[264].contentHtml.includes('Chapter 265 prose'));

  // Oversized alternate draft (>350,000 chars — previously broken by 345k vs 300k mismatch!)
  const hugeDraftHtml = '<p>Alternate draft paragraph with lantern shadows. </p>'.repeat(7_200); // ~381k chars
  assert.ok(hugeDraftHtml.length > 350_000);
  const draft: DocumentDraft = {
    id: 'draft-huge-01',
    docId: 'doc-epic-265',
    authorId: ALICE_UID,
    authorName: 'Alice',
    title: 'Director Cut Draft',
    contentHtml: hugeDraftHtml,
    wordCount: 43_200,
    createdAt: now,
    updatedAt: now,
  };
  const draftRes = await syncDraftToCloud(draft, ALICE_UID);
  assert.equal(draftRes.ok, true, `syncDraftToCloud failed for >350k draft: ${draftRes.error}`);
  const loadedDrafts = await fetchDocumentDrafts('doc-epic-265');
  assert.equal(loadedDrafts.length, 1);
  assert.equal(loadedDrafts[0].contentHtml, hugeDraftHtml);

  // Oversized version history snapshot (>350,000 chars)
  const version: DocumentVersion = {
    id: 'ver-huge-01',
    docId: 'doc-epic-265',
    authorName: 'Alice',
    label: 'Complete First Draft Snapshot',
    contentHtml: hugeDraftHtml,
    wordCount: 43_200,
    createdAt: now,
  };
  const verRes = await syncVersionToCloud(version, ALICE_UID);
  assert.equal(verRes.ok, true, `syncVersionToCloud failed for >350k version: ${verRes.error}`);
  const loadedVersions = await fetchDocumentVersions('doc-epic-265');
  assert.equal(loadedVersions.length, 1);
  assert.equal(loadedVersions[0].contentHtml, hugeDraftHtml);
});

test('Audit #3: Missing or corrupted chunks fail explicitly with ManuscriptIntegrityError (never silently return partial content)', async () => {
  const adb = aliceDb();
  setFirestoreDbForTesting(adb);

  const multiChunkHtml = '<p>Saltwater prose repeated across multiple chunks. </p>'.repeat(12_000); // ~600k chars -> 3 chunks
  const docItem = makeDocFixture({
    id: 'doc-integrity-01',
    contentHtml: multiChunkHtml,
    wordCount: 72_000,
  });

  const syncRes = await syncDocumentToCloud(docItem, ALICE_UID);
  assert.equal(syncRes.ok, true);
  assert.ok(syncRes.activeRevisionId);

  // Simulate partial write / missing chunk #1 (`root__c1`) directly in database
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore() as unknown as Firestore;
    await deleteDoc(
      doc(adminDb, 'documents', 'doc-integrity-01', 'revisions', syncRes.activeRevisionId!, 'chunks', 'root__c1')
    );
  });

  // Direct fetch MUST return explicit integrity failure (never silent partial prose!)
  const corruptedRes = await fetchCloudDocumentById('doc-integrity-01');
  assert.equal(corruptedRes.ok, false);
  assert.match(corruptedRes.error || '', /incomplete|missing|mismatch/i);

  // Diagnostics loader MUST report the integrity failure instead of silently returning truncated prose
  const diag = await fetchCloudDocumentsWithDiagnostics(ALICE_UID);
  assert.equal(diag.documents.length, 0);
  assert.equal(diag.errors.length, 1);
  assert.equal(diag.errors[0].docId, 'doc-integrity-01');
  assert.match(diag.errors[0].error, /incomplete|missing|mismatch/i);

  // Also test corrupted chunk content (all chunks present, but chunk 0 tampered -> hash mismatch)
  const docItem2 = makeDocFixture({
    id: 'doc-integrity-02',
    contentHtml: multiChunkHtml,
    wordCount: 72_000,
  });
  const syncRes2 = await syncDocumentToCloud(docItem2, ALICE_UID);
  assert.equal(syncRes2.ok, true);
  assert.ok(syncRes2.activeRevisionId);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore() as unknown as Firestore;
    await updateDoc(
      doc(adminDb, 'documents', 'doc-integrity-02', 'revisions', syncRes2.activeRevisionId!, 'chunks', 'root__c0'),
      { contentChunk: '<p>TAMPERED CHUNK CONTENT</p>' }
    );
  });

  const tamperedRes = await fetchCloudDocumentById('doc-integrity-02');
  assert.equal(tamperedRes.ok, false);
  assert.match(tamperedRes.error || '', /hash|mismatch|corrupt/i);
});

test('Audit #4 & #5: Transactional conflict protection + private edits NEVER auto-republish live public editions until explicit Publish New Edition', async () => {
  const adb = aliceDb();
  const gdb = guestDb();
  setFirestoreDbForTesting(adb);

  // 1. Device 1 creates rev 1 and publishes Edition 1
  const v1 = makeDocFixture({
    id: 'doc-edition-01',
    slug: 'saltwater-letters',
    title: 'Saltwater Letters',
    contentHtml: '<p>Edition One public opening sentence.</p>',
    wordCount: 5,
    isPublic: true,
    publication: {
      format: 'novel',
      pageLayout: 'classic-book',
      paperTexture: 'cream',
      showIllustrations: true,
      readingModeDefault: 'flipbook',
      visibility: 'public-library',
    },
  });

  const sync1 = await syncDocumentToCloud(v1, ALICE_UID);
  assert.equal(sync1.ok, true);
  assert.equal(sync1.revision, 1);

  const pub1 = await publishBookToCloud(v1, ALICE_UID);
  assert.equal(pub1.ok, true, `publishBookToCloud v1 failed: ${pub1.error}`);
  assert.equal(pub1.publishedRevision, 1);

  // Guest reads Edition 1 cleanly
  setFirestoreDbForTesting(gdb);
  const guestRead1 = await fetchPublicDocumentByIdOrSlug('saltwater-letters');
  assert.ok(guestRead1);
  assert.ok(guestRead1.document.contentHtml.includes('Edition One public opening sentence.'));

  // 2. Device 2 makes a PRIVATE edit (rev 2) via syncDocumentToCloud ONLY
  setFirestoreDbForTesting(adb);
  const v2Private: WritingDocument = {
    ...v1,
    revision: 1,
    lastSyncedRevision: 1,
    contentHtml: '<p>TOP SECRET PRIVATE REVISION TWO — NOT READY FOR READERS YET.</p>',
    wordCount: 10,
    updatedAt: Date.now() + 1000,
  };
  const sync2 = await syncDocumentToCloud(v2Private, ALICE_UID);
  assert.equal(sync2.ok, true);
  assert.equal(sync2.revision, 2);

  // Guest MUST STILL see Edition 1 (private edit did NOT leak or auto-republish!)
  setFirestoreDbForTesting(gdb);
  const guestReadDuringPrivateEdit = await fetchPublicDocumentByIdOrSlug('saltwater-letters');
  assert.ok(guestReadDuringPrivateEdit);
  assert.ok(guestReadDuringPrivateEdit.document.contentHtml.includes('Edition One public opening sentence.'));
  assert.equal(
    guestReadDuringPrivateEdit.document.contentHtml.includes('TOP SECRET PRIVATE REVISION TWO'),
    false
  );

  // 3. Stale Device 1 (still believing lastSyncedRevision === 1) attempts a conflicting edit
  setFirestoreDbForTesting(adb);
  const staleDevice1Edit: WritingDocument = {
    ...v1,
    revision: 1,
    lastSyncedRevision: 1,
    contentHtml: '<p>Stale Device 1 edit that conflicts with Device 2.</p>',
    wordCount: 9,
    updatedAt: Date.now() + 2000,
  };
  const conflictRes = await syncDocumentToCloud(staleDevice1Edit, ALICE_UID);
  assert.equal(conflictRes.ok, false);
  assert.ok(conflictRes.conflict, 'Transactional conflict must be returned');
  assert.equal(conflictRes.conflict.remoteDoc.revision, 2);
  assert.ok(
    conflictRes.conflict.remoteDoc.contentHtml.includes('TOP SECRET PRIVATE REVISION TWO'),
    'Cloud revision 2 must remain intact and uncorrupted'
  );

  // 4. Alice explicitly triggers Publish New Edition -> Guest atomically sees Edition 2!
  const v2Ready: WritingDocument = {
    ...v2Private,
    revision: 2,
    lastSyncedRevision: 2,
    contentHtml: '<p>Edition Two polished release for readers.</p>',
  };
  const sync3 = await syncDocumentToCloud(v2Ready, ALICE_UID);
  assert.equal(sync3.ok, true);
  const pub2 = await publishBookToCloud(v2Ready, ALICE_UID);
  assert.equal(pub2.ok, true);
  assert.equal(pub2.publishedRevision, 2);

  setFirestoreDbForTesting(gdb);
  const guestRead2 = await fetchPublicDocumentByIdOrSlug('saltwater-letters');
  assert.ok(guestRead2);
  assert.ok(guestRead2.document.contentHtml.includes('Edition Two polished release for readers.'));

  // 5. Alice unpublishes -> Guest immediately loses access!
  setFirestoreDbForTesting(adb);
  const unpubRes = await unpublishBookFromCloud('doc-edition-01', ALICE_UID);
  assert.equal(unpubRes.ok, true);

  setFirestoreDbForTesting(gdb);
  const guestAfterUnpub = await fetchPublicDocumentByIdOrSlug('saltwater-letters');
  assert.equal(guestAfterUnpub, null);
});

test('Audit #6: Legacy Firebase schema migration upgrades profiles, private manuscripts, legacy public books, and inline comment replies', async () => {
  // Seed legacy pre-migration records directly via admin context
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore() as unknown as Firestore;
    // Legacy user profile (email/theme directly on /users/{uid}, NO /private/info, NO /publicCorners/{handle})
    await setDoc(doc(adminDb, 'users', ALICE_UID), {
      uid: ALICE_UID,
      displayName: 'Alice Legacy',
      handle: 'alice_legacy',
      bio: 'Legacy poet',
      email: 'alice@example.com',
      theme: 'sepia',
      defaultMood: 'diary',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Legacy public manuscript (NO activeRevisionId, NO revision, NO contentHash, NO /publicBooks doc!)
    await setDoc(doc(adminDb, 'documents', 'doc-legacy-pub'), {
      id: 'doc-legacy-pub',
      slug: 'legacy-monsoon-poems',
      ownerId: ALICE_UID,
      ownerName: 'Alice Legacy',
      ownerHandle: 'alice_legacy',
      title: 'Legacy Monsoon Poems',
      mood: 'novel',
      contentHtml: '<p>Monsoon rain on old tin roofs.</p>',
      synopsis: 'Poems written under the previous schema.',
      wordCount: 6,
      wordGoal: 500,
      isPublic: true,
      visibility: 'public-library',
      readingCircleEnabled: true,
      collaboratorIds: [],
      tags: ['poetry'],
      marginNotes: 'PRIVATE LEGACY MARGIN NOTE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Legacy comment with inline `replies` array instead of `/replies` subcollection
    await setDoc(doc(adminDb, 'documents', 'doc-legacy-pub', 'comments', 'cmt-legacy-1'), {
      id: 'cmt-legacy-1',
      docId: 'doc-legacy-pub',
      authorId: ALICE_UID,
      authorName: 'Alice Legacy',
      body: 'Check stanza break here.',
      isPrivate: false,
      pageIndex: 0,
      resolved: false,
      replies: [
        {
          id: 'rep-legacy-1',
          authorName: 'Alice Legacy',
          body: 'Fixed the meter in stanza two.',
          createdAt: Date.now(),
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // Run real migration service as Alice
  const adb = aliceDb();
  setFirestoreDbForTesting(adb);
  const report = await migrateLegacyUserWorkspace(ALICE_UID);

  assert.deepEqual(report.errors, [], `Migration had errors: ${report.errors.join('; ')}`);
  assert.equal(report.migratedProfiles, 1);
  assert.equal(report.migratedDocuments, 1);
  assert.equal(report.migratedPublicBooks, 1);
  assert.equal(report.migratedComments, 1);
  assert.equal(report.migratedReplies, 1);

  // Verify /users/{uid}/private/info and /publicCorners/alice_legacy now exist
  const privSnap = await getDoc(doc(adb, 'users', ALICE_UID, 'private', 'info'));
  assert.equal(privSnap.exists(), true);
  assert.equal(privSnap.data()?.email, 'alice@example.com');
  assert.equal(privSnap.data()?.theme, 'sepia');

  const cornerSnap = await getDoc(doc(adb, 'publicCorners', 'alice_legacy'));
  assert.equal(cornerSnap.exists(), true);

  // Verify migrated private doc has activeRevisionId, revision, contentHash
  const docSnap = await getDoc(doc(adb, 'documents', 'doc-legacy-pub'));
  assert.ok(typeof docSnap.data()?.activeRevisionId === 'string');
  assert.ok(typeof docSnap.data()?.contentHash === 'string');
  assert.equal(docSnap.data()?.revision, 1);

  // Verify signed-out visitor can now read the migrated public book (without private marginNotes!)
  setFirestoreDbForTesting(guestDb());
  const pubRead = await fetchPublicDocumentByIdOrSlug('legacy-monsoon-poems');
  assert.ok(pubRead);
  assert.equal(pubRead.document.title, 'Legacy Monsoon Poems');
  assert.equal(pubRead.document.marginNotes, '');

  // Verify inline reply was migrated to /replies subcollection
  setFirestoreDbForTesting(adb);
  const repSnap = await getDoc(
    doc(adb, 'documents', 'doc-legacy-pub', 'comments', 'cmt-legacy-1', 'replies', 'rep-legacy-1')
  );
  assert.equal(repSnap.exists(), true);
  assert.equal(repSnap.data()?.body, 'Fixed the meter in stanza two.');

  // Running migration a second time is strictly idempotent (zero duplicate work, zero errors)
  const report2 = await migrateLegacyUserWorkspace(ALICE_UID);
  assert.deepEqual(report2.errors, []);
  assert.equal(report2.migratedDocuments, 0);
  assert.equal(report2.migratedPublicBooks, 0);
  assert.equal(report2.migratedReplies, 0);
});

test('Audit #7: Collaborator comment queries succeed cleanly and isolate private notes across Alice (owner), Bob, and Carol', async () => {
  const adb = aliceDb();
  const bdb = bobDb();
  const cdb = carolDb();
  const now = Date.now();

  // Alice creates a private manuscript shared with collaborators Bob & Carol
  setFirestoreDbForTesting(adb);
  const collabDoc = makeDocFixture({
    id: 'doc-collab-notes',
    collaboratorIds: [BOB_UID, CAROL_UID],
  });
  const syncRes = await syncDocumentToCloud(collabDoc, ALICE_UID);
  assert.equal(syncRes.ok, true);

  // 1. Alice writes a private owner note
  const alicePriv: DocumentComment = {
    id: 'cmt-alice-priv',
    docId: 'doc-collab-notes',
    authorId: ALICE_UID,
    authorName: 'Alice',
    quoteText: '',
    body: 'ALICE PRIVATE NOTE: Do not reveal to collaborators.',
    pageIndex: 0,
    isPrivate: true,
    resolved: false,
    replies: [],
    createdAt: now,
    updatedAt: now,
  };
  assert.equal((await syncCommentToCloud(alicePriv, ALICE_UID, 'documents')).ok, true);

  // 2. Bob writes a shared comment AND Bob's own private note
  setFirestoreDbForTesting(bdb);
  const bobShared: DocumentComment = {
    id: 'cmt-bob-shared',
    docId: 'doc-collab-notes',
    authorId: BOB_UID,
    authorName: 'Bob',
    quoteText: '',
    body: 'Shared editorial note from Bob.',
    pageIndex: 0,
    isPrivate: false,
    resolved: false,
    replies: [],
    createdAt: now + 100,
    updatedAt: now + 100,
  };
  const bobPriv: DocumentComment = {
    id: 'cmt-bob-priv',
    docId: 'doc-collab-notes',
    authorId: BOB_UID,
    authorName: 'Bob',
    quoteText: '',
    body: 'BOB PRIVATE NOTE: Visible only to Bob and Alice.',
    pageIndex: 0,
    isPrivate: true,
    resolved: false,
    replies: [],
    createdAt: now + 200,
    updatedAt: now + 200,
  };
  assert.equal((await syncCommentToCloud(bobShared, BOB_UID, 'documents')).ok, true);
  assert.equal((await syncCommentToCloud(bobPriv, BOB_UID, 'documents')).ok, true);

  // 3. Carol writes Carol's own private note + replies to Bob's shared comment
  setFirestoreDbForTesting(cdb);
  const carolPriv: DocumentComment = {
    id: 'cmt-carol-priv',
    docId: 'doc-collab-notes',
    authorId: CAROL_UID,
    authorName: 'Carol',
    quoteText: '',
    body: 'CAROL PRIVATE NOTE: Visible only to Carol and Alice.',
    pageIndex: 0,
    isPrivate: true,
    resolved: false,
    replies: [],
    createdAt: now + 300,
    updatedAt: now + 300,
  };
  assert.equal((await syncCommentToCloud(carolPriv, CAROL_UID, 'documents')).ok, true);
  assert.equal(
    (
      await syncCommentReplyToCloud(
        'doc-collab-notes',
        'cmt-bob-shared',
        { id: 'rep-carol-1', authorName: 'Carol', body: 'I agree with Bob!' },
        CAROL_UID,
        'documents'
      )
    ).ok,
    true
  );

  // Owner (Alice) sees ALL 4 comments including private notes
  setFirestoreDbForTesting(adb);
  const aliceList = await fetchDocumentComments('doc-collab-notes', {
    viewerUid: ALICE_UID,
    isOwner: true,
  });
  assert.deepEqual(
    aliceList.map((c) => c.id).sort(),
    ['cmt-alice-priv', 'cmt-bob-priv', 'cmt-bob-shared', 'cmt-carol-priv']
  );

  // Collaborator Bob runs fetchDocumentComments() -> succeeds with ZERO permission errors,
  // sees shared comment + Bob's own private note, NEVER Alice's or Carol's private notes!
  setFirestoreDbForTesting(bdb);
  const bobList = await fetchDocumentComments('doc-collab-notes', {
    viewerUid: BOB_UID,
    isOwner: false,
  });
  assert.deepEqual(bobList.map((c) => c.id).sort(), ['cmt-bob-priv', 'cmt-bob-shared']);
  assert.equal(bobList.find((c) => c.id === 'cmt-bob-shared')?.replies.length, 1);

  // Collaborator Carol sees shared comment + Carol's own private note, NEVER Alice's or Bob's private notes!
  setFirestoreDbForTesting(cdb);
  const carolList = await fetchDocumentComments('doc-collab-notes', {
    viewerUid: CAROL_UID,
    isOwner: false,
  });
  assert.deepEqual(carolList.map((c) => c.id).sort(), ['cmt-bob-shared', 'cmt-carol-priv']);

  // Direct getDoc by Carol on Bob's private comment is strictly DENIED
  await assertFails(getDoc(doc(cdb, 'documents', 'doc-collab-notes', 'comments', 'cmt-bob-priv')));
});

test('Audit #10 End-to-End Social + Invite Revocation + Second-Device Restoration across Alice, Bob, and Guest', async () => {
  const adb = aliceDb();
  const bdb = bobDb();
  const gdb = guestDb();
  const now = Date.now();

  // 1. Critique Exchange: Alice posts excerpt -> Bob submits feedback -> Alice sees Bob's feedback
  setFirestoreDbForTesting(adb);
  const critiqueItem: CritiqueExchangeItem = {
    id: 'crit-harbour-1',
    docId: 'doc-harbour-01',
    title: 'Opening Scene — Harbour Fog',
    authorId: ALICE_UID,
    authorName: 'Alice',
    authorHandle: 'alice_harbour',
    genre: 'Literary Fiction',
    excerpt: 'The brass harbour bell rang twice before the ferry appeared.',
    wordCount: 10,
    feedbackWanted: 'Pacing and atmosphere',
    highlightedLines: [],
    critiques: [],
    createdAt: now,
  };
  assert.equal(await syncCritiqueItemToCloud(critiqueItem, ALICE_UID), true);

  setFirestoreDbForTesting(bdb);
  assert.equal(
    await appendCritiqueFeedbackInCloud(
      'crit-harbour-1',
      {
        id: 'resp-bob-1',
        reviewerId: BOB_UID,
        reviewerName: 'Bob',
        body: 'Atmospheric opening line. Consider anchoring the narrator perspective earlier.',
        quotedLine: 'The brass harbour bell rang twice',
        createdAt: now + 100,
      },
      BOB_UID
    ),
    true
  );

  setFirestoreDbForTesting(adb);
  const responsesSnap = await getDocs(
    collection(adb, 'critiqueExchange', 'crit-harbour-1', 'responses')
  );
  assert.equal(responsesSnap.docs.length, 1);
  assert.equal(responsesSnap.docs[0].data().reviewerName, 'Bob');

  // 2. Public Writer Corner + Guestbook: Alice publishes corner -> Bob signs guestbook -> Guest reads corner & signature
  const aliceProfile: UserProfile = {
    uid: ALICE_UID,
    displayName: 'Alice',
    handle: 'alice_harbour',
    bio: 'Coastal novelist',
    pronouns: 'she/her',
    avatarColor: '#d4a359',
    theme: 'obsidian',
    defaultMood: 'novel',
    corner: {
      ...DEFAULT_WRITER_CORNER,
      tagline: 'Letters from the pier',
      statusLine: 'Drafting chapter four',
      currentlyReading: 'The Waves',
      currentlyWriting: 'The Quiet Harbour',
      showGuestbook: true,
      favoriteLinks: [],
      cornerMode: 'visual',
    },
  };
  assert.equal(await syncPublicCornerToCloud(aliceProfile, ALICE_UID), true);

  setFirestoreDbForTesting(bdb);
  assert.equal(
    await signCornerGuestbookInCloud(
      'alice_harbour',
      {
        id: 'gb-bob-01',
        authorName: 'Bob',
        authorHandle: 'bob_reads',
        message: 'Your harbor imagery is unforgettable!',
        stamp: 'Wax Seal',
        createdAt: now + 200,
      },
      BOB_UID
    ),
    true
  );

  setFirestoreDbForTesting(gdb);
  const publicCorner = await fetchPublicCornerByHandle('alice_harbour');
  assert.ok(publicCorner);
  assert.equal(publicCorner.guestbook.length, 1);
  assert.equal(publicCorner.guestbook[0].message, 'Your harbor imagery is unforgettable!');

  // 3. Restricted Invite Creation -> Guest Access -> Revocation -> Guest Denied
  setFirestoreDbForTesting(adb);
  const betaDoc = makeDocFixture({ id: 'doc-beta-revoke' });
  assert.equal((await syncDocumentToCloud(betaDoc, ALICE_UID)).ok, true);
  const betaCode = generateSecureInviteCode();
  assert.equal((await syncDocumentInviteToCloud(betaDoc, betaCode, 'Beta Reader', ALICE_UID)).ok, true);

  setFirestoreDbForTesting(gdb);
  const activeBeta = await fetchDocumentInviteByCode(betaCode);
  assert.ok(activeBeta);

  setFirestoreDbForTesting(adb);
  const revokeRes = await revokeDocumentInvite(betaCode, ALICE_UID);
  assert.equal(revokeRes.ok, true);

  setFirestoreDbForTesting(gdb);
  const revokedBeta = await fetchDocumentInviteByCode(betaCode);
  assert.equal(revokedBeta, null);

  // 4. Second-Device Restoration: fresh cloud query for Alice reconstructs full private manuscript
  setFirestoreDbForTesting(adb);
  const restoredAll = await fetchCloudDocumentsWithDiagnostics(ALICE_UID);
  assert.equal(restoredAll.errors.length, 0);
  const restoredBeta = restoredAll.documents.find((d) => d.id === 'doc-beta-revoke');
  assert.ok(restoredBeta);
  assert.equal(restoredBeta.marginNotes, 'PRIVATE SECRET: The lighthouse keeper is her brother.');
});

test('Security Hardening: Forum upvote replay prevention, inbox forgery rejection, unverified admin spoofing, and shadow field rejection', async () => {
  const adb = aliceDb();
  const bdb = bobDb();
  const spoofDb = unverifiedAdminSpoofDb();

  // Forum upvote anti-replay gate
  await assertSucceeds(
    setDoc(doc(adb, 'forumPosts', 'post-1'), {
      id: 'post-1',
      communityId: 'comm-1',
      communitySlug: 'CraftAndPlot',
      authorId: ALICE_UID,
      authorName: 'Alice',
      title: 'How do you pace Act Two?',
      body: 'Looking for structural advice.',
      postType: 'discussion',
      upvotes: 1,
      replyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(bdb, 'forumPosts', 'post-1'), { upvotes: 2, updatedAt: serverTimestamp() })
  );
  const batch1 = writeBatch(bdb);
  batch1.set(doc(bdb, 'forumPosts', 'post-1', 'upvotes', BOB_UID), {
    uid: BOB_UID,
    postId: 'post-1',
    createdAt: serverTimestamp(),
  });
  batch1.update(doc(bdb, 'forumPosts', 'post-1'), { upvotes: 2, updatedAt: serverTimestamp() });
  await assertSucceeds(batch1.commit());
  await assertFails(
    updateDoc(doc(bdb, 'forumPosts', 'post-1'), { upvotes: 3, updatedAt: serverTimestamp() })
  );

  // Forged inbox notification without source record is DENIED
  await assertFails(
    setDoc(doc(bdb, 'users', ALICE_UID, 'inbox', 'ntf_guestbook_fake123'), {
      id: 'ntf_guestbook_fake123',
      recipientId: ALICE_UID,
      actorId: BOB_UID,
      actorName: 'Bob',
      kind: 'guestbook',
      sourceId: 'fake123',
      sourceHandle: 'alice_writes',
      title: 'Fake spam!',
      read: false,
      createdAt: serverTimestamp(),
    })
  );

  // Unverified admin email spoofing is DENIED on safetyReports
  await assertSucceeds(
    setDoc(doc(adb, 'safetyReports', 'rep-1'), {
      id: 'rep-1',
      reporterId: ALICE_UID,
      reporterName: 'Alice',
      ticketCode: 'OCT-GRV-112233',
      targetType: 'forum_post',
      reason: 'harassment_hate_speech',
      details: 'Report details for moderation review.',
      status: 'received',
      createdAt: serverTimestamp(),
    })
  );
  await assertFails(getDoc(doc(spoofDb, 'safetyReports', 'rep-1')));

  // Shadow privilege field injection on /users/{uid} is DENIED
  await assertFails(
    setDoc(doc(adb, 'users', ALICE_UID), {
      uid: ALICE_UID,
      displayName: 'Alice',
      handle: 'alice_writes',
      isAdmin: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Weak invite code (<16 chars) is DENIED
  await assertFails(
    setDoc(doc(adb, 'documentInvites', 'OCT-12345'), {
      code: 'OCT-12345',
      docId: 'doc-beta',
      ownerId: ALICE_UID,
      ownerName: 'Alice',
      title: 'Beta Draft',
      mood: 'novel',
      contentPreviewHtml: '<p>Beta</p>',
      chapterCount: 1,
      wordCount: 420,
      revoked: false,
      expiresAt: Timestamp.fromMillis(Date.now() + 7 * 86_400_000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(getDocs(collection(bdb, 'documentInvites')));
});

test('October Island: Private island isolation, public publishing, overwrite denial, and anti-replay likes', async () => {
  const adb = aliceDb();
  const bdb = bobDb();
  const gdb = guestDb();

  // 1. Alice creates a PRIVATE island using the real app service function
  setFirestoreDbForTesting(adb);
  const aliceIsland = createIslandFromTemplate(
    'october-harbour',
    {
      uid: ALICE_UID,
      name: 'Alice',
      handle: 'alice_harbour',
    },
    { id: 'island-alice-01' }
  );
  const createRes = await syncIslandToCloud(aliceIsland, ALICE_UID);
  assert.equal(createRes.ok, true, `Expected private island create ok, got: ${createRes.error}`);

  // 2. Bob and Guest are strictly DENIED reading Alice's private island
  await assertFails(getDoc(doc(bdb, 'islands', 'island-alice-01')));
  await assertFails(getDoc(doc(gdb, 'islands', 'island-alice-01')));

  // 3. Alice publishes her island to the Community Island Library
  const publishRes = await syncIslandToCloud(
    { ...aliceIsland, title: 'Alice’s Lantern Harbour', isPublic: true },
    ALICE_UID
  );
  assert.equal(publishRes.ok, true, `Expected island publish ok, got: ${publishRes.error}`);

  // 4. Guest and Bob can now read the published island
  const guestSnap = await assertSucceeds(getDoc(doc(gdb, 'islands', 'island-alice-01')));
  assert.equal(guestSnap.data()?.title, 'Alice’s Lantern Harbour');

  // 5. Bob CANNOT overwrite Alice's island or spoof likes directly without a like record
  await assertFails(
    updateDoc(doc(bdb, 'islands', 'island-alice-01'), {
      title: 'Hijacked Island',
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(bdb, 'islands', 'island-alice-01'), {
      likes: 99,
      updatedAt: serverTimestamp(),
    })
  );

  // 6. Bob toggles like using the real atomic service function -> likes increments to 1, then unlikes back to 0
  setFirestoreDbForTesting(bdb);
  const likeRes = await toggleLikeIslandInCloud('island-alice-01', BOB_UID);
  assert.equal(likeRes.ok, true);
  assert.equal(likeRes.liked, true);
  assert.equal(likeRes.likes, 1);

  const unlikeRes = await toggleLikeIslandInCloud('island-alice-01', BOB_UID);
  assert.equal(unlikeRes.ok, true);
  assert.equal(unlikeRes.liked, false);
  assert.equal(unlikeRes.likes, 0);
});

