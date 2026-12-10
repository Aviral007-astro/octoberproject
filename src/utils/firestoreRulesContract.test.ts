import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const rules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
const indexesJson = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'firestore.indexes.json'), 'utf8')
) as { indexes: Array<{ collectionGroup: string; fields: Array<{ fieldPath: string; order?: string }> }> };
const blueprint = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8')
) as { entities: Record<string, unknown>; firestore: Record<string, unknown> };

test('firestore.rules starts with default-deny catch-all and rules_version 2', () => {
  assert.match(rules, /^rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('private /documents collection NEVER allows public read and supports nonexistent-doc pre-create check safely', () => {
  const docsBlockStart = rules.indexOf('match /documents/{docId}');
  const publicBooksStart = rules.indexOf('match /publicBooks/{bookId}');
  assert.ok(docsBlockStart > 0 && publicBooksStart > docsBlockStart);
  const docsBlock = rules.slice(docsBlockStart, publicBooksStart);

  assert.match(
    docsBlock,
    /allow get: if isValidId\(docId\) && isSignedIn\(\) && \(resource == null \|\| isDocOwnerOrCollab\(existing\(\)\)\);/
  );
  assert.match(
    docsBlock,
    /allow list: if isSignedIn\(\) && \(\s*existing\(\)\.ownerId == request\.auth\.uid \|\|\s*request\.auth\.uid in existing\(\)\.collaboratorIds\s*\);/
  );
  assert.doesNotMatch(docsBlock, /isPublicLibraryDoc/);
  assert.doesNotMatch(docsBlock, /allow list:\s*if\s*true;/);
});

test('/publicBooks collection strictly excludes private working fields, supports atomic editions, and enforces owner-only writes', () => {
  assert.match(rules, /function isValidPublicBook\(data\)/);
  assert.doesNotMatch(
    rules.slice(rules.indexOf('function isValidPublicBook'), rules.indexOf('function isValidPublicBookChapter')),
    /'marginNotes'|'betaInvites'|'cuttings'|'writingRoom'/
  );
  assert.match(rules, /!\('restrictedCode' in data\.publication\)/);
  assert.match(rules, /match \/editions\/\{editionId\}/);
  assert.match(rules, /match \/revisions\/\{revId\}/);
});

test('/documentInvites enforces high-entropy code (>=16 chars), revocation, expiration, and atomic revision sections', () => {
  assert.match(rules, /function isValidInviteCode\(code\)\s*\{\s*return code is string && code\.size\(\) >= 16/);
  assert.match(rules, /function isInviteActive\(invData\)\s*\{\s*return invData\.revoked == false && invData\.expiresAt is timestamp && invData\.expiresAt > request\.time;/);
  assert.match(rules, /incoming\(\)\.expiresAt <= request\.time \+ duration\.value\(90, 'd'\)/);
  assert.match(rules, /match \/documentInvites\/\{inviteCode\}[\s\S]*match \/revisions\/\{revId\}/);
});

test('anti-abuse gates exist for repeated voting, follower inflation, skin likes, and inbox spam', () => {
  assert.match(rules, /match \/upvotes\/\{voterUid\}/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/forumPosts\/\$\(postId\)\/upvotes\/\$\(request\.auth\.uid\)\)/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/publishedSkins\/\$\(skinId\)\/likes\/\$\(request\.auth\.uid\)\)/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/publicCorners\/\$\(handle\)\/followers\/\$\(request\.auth\.uid\)\)/);
  assert.match(rules, /function hasVerifiedInboxSource\(userId, data\)/);
  assert.match(rules, /notifId == \('ntf_' \+ incoming\(\)\.kind \+ '_' \+ incoming\(\)\.sourceId\)/);
});

test('critique responses, highlights, chunked drafts/versions, and writing group member profiles are isolated in subcollections', () => {
  assert.match(rules, /match \/responses\/\{responseId\}/);
  assert.match(rules, /match \/highlights\/\{highlightId\}/);
  assert.match(rules, /match \/memberProfiles\/\{memberUid\}/);
  assert.match(rules, /memberUid == request\.auth\.uid/);
  assert.match(rules, /match \/drafts\/\{draftId\}[\s\S]*match \/chunks\/\{chunkId\}/);
  assert.match(rules, /match \/versions\/\{versionId\}[\s\S]*match \/chunks\/\{chunkId\}/);
});

test('firestore.indexes.json declares all required composite indexes for production queries', () => {
  const indexSigs = indexesJson.indexes.map(
    (idx) => `${idx.collectionGroup}:${idx.fields.map((f) => f.fieldPath).join('+')}`
  );
  for (const required of [
    'documents:ownerId+updatedAt',
    'publicBooks:ownerHandle+updatedAt',
    'publicBooks:slug+updatedAt',
    'chapters:orderIndex+chunkIndex',
    'sections:orderIndex+chunkIndex',
    'comments:isPrivate+createdAt',
    'comments:authorId+createdAt',
    'safetyReports:reporterId+createdAt',
    'analyticsEvents:uid+createdAt',
  ]) {
    assert.ok(indexSigs.includes(required), `Missing required composite index: ${required}`);
  }
});

test('firebase-blueprint.json includes separated publicBooks, atomic revisions/editions, and chunked subcollections', () => {
  for (const colPath of [
    '/documents/{docId}',
    '/documents/{docId}/revisions/{revId}/sections/{sectionId}',
    '/documents/{docId}/revisions/{revId}/chunks/{chunkId}',
    '/documents/{docId}/drafts/{draftId}/chunks/{chunkId}',
    '/documents/{docId}/versions/{versionId}/chunks/{chunkId}',
    '/publicBooks/{bookId}',
    '/publicBooks/{bookId}/editions/{editionId}/chapters/{chapterId}',
    '/publicBooks/{bookId}/chapters/{chapterId}',
    '/publicBooks/{bookId}/comments/{commentId}',
    '/publicBooks/{bookId}/comments/{commentId}/replies/{replyId}',
    '/documentInvites/{inviteCode}',
    '/documentInvites/{inviteCode}/revisions/{revId}/sections/{sectionId}',
    '/documentInvites/{inviteCode}/sections/{sectionId}',
    '/forumPosts/{postId}/upvotes/{voterUid}',
    '/writingGroups/{groupId}/memberProfiles/{memberUid}',
    '/critiqueExchange/{itemId}/responses/{responseId}',
    '/critiqueExchange/{itemId}/highlights/{highlightId}',
    '/publishedSkins/{skinId}/likes/{likerUid}',
  ]) {
    assert.ok(colPath in blueprint.firestore, `Missing blueprint path: ${colPath}`);
  }
});
