import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { DEFAULT_WRITER_CORNER } from '../data/seedData';
import { UserProfile, WritingDocument } from '../types';
import {
  fetchCloudDocumentById,
  getActiveFirestoreDb,
  publishBookToCloud,
  syncCommentReplyToCloud,
  syncDocumentToCloud,
  syncPublicCornerToCloud,
} from './storageService';

export interface MigrationReport {
  migratedDocuments: number;
  migratedPublicBooks: number;
  migratedProfiles: number;
  migratedComments: number;
  migratedReplies: number;
  skippedDocuments: number;
  errors: string[];
}

function sanitizeHandle(raw: string | undefined, fallbackUid: string): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 40);
  if (cleaned.length >= 2) return cleaned;
  return `writer_${fallbackUid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase()}`;
}

async function fetchAllDocsInQuery(
  colPath: string,
  ownerUid: string
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const db = getActiveFirestoreDb();
  const colRef = collection(db, colPath);
  const all: QueryDocumentSnapshot<DocumentData>[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  for (let page = 0; page < 100; page += 1) {
    const constraints: QueryConstraint[] = cursor
      ? [where('ownerId', '==', ownerUid), startAfter(cursor), limit(100)]
      : [where('ownerId', '==', ownerUid), limit(100)];
    const snap = await getDocs(query(colRef, ...constraints));
    if (snap.empty) break;
    all.push(...snap.docs);
    cursor = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 100) break;
  }
  return all;
}

/**
 * Migrates a legacy public document (stored only in /documents with isPublic == true,
 * before the /publicBooks/{bookId}/editions/{editionId}/chapters schema) into a
 * sanitized public edition snapshot.
 */
export async function migrateLegacyPublicBookIfNeeded(
  docItem: WritingDocument,
  uid: string
): Promise<{ migrated: boolean; error?: string }> {
  const db = getActiveFirestoreDb();
  if (!docItem.isPublic || docItem.ownerId !== uid) {
    return { migrated: false };
  }
  const pubSnap = await getDoc(doc(db, 'publicBooks', docItem.id));
  const needsMigration =
    !pubSnap.exists() ||
    typeof pubSnap.data().activeEditionId !== 'string' ||
    typeof pubSnap.data().contentHash !== 'string';

  if (!needsMigration) {
    return { migrated: false };
  }

  const res = await publishBookToCloud(docItem, uid);
  if (!res.ok) {
    return { migrated: false, error: res.error || `Failed to migrate public book ${docItem.id}` };
  }
  return { migrated: true };
}

/**
 * Idempotent migration from previous October Firebase schemas for a signed-in user:
 * 1. Legacy user profiles: ensures /users/{uid}/private/info exists (preserving email,
 *    theme, defaultMood, workspaceMode, termsAcceptance from legacy /users/{uid})
 *    and ensures /publicCorners/{handle} exists.
 * 2. Legacy private manuscripts: hydrates documents missing activeRevisionId, revision,
 *    or contentHash and upgrades them atomically to /documents/{docId}/revisions/{revId}.
 * 3. Legacy public books: ensures any isPublic document has a sanitized
 *    /publicBooks/{docId} snapshot with an immutable /editions/{editionId}/chapters tree.
 * 4. Legacy inline comment replies: migrates inline `replies[]` arrays on
 *    /documents/{docId}/comments/{commentId} into `/replies/{replyId}` subcollection docs.
 */
export async function migrateLegacyUserWorkspace(uid: string): Promise<MigrationReport> {
  const report: MigrationReport = {
    migratedDocuments: 0,
    migratedPublicBooks: 0,
    migratedProfiles: 0,
    migratedComments: 0,
    migratedReplies: 0,
    skippedDocuments: 0,
    errors: [],
  };

  if (!uid || uid === 'local-writer') return report;
  const db = getActiveFirestoreDb();

  // 1. Legacy user profile & public corner migration
  try {
    const userRef = doc(db, 'users', uid);
    const privRef = doc(db, 'users', uid, 'private', 'info');
    const [userSnap, privSnap] = await Promise.all([getDoc(userRef), getDoc(privRef)]);

    if (userSnap.exists()) {
      const userData = userSnap.data();
      let profileMigrated = false;

      if (!privSnap.exists()) {
        const privPayload: Record<string, unknown> = {
          uid,
          theme: [
            'obsidian',
            'paper',
            'matcha',
            'twilight',
            'espresso',
            'velvet',
            'nordic',
            'sepia',
          ].includes(userData.theme)
            ? userData.theme
            : 'obsidian',
          defaultMood: ['casual', 'diary', 'letter', 'novel', 'zine'].includes(
            userData.defaultMood
          )
            ? userData.defaultMood
            : 'casual',
          workspaceMode:
            userData.workspaceMode === 'advanced' ? 'advanced' : 'simple',
          showDemoSamples: userData.showDemoSamples !== false,
          aiHelperEnabled: Boolean(userData.aiHelperEnabled),
          aiConsentGranted: Boolean(userData.aiConsentGranted),
          followedHandles: Array.isArray(userData.followedHandles)
            ? userData.followedHandles.slice(0, 200)
            : [],
          joinedCommunityIds: Array.isArray(userData.joinedCommunityIds)
            ? userData.joinedCommunityIds.slice(0, 100)
            : [],
          updatedAt: serverTimestamp(),
        };
        if (typeof userData.email === 'string' && userData.email.trim().length >= 3) {
          privPayload.email = userData.email.trim().slice(0, 200);
        }
        await setDoc(privRef, privPayload);
        profileMigrated = true;
      }

      const handle = sanitizeHandle(
        typeof userData.handle === 'string' ? userData.handle : undefined,
        uid
      );
      const cornerSnap = await getDoc(doc(db, 'publicCorners', handle));
      if (!cornerSnap.exists()) {
        const profileForCorner: UserProfile = {
          uid,
          displayName: String(userData.displayName || 'Writer'),
          handle,
          bio: String(userData.bio || ''),
          pronouns: String(userData.pronouns || ''),
          avatarColor: String(userData.avatarColor || '#d4a359'),
          theme: userData.theme || 'obsidian',
          defaultMood: userData.defaultMood || 'casual',
          corner: userData.corner || DEFAULT_WRITER_CORNER,
        };
        const cornerOk = await syncPublicCornerToCloud(profileForCorner, uid);
        if (cornerOk) {
          profileMigrated = true;
        }
      }

      if (profileMigrated) {
        report.migratedProfiles += 1;
      }
    }
  } catch (err) {
    report.errors.push(
      `Profile migration failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // 2. Legacy manuscripts, public books, and inline comment replies
  try {
    const ownedSnaps = await fetchAllDocsInQuery('documents', uid);
    for (const snap of ownedSnaps) {
      const data = snap.data();
      const docId = snap.id;
      const needsDocRevisionMigration =
        typeof data.activeRevisionId !== 'string' ||
        typeof data.revision !== 'number' ||
        typeof data.contentHash !== 'string';

      let hydrated: WritingDocument | null = null;
      if (needsDocRevisionMigration || Boolean(data.isPublic)) {
        const fetchRes = await fetchCloudDocumentById(docId);
        if (!fetchRes.ok || !fetchRes.data) {
          report.errors.push(
            `Document ${docId} could not be hydrated for migration: ${
              fetchRes.error || 'Unknown error'
            }`
          );
          continue;
        }
        hydrated = fetchRes.data;
      }

      if (hydrated && needsDocRevisionMigration) {
        const syncRes = await syncDocumentToCloud(hydrated, uid, { forceOverwrite: true });
        if (syncRes.ok) {
          hydrated = {
            ...hydrated,
            revision: syncRes.revision ?? hydrated.revision,
            activeRevisionId: syncRes.activeRevisionId ?? hydrated.activeRevisionId,
            contentHash: syncRes.contentHash ?? hydrated.contentHash,
          };
          report.migratedDocuments += 1;
        } else {
          report.errors.push(
            `Document ${docId} revision migration failed: ${syncRes.error || 'Unknown error'}`
          );
        }
      } else if (!needsDocRevisionMigration) {
        report.skippedDocuments += 1;
      }

      if (hydrated && Boolean(data.isPublic)) {
        const pubRes = await migrateLegacyPublicBookIfNeeded(hydrated, uid);
        if (pubRes.migrated) {
          report.migratedPublicBooks += 1;
        } else if (pubRes.error) {
          report.errors.push(pubRes.error);
        }
      }

      // 3. Migrate legacy inline comment replies into /replies subcollection
      try {
        const commentsSnap = await getDocs(collection(db, 'documents', docId, 'comments'));
        for (const cDoc of commentsSnap.docs) {
          const cData = cDoc.data();
          if (!Array.isArray(cData.replies) || cData.replies.length === 0) continue;

          let migratedForThisComment = 0;
          for (let i = 0; i < cData.replies.length; i += 1) {
            const rawReply = cData.replies[i];
            if (!rawReply || typeof rawReply.body !== 'string' || !rawReply.body.trim()) continue;
            const replyId =
              typeof rawReply.id === 'string' && rawReply.id.trim()
                ? rawReply.id.trim()
                : `legacy_rep_${i}`;
            const existingReplySnap = await getDoc(
              doc(db, 'documents', docId, 'comments', cDoc.id, 'replies', replyId)
            );
            if (!existingReplySnap.exists()) {
              const repRes = await syncCommentReplyToCloud(
                docId,
                cDoc.id,
                {
                  id: replyId,
                  authorName: String(rawReply.authorName || 'Reader'),
                  body: rawReply.body,
                },
                uid,
                'documents'
              );
              if (repRes.ok) {
                migratedForThisComment += 1;
                report.migratedReplies += 1;
              } else {
                report.errors.push(
                  `Reply ${replyId} on comment ${cDoc.id} failed to migrate: ${repRes.error}`
                );
              }
            }
          }
          if (migratedForThisComment > 0) {
            report.migratedComments += 1;
          }
        }
      } catch (err) {
        report.errors.push(
          `Comment migration failed on ${docId}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    }
  } catch (err) {
    report.errors.push(
      `Manuscript query during migration failed: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  return report;
}
