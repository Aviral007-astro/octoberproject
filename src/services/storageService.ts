import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type CollectionReference,
  type DocumentData,
  type Firestore,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db as defaultDb, handleFirestoreError, OperationType } from '../firebase';
import { sanitizeRichHtml, sanitizeSvgMarkup } from '../utils/htmlSanitizer';
import {
  buildChunkedPublicChapters,
  buildRevisionId,
  buildSanitizedPublicBookSnapshot,
  clampInviteExpiryDays,
  computeContentHash,
  detectSyncConflict,
  MANUSCRIPT_CHUNK_SIZE,
  ManuscriptLimitError,
  MAX_MANUSCRIPT_SECTIONS,
  reassembleAndValidateChapters,
  reassembleAndValidateChunks,
  splitContentIntoChunks,
} from '../utils/manuscriptSyncEngine';
import {
  BUILTIN_STICKERS,
  DEFAULT_WRITER_CORNER,
  SEED_CARDS,
  SEED_COMMENTS,
  SEED_COMMUNITIES,
  SEED_CRITIQUE_EXCHANGE,
  SEED_CURATED_BOOKSHELVES,
  SEED_DICTIONARY,
  SEED_DOCUMENTS,
  SEED_DRAFTS,
  SEED_GUESTBOOK,
  SEED_LIBRARY_DOCUMENTS,
  SEED_MOODBOARD,
  SEED_OUTLINE_COLUMNS,
  SEED_POSTS,
  SEED_TIMELINE_EVENTS,
  SEED_VERSIONS,
  SEED_WRITING_GROUPS,
} from '../data/seedData';
import {
  ActivityInboxItem,
  BetaReaderInvite,
  CritiqueExchangeItem,
  CritiqueHighlight,
  CritiqueResponse,
  CuratedBookshelf,
  CustomFontAsset,
  CustomSticker,
  DictionaryEntry,
  DocumentChatMessage,
  DocumentComment,
  DocumentDraft,
  DocumentShareInvite,
  DocumentVersion,
  ForumCommunity,
  ForumPost,
  ForumReply,
  GuestbookEntry,
  GuestMigrationCandidate,
  ManuscriptSection,
  MoodboardConnection,
  MoodboardItem,
  OctoberIslandData,
  OutlineColumn,
  PublicCornerRecord,
  PublishedOctoberSkin,
  SafetyReport,
  ServiceResult,
  StoryCard,
  SyncConflictRecord,
  TimelineEvent,
  UserProfile,
  WritingDocument,
  WritingGroup,
} from '../types';
import {
  createIslandFromTemplate,
  createStarterCommunityIslands,
  sanitizeIslandData,
} from '../utils/islandTerrain';
import {
  DEFAULT_CUSTOMIZATION,
  SEED_PUBLISHED_SKINS,
  sanitizeMediaUrl,
  validateCustomizationInput,
} from '../utils/notebookCustomizer';
import {
  clearScopedStorage,
  dequeuePendingDocSync,
  enqueuePendingDocSync,
  getActiveStorageScope,
  getPendingDocSyncIds,
  hydrateScopeFromIndexedDB,
  makeId,
  markSyncFailure,
  markSyncStart,
  markSyncSuccess,
  readFromSpecificScope,
  readScopedJson,
  setActiveStorageScope,
  writeScopedJson,
  writeScopedJsonConfirmed,
  writeToSpecificScopeConfirmed,
} from './localFirstStore';

export { makeId, setActiveStorageScope, getActiveStorageScope };

let db: Firestore = defaultDb;

/**
 * Allows emulator integration tests to run the real storageService functions
 * against a live Firestore Emulator client instance.
 */
export function setFirestoreDbForTesting(customDb: Firestore | null): void {
  db = customDb || defaultDb;
}

export function getActiveFirestoreDb(): Firestore {
  return db;
}

export class ManuscriptIntegrityError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ManuscriptIntegrityError';
    this.code = code;
  }
}

class ConflictAbortError extends Error {
  public readonly remoteData: Record<string, any>;

  constructor(remoteData: Record<string, any>) {
    super('Concurrent modification detected inside Firestore transaction.');
    this.name = 'ConflictAbortError';
    this.remoteData = remoteData;
  }
}

async function fetchAllPaginatedDocs(
  colRef: CollectionReference<DocumentData>,
  constraints: QueryConstraint[] = [],
  pageSize = 250,
  maxPages = 250
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const all: QueryDocumentSnapshot<DocumentData>[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;

  for (let page = 0; page < maxPages; page += 1) {
    const pageConstraints: QueryConstraint[] = [...constraints];
    if (cursor) {
      pageConstraints.push(startAfter(cursor));
    }
    pageConstraints.push(limit(pageSize));
    const snap = await getDocs(query(colRef, ...pageConstraints));
    if (snap.empty) break;
    all.push(...snap.docs);
    if (snap.docs.length < pageSize) break;
    cursor = snap.docs[snap.docs.length - 1];
    if (page === maxPages - 1) {
      throw new ManuscriptIntegrityError(
        'PAGINATION_LIMIT_EXCEEDED',
        `Collection exceeded maximum pagination window (${maxPages * pageSize} records).`
      );
    }
  }
  return all;
}

async function commitBatchedOps(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  batchSize = 350
): Promise<void> {
  for (let i = 0; i < ops.length; i += batchSize) {
    const batch = writeBatch(db);
    ops.slice(i, i + batchSize).forEach((fn) => fn(batch));
    await batch.commit();
  }
}

async function deleteCollectionDocs(
  colRef: CollectionReference<DocumentData>,
  constraints: QueryConstraint[] = []
): Promise<void> {
  const docs = await fetchAllPaginatedDocs(colRef, constraints);
  if (docs.length === 0) return;
  const ops = docs.map((d) => (batch: ReturnType<typeof writeBatch>) => batch.delete(d.ref));
  await commitBatchedOps(ops);
}

const KEYS = {
  DOCS: 'docs_v2',
  DRAFTS: 'drafts_v2',
  COMMENTS: 'comments_v2',
  VERSIONS: 'versions_v2',
  CHAT: 'chat_v2',
  CARDS: 'cards_v2',
  MOODBOARD: 'moodboard_v2',
  MOODBOARD_CONNECTIONS: 'mb_connections_v2',
  MOODBOARD_PALETTE: 'palette_v2',
  STICKERS: 'custom_stickers_v2',
  COMMUNITIES: 'communities_v2',
  JOINED_COMMUNITIES: 'joined_communities_v2',
  WRITING_GROUPS: 'writing_groups_v2',
  POSTS: 'posts_v2',
  PROFILE: 'profile_v2',
  SKINS: 'published_skins_v2',
  TIMELINE: 'timeline_v2',
  CUSTOM_FONTS: 'custom_fonts_v2',
  DICTIONARY: 'dictionary_v2',
  BOOKSHELVES: 'bookshelves_v2',
  CRITIQUE_QUEUE: 'critique_queue_v2',
  OUTLINE_COLUMNS: 'outline_columns_v2',
  INBOX: 'inbox_v2',
};

const LEGACY_KEYS: Record<keyof typeof KEYS, string> = {
  DOCS: 'october_docs_v1',
  DRAFTS: 'october_drafts_v1',
  COMMENTS: 'october_comments_v1',
  VERSIONS: 'october_versions_v1',
  CHAT: 'october_chat_v1',
  CARDS: 'october_cards_v1',
  MOODBOARD: 'october_moodboard_v1',
  MOODBOARD_CONNECTIONS: 'october_mb_connections_v1',
  MOODBOARD_PALETTE: 'october_palette_v1',
  STICKERS: 'october_custom_stickers_v1',
  COMMUNITIES: 'october_communities_v1',
  JOINED_COMMUNITIES: 'october_joined_communities_v1',
  WRITING_GROUPS: 'october_writing_groups_v1',
  POSTS: 'october_posts_v1',
  PROFILE: 'october_profile_v1',
  SKINS: 'october_published_skins_v1',
  TIMELINE: 'october_timeline_v1',
  CUSTOM_FONTS: 'october_custom_fonts_v1',
  DICTIONARY: 'october_dictionary_v1',
  BOOKSHELVES: 'october_bookshelves_v1',
  CRITIQUE_QUEUE: 'october_critique_queue_v1',
  OUTLINE_COLUMNS: 'october_outline_columns_v1',
  INBOX: 'october_inbox_v1',
};

export async function hydrateAccountStorage(uid: string | null | undefined): Promise<void> {
  const scope = setActiveStorageScope(uid);
  await hydrateScopeFromIndexedDB(Object.values(KEYS), scope);
}

export function countWordsFromHtml(html: string): number {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || makeId('item');
}

export function normalizeHandle(raw: string): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_.-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 40);
  return cleaned.length >= 2 ? cleaned : 'october_writer';
}

export function slugifyBookTitle(title: string, fallbackId: string): string {
  const base = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const suffix = sanitizeId(fallbackId).slice(-6).toLowerCase();
  return base ? `${base}-${suffix}` : sanitizeId(fallbackId).toLowerCase();
}

function isPermissionErr(err: unknown): boolean {
  return err instanceof Error && err.message.toLowerCase().includes('permission');
}

function isGuestScope(): boolean {
  return getActiveStorageScope() === 'guest';
}

// ============================================================================
// Account-Isolated Local-First Getters & Setters (IndexedDB + Scoped Mirror)
// ============================================================================

export function loadLocalDocuments(includeStarterSeeds = true): WritingDocument[] {
  const docs = readScopedJson<WritingDocument[] | null>(KEYS.DOCS, null, LEGACY_KEYS.DOCS);
  if (docs === null) {
    if (isGuestScope() && includeStarterSeeds) {
      const initial = [...SEED_DOCUMENTS];
      writeScopedJson(KEYS.DOCS, initial);
      return initial;
    }
    return [];
  }
  return docs;
}

export function saveLocalDocuments(docs: WritingDocument[]): void {
  writeScopedJson(KEYS.DOCS, docs);
}

export async function saveLocalDocumentsConfirmed(docs: WritingDocument[]): Promise<boolean> {
  return writeScopedJsonConfirmed(KEYS.DOCS, docs);
}

export async function hydrateGuestScopeForMigration(): Promise<void> {
  await hydrateScopeFromIndexedDB([KEYS.DOCS], 'guest');
}

export function getGuestMigrationCandidates(): GuestMigrationCandidate[] {
  const guestDocs = readFromSpecificScope<WritingDocument[]>('guest', KEYS.DOCS, []);
  if (!Array.isArray(guestDocs)) return [];
  return guestDocs
    .filter((d) => !d.isDemoSample && (d.wordCount > 0 || (d.title && d.title !== 'Untitled')))
    .map((d) => ({
      id: d.id,
      title: d.title || 'Untitled Manuscript',
      wordCount: d.wordCount || countWordsFromHtml(d.contentHtml || ''),
      updatedAt: d.updatedAt || Date.now(),
    }));
}

export async function migrateGuestDocumentsToActiveAccount(
  docIds: string[],
  targetUid: string,
  profile: Pick<UserProfile, 'displayName' | 'handle'>,
  removeFromGuest = true
): Promise<WritingDocument[]> {
  if (!targetUid || targetUid === 'local-writer' || docIds.length === 0) return [];
  const selectedSet = new Set(docIds);
  const guestDocs = readFromSpecificScope<WritingDocument[]>('guest', KEYS.DOCS, []);
  const toMigrate = guestDocs.filter((d) => selectedSet.has(d.id));
  if (toMigrate.length === 0) return [];

  const existingAccountDocs = loadLocalDocuments(false);
  const existingIds = new Set(existingAccountDocs.map((d) => d.id));
  const now = Date.now();

  const migratedDocs: WritingDocument[] = toMigrate.map((d) => {
    const newId = existingIds.has(d.id) ? makeId('doc') : d.id;
    return {
      ...d,
      id: newId,
      ownerId: targetUid,
      ownerName: profile.displayName || d.ownerName || 'Writer',
      ownerHandle: normalizeHandle(profile.handle || d.ownerHandle || 'writer'),
      isDemoSample: false,
      isPublic: false,
      visibility: 'private',
      revision: 1,
      lastSyncedRevision: 0,
      contentHash: computeContentHash(d.contentHtml || '', d.sections, d.title),
      updatedAt: now,
    };
  });

  const merged = [...migratedDocs, ...existingAccountDocs];
  await saveLocalDocumentsConfirmed(merged);

  if (removeFromGuest) {
    const remainingGuest = guestDocs.filter((d) => !selectedSet.has(d.id));
    await writeToSpecificScopeConfirmed('guest', KEYS.DOCS, remainingGuest);
  }

  for (const docItem of migratedDocs) {
    await syncDocumentToCloud(docItem, targetUid, { forceOverwrite: true });
  }

  return migratedDocs;
}

export function loadLocalDrafts(): Record<string, DocumentDraft[]> {
  const d = readScopedJson<Record<string, DocumentDraft[]> | null>(
    KEYS.DRAFTS,
    null,
    LEGACY_KEYS.DRAFTS
  );
  if (d === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.DRAFTS, SEED_DRAFTS);
      return SEED_DRAFTS;
    }
    return {};
  }
  return d;
}

export function saveLocalDrafts(drafts: Record<string, DocumentDraft[]>): void {
  writeScopedJson(KEYS.DRAFTS, drafts);
}

export function loadLocalComments(): Record<string, DocumentComment[]> {
  const c = readScopedJson<Record<string, DocumentComment[]> | null>(
    KEYS.COMMENTS,
    null,
    LEGACY_KEYS.COMMENTS
  );
  if (c === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.COMMENTS, SEED_COMMENTS);
      return SEED_COMMENTS;
    }
    return {};
  }
  return c;
}

export function saveLocalComments(comments: Record<string, DocumentComment[]>): void {
  writeScopedJson(KEYS.COMMENTS, comments);
}

export function loadLocalVersions(): Record<string, DocumentVersion[]> {
  const v = readScopedJson<Record<string, DocumentVersion[]> | null>(
    KEYS.VERSIONS,
    null,
    LEGACY_KEYS.VERSIONS
  );
  if (v === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.VERSIONS, SEED_VERSIONS);
      return SEED_VERSIONS;
    }
    return {};
  }
  return v;
}

export function saveLocalVersions(versions: Record<string, DocumentVersion[]>): void {
  writeScopedJson(KEYS.VERSIONS, versions);
}

export function loadLocalChat(): Record<string, DocumentChatMessage[]> {
  return readScopedJson<Record<string, DocumentChatMessage[]>>(KEYS.CHAT, {}, LEGACY_KEYS.CHAT);
}

export function saveLocalChat(chat: Record<string, DocumentChatMessage[]>): void {
  writeScopedJson(KEYS.CHAT, chat);
}

export function loadLocalCards(): StoryCard[] {
  const cards = readScopedJson<StoryCard[] | null>(KEYS.CARDS, null, LEGACY_KEYS.CARDS);
  if (cards === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.CARDS, SEED_CARDS);
      return SEED_CARDS;
    }
    return [];
  }
  return cards;
}

export function saveLocalCards(cards: StoryCard[]): void {
  writeScopedJson(KEYS.CARDS, cards);
}

export function loadLocalMoodboard(): MoodboardItem[] {
  const items = readScopedJson<MoodboardItem[] | null>(
    KEYS.MOODBOARD,
    null,
    LEGACY_KEYS.MOODBOARD
  );
  if (items === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.MOODBOARD, SEED_MOODBOARD);
      return SEED_MOODBOARD;
    }
    return [];
  }
  return items.map((item, idx) => ({
    ...item,
    x: typeof item.x === 'number' ? item.x : 60 + (idx % 3) * 300,
    y: typeof item.y === 'number' ? item.y : 60 + Math.floor(idx / 3) * 260,
    width: typeof item.width === 'number' ? item.width : 250,
    rotation: typeof item.rotation === 'number' ? item.rotation : 0,
  }));
}

export function saveLocalMoodboard(items: MoodboardItem[]): void {
  writeScopedJson(KEYS.MOODBOARD, items);
}

export function loadLocalMoodboardConnections(): MoodboardConnection[] {
  const conns = readScopedJson<MoodboardConnection[] | null>(
    KEYS.MOODBOARD_CONNECTIONS,
    null,
    LEGACY_KEYS.MOODBOARD_CONNECTIONS
  );
  if (conns === null) {
    if (isGuestScope()) {
      const initial: MoodboardConnection[] = [
        { id: 'conn-seed-1', fromId: 'mb-1', toId: 'mb-2' },
        { id: 'conn-seed-2', fromId: 'mb-2', toId: 'mb-5' },
      ];
      writeScopedJson(KEYS.MOODBOARD_CONNECTIONS, initial);
      return initial;
    }
    return [];
  }
  return conns;
}

export function saveLocalMoodboardConnections(conns: MoodboardConnection[]): void {
  writeScopedJson(KEYS.MOODBOARD_CONNECTIONS, conns);
}

export function loadLocalPalette(): string[] {
  return readScopedJson<string[]>(
    KEYS.MOODBOARD_PALETTE,
    ['#141416', '#E5A93B', '#C85A32', '#8FB996', '#3B5B8C', '#F4F1EA'],
    LEGACY_KEYS.MOODBOARD_PALETTE
  );
}

export function saveLocalPalette(palette: string[]): void {
  writeScopedJson(KEYS.MOODBOARD_PALETTE, palette);
}

export function loadLocalOutlineColumns(): OutlineColumn[] {
  const cols = readScopedJson<OutlineColumn[] | null>(
    KEYS.OUTLINE_COLUMNS,
    null,
    LEGACY_KEYS.OUTLINE_COLUMNS
  );
  if (cols === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.OUTLINE_COLUMNS, SEED_OUTLINE_COLUMNS);
      return SEED_OUTLINE_COLUMNS;
    }
    return [];
  }
  return cols;
}

export function saveLocalOutlineColumns(cols: OutlineColumn[]): void {
  writeScopedJson(KEYS.OUTLINE_COLUMNS, cols);
}

export function loadLocalStickers(): CustomSticker[] {
  const custom = readScopedJson<CustomSticker[]>(KEYS.STICKERS, [], LEGACY_KEYS.STICKERS);
  return [...custom, ...BUILTIN_STICKERS];
}

export function saveLocalCustomSticker(sticker: CustomSticker): CustomSticker[] {
  const custom = readScopedJson<CustomSticker[]>(KEYS.STICKERS, [], LEGACY_KEYS.STICKERS);
  const next = [sticker, ...custom.filter((s) => s.id !== sticker.id)];
  writeScopedJson(KEYS.STICKERS, next);
  return [...next, ...BUILTIN_STICKERS];
}

export function loadLocalCommunities(): ForumCommunity[] {
  return readScopedJson<ForumCommunity[]>(KEYS.COMMUNITIES, [], LEGACY_KEYS.COMMUNITIES);
}

export function saveLocalCommunities(comms: ForumCommunity[]): void {
  writeScopedJson(KEYS.COMMUNITIES, comms);
}

export function loadLocalJoinedCommunities(): string[] {
  return readScopedJson<string[]>(KEYS.JOINED_COMMUNITIES, [], LEGACY_KEYS.JOINED_COMMUNITIES);
}

export function saveLocalJoinedCommunities(ids: string[]): void {
  writeScopedJson(KEYS.JOINED_COMMUNITIES, ids);
}

export function loadLocalWritingGroups(): WritingGroup[] {
  return readScopedJson<WritingGroup[]>(KEYS.WRITING_GROUPS, [], LEGACY_KEYS.WRITING_GROUPS);
}

export function saveLocalWritingGroups(groups: WritingGroup[]): void {
  writeScopedJson(KEYS.WRITING_GROUPS, groups);
}

export function loadLocalPosts(): ForumPost[] {
  return readScopedJson<ForumPost[]>(KEYS.POSTS, [], LEGACY_KEYS.POSTS);
}

export function saveLocalPosts(posts: ForumPost[]): void {
  writeScopedJson(KEYS.POSTS, posts);
}

export function loadLocalProfile(fallbackUid = 'local-writer'): UserProfile {
  const defaultProfile: UserProfile = {
    uid: fallbackUid,
    displayName: 'Writer',
    handle: 'october_writer',
    bio: 'Collecting late-night drafts, unsent letters, and story fragments.',
    pronouns: '',
    avatarColor: '#E5A93B',
    theme: 'obsidian',
    defaultMood: 'casual',
    critiqueKarma: 2,
    workspaceMode: 'simple',
    aiHelperEnabled: false,
    aiConsentGranted: false,
    showDemoSamples: true,
    followedHandles: [],
    joinedCommunityIds: [],
    corner: DEFAULT_WRITER_CORNER,
    guestbook: isGuestScope() ? SEED_GUESTBOOK : [],
  };
  const profile = readScopedJson<UserProfile>(KEYS.PROFILE, defaultProfile, LEGACY_KEYS.PROFILE);
  const validThemes = new Set([
    'obsidian',
    'paper',
    'matcha',
    'twilight',
    'espresso',
    'velvet',
    'nordic',
    'sepia',
  ]);
  return {
    ...defaultProfile,
    ...profile,
    theme: validThemes.has(profile.theme) ? profile.theme : 'obsidian',
    avatarColor: profile.avatarColor === '#F2A8B6' ? '#E5A93B' : profile.avatarColor || '#E5A93B',
    critiqueKarma: typeof profile.critiqueKarma === 'number' ? profile.critiqueKarma : 2,
    workspaceMode: profile.workspaceMode === 'advanced' ? 'advanced' : 'simple',
    aiHelperEnabled: Boolean(profile.aiHelperEnabled),
    aiConsentGranted: Boolean(profile.aiConsentGranted),
    showDemoSamples: profile.showDemoSamples !== false,
    followedHandles: Array.isArray(profile.followedHandles) ? profile.followedHandles : [],
    joinedCommunityIds: Array.isArray(profile.joinedCommunityIds) ? profile.joinedCommunityIds : [],
    corner: profile.corner || DEFAULT_WRITER_CORNER,
    guestbook: Array.isArray(profile.guestbook) ? profile.guestbook : [],
  };
}

export function saveLocalProfile(profile: UserProfile): void {
  writeScopedJson(KEYS.PROFILE, profile);
}

export function loadLocalPublishedSkins(): PublishedOctoberSkin[] {
  const skins = readScopedJson<PublishedOctoberSkin[]>(KEYS.SKINS, [], LEGACY_KEYS.SKINS);
  const existingIds = new Set(skins.map((s) => s.id));
  const missingSeeds = SEED_PUBLISHED_SKINS.filter((seed) => !existingIds.has(seed.id)).map(
    (seed) => ({ ...seed, isBuiltinShowcase: true })
  );
  const merged = [...skins, ...missingSeeds];
  return merged.map((skin) => {
    const validated = validateCustomizationInput(skin.customization);
    return {
      ...skin,
      customization: validated.ok ? validated.config : DEFAULT_CUSTOMIZATION,
    };
  });
}

export function saveLocalPublishedSkins(skins: PublishedOctoberSkin[]): void {
  writeScopedJson(KEYS.SKINS, skins);
}

export function loadLocalTimelineEvents(): TimelineEvent[] {
  const events = readScopedJson<TimelineEvent[] | null>(
    KEYS.TIMELINE,
    null,
    LEGACY_KEYS.TIMELINE
  );
  if (events === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.TIMELINE, SEED_TIMELINE_EVENTS);
      return SEED_TIMELINE_EVENTS;
    }
    return [];
  }
  return events;
}

export function saveLocalTimelineEvents(events: TimelineEvent[]): void {
  writeScopedJson(KEYS.TIMELINE, events);
}

export function loadLocalCustomFonts(): CustomFontAsset[] {
  return readScopedJson<CustomFontAsset[]>(KEYS.CUSTOM_FONTS, [], LEGACY_KEYS.CUSTOM_FONTS);
}

export function saveLocalCustomFonts(fonts: CustomFontAsset[]): void {
  writeScopedJson(KEYS.CUSTOM_FONTS, fonts);
}

export function loadLocalDictionary(): DictionaryEntry[] {
  const entries = readScopedJson<DictionaryEntry[] | null>(
    KEYS.DICTIONARY,
    null,
    LEGACY_KEYS.DICTIONARY
  );
  if (entries === null) {
    if (isGuestScope()) {
      writeScopedJson(KEYS.DICTIONARY, SEED_DICTIONARY);
      return SEED_DICTIONARY;
    }
    return [];
  }
  return entries;
}

export function saveLocalDictionary(entries: DictionaryEntry[]): void {
  writeScopedJson(KEYS.DICTIONARY, entries);
}

export function loadLocalBookshelves(): CuratedBookshelf[] {
  return readScopedJson<CuratedBookshelf[]>(KEYS.BOOKSHELVES, [], LEGACY_KEYS.BOOKSHELVES);
}

export function saveLocalBookshelves(shelves: CuratedBookshelf[]): void {
  writeScopedJson(KEYS.BOOKSHELVES, shelves);
}

export function loadLocalCritiqueQueue(): CritiqueExchangeItem[] {
  return readScopedJson<CritiqueExchangeItem[]>(
    KEYS.CRITIQUE_QUEUE,
    [],
    LEGACY_KEYS.CRITIQUE_QUEUE
  );
}

export function saveLocalCritiqueQueue(queue: CritiqueExchangeItem[]): void {
  writeScopedJson(KEYS.CRITIQUE_QUEUE, queue);
}

export function loadLocalInbox(): ActivityInboxItem[] {
  return readScopedJson<ActivityInboxItem[]>(KEYS.INBOX, [], LEGACY_KEYS.INBOX);
}

export function saveLocalInbox(items: ActivityInboxItem[]): void {
  writeScopedJson(KEYS.INBOX, items);
}

export async function clearLocalCache(): Promise<void> {
  await clearScopedStorage();
}

export function getDemoSampleBundle() {
  return {
    libraryDocs: SEED_LIBRARY_DOCUMENTS,
    bookshelves: SEED_CURATED_BOOKSHELVES,
    critiques: SEED_CRITIQUE_EXCHANGE,
    communities: SEED_COMMUNITIES,
    posts: SEED_POSTS,
    groups: SEED_WRITING_GROUPS,
  };
}

export function exportAllStoredData(): string {
  return JSON.stringify(
    {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      profile: loadLocalProfile(),
      documents: loadLocalDocuments(false),
      drafts: loadLocalDrafts(),
      versions: loadLocalVersions(),
      comments: loadLocalComments(),
      chat: loadLocalChat(),
      cards: loadLocalCards(),
      timelineEvents: loadLocalTimelineEvents(),
      moodboard: loadLocalMoodboard(),
      moodboardConnections: loadLocalMoodboardConnections(),
      moodboardPalette: loadLocalPalette(),
      outlineColumns: loadLocalOutlineColumns(),
      customFonts: loadLocalCustomFonts(),
      customDictionary: loadLocalDictionary(),
      curatedBookshelves: loadLocalBookshelves(),
      writingGroups: loadLocalWritingGroups(),
    },
    null,
    2
  );
}

// ============================================================================
// Lossless Private Manuscripts (/documents) + Separated Public Editions (/publicBooks)
// ============================================================================

export interface DocumentSyncResult {
  ok: boolean;
  revision?: number;
  activeRevisionId?: string;
  contentHash?: string;
  conflict?: SyncConflictRecord;
  queuedOffline?: boolean;
  error?: string;
}

export interface PublishBookResult {
  ok: boolean;
  editionId?: string;
  publishedRevision?: number;
  contentHash?: string;
  error?: string;
}

function parseCoverDesign(rawObj: unknown, rawJson: unknown): WritingDocument['coverDesign'] {
  const source =
    rawObj && typeof rawObj === 'object'
      ? (rawObj as WritingDocument['coverDesign'])
      : typeof rawJson === 'string' && rawJson.trim()
      ? (() => {
          try {
            return JSON.parse(rawJson) as WritingDocument['coverDesign'];
          } catch {
            return undefined;
          }
        })()
      : undefined;
  if (!source || typeof source !== 'object') return undefined;
  return {
    ...source,
    drawingDataUrl: source.drawingDataUrl ? sanitizeMediaUrl(source.drawingDataUrl) : undefined,
  };
}

function hydrateDocumentFromSnapshot(
  data: Record<string, any>,
  sections?: ManuscriptSection[],
  reassembledRootHtml?: string
): WritingDocument {
  const sortedSections = sections && sections.length > 0 ? sections : undefined;
  const rawHtml =
    reassembledRootHtml && reassembledRootHtml.length > 0
      ? reassembledRootHtml
      : typeof data.contentHtml === 'string' && data.contentHtml.trim()
      ? data.contentHtml
      : sortedSections && sortedSections.length > 0
      ? sortedSections
          .filter((s) => s.kind === 'chapter' || s.kind === 'scene')
          .map((s) => s.contentHtml)
          .join('\n')
      : '';

  const visibility =
    data.visibility === 'public-library' ||
    data.visibility === 'restricted-link' ||
    data.visibility === 'private'
      ? data.visibility
      : data.isPublic
      ? 'public-library'
      : 'private';

  const rev = typeof data.revision === 'number' ? data.revision : 1;

  return {
    id: data.id,
    slug: typeof data.slug === 'string' ? data.slug : undefined,
    ownerId: data.ownerId,
    ownerName: data.ownerName || 'Writer',
    ownerHandle: typeof data.ownerHandle === 'string' ? data.ownerHandle : undefined,
    title: data.title || 'Untitled',
    mood: data.mood || 'casual',
    contentHtml: sanitizeRichHtml(rawHtml),
    synopsis: data.synopsis || '',
    coverUrl: sanitizeMediaUrl(data.coverUrl || ''),
    coverDesign: parseCoverDesign(data.coverDesign, data.coverDesignJson),
    wordCount: typeof data.wordCount === 'number' ? data.wordCount : countWordsFromHtml(rawHtml),
    wordGoal: typeof data.wordGoal === 'number' ? data.wordGoal : 500,
    isPublic: visibility === 'public-library' && Boolean(data.isPublic),
    visibility,
    readingCircleEnabled: Boolean(data.readingCircleEnabled),
    collaboratorIds: Array.isArray(data.collaboratorIds) ? data.collaboratorIds : [],
    tags: Array.isArray(data.tags) ? data.tags : [],
    stickers: Array.isArray(data.stickers) ? data.stickers : [],
    marginNotes: typeof data.marginNotes === 'string' ? data.marginNotes : '',
    sections: sortedSections,
    publication:
      data.publication && typeof data.publication === 'object' ? data.publication : undefined,
    writingRoom:
      data.writingRoom && typeof data.writingRoom === 'object' ? data.writingRoom : undefined,
    betaInvites: Array.isArray(data.betaInvites) ? data.betaInvites : undefined,
    cuttings: Array.isArray(data.cuttings) ? data.cuttings : undefined,
    inspirations: Array.isArray(data.inspirations) ? data.inspirations : undefined,
    letterMeta:
      data.letterMeta && typeof data.letterMeta === 'object' ? data.letterMeta : undefined,
    diaryMeta: data.diaryMeta && typeof data.diaryMeta === 'object' ? data.diaryMeta : undefined,
    revision: rev,
    lastSyncedRevision: rev,
    activeRevisionId:
      typeof data.activeRevisionId === 'string' ? data.activeRevisionId : undefined,
    sectionCount:
      typeof data.sectionCount === 'number'
        ? data.sectionCount
        : sortedSections
        ? sortedSections.length
        : 0,
    contentHash:
      typeof data.contentHash === 'string'
        ? data.contentHash
        : computeContentHash(rawHtml, sortedSections, data.title || ''),
    publishedRevision:
      typeof data.publishedRevision === 'number' ? data.publishedRevision : undefined,
    publishedEditionId:
      typeof data.publishedEditionId === 'string' ? data.publishedEditionId : undefined,
    publishedContentHash:
      typeof data.publishedContentHash === 'string' ? data.publishedContentHash : undefined,
    publishedAt: data.publishedAt?.toMillis?.() || undefined,
    createdAt: data.createdAt?.toMillis?.() || Date.now(),
    updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
  };
}

function hydratePublicBookSnapshot(
  data: Record<string, any>,
  chapters?: ManuscriptSection[]
): WritingDocument {
  const sortedChapters = chapters && chapters.length > 0 ? chapters : undefined;
  const fullHtml =
    sortedChapters && sortedChapters.length > 0
      ? sortedChapters.map((c) => c.contentHtml).join('\n')
      : typeof data.contentPreviewHtml === 'string'
      ? data.contentPreviewHtml
      : '';

  return {
    id: data.id || data.docId,
    slug: typeof data.slug === 'string' ? data.slug : undefined,
    ownerId: data.ownerId,
    ownerName: data.ownerName || 'Writer',
    ownerHandle: typeof data.ownerHandle === 'string' ? data.ownerHandle : undefined,
    title: data.title || 'Untitled',
    mood: data.mood || 'novel',
    contentHtml: sanitizeRichHtml(fullHtml),
    synopsis: data.synopsis || '',
    coverUrl: sanitizeMediaUrl(data.coverUrl || ''),
    coverDesign: parseCoverDesign(undefined, data.coverDesignJson),
    wordCount: typeof data.wordCount === 'number' ? data.wordCount : countWordsFromHtml(fullHtml),
    wordGoal: 500,
    isPublic: true,
    visibility: 'public-library',
    readingCircleEnabled: Boolean(data.readingCircleEnabled),
    collaboratorIds: [],
    tags: Array.isArray(data.tags) ? data.tags : [],
    stickers: [],
    marginNotes: '',
    sections: sortedChapters,
    publication:
      data.publication && typeof data.publication === 'object' ? data.publication : undefined,
    inspirations: Array.isArray(data.inspirations) ? data.inspirations : undefined,
    revision: typeof data.publishedRevision === 'number' ? data.publishedRevision : 1,
    publishedRevision: typeof data.publishedRevision === 'number' ? data.publishedRevision : 1,
    publishedEditionId:
      typeof data.activeEditionId === 'string' ? data.activeEditionId : undefined,
    publishedContentHash: typeof data.contentHash === 'string' ? data.contentHash : undefined,
    createdAt: data.createdAt?.toMillis?.() || Date.now(),
    updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
  };
}

function stripUndefinedDeep<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(obj as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    });
    return out as T;
  }
  return obj;
}

async function fetchDocumentContentChunks(
  docId: string,
  options?: {
    activeRevisionId?: string;
    expectedTotalChunks?: number;
  }
): Promise<string> {
  const safeDocId = sanitizeId(docId);
  const colRef = options?.activeRevisionId
    ? collection(db, 'documents', safeDocId, 'revisions', sanitizeId(options.activeRevisionId), 'chunks')
    : collection(db, 'documents', safeDocId, 'contentChunks');

  const docs = await fetchAllPaginatedDocs(colRef, [orderBy('chunkIndex', 'asc')]);
  const rootDocs = docs.filter((d) => !d.data().sectionId);

  if (rootDocs.length === 0) {
    if (options?.expectedTotalChunks && options.expectedTotalChunks > 0) {
      throw new ManuscriptIntegrityError(
        'EMPTY_CHUNKS',
        `Expected ${options.expectedTotalChunks} manuscript content chunks for "${safeDocId}", found 0.`
      );
    }
    return '';
  }

  const expectedHash =
    typeof rootDocs[0].data().contentHash === 'string' ? rootDocs[0].data().contentHash : undefined;

  const validated = reassembleAndValidateChunks(
    rootDocs.map((d) => ({
      chunkIndex: Number(d.data().chunkIndex),
      totalChunks:
        typeof d.data().totalChunks === 'number' ? Number(d.data().totalChunks) : undefined,
      contentChunk: String(d.data().contentChunk || ''),
      contentHash: typeof d.data().contentHash === 'string' ? d.data().contentHash : undefined,
    })),
    {
      expectedTotalChunks: options?.expectedTotalChunks,
      expectedHash,
      label: `manuscript "${safeDocId}"`,
    }
  );

  if (!validated.ok) {
    throw new ManuscriptIntegrityError(validated.code, validated.error);
  }
  return validated.content;
}

export async function fetchDocumentSections(
  docId: string,
  options?: { activeRevisionId?: string; expectedSectionCount?: number }
): Promise<ManuscriptSection[]> {
  const safeDocId = sanitizeId(docId);
  const activeRevId = options?.activeRevisionId ? sanitizeId(options.activeRevisionId) : undefined;

  const secCol = activeRevId
    ? collection(db, 'documents', safeDocId, 'revisions', activeRevId, 'sections')
    : collection(db, 'documents', safeDocId, 'sections');

  const secDocs = await fetchAllPaginatedDocs(secCol, [orderBy('orderIndex', 'asc')]);

  if (secDocs.length === 0) {
    if (options?.expectedSectionCount && options.expectedSectionCount > 0) {
      throw new ManuscriptIntegrityError(
        'CHAPTER_COUNT_MISMATCH',
        `Incomplete manuscript "${safeDocId}": expected ${options.expectedSectionCount} sections, loaded 0.`
      );
    }
    return [];
  }

  if (
    typeof options?.expectedSectionCount === 'number' &&
    options.expectedSectionCount > 0 &&
    secDocs.length !== options.expectedSectionCount
  ) {
    throw new ManuscriptIntegrityError(
      'CHAPTER_COUNT_MISMATCH',
      `Incomplete manuscript "${safeDocId}": loaded ${secDocs.length} of ${options.expectedSectionCount} sections.`
    );
  }

  const needsSectionChunks = secDocs.some((d) => Number(d.data().chunkCount || 0) > 0);
  const chunkMap = new Map<
    string,
    Array<{ chunkIndex: number; totalChunks?: number; contentChunk: string; contentHash?: string }>
  >();

  if (needsSectionChunks) {
    const chunkCol = activeRevId
      ? collection(db, 'documents', safeDocId, 'revisions', activeRevId, 'chunks')
      : collection(db, 'documents', safeDocId, 'sectionChunks');
    const chunkDocs = await fetchAllPaginatedDocs(chunkCol);
    chunkDocs.forEach((cDoc) => {
      const cData = cDoc.data();
      const secId = String(cData.sectionId || '');
      if (!secId) return;
      const arr = chunkMap.get(secId) || [];
      arr.push({
        chunkIndex: Number(cData.chunkIndex),
        totalChunks:
          typeof cData.totalChunks === 'number' ? Number(cData.totalChunks) : undefined,
        contentChunk: String(cData.contentChunk || ''),
        contentHash: typeof cData.contentHash === 'string' ? cData.contentHash : undefined,
      });
      chunkMap.set(secId, arr);
    });
  }

  return secDocs.map((d) => {
    const data = d.data();
    const chunkCount = Number(data.chunkCount || 0);
    const expectedSecHash =
      typeof data.contentHash === 'string' && data.contentHash ? data.contentHash : undefined;

    let rawContent = '';
    if (chunkCount > 0) {
      const secChunks = chunkMap.get(data.id) || [];
      const validated = reassembleAndValidateChunks(secChunks, {
        expectedTotalChunks: chunkCount,
        expectedHash: expectedSecHash,
        label: `chapter "${data.title || data.id}"`,
      });
      if (!validated.ok) {
        throw new ManuscriptIntegrityError(validated.code, validated.error);
      }
      rawContent = validated.content;
    } else {
      rawContent = typeof data.contentHtml === 'string' ? data.contentHtml : '';
      if (expectedSecHash) {
        const actualHash = computeContentHash(rawContent);
        if (actualHash !== expectedSecHash) {
          throw new ManuscriptIntegrityError(
            'HASH_MISMATCH',
            `Integrity hash mismatch for chapter "${data.title || data.id}".`
          );
        }
      }
    }

    return {
      id: data.id,
      kind: data.kind || 'chapter',
      title: data.title || 'Untitled Chapter',
      summary: data.summary || '',
      status: data.status || 'draft',
      contentHtml: sanitizeRichHtml(rawContent),
      contentHash: expectedSecHash || computeContentHash(rawContent),
      chunkCount,
      wordCount: typeof data.wordCount === 'number' ? data.wordCount : 0,
      createdAt: data.createdAt?.toMillis?.() || Date.now(),
      updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
    } as ManuscriptSection;
  });
}

async function hydrateFullCloudDocument(
  docId: string,
  data: Record<string, any>
): Promise<WritingDocument> {
  const activeRevisionId =
    typeof data.activeRevisionId === 'string' && data.activeRevisionId
      ? data.activeRevisionId
      : undefined;
  const expectedSectionCount =
    typeof data.sectionCount === 'number'
      ? data.sectionCount
      : Array.isArray(data.sectionOrder)
      ? data.sectionOrder.length
      : 0;
  const expectedRootChunks = Number(data.contentChunkCount || 0);

  const [sections, reassembledRoot] = await Promise.all([
    expectedSectionCount > 0
      ? fetchDocumentSections(docId, { activeRevisionId, expectedSectionCount })
      : Promise.resolve(undefined),
    expectedRootChunks > 0
      ? fetchDocumentContentChunks(docId, {
          activeRevisionId,
          expectedTotalChunks: expectedRootChunks,
        })
      : Promise.resolve(undefined),
  ]);

  return hydrateDocumentFromSnapshot(data, sections, reassembledRoot);
}

/**
 * Fetches a single private manuscript by ID with strict chunk & hash validation.
 * Never silently returns partial or corrupted content.
 */
export async function fetchCloudDocumentById(
  docId: string
): Promise<ServiceResult<WritingDocument>> {
  const safeId = sanitizeId(docId);
  try {
    const snap = await getDoc(doc(db, 'documents', safeId));
    if (!snap.exists()) {
      return { ok: false, code: 'NOT_FOUND', error: 'Document not found in cloud.' };
    }
    const hydrated = await hydrateFullCloudDocument(safeId, snap.data());
    return { ok: true, data: hydrated };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load document from cloud.';
    const code = err instanceof ManuscriptIntegrityError ? err.code : 'FETCH_FAILED';
    return { ok: false, code, error: msg };
  }
}

async function cleanupDocumentRevision(docId: string, revId: string): Promise<void> {
  const safeDocId = sanitizeId(docId);
  const safeRevId = sanitizeId(revId);
  await Promise.all([
    deleteCollectionDocs(collection(db, 'documents', safeDocId, 'revisions', safeRevId, 'sections')).catch(
      () => {}
    ),
    deleteCollectionDocs(collection(db, 'documents', safeDocId, 'revisions', safeRevId, 'chunks')).catch(
      () => {}
    ),
  ]);
}

export async function syncDocumentToCloud(
  docItem: WritingDocument,
  uid: string,
  options?: { forceOverwrite?: boolean }
): Promise<DocumentSyncResult> {
  if (!uid || uid === 'local-writer') return { ok: false, error: 'Not signed in' };
  const docId = sanitizeId(docItem.id);
  const path = `documents/${docId}`;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueuePendingDocSync(docId);
    return { ok: false, queuedOffline: true, error: 'Offline — queued for automatic cloud sync.' };
  }

  markSyncStart();
  let stagedRevId: string | null = null;

  try {
    const sections = Array.isArray(docItem.sections) ? docItem.sections : [];
    if (sections.length > MAX_MANUSCRIPT_SECTIONS) {
      throw new ManuscriptLimitError(
        'SECTION_LIMIT_EXCEEDED',
        `Manuscript has ${sections.length} sections, exceeding the ${MAX_MANUSCRIPT_SECTIONS}-section limit.`
      );
    }

    const rawRootHtml = docItem.contentHtml || '';
    const needsRootChunking = sections.length === 0 && rawRootHtml.length > MANUSCRIPT_CHUNK_SIZE;
    const rootChunks = needsRootChunking ? splitContentIntoChunks(rawRootHtml) : [];

    // Pre-split & validate every section before touching Firestore so limit errors abort cleanly
    const preparedSections = sections.map((sec, idx) => {
      const secId = sanitizeId(sec.id);
      const rawSecHtml = sec.contentHtml || '';
      const secNeedsChunks = rawSecHtml.length > MANUSCRIPT_CHUNK_SIZE;
      const secChunks = secNeedsChunks ? splitContentIntoChunks(rawSecHtml) : [];
      const secHash = computeContentHash(rawSecHtml);
      return {
        sec,
        secId,
        idx,
        rawSecHtml,
        secNeedsChunks,
        secChunks,
        secHash,
      };
    });

    const localHash = computeContentHash(rawRootHtml, sections, docItem.title);
    const ref = doc(db, 'documents', docId);
    const existingSnap = await getDoc(ref);

    // Quick pre-check before uploading heavy chunks if remote is already ahead
    if (existingSnap.exists() && !options?.forceOverwrite) {
      const existingData = existingSnap.data();
      const remoteRev = typeof existingData.revision === 'number' ? existingData.revision : 1;
      const remoteHash =
        typeof existingData.contentHash === 'string' ? existingData.contentHash : undefined;

      const verdict = detectSyncConflict({
        localRevision: docItem.revision,
        localLastSyncedRevision: docItem.lastSyncedRevision,
        localHash,
        localUpdatedAt: docItem.updatedAt || Date.now(),
        remoteRevision: remoteRev,
        remoteHash,
        remoteUpdatedAt: existingData.updatedAt?.toMillis?.(),
      });

      if (verdict === 'conflict') {
        const remoteRes = await fetchCloudDocumentById(docId);
        const remoteDoc =
          remoteRes.ok && remoteRes.data
            ? remoteRes.data
            : hydrateDocumentFromSnapshot(existingData);
        markSyncFailure('Sync conflict detected between this device and cloud.');
        return {
          ok: false,
          conflict: {
            docId,
            title: docItem.title || remoteDoc.title || 'Untitled Manuscript',
            localDoc: docItem,
            remoteDoc,
            detectedAt: Date.now(),
          },
          error: 'Sync conflict detected between this device and cloud.',
        };
      }
    }

    const visibility =
      docItem.visibility ||
      (docItem.isPublic ? 'public-library' : docItem.publication?.visibility || 'private');
    const isPublic = visibility === 'public-library';
    const slug = docItem.slug || slugifyBookTitle(docItem.title || 'untitled', docId);

    const coverDesignJson = docItem.coverDesign
      ? JSON.stringify({
          ...docItem.coverDesign,
          drawingDataUrl: sanitizeMediaUrl(docItem.coverDesign.drawingDataUrl).slice(0, 210_000),
        }).slice(0, 235_000)
      : '';

    const needsStagedRevision = sections.length > 0 || needsRootChunking;
    const newRevId = buildRevisionId('rev');

    const rootContentHtml = needsRootChunking
      ? ''
      : sections.length > 0
      ? rawRootHtml.slice(0, MANUSCRIPT_CHUNK_SIZE)
      : rawRootHtml;

    const buildRootPayload = (
      existingData: Record<string, any> | null,
      committedRev: number,
      activeRevId?: string,
      overrideCounts?: { sectionCount: number; contentChunkCount: number }
    ): Record<string, unknown> => {
      const effectiveIsPublic =
        existingData && typeof existingData.isPublic === 'boolean' && !options?.forceOverwrite
          ? isPublic
          : isPublic;
      const effectiveVis = effectiveIsPublic
        ? 'public-library'
        : visibility === 'public-library'
        ? 'private'
        : visibility;

      const payload: Record<string, unknown> = {
        id: docId,
        slug: slug.slice(0, 120),
        ownerId: existingData ? existingData.ownerId : uid,
        ownerName: (docItem.ownerName || 'Writer').slice(0, 80),
        ownerHandle: normalizeHandle(docItem.ownerHandle || 'writer'),
        title: (docItem.title || 'Untitled').slice(0, 160),
        mood: docItem.mood || 'casual',
        contentHtml: overrideCounts ? '' : rootContentHtml,
        contentChunkCount: overrideCounts ? overrideCounts.contentChunkCount : rootChunks.length,
        contentHash: localHash,
        revision: committedRev,
        sectionCount: overrideCounts ? overrideCounts.sectionCount : sections.length,
        synopsis: (docItem.synopsis || '').slice(0, 600),
        coverUrl: sanitizeMediaUrl(docItem.coverUrl || '').slice(0, 215_000),
        coverDesignJson,
        wordCount: Math.max(0, Math.min(5_000_000, Math.floor(docItem.wordCount || 0))),
        wordGoal: Math.max(0, Math.min(5_000_000, Math.floor(docItem.wordGoal || 500))),
        isPublic: effectiveIsPublic,
        visibility: effectiveVis,
        readingCircleEnabled: Boolean(docItem.readingCircleEnabled),
        collaboratorIds: (docItem.collaboratorIds || []).slice(0, 25),
        tags: (docItem.tags || []).slice(0, 10),
        marginNotes: (docItem.marginNotes || '').slice(0, 29_500),
        createdAt: existingData ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (activeRevId) {
        payload.activeRevisionId = activeRevId;
      } else if (existingData?.activeRevisionId) {
        payload.activeRevisionId = existingData.activeRevisionId;
      }

      if (sections.length > 0 && sections.length <= 1000) {
        payload.sectionOrder = sections.map((s) => sanitizeId(s.id));
      }

      // Preserve published edition pointers across private manuscript edits
      const pubRev = docItem.publishedRevision ?? existingData?.publishedRevision;
      const pubEdId = docItem.publishedEditionId ?? existingData?.publishedEditionId;
      const pubHash = docItem.publishedContentHash ?? existingData?.publishedContentHash;
      const pubAt = existingData?.publishedAt;
      if (typeof pubRev === 'number' && pubRev >= 0) payload.publishedRevision = pubRev;
      if (typeof pubEdId === 'string' && pubEdId) payload.publishedEditionId = pubEdId;
      if (typeof pubHash === 'string' && pubHash) payload.publishedContentHash = pubHash;
      if (pubAt) payload.publishedAt = pubAt;

      if (docItem.publication) {
        payload.publication = stripUndefinedDeep({
          ...docItem.publication,
          visibility: effectiveVis,
        });
      }
      if (docItem.writingRoom) {
        payload.writingRoom = stripUndefinedDeep(docItem.writingRoom);
      }
      if (docItem.betaInvites && docItem.betaInvites.length > 0) {
        payload.betaInvites = stripUndefinedDeep(docItem.betaInvites.slice(0, 30));
      }
      if (docItem.cuttings && docItem.cuttings.length > 0) {
        payload.cuttings = stripUndefinedDeep(docItem.cuttings.slice(0, 100));
      }
      if (docItem.stickers && docItem.stickers.length > 0) {
        payload.stickers = stripUndefinedDeep(docItem.stickers.slice(0, 40));
      }
      if (docItem.inspirations && docItem.inspirations.length > 0) {
        payload.inspirations = stripUndefinedDeep(docItem.inspirations.slice(0, 40));
      }
      if (docItem.letterMeta) {
        payload.letterMeta = stripUndefinedDeep(docItem.letterMeta);
      }
      if (docItem.diaryMeta) {
        payload.diaryMeta = stripUndefinedDeep(docItem.diaryMeta);
      }
      return payload;
    };

    // Step 1: If this is a brand-new multi-part manuscript, bootstrap parent doc first
    // with sectionCount=0 & no activeRevisionId so subcollection rules verify ownership
    // while never exposing incomplete chunks.
    let createdBootstrap = false;
    if (!existingSnap.exists() && needsStagedRevision) {
      await runTransaction(db, async (tx) => {
        const live = await tx.get(ref);
        if (!live.exists()) {
          tx.set(ref, buildRootPayload(null, 1, undefined, { sectionCount: 0, contentChunkCount: 0 }));
          createdBootstrap = true;
        }
      });
    }

    // Step 2: Upload complete immutable staged revision under /documents/{docId}/revisions/{newRevId}
    if (needsStagedRevision && newRevId) {
      stagedRevId = newRevId;
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

      if (rootChunks.length > 0) {
        const rootHash = computeContentHash(rawRootHtml);
        rootChunks.forEach((chunkStr, idx) => {
          const chunkId = `root__c${idx}`;
          const chunkRef = doc(db, 'documents', docId, 'revisions', newRevId, 'chunks', chunkId);
          ops.push((batch) => {
            batch.set(chunkRef, {
              id: chunkId,
              docId,
              revisionId: newRevId,
              chunkIndex: idx,
              totalChunks: rootChunks.length,
              contentChunk: chunkStr,
              contentHash: rootHash,
              updatedAt: serverTimestamp(),
            });
          });
        });
      }

      preparedSections.forEach(({ sec, secId, idx, rawSecHtml, secNeedsChunks, secChunks, secHash }) => {
        const secRef = doc(db, 'documents', docId, 'revisions', newRevId, 'sections', secId);
        ops.push((batch) => {
          batch.set(secRef, {
            id: secId,
            docId,
            revisionId: newRevId,
            kind: sec.kind || 'chapter',
            title: (sec.title || `Chapter ${idx + 1}`).slice(0, 160),
            summary: (sec.summary || '').slice(0, 600),
            status: sec.status || 'draft',
            orderIndex: idx,
            contentHtml: secNeedsChunks ? '' : rawSecHtml,
            chunkCount: secChunks.length,
            contentHash: secHash,
            wordCount: Math.max(
              0,
              Math.min(5_000_000, Math.floor(sec.wordCount || countWordsFromHtml(rawSecHtml)))
            ),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        secChunks.forEach((chunkStr, cIdx) => {
          const chunkId = `${secId.slice(0, 96)}__c${cIdx}`;
          const chunkRef = doc(db, 'documents', docId, 'revisions', newRevId, 'chunks', chunkId);
          ops.push((batch) => {
            batch.set(chunkRef, {
              id: chunkId,
              docId,
              sectionId: secId,
              revisionId: newRevId,
              chunkIndex: cIdx,
              totalChunks: secChunks.length,
              contentChunk: chunkStr,
              contentHash: secHash,
              updatedAt: serverTimestamp(),
            });
          });
        });
      });

      await commitBatchedOps(ops);
    }

    // Step 3: Atomically swap activeRevisionId and commit revision inside a Firestore transaction
    let committedRevision = 1;
    let previousActiveRevisionId: string | undefined;
    let previousHadStagedSubcollections = false;

    await runTransaction(db, async (tx) => {
      const liveSnap = await tx.get(ref);
      if (liveSnap.exists()) {
        const liveData = liveSnap.data();
        const hasRemoteRev = typeof liveData.revision === 'number';
        const remoteRev = hasRemoteRev ? liveData.revision : 0;
        const remoteHash =
          typeof liveData.contentHash === 'string' ? liveData.contentHash : undefined;

        if (!createdBootstrap && !options?.forceOverwrite) {
          const verdict = detectSyncConflict({
            localRevision: docItem.revision,
            localLastSyncedRevision: docItem.lastSyncedRevision,
            localHash,
            localUpdatedAt: docItem.updatedAt || Date.now(),
            remoteRevision: remoteRev || 1,
            remoteHash,
            remoteUpdatedAt: liveData.updatedAt?.toMillis?.(),
          });

          if (verdict === 'conflict') {
            throw new ConflictAbortError(liveData);
          }
        }

        previousActiveRevisionId =
          typeof liveData.activeRevisionId === 'string' ? liveData.activeRevisionId : undefined;
        previousHadStagedSubcollections =
          Number(liveData.sectionCount || 0) > 0 || Number(liveData.contentChunkCount || 0) > 0;
        committedRevision = createdBootstrap
          ? 1
          : hasRemoteRev
          ? Math.max(remoteRev, Number(docItem.revision || 1)) + 1
          : 1;

        tx.set(ref, buildRootPayload(liveData, committedRevision, newRevId));
      } else {
        committedRevision = 1;
        tx.set(ref, buildRootPayload(null, 1, newRevId));
      }
    });

    // Transaction succeeded — staged revision is now live!
    stagedRevId = null;

    // Step 4: Best-effort cleanup of superseded previous revision subcollections
    if (
      previousActiveRevisionId &&
      previousActiveRevisionId !== newRevId &&
      previousHadStagedSubcollections
    ) {
      void cleanupDocumentRevision(docId, previousActiveRevisionId);
    }

    dequeuePendingDocSync(docId);
    markSyncSuccess(true);
    return {
      ok: true,
      revision: committedRevision,
      activeRevisionId: newRevId,
      contentHash: localHash,
    };
  } catch (err) {
    if (stagedRevId) {
      void cleanupDocumentRevision(docId, stagedRevId);
    }

    if (err instanceof ConflictAbortError) {
      const remoteRes = await fetchCloudDocumentById(docId);
      const remoteDoc =
        remoteRes.ok && remoteRes.data
          ? remoteRes.data
          : hydrateDocumentFromSnapshot(err.remoteData);
      markSyncFailure('Sync conflict detected between this device and cloud.');
      return {
        ok: false,
        conflict: {
          docId,
          title: docItem.title || remoteDoc.title || 'Untitled Manuscript',
          localDoc: docItem,
          remoteDoc,
          detectedAt: Date.now(),
        },
        error: 'Sync conflict detected between this device and cloud.',
      };
    }

    const msg = err instanceof Error ? err.message : 'Cloud sync failed';
    if (!(err instanceof ManuscriptLimitError)) {
      enqueuePendingDocSync(docId);
    }
    markSyncFailure(msg);
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return {
      ok: false,
      queuedOffline: !(err instanceof ManuscriptLimitError),
      error: msg,
    };
  }
}

export async function flushOfflineSyncQueue(
  uid: string,
  docs: WritingDocument[]
): Promise<{
  syncedIds: string[];
  updatedRevisions: Record<
    string,
    { revision: number; activeRevisionId?: string; contentHash: string }
  >;
  conflicts: SyncConflictRecord[];
  failedErrors: Record<string, string>;
}> {
  const syncedIds: string[] = [];
  const updatedRevisions: Record<
    string,
    { revision: number; activeRevisionId?: string; contentHash: string }
  > = {};
  const conflicts: SyncConflictRecord[] = [];
  const failedErrors: Record<string, string> = {};

  if (!uid || uid === 'local-writer') {
    return { syncedIds, updatedRevisions, conflicts, failedErrors };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { syncedIds, updatedRevisions, conflicts, failedErrors };
  }

  const queuedIds = getPendingDocSyncIds();
  for (const docId of queuedIds) {
    const target = docs.find((d) => sanitizeId(d.id) === docId || d.id === docId);
    if (!target) {
      dequeuePendingDocSync(docId);
      continue;
    }
    const res = await syncDocumentToCloud(target, uid);
    if (res.ok && res.revision && res.contentHash) {
      syncedIds.push(target.id);
      updatedRevisions[target.id] = {
        revision: res.revision,
        activeRevisionId: res.activeRevisionId,
        contentHash: res.contentHash,
      };
    } else if (res.conflict) {
      conflicts.push(res.conflict);
    } else if (res.error) {
      failedErrors[target.id] = res.error;
    }
  }
  return { syncedIds, updatedRevisions, conflicts, failedErrors };
}

async function cleanupPublicEdition(bookId: string, editionId: string): Promise<void> {
  const safeBookId = sanitizeId(bookId);
  const safeEdId = sanitizeId(editionId);
  await deleteCollectionDocs(
    collection(db, 'publicBooks', safeBookId, 'editions', safeEdId, 'chapters')
  ).catch(() => {});
}

/**
 * Atomically publishes a sanitized public edition:
 * 1. Stages all chapters into `/publicBooks/{bookId}/editions/{editionId}/chapters/*`
 *    (inaccessible to public readers until activeEditionId swaps).
 * 2. Atomically swaps `/publicBooks/{bookId}.activeEditionId` and updates
 *    `/documents/{bookId}` publication pointers inside a single `runTransaction`.
 * 3. Cleans up superseded edition chapters best-effort after commit.
 */
export async function publishBookToCloud(
  docItem: WritingDocument,
  uid: string
): Promise<PublishBookResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to publish.' };
  }
  const bookId = sanitizeId(docItem.id);
  const path = `publicBooks/${bookId}`;
  markSyncStart();

  let stagedEditionId: string | null = null;
  try {
    // 1. Ensure private parent document exists in /documents/{bookId} before staging edition
    const privateRef = doc(db, 'documents', bookId);
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      const syncRes = await syncDocumentToCloud(docItem, uid, { forceOverwrite: true });
      if (!syncRes.ok) {
        const errMsg = syncRes.error || 'Could not save private manuscript before publishing.';
        markSyncFailure(errMsg);
        return { ok: false, error: errMsg };
      }
    }

    const slug = docItem.slug || slugifyBookTitle(docItem.title || 'untitled', bookId);
    const safeCoverUrl = sanitizeMediaUrl(docItem.coverUrl || '').slice(0, 215_000);
    const safeCoverDesign = docItem.coverDesign
      ? {
          ...docItem.coverDesign,
          drawingDataUrl: sanitizeMediaUrl(docItem.coverDesign.drawingDataUrl).slice(0, 210_000),
        }
      : undefined;

    const snapshot = buildSanitizedPublicBookSnapshot({
      docItem,
      uid,
      slug,
      safeCoverUrl,
      safeCoverDesign,
      ownerHandle: normalizeHandle(docItem.ownerHandle || 'writer'),
    });

    // 2. Stage ALL chapters into immutable /publicBooks/{bookId}/editions/{editionId}/chapters
    const editionId = buildRevisionId('ed');
    stagedEditionId = editionId;
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    snapshot.chapters.forEach((ch) => {
      const chRef = doc(db, 'publicBooks', bookId, 'editions', editionId, 'chapters', ch.id);
      ops.push((batch) => {
        batch.set(chRef, {
          id: ch.id,
          bookId,
          editionId,
          sectionId: ch.sectionId,
          kind: ch.kind,
          title: ch.title,
          orderIndex: ch.orderIndex,
          chunkIndex: ch.chunkIndex,
          totalChunks: ch.totalChunks,
          contentHtml: ch.contentHtml,
          contentHash: ch.contentHash,
          wordCount: ch.wordCount,
          updatedAt: serverTimestamp(),
        });
      });
    });

    await commitBatchedOps(ops);

    // 3. Atomically swap activeEditionId on /publicBooks/{bookId} AND update /documents/{bookId}
    const pubRef = doc(db, 'publicBooks', bookId);
    let previousEditionId: string | undefined;
    let committedPublishedRevision = snapshot.publishedRevision;

    await runTransaction(db, async (tx) => {
      const [pubSnap, privSnap] = await Promise.all([tx.get(pubRef), tx.get(privateRef)]);
      if (!privSnap.exists()) {
        throw new Error('Private manuscript missing during publication transaction.');
      }
      const privData = privSnap.data();
      if (privData.ownerId !== uid) {
        throw new Error('Only the manuscript owner can publish public editions.');
      }

      if (pubSnap.exists()) {
        const oldPub = pubSnap.data();
        previousEditionId =
          typeof oldPub.activeEditionId === 'string' ? oldPub.activeEditionId : undefined;
        committedPublishedRevision = Math.max(
          Number(oldPub.publishedRevision || 0) + 1,
          snapshot.publishedRevision
        );
      } else {
        committedPublishedRevision = Math.max(1, snapshot.publishedRevision);
      }

      const rootPayload: Record<string, unknown> = {
        id: bookId,
        docId: bookId,
        slug: snapshot.slug,
        ownerId: uid,
        ownerName: snapshot.ownerName,
        ownerHandle: snapshot.ownerHandle,
        title: snapshot.title,
        mood: snapshot.mood,
        synopsis: snapshot.synopsis,
        coverUrl: snapshot.coverUrl,
        coverDesignJson: snapshot.coverDesignJson,
        contentPreviewHtml: snapshot.contentPreviewHtml,
        wordCount: snapshot.wordCount,
        tags: snapshot.tags,
        readingCircleEnabled: snapshot.readingCircleEnabled,
        chapterCount: snapshot.chapterCount,
        publishedRevision: committedPublishedRevision,
        activeEditionId: editionId,
        contentHash: snapshot.contentHash,
        createdAt: pubSnap.exists() ? pubSnap.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (snapshot.publication) {
        rootPayload.publication = stripUndefinedDeep(snapshot.publication);
      }
      if (snapshot.inspirations) {
        rootPayload.inspirations = stripUndefinedDeep(snapshot.inspirations);
      }

      tx.set(pubRef, rootPayload);
      tx.update(privateRef, {
        isPublic: true,
        visibility: 'public-library',
        publishedRevision: committedPublishedRevision,
        publishedEditionId: editionId,
        publishedContentHash: snapshot.contentHash,
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    stagedEditionId = null;

    // 4. Best-effort cleanup of superseded edition and legacy chapters after atomic swap
    if (previousEditionId && previousEditionId !== editionId) {
      void cleanupPublicEdition(bookId, previousEditionId);
    }
    void deleteCollectionDocs(collection(db, 'publicBooks', bookId, 'chapters')).catch(() => {});

    markSyncSuccess(true);
    return {
      ok: true,
      editionId,
      publishedRevision: committedPublishedRevision,
      contentHash: snapshot.contentHash,
    };
  } catch (err) {
    if (stagedEditionId) {
      void cleanupPublicEdition(bookId, stagedEditionId);
    }
    const msg = err instanceof Error ? err.message : 'Publishing failed';
    markSyncFailure(msg);
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return { ok: false, error: msg };
  }
}

export async function unpublishBookFromCloud(
  docId: string,
  uid: string
): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to unpublish.' };
  }
  const bookId = sanitizeId(docId);
  markSyncStart();
  try {
    const pubRef = doc(db, 'publicBooks', bookId);
    const existingPub = await getDoc(pubRef);
    const activeEditionId =
      existingPub.exists() && typeof existingPub.data().activeEditionId === 'string'
        ? existingPub.data().activeEditionId
        : undefined;

    if (existingPub.exists()) {
      // Delete legacy chapters while /publicBooks/{bookId} still exists (legacy rule requirement)
      await deleteCollectionDocs(collection(db, 'publicBooks', bookId, 'chapters')).catch(() => {});
      // Delete parent /publicBooks/{bookId} immediately so public access to all editions ceases atomically
      await deleteDoc(pubRef);
      if (activeEditionId) {
        await cleanupPublicEdition(bookId, activeEditionId);
      }
    }

    // Update private document visibility if it still exists
    const privateRef = doc(db, 'documents', bookId);
    const privSnap = await getDoc(privateRef).catch(() => null);
    if (privSnap && privSnap.exists() && privSnap.data().ownerId === uid) {
      await updateDoc(privateRef, {
        isPublic: false,
        visibility: 'private',
        updatedAt: serverTimestamp(),
      });
    }

    markSyncSuccess(true);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unpublish failed';
    markSyncFailure(msg);
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.DELETE, `publicBooks/${bookId}`);
    }
    return { ok: false, error: msg };
  }
}

export async function deleteDocumentFromCloud(
  docId: string,
  uid: string
): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in to delete cloud documents.' };
  }
  const safeId = sanitizeId(docId);
  markSyncStart();
  try {
    // Remove any public snapshot first so deleted manuscripts never linger publicly
    const unpubRes = await unpublishBookFromCloud(safeId, uid);
    if (!unpubRes.ok) {
      return { ok: false, error: unpubRes.error || 'Failed to unpublish before deleting.' };
    }
    const docRef = doc(db, 'documents', safeId);
    const snap = await getDoc(docRef);
    if (snap.exists() && typeof snap.data().activeRevisionId === 'string') {
      await cleanupDocumentRevision(safeId, snap.data().activeRevisionId);
    }
    await deleteDoc(docRef);
    dequeuePendingDocSync(safeId);
    markSyncSuccess(true);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Delete failed';
    markSyncFailure(msg);
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.DELETE, `documents/${safeId}`);
    }
    return { ok: false, error: msg };
  }
}

export async function fetchCloudDocumentsWithDiagnostics(uid: string): Promise<{
  documents: WritingDocument[];
  errors: Array<{ docId: string; title: string; error: string }>;
}> {
  if (!uid || uid === 'local-writer') return { documents: [], errors: [] };
  const ownedDocs = await fetchAllPaginatedDocs(collection(db, 'documents'), [
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
  ]);
  const collabDocs = await fetchAllPaginatedDocs(collection(db, 'documents'), [
    where('collaboratorIds', 'array-contains', uid),
  ]).catch(() => []);

  const seen = new Set<string>();
  const rawDocs = [...ownedDocs, ...collabDocs].filter((d) => {
    if (seen.has(d.id)) return false;
    seen.add(d.id);
    return true;
  });

  const documents: WritingDocument[] = [];
  const errors: Array<{ docId: string; title: string; error: string }> = [];

  await Promise.all(
    rawDocs.map(async (d) => {
      const data = d.data();
      try {
        const hydrated = await hydrateFullCloudDocument(d.id, data);
        documents.push(hydrated);
      } catch (err) {
        errors.push({
          docId: d.id,
          title: String(data.title || 'Untitled Manuscript'),
          error: err instanceof Error ? err.message : 'Failed to reconstruct manuscript chunks.',
        });
      }
    })
  );

  return {
    documents: documents.sort((a, b) => b.updatedAt - a.updatedAt),
    errors,
  };
}

export async function fetchCloudDocuments(uid: string): Promise<WritingDocument[]> {
  try {
    const { documents } = await fetchCloudDocumentsWithDiagnostics(uid);
    return documents;
  } catch {
    return [];
  }
}

async function fetchPublicBookChapters(
  bookId: string,
  options?: {
    activeEditionId?: string;
    expectedChapterCount?: number;
    expectedContentHash?: string;
    title?: string;
  }
): Promise<ManuscriptSection[]> {
  const safeBookId = sanitizeId(bookId);
  const colRef = options?.activeEditionId
    ? collection(
        db,
        'publicBooks',
        safeBookId,
        'editions',
        sanitizeId(options.activeEditionId),
        'chapters'
      )
    : collection(db, 'publicBooks', safeBookId, 'chapters');

  const docs = await fetchAllPaginatedDocs(colRef, [orderBy('orderIndex', 'asc')]);
  if (docs.length === 0) {
    if (options?.expectedChapterCount && options.expectedChapterCount > 0) {
      throw new ManuscriptIntegrityError(
        'EMPTY_CHUNKS',
        `Incomplete public edition "${options.title || safeBookId}": expected ${options.expectedChapterCount} chapter(s), found 0.`
      );
    }
    return [];
  }

  const rows = docs.map((d) => {
    const data = d.data();
    return {
      sectionId: String(data.sectionId || data.id),
      kind: String(data.kind || 'chapter'),
      title: String(data.title || 'Chapter'),
      orderIndex: Number(data.orderIndex || 0),
      chunkIndex: Number(data.chunkIndex || 0),
      totalChunks:
        typeof data.totalChunks === 'number' ? Number(data.totalChunks) : undefined,
      contentHtml: String(data.contentHtml || ''),
      contentHash: typeof data.contentHash === 'string' ? data.contentHash : undefined,
      wordCount: Number(data.wordCount || 0),
      updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
    };
  });

  const validated = reassembleAndValidateChapters(rows, {
    expectedChapterCount: options?.expectedChapterCount,
    expectedContentHash: options?.expectedContentHash,
    label: options?.title || safeBookId,
  });

  if (!validated.ok) {
    throw new ManuscriptIntegrityError(validated.code, validated.error);
  }

  return validated.sections.map((sec) => ({
    ...sec,
    contentHtml: sanitizeRichHtml(sec.contentHtml),
  }));
}

export async function fetchPublicFeedDocuments(): Promise<WritingDocument[]> {
  try {
    const qPublic = query(collection(db, 'publicBooks'), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(qPublic);
    return snap.docs.map((d) => hydratePublicBookSnapshot(d.data()));
  } catch {
    return [];
  }
}

export async function fetchPublicDocumentsByHandle(handle: string): Promise<WritingDocument[]> {
  const cleanHandle = normalizeHandle(handle);
  try {
    const qDocs = query(
      collection(db, 'publicBooks'),
      where('ownerHandle', '==', cleanHandle),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(qDocs);
    return snap.docs.map((d) => hydratePublicBookSnapshot(d.data()));
  } catch {
    const all = await fetchPublicFeedDocuments();
    return all.filter((d) => normalizeHandle(d.ownerHandle || '') === cleanHandle);
  }
}

export async function fetchPublicDocumentByIdOrSlug(
  slugOrId: string
): Promise<{ document: WritingDocument; comments: DocumentComment[] } | null> {
  const cleaned = slugOrId.trim();
  if (!cleaned) return null;

  // 1. Try direct /publicBooks/{id} fetch
  const safeId = sanitizeId(cleaned);
  let bookData: Record<string, any> | null = null;
  try {
    const directSnap = await getDoc(doc(db, 'publicBooks', safeId));
    if (directSnap.exists()) {
      bookData = directSnap.data();
    }
  } catch {
    // Fall back to slug lookup
  }

  // 2. Try /publicBooks slug lookup
  if (!bookData) {
    try {
      const qSlug = query(
        collection(db, 'publicBooks'),
        where('slug', '==', cleaned.toLowerCase()),
        limit(1)
      );
      const slugSnap = await getDocs(qSlug);
      if (!slugSnap.empty) {
        bookData = slugSnap.docs[0].data();
      }
    } catch {
      return null;
    }
  }

  if (!bookData) return null;
  const bookId = String(bookData.id || bookData.docId);

  // Strict chunk & hash validation: throws ManuscriptIntegrityError if corrupted
  const [chapters, comments] = await Promise.all([
    fetchPublicBookChapters(bookId, {
      activeEditionId:
        typeof bookData.activeEditionId === 'string' ? bookData.activeEditionId : undefined,
      expectedChapterCount:
        typeof bookData.chapterCount === 'number' ? bookData.chapterCount : undefined,
      expectedContentHash:
        typeof bookData.contentHash === 'string' ? bookData.contentHash : undefined,
      title: String(bookData.title || bookId),
    }),
    fetchPublicBookComments(bookId),
  ]);

  const hydrated = hydratePublicBookSnapshot(bookData, chapters);
  return { document: hydrated, comments };
}

// ============================================================================
// Secure, Revocable, Expiring Restricted-Link Invites (/documentInvites/{code})
// ============================================================================

async function cleanupInviteRevision(code: string, revId: string): Promise<void> {
  await deleteCollectionDocs(
    collection(db, 'documentInvites', sanitizeId(code), 'revisions', sanitizeId(revId), 'sections')
  ).catch(() => {});
}

export async function syncDocumentInviteToCloud(
  docItem: WritingDocument,
  rawCode: string,
  label: string,
  uid: string,
  options?: { expiresInDays?: number; role?: BetaReaderInvite['role'] }
): Promise<ServiceResult<{ code: string; activeRevisionId: string; contentHash: string }>> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to create invite links.' };
  }
  const code = sanitizeId(rawCode.trim().toUpperCase());
  if (code.length < 16) {
    return { ok: false, error: 'Invite code must be at least 16 characters.' };
  }
  const docId = sanitizeId(docItem.id);
  let stagedRevId: string | null = null;

  try {
    // Ensure parent private manuscript exists before creating invite
    const privateRef = doc(db, 'documents', docId);
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      const syncRes = await syncDocumentToCloud(docItem, uid, { forceOverwrite: true });
      if (!syncRes.ok) {
        return {
          ok: false,
          error: syncRes.error || 'Could not sync private manuscript before creating invite.',
        };
      }
    }

    const days = clampInviteExpiryDays(options?.expiresInDays);
    const expiresAtTs = Timestamp.fromMillis(Date.now() + days * 86_400_000);

    const chapters = buildChunkedPublicChapters(docId, docItem);
    const validatedLocal = reassembleAndValidateChapters(chapters, {
      label: docItem.title || 'Restricted Link',
    });
    if (!validatedLocal.ok) {
      return { ok: false, error: validatedLocal.error };
    }

    const revId = buildRevisionId('inv');
    stagedRevId = revId;

    // 1. Stage ALL invite chapters into /documentInvites/{code}/revisions/{revId}/sections FIRST
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    chapters.forEach((ch) => {
      const secRef = doc(db, 'documentInvites', code, 'revisions', revId, 'sections', ch.id);
      ops.push((batch) => {
        batch.set(secRef, {
          id: ch.id,
          inviteCode: code,
          docId,
          revisionId: revId,
          sectionId: ch.sectionId,
          kind: ch.kind,
          title: ch.title,
          orderIndex: ch.orderIndex,
          chunkIndex: ch.chunkIndex,
          totalChunks: ch.totalChunks,
          contentHtml: ch.contentHtml,
          contentHash: ch.contentHash,
          wordCount: ch.wordCount,
          updatedAt: serverTimestamp(),
        });
      });
    });
    await commitBatchedOps(ops);

    // 2. Atomically create/update /documentInvites/{code} with activeRevisionId inside transaction
    const ref = doc(db, 'documentInvites', code);
    const contentPreviewHtml = (
      validatedLocal.sections.length > 0
        ? validatedLocal.sections[0].contentHtml
        : docItem.contentHtml || ''
    ).slice(0, 28_000);

    let previousRevId: string | undefined;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) {
        previousRevId =
          typeof snap.data().activeRevisionId === 'string'
            ? snap.data().activeRevisionId
            : undefined;
      }
      const payload: Record<string, unknown> = {
        code,
        docId,
        ownerId: uid,
        ownerName: (docItem.ownerName || 'Writer').slice(0, 80),
        title: (docItem.title || 'Untitled').slice(0, 160),
        synopsis: (docItem.synopsis || '').slice(0, 600),
        mood: docItem.mood || 'novel',
        coverUrl: sanitizeMediaUrl(docItem.coverUrl || '').slice(0, 180_000),
        contentPreviewHtml,
        chapterCount: validatedLocal.sections.length,
        wordCount: Math.max(0, Math.min(5_000_000, Math.floor(docItem.wordCount || 0))),
        label: (label || 'Restricted Beta Reader Link').slice(0, 120),
        role: options?.role || 'beta-reader',
        revoked: false,
        expiresAt: expiresAtTs,
        activeRevisionId: revId,
        contentHash: validatedLocal.contentHash,
        createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (docItem.coverDesign) {
        payload.coverDesign = stripUndefinedDeep({
          ...docItem.coverDesign,
          drawingDataUrl: undefined,
        });
      }
      if (docItem.publication) {
        const { restrictedCode: _omitCode, ...safePub } = docItem.publication;
        payload.publication = stripUndefinedDeep(safePub);
      }
      if (docItem.inspirations && docItem.inspirations.length > 0) {
        payload.inspirations = stripUndefinedDeep(docItem.inspirations.slice(0, 30));
      }
      tx.set(ref, payload);
    });

    stagedRevId = null;

    if (previousRevId && previousRevId !== revId) {
      void cleanupInviteRevision(code, previousRevId);
    }
    void deleteCollectionDocs(collection(db, 'documentInvites', code, 'sections')).catch(() => {});

    return {
      ok: true,
      data: { code, activeRevisionId: revId, contentHash: validatedLocal.contentHash },
    };
  } catch (err) {
    if (stagedRevId) {
      void cleanupInviteRevision(code, stagedRevId);
    }
    const msg = err instanceof Error ? err.message : 'Failed to create restricted invite link.';
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `documentInvites/${code}`);
    }
    return { ok: false, error: msg };
  }
}

export async function revokeDocumentInvite(rawCode: string, uid: string): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to revoke invite links.' };
  }
  const code = sanitizeId(rawCode.trim().toUpperCase());
  if (code.length < 16) {
    return { ok: false, error: 'Invalid invite code.' };
  }
  try {
    const invRef = doc(db, 'documentInvites', code);
    const snap = await getDoc(invRef);
    const activeRevId =
      snap.exists() && typeof snap.data().activeRevisionId === 'string'
        ? snap.data().activeRevisionId
        : undefined;

    if (snap.exists()) {
      await deleteCollectionDocs(collection(db, 'documentInvites', code, 'sections')).catch(() => {});
      await deleteDoc(invRef);
      if (activeRevId) {
        await cleanupInviteRevision(code, activeRevId);
      }
    }
    return { ok: true };
  } catch (err) {
    // Fallback: mark revoked atomically if delete failed
    try {
      await updateDoc(doc(db, 'documentInvites', code), {
        revoked: true,
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (fallbackErr) {
      const msg =
        fallbackErr instanceof Error
          ? fallbackErr.message
          : err instanceof Error
          ? err.message
          : 'Failed to revoke invite link.';
      return { ok: false, error: msg };
    }
  }
}

export async function fetchDocumentInviteByCode(
  rawCode: string
): Promise<DocumentShareInvite | null> {
  const code = sanitizeId(rawCode.trim().toUpperCase());
  if (code.length < 16) return null;

  let snap;
  try {
    snap = await getDoc(doc(db, 'documentInvites', code));
  } catch {
    return null;
  }
  if (!snap.exists()) return null;

  const data = snap.data();
  const expiresAtMs = data.expiresAt?.toMillis?.() || 0;
  if (data.revoked === true || (expiresAtMs > 0 && expiresAtMs <= Date.now())) {
    return null;
  }

  const activeRevId =
    typeof data.activeRevisionId === 'string' && data.activeRevisionId
      ? sanitizeId(data.activeRevisionId)
      : undefined;

  const secCol = activeRevId
    ? collection(db, 'documentInvites', code, 'revisions', activeRevId, 'sections')
    : collection(db, 'documentInvites', code, 'sections');

  const secDocs = await fetchAllPaginatedDocs(secCol, [orderBy('orderIndex', 'asc')]);

  let sections: ManuscriptSection[] | undefined;
  if (secDocs.length > 0 || Number(data.chapterCount || 0) > 0) {
    const rows = secDocs.map((d) => {
      const s = d.data();
      return {
        sectionId: String(s.sectionId || s.id),
        kind: String(s.kind || 'chapter'),
        title: String(s.title || 'Chapter'),
        orderIndex: Number(s.orderIndex || 0),
        chunkIndex: Number(s.chunkIndex || 0),
        totalChunks: typeof s.totalChunks === 'number' ? Number(s.totalChunks) : undefined,
        contentHtml: String(s.contentHtml || ''),
        contentHash: typeof s.contentHash === 'string' ? s.contentHash : undefined,
        wordCount: Number(s.wordCount || 0),
        updatedAt: s.updatedAt?.toMillis?.() || Date.now(),
      };
    });
    const validated = reassembleAndValidateChapters(rows, {
      expectedChapterCount:
        typeof data.chapterCount === 'number' && data.chapterCount > 0
          ? data.chapterCount
          : undefined,
      expectedContentHash: typeof data.contentHash === 'string' ? data.contentHash : undefined,
      label: String(data.title || 'Restricted Invite'),
    });
    if (!validated.ok) {
      throw new ManuscriptIntegrityError(validated.code, validated.error);
    }
    sections = validated.sections.map((sec) => ({
      ...sec,
      contentHtml: sanitizeRichHtml(sec.contentHtml),
    }));
  }

  const fullHtml =
    sections && sections.length > 0
      ? sections.map((s) => s.contentHtml).join('\n')
      : sanitizeRichHtml(data.contentPreviewHtml || '');

  return {
    code: data.code,
    docId: data.docId,
    ownerId: data.ownerId,
    ownerName: data.ownerName || 'Writer',
    title: data.title || 'Restricted Manuscript',
    synopsis: data.synopsis || '',
    mood: data.mood || 'novel',
    coverUrl: sanitizeMediaUrl(data.coverUrl || ''),
    coverDesign: data.coverDesign,
    contentHtml: fullHtml,
    contentPreviewHtml: sanitizeRichHtml(data.contentPreviewHtml || ''),
    chapterCount: Number(data.chapterCount || sections?.length || 1),
    sections,
    publication: data.publication,
    inspirations: Array.isArray(data.inspirations) ? data.inspirations : undefined,
    wordCount: data.wordCount || 0,
    label: data.label || 'Restricted Link',
    role: data.role || 'beta-reader',
    revoked: Boolean(data.revoked),
    expiresAt: expiresAtMs || undefined,
    activeRevisionId: activeRevId,
    contentHash: typeof data.contentHash === 'string' ? data.contentHash : undefined,
    createdAt: data.createdAt?.toMillis?.() || Date.now(),
    updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
  };
}

// ============================================================================
// Comments & Subcollection Replies (Private /documents vs Public /publicBooks)
// ============================================================================

async function fetchCommentRepliesForPath(
  rootCollection: 'documents' | 'publicBooks',
  docId: string,
  commentId: string,
  legacyInlineReplies?: unknown
): Promise<DocumentComment['replies']> {
  const fromSubcollection: DocumentComment['replies'] = [];
  try {
    const docs = await fetchAllPaginatedDocs(
      collection(db, rootCollection, docId, 'comments', commentId, 'replies'),
      [orderBy('createdAt', 'asc')]
    );
    docs.forEach((d) => {
      const r = d.data();
      fromSubcollection.push({
        id: r.id,
        authorName: r.authorName || 'Reader',
        body: r.body || '',
        createdAt: r.createdAt?.toMillis?.() || Date.now(),
      });
    });
  } catch {
    // non-fatal
  }

  // Merge legacy inline replies (pre-subcollection migration compatibility)
  if (Array.isArray(legacyInlineReplies) && legacyInlineReplies.length > 0) {
    const seen = new Set(fromSubcollection.map((r) => r.id));
    legacyInlineReplies.forEach((raw: any, idx: number) => {
      const id = typeof raw?.id === 'string' ? raw.id : `legacy_rep_${idx}`;
      if (!seen.has(id) && typeof raw?.body === 'string') {
        seen.add(id);
        fromSubcollection.push({
          id,
          authorName: String(raw.authorName || 'Reader'),
          body: raw.body,
          createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
        });
      }
    });
  }

  return fromSubcollection.sort((a, b) => a.createdAt - b.createdAt);
}

export async function syncCommentToCloud(
  comment: DocumentComment,
  uid: string,
  targetCollection: 'documents' | 'publicBooks' = 'documents'
): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to post comments.' };
  }
  const docId = sanitizeId(comment.docId);
  const commentId = sanitizeId(comment.id);
  const path = `${targetCollection}/${docId}/comments/${commentId}`;
  try {
    const ref = doc(db, targetCollection, docId, 'comments', commentId);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      id: commentId,
      docId,
      authorId: snap.exists() ? snap.data().authorId : uid,
      authorName: (comment.authorName || 'Reader').slice(0, 80),
      quoteText: (comment.quoteText || '').slice(0, 500),
      body: (comment.body || '').slice(0, 2000),
      isPrivate: targetCollection === 'publicBooks' ? false : Boolean(comment.isPrivate),
      pageIndex: typeof comment.pageIndex === 'number' ? comment.pageIndex : -1,
      resolved: Boolean(comment.resolved),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (comment.sectionId) payload.sectionId = comment.sectionId.slice(0, 128);
    if (comment.sectionTitle) payload.sectionTitle = comment.sectionTitle.slice(0, 160);
    if (comment.commentKind) payload.commentKind = comment.commentKind;
    if (comment.suggestedText) payload.suggestedText = comment.suggestedText.slice(0, 2000);
    if (comment.suggestionStatus) payload.suggestionStatus = comment.suggestionStatus;

    await setDoc(ref, payload);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to sync comment.';
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return { ok: false, error: msg };
  }
}

export async function syncCommentReplyToCloud(
  docId: string,
  commentId: string,
  reply: { id: string; authorName: string; body: string },
  uid: string,
  targetCollection: 'documents' | 'publicBooks' = 'documents'
): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to post replies.' };
  }
  const safeDocId = sanitizeId(docId);
  const safeCommentId = sanitizeId(commentId);
  const safeReplyId = sanitizeId(reply.id);
  try {
    await setDoc(
      doc(db, targetCollection, safeDocId, 'comments', safeCommentId, 'replies', safeReplyId),
      {
        id: safeReplyId,
        commentId: safeCommentId,
        authorId: uid,
        authorName: (reply.authorName || 'Reader').slice(0, 80),
        body: (reply.body || '').slice(0, 1500),
        createdAt: serverTimestamp(),
      }
    );
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to sync reply.';
    if (isPermissionErr(err)) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `${targetCollection}/${safeDocId}/comments/${safeCommentId}/replies/${safeReplyId}`
      );
    }
    return { ok: false, error: msg };
  }
}

async function hydrateCommentSnapDocs(
  rootCollection: 'documents' | 'publicBooks',
  safeDocId: string,
  docs: QueryDocumentSnapshot<DocumentData>[]
): Promise<DocumentComment[]> {
  const uniqueMap = new Map<string, QueryDocumentSnapshot<DocumentData>>();
  docs.forEach((d) => uniqueMap.set(d.id, d));

  const hydrated = await Promise.all(
    Array.from(uniqueMap.values()).map(async (d) => {
      const data = d.data();
      const replies = await fetchCommentRepliesForPath(
        rootCollection,
        safeDocId,
        data.id || d.id,
        data.replies
      );
      return {
        id: data.id || d.id,
        docId: data.docId || safeDocId,
        sectionId: data.sectionId,
        sectionTitle: data.sectionTitle,
        authorId: data.authorId,
        authorName: data.authorName || 'Reader',
        quoteText: data.quoteText || '',
        body: data.body || '',
        commentKind: data.commentKind,
        suggestedText: data.suggestedText,
        suggestionStatus: data.suggestionStatus,
        isPrivate: Boolean(data.isPrivate),
        pageIndex: typeof data.pageIndex === 'number' ? data.pageIndex : -1,
        resolved: Boolean(data.resolved),
        replies,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      } as DocumentComment;
    })
  );
  return hydrated.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Rule-compliant comment loader:
 * - Document owner queries all manuscript comments (public + all private notes).
 * - Collaborator executes TWO rule-compliant queries (`isPrivate == false` and
 *   `authorId == viewerUid`) merged by ID so collaborators can read shared
 *   comments AND their own private notes while never violating Firestore list rules.
 */
export async function fetchDocumentComments(
  docId: string,
  viewer?: boolean | { viewerUid?: string | null; isOwner?: boolean }
): Promise<DocumentComment[]> {
  const safeDocId = sanitizeId(docId);
  const colRef = collection(db, 'documents', safeDocId, 'comments');
  const isOwner = typeof viewer === 'boolean' ? viewer : Boolean(viewer?.isOwner);
  const viewerUid =
    typeof viewer === 'object' && viewer?.viewerUid ? viewer.viewerUid : undefined;

  if (isOwner) {
    const docs = await fetchAllPaginatedDocs(colRef, [orderBy('createdAt', 'desc')]);
    return hydrateCommentSnapDocs('documents', safeDocId, docs);
  }

  // Collaborator path: two strictly rule-compliant queries merged by ID
  const sharedPromise = fetchAllPaginatedDocs(colRef, [
    where('isPrivate', '==', false),
    orderBy('createdAt', 'desc'),
  ]).catch(async () =>
    fetchAllPaginatedDocs(colRef, [where('isPrivate', '==', false)])
  );

  const ownPromise = viewerUid
    ? fetchAllPaginatedDocs(colRef, [
        where('authorId', '==', viewerUid),
        orderBy('createdAt', 'desc'),
      ]).catch(async () =>
        fetchAllPaginatedDocs(colRef, [where('authorId', '==', viewerUid)])
      )
    : Promise.resolve([] as QueryDocumentSnapshot<DocumentData>[]);

  const [sharedDocs, ownDocs] = await Promise.all([sharedPromise, ownPromise]);
  return hydrateCommentSnapDocs('documents', safeDocId, [...sharedDocs, ...ownDocs]);
}

export async function fetchPublicBookComments(bookId: string): Promise<DocumentComment[]> {
  const safeBookId = sanitizeId(bookId);
  try {
    const colRef = collection(db, 'publicBooks', safeBookId, 'comments');
    const docs = await fetchAllPaginatedDocs(colRef, [
      where('isPrivate', '==', false),
      orderBy('createdAt', 'desc'),
    ]).catch(async () => fetchAllPaginatedDocs(colRef, [where('isPrivate', '==', false)]));
    return hydrateCommentSnapDocs('publicBooks', safeBookId, docs);
  } catch {
    return [];
  }
}

// ============================================================================
// Lossless Chunked & Paginated Alternate Drafts + Version History
// ============================================================================

export async function syncDraftToCloud(
  draft: DocumentDraft,
  uid: string
): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to sync alternate drafts.' };
  }
  const docId = sanitizeId(draft.docId);
  const draftId = sanitizeId(draft.id);
  try {
    const rawHtml = draft.contentHtml || '';
    const needsChunks = rawHtml.length > MANUSCRIPT_CHUNK_SIZE;
    const chunks = needsChunks ? splitContentIntoChunks(rawHtml) : [];
    const contentHash = computeContentHash(rawHtml);

    const ref = doc(db, 'documents', docId, 'drafts', draftId);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      id: draftId,
      docId,
      authorId: snap.exists() ? snap.data().authorId : uid,
      authorName: (draft.authorName || 'Writer').slice(0, 80),
      title: (draft.title || 'Alternate Draft').slice(0, 140),
      note: (draft.note || '').slice(0, 500),
      contentHtml: needsChunks ? '' : rawHtml,
      chunkCount: chunks.length,
      contentHash,
      wordCount: Math.max(0, Math.min(5_000_000, Math.floor(draft.wordCount || 0))),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (draft.sectionId) payload.sectionId = draft.sectionId.slice(0, 128);

    await setDoc(ref, payload);

    // Sync lossless chunks & remove stale excess chunks if draft shrank
    const chunksCol = collection(db, 'documents', docId, 'drafts', draftId, 'chunks');
    const existingChunks = await fetchAllPaginatedDocs(chunksCol).catch(() => []);
    const activeIds = new Set<string>();
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    chunks.forEach((chunkStr, idx) => {
      const chunkId = `c_${idx}`;
      activeIds.add(chunkId);
      const chunkRef = doc(db, 'documents', docId, 'drafts', draftId, 'chunks', chunkId);
      ops.push((batch) => {
        batch.set(chunkRef, {
          id: chunkId,
          docId,
          draftId,
          chunkIndex: idx,
          totalChunks: chunks.length,
          contentChunk: chunkStr,
          contentHash,
          updatedAt: serverTimestamp(),
        });
      });
    });

    existingChunks.forEach((d) => {
      if (!activeIds.has(d.id)) {
        ops.push((batch) => batch.delete(d.ref));
      }
    });

    await commitBatchedOps(ops);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to sync alternate draft.';
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `documents/${docId}/drafts/${draftId}`);
    }
    return { ok: false, error: msg };
  }
}

export async function deleteDraftFromCloud(
  docId: string,
  draftId: string,
  uid: string
): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') return { ok: false, error: 'Not signed in' };
  const safeDocId = sanitizeId(docId);
  const safeDraftId = sanitizeId(draftId);
  try {
    await deleteCollectionDocs(
      collection(db, 'documents', safeDocId, 'drafts', safeDraftId, 'chunks')
    ).catch(() => {});
    await deleteDoc(doc(db, 'documents', safeDocId, 'drafts', safeDraftId));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete draft.',
    };
  }
}

export async function fetchDocumentDrafts(docId: string): Promise<DocumentDraft[]> {
  const safeId = sanitizeId(docId);
  const docs = await fetchAllPaginatedDocs(collection(db, 'documents', safeId, 'drafts'), [
    orderBy('updatedAt', 'desc'),
  ]);

  return Promise.all(
    docs.map(async (d) => {
      const data = d.data();
      const chunkCount = Number(data.chunkCount || 0);
      const expectedHash =
        typeof data.contentHash === 'string' && data.contentHash ? data.contentHash : undefined;

      let rawContent = typeof data.contentHtml === 'string' ? data.contentHtml : '';
      if (chunkCount > 0) {
        const chunkDocs = await fetchAllPaginatedDocs(
          collection(db, 'documents', safeId, 'drafts', d.id, 'chunks'),
          [orderBy('chunkIndex', 'asc')]
        );
        const validated = reassembleAndValidateChunks(
          chunkDocs.map((c) => ({
            chunkIndex: Number(c.data().chunkIndex),
            totalChunks:
              typeof c.data().totalChunks === 'number' ? Number(c.data().totalChunks) : undefined,
            contentChunk: String(c.data().contentChunk || ''),
          })),
          {
            expectedTotalChunks: chunkCount,
            expectedHash,
            label: `draft "${data.title || d.id}"`,
          }
        );
        if (!validated.ok) {
          throw new ManuscriptIntegrityError(validated.code, validated.error);
        }
        rawContent = validated.content;
      } else if (expectedHash) {
        const actualHash = computeContentHash(rawContent);
        if (actualHash !== expectedHash) {
          throw new ManuscriptIntegrityError(
            'HASH_MISMATCH',
            `Integrity mismatch for draft "${data.title || d.id}".`
          );
        }
      }

      return {
        id: data.id || d.id,
        docId: data.docId || safeId,
        sectionId: data.sectionId,
        authorId: data.authorId,
        authorName: data.authorName || 'Writer',
        title: data.title || 'Alternate Draft',
        note: data.note || '',
        contentHtml: sanitizeRichHtml(rawContent),
        contentHash: expectedHash || computeContentHash(rawContent),
        chunkCount,
        wordCount: data.wordCount || 0,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      };
    })
  );
}

export async function syncVersionToCloud(
  version: DocumentVersion,
  uid: string
): Promise<ServiceResult> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to save cloud version snapshots.' };
  }
  const docId = sanitizeId(version.docId);
  const verId = sanitizeId(version.id);
  try {
    const rawHtml = version.contentHtml || '';
    const needsChunks = rawHtml.length > MANUSCRIPT_CHUNK_SIZE;
    const chunks = needsChunks ? splitContentIntoChunks(rawHtml) : [];
    const contentHash = computeContentHash(rawHtml);

    const ref = doc(db, 'documents', docId, 'versions', verId);
    const payload: Record<string, unknown> = {
      id: verId,
      docId,
      authorId: uid,
      authorName: (version.authorName || 'Writer').slice(0, 80),
      label: (version.label || 'Snapshot').slice(0, 140),
      contentHtml: needsChunks ? '' : rawHtml,
      chunkCount: chunks.length,
      contentHash,
      wordCount: Math.max(0, Math.min(5_000_000, Math.floor(version.wordCount || 0))),
      createdAt: serverTimestamp(),
    };
    if (version.sectionId) payload.sectionId = version.sectionId.slice(0, 128);
    await setDoc(ref, payload);

    if (chunks.length > 0) {
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      chunks.forEach((chunkStr, idx) => {
        const chunkId = `c_${idx}`;
        const chunkRef = doc(db, 'documents', docId, 'versions', verId, 'chunks', chunkId);
        ops.push((batch) => {
          batch.set(chunkRef, {
            id: chunkId,
            docId,
            versionId: verId,
            chunkIndex: idx,
            totalChunks: chunks.length,
            contentChunk: chunkStr,
            contentHash,
            updatedAt: serverTimestamp(),
          });
        });
      });
      await commitBatchedOps(ops);
    }

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to sync version snapshot.';
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `documents/${docId}/versions/${verId}`);
    }
    return { ok: false, error: msg };
  }
}

export async function fetchDocumentVersions(docId: string): Promise<DocumentVersion[]> {
  const safeId = sanitizeId(docId);
  const docs = await fetchAllPaginatedDocs(collection(db, 'documents', safeId, 'versions'), [
    orderBy('createdAt', 'desc'),
  ]);

  return Promise.all(
    docs.map(async (d) => {
      const data = d.data();
      const chunkCount = Number(data.chunkCount || 0);
      const expectedHash =
        typeof data.contentHash === 'string' && data.contentHash ? data.contentHash : undefined;

      let rawContent = typeof data.contentHtml === 'string' ? data.contentHtml : '';
      if (chunkCount > 0) {
        const chunkDocs = await fetchAllPaginatedDocs(
          collection(db, 'documents', safeId, 'versions', d.id, 'chunks'),
          [orderBy('chunkIndex', 'asc')]
        );
        const validated = reassembleAndValidateChunks(
          chunkDocs.map((c) => ({
            chunkIndex: Number(c.data().chunkIndex),
            totalChunks:
              typeof c.data().totalChunks === 'number' ? Number(c.data().totalChunks) : undefined,
            contentChunk: String(c.data().contentChunk || ''),
          })),
          {
            expectedTotalChunks: chunkCount,
            expectedHash,
            label: `version "${data.label || d.id}"`,
          }
        );
        if (!validated.ok) {
          throw new ManuscriptIntegrityError(validated.code, validated.error);
        }
        rawContent = validated.content;
      } else if (expectedHash) {
        const actualHash = computeContentHash(rawContent);
        if (actualHash !== expectedHash) {
          throw new ManuscriptIntegrityError(
            'HASH_MISMATCH',
            `Integrity mismatch for version "${data.label || d.id}".`
          );
        }
      }

      return {
        id: data.id || d.id,
        docId: data.docId || safeId,
        sectionId: data.sectionId,
        authorName: data.authorName || 'Writer',
        label: data.label || 'Snapshot',
        contentHtml: sanitizeRichHtml(rawContent),
        contentHash: expectedHash || computeContentHash(rawContent),
        chunkCount,
        wordCount: data.wordCount || 0,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
      };
    })
  );
}

export async function syncChatMessageToCloud(
  msg: DocumentChatMessage,
  uid: string
): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const docId = sanitizeId(msg.docId);
  const msgId = sanitizeId(msg.id);
  try {
    await setDoc(doc(db, 'documents', docId, 'chat', msgId), {
      id: msgId,
      docId,
      authorId: uid,
      authorName: (msg.authorName || 'Writer').slice(0, 80),
      text: (msg.text || '').slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

// ============================================================================
// Wiki Cards, Moodboard, Timeline, Stickers Cloud Sync
// ============================================================================

export async function syncCardToCloud(card: StoryCard, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const cardId = sanitizeId(card.id);
  try {
    const ref = doc(db, 'cards', cardId);
    const snap = await getDoc(ref);
    const safeImageUrl = sanitizeMediaUrl(card.imageUrl).slice(0, 215_000);
    const safeDrawingUrl = sanitizeMediaUrl(card.drawingDataUrl).slice(0, 215_000);
    const extraPayload = JSON.stringify({
      stats: (card.stats || []).slice(0, 12),
      customFields: (card.customFields || []).slice(0, 16),
      customBlocks: (card.customBlocks || []).slice(0, 24),
      sensoryPrompts: (card.sensoryPrompts || []).slice(0, 10),
      showRadarChart: Boolean(card.showRadarChart),
      customTypeLabel: (card.customTypeLabel || '').slice(0, 32),
      frameStyle: card.frameStyle || 'woodcut',
      paperTone: card.paperTone || 'theme',
      paperHex: card.paperHex || '',
      inkHex: card.inkHex || '',
      bgMode: card.bgMode || 'solid',
      gradientEndHex: card.gradientEndHex || '',
      gradientAngle: typeof card.gradientAngle === 'number' ? card.gradientAngle : 135,
      cardTexture: card.cardTexture || 'none',
      cornerRadius: card.cornerRadius || 'soft',
      borderStyle: card.borderStyle || 'solid',
      textAlign: card.textAlign || 'left',
      outerRimEnabled: card.outerRimEnabled !== false,
      cardFont: card.cardFont || 'editorial',
      artLayout: card.artLayout || 'framed',
      artShape: card.artShape || 'rounded',
      artHeight: card.artHeight || 'standard',
      cardCode: (card.cardCode || '').slice(0, 24),
      showTraitsRow: card.showTraitsRow !== false,
      showHeaderBadge: card.showHeaderBadge !== false,
      showSummaryNotes: card.showSummaryNotes !== false,
      backTitle: (card.backTitle || '').slice(0, 100),
      backNotes: (card.backNotes || '').slice(0, 2000),
      backFields: (card.backFields || []).slice(0, 16),
      wikiCategory: card.wikiCategory || undefined,
      aliases: (card.aliases || []).slice(0, 8),
      characterSheet: card.characterSheet || undefined,
    }).slice(0, 58_000);

    await setDoc(ref, {
      id: cardId,
      ownerId: uid,
      cardType: card.cardType,
      templateStyle: card.templateStyle || 'trading',
      artMode: card.artMode || 'image',
      title: (card.title || 'Untitled Card').slice(0, 100),
      subtitle: (card.subtitle || '').slice(0, 120),
      notes: (card.notes || '').slice(0, 2000),
      imageUrl: safeImageUrl,
      drawingDataUrl: safeDrawingUrl,
      accentHex: (card.accentHex || '#E5A93B').slice(0, 16),
      traits: (card.traits || []).slice(0, 12),
      extraJson: extraPayload,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `cards/${cardId}`);
    }
  }
}

export async function deleteCardFromCloud(cardId: string, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const safeId = sanitizeId(cardId);
  try {
    await deleteDoc(doc(db, 'cards', safeId));
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.DELETE, `cards/${safeId}`);
    }
  }
}

export async function fetchCloudCards(uid: string): Promise<StoryCard[]> {
  if (!uid || uid === 'local-writer') return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'cards'), where('ownerId', '==', uid), limit(120))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      let extra: Record<string, unknown> = {};
      if (typeof data.extraJson === 'string' && data.extraJson) {
        try {
          extra = JSON.parse(data.extraJson) as Record<string, unknown>;
        } catch {
          extra = {};
        }
      }
      return {
        id: data.id,
        ownerId: data.ownerId,
        cardType: data.cardType,
        customTypeLabel: typeof extra.customTypeLabel === 'string' ? extra.customTypeLabel : undefined,
        templateStyle: data.templateStyle || 'trading',
        artMode: data.artMode || 'image',
        title: data.title,
        subtitle: data.subtitle || '',
        notes: data.notes || '',
        imageUrl: sanitizeMediaUrl(data.imageUrl),
        drawingDataUrl: sanitizeMediaUrl(data.drawingDataUrl),
        accentHex: data.accentHex || '#E5A93B',
        traits: Array.isArray(data.traits) ? data.traits : [],
        stats: Array.isArray(extra.stats) ? (extra.stats as StoryCard['stats']) : [],
        customFields: Array.isArray(extra.customFields)
          ? (extra.customFields as StoryCard['customFields'])
          : undefined,
        customBlocks: Array.isArray(extra.customBlocks)
          ? (extra.customBlocks as StoryCard['customBlocks'])
          : undefined,
        sensoryPrompts: Array.isArray(extra.sensoryPrompts)
          ? (extra.sensoryPrompts as StoryCard['sensoryPrompts'])
          : undefined,
        showRadarChart: Boolean(extra.showRadarChart),
        frameStyle: (extra.frameStyle as StoryCard['frameStyle']) || undefined,
        paperTone: (extra.paperTone as StoryCard['paperTone']) || undefined,
        paperHex: typeof extra.paperHex === 'string' ? extra.paperHex : undefined,
        inkHex: typeof extra.inkHex === 'string' ? extra.inkHex : undefined,
        bgMode: (extra.bgMode as StoryCard['bgMode']) || undefined,
        gradientEndHex: typeof extra.gradientEndHex === 'string' ? extra.gradientEndHex : undefined,
        gradientAngle: typeof extra.gradientAngle === 'number' ? extra.gradientAngle : undefined,
        cardTexture: (extra.cardTexture as StoryCard['cardTexture']) || undefined,
        cornerRadius: (extra.cornerRadius as StoryCard['cornerRadius']) || undefined,
        borderStyle: (extra.borderStyle as StoryCard['borderStyle']) || undefined,
        textAlign: (extra.textAlign as StoryCard['textAlign']) || undefined,
        outerRimEnabled: typeof extra.outerRimEnabled === 'boolean' ? extra.outerRimEnabled : true,
        cardFont: (extra.cardFont as StoryCard['cardFont']) || undefined,
        artLayout: (extra.artLayout as StoryCard['artLayout']) || undefined,
        artShape: (extra.artShape as StoryCard['artShape']) || undefined,
        artHeight: (extra.artHeight as StoryCard['artHeight']) || undefined,
        cardCode: typeof extra.cardCode === 'string' ? extra.cardCode : undefined,
        showTraitsRow: typeof extra.showTraitsRow === 'boolean' ? extra.showTraitsRow : true,
        showHeaderBadge: typeof extra.showHeaderBadge === 'boolean' ? extra.showHeaderBadge : true,
        showSummaryNotes: typeof extra.showSummaryNotes === 'boolean' ? extra.showSummaryNotes : true,
        backTitle: typeof extra.backTitle === 'string' ? extra.backTitle : undefined,
        backNotes: typeof extra.backNotes === 'string' ? extra.backNotes : undefined,
        backFields: Array.isArray(extra.backFields)
          ? (extra.backFields as StoryCard['backFields'])
          : undefined,
        wikiCategory: (extra.wikiCategory as StoryCard['wikiCategory']) || undefined,
        aliases: Array.isArray(extra.aliases) ? (extra.aliases as string[]) : undefined,
        characterSheet:
          extra.characterSheet && typeof extra.characterSheet === 'object'
            ? (extra.characterSheet as StoryCard['characterSheet'])
            : undefined,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      } as StoryCard;
    });
  } catch {
    return [];
  }
}

export async function syncMoodboardItemToCloud(item: MoodboardItem, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const itemId = sanitizeId(item.id);
  try {
    const ref = doc(db, 'moodboardItems', itemId);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      id: itemId,
      ownerId: uid,
      itemType: item.itemType || 'note',
      title: (item.title || '').slice(0, 120),
      content: (item.content || '').slice(0, 2000),
      x: typeof item.x === 'number' ? item.x : 60,
      y: typeof item.y === 'number' ? item.y : 60,
      width: typeof item.width === 'number' ? item.width : 240,
      rotation: typeof item.rotation === 'number' ? item.rotation : 0,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.imageUrl) payload.imageUrl = sanitizeMediaUrl(item.imageUrl).slice(0, 215_000);
    if (item.drawingDataUrl)
      payload.drawingDataUrl = sanitizeMediaUrl(item.drawingDataUrl).slice(0, 215_000);
    if (item.sourceUrl) payload.sourceUrl = item.sourceUrl.slice(0, 600);
    if (item.svgMarkup) payload.svgMarkup = sanitizeSvgMarkup(item.svgMarkup).slice(0, 31_000);
    if (item.linkedDocId) payload.linkedDocId = item.linkedDocId.slice(0, 128);
    if (item.linkedSectionId) payload.linkedSectionId = item.linkedSectionId.slice(0, 128);
    if (item.linkedCardId) payload.linkedCardId = item.linkedCardId.slice(0, 128);
    await setDoc(ref, payload);
  } catch {
    // non-fatal
  }
}

export async function deleteMoodboardItemFromCloud(itemId: string, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  try {
    await deleteDoc(doc(db, 'moodboardItems', sanitizeId(itemId)));
  } catch {
    // non-fatal
  }
}

export async function fetchCloudMoodboardItems(uid: string): Promise<MoodboardItem[]> {
  if (!uid || uid === 'local-writer') return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'moodboardItems'), where('ownerId', '==', uid), limit(150))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        itemType: data.itemType || 'note',
        title: data.title || '',
        content: data.content || '',
        imageUrl: sanitizeMediaUrl(data.imageUrl || ''),
        drawingDataUrl: sanitizeMediaUrl(data.drawingDataUrl || ''),
        sourceUrl: data.sourceUrl || undefined,
        svgMarkup: data.svgMarkup ? sanitizeSvgMarkup(data.svgMarkup) : undefined,
        linkedDocId: data.linkedDocId || undefined,
        linkedSectionId: data.linkedSectionId || undefined,
        linkedCardId: data.linkedCardId || undefined,
        x: typeof data.x === 'number' ? data.x : 60,
        y: typeof data.y === 'number' ? data.y : 60,
        width: typeof data.width === 'number' ? data.width : 240,
        rotation: typeof data.rotation === 'number' ? data.rotation : 0,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
      };
    });
  } catch {
    return [];
  }
}

export async function syncMoodboardConnectionToCloud(
  conn: MoodboardConnection,
  uid: string
): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const connId = sanitizeId(conn.id);
  try {
    await setDoc(doc(db, 'moodboardConnections', connId), {
      id: connId,
      ownerId: uid,
      fromId: conn.fromId.slice(0, 128),
      toId: conn.toId.slice(0, 128),
      label: (conn.label || '').slice(0, 120),
      createdAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function deleteMoodboardConnectionFromCloud(
  connId: string,
  uid: string
): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  try {
    await deleteDoc(doc(db, 'moodboardConnections', sanitizeId(connId)));
  } catch {
    // non-fatal
  }
}

export async function fetchCloudMoodboardConnections(uid: string): Promise<MoodboardConnection[]> {
  if (!uid || uid === 'local-writer') return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'moodboardConnections'), where('ownerId', '==', uid), limit(150))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        fromId: data.fromId,
        toId: data.toId,
        label: data.label || undefined,
      };
    });
  } catch {
    return [];
  }
}

export async function syncTimelineEventToCloud(ev: TimelineEvent, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const eventId = sanitizeId(ev.id);
  try {
    const ref = doc(db, 'timelineEvents', eventId);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      id: eventId,
      ownerId: uid,
      title: (ev.title || 'Story Event').slice(0, 160),
      summary: (ev.summary || '').slice(0, 1500),
      storyDate: (ev.storyDate || '').slice(0, 80),
      endDate: (ev.endDate || '').slice(0, 80),
      durationLabel: (ev.durationLabel || '').slice(0, 80),
      isSpanning: Boolean(ev.isSpanning),
      ongoing: Boolean(ev.ongoing),
      locked: Boolean(ev.locked),
      chronologicalOrder: Math.max(0, Math.min(10000, Math.floor(ev.chronologicalOrder || 0))),
      readerOrder: Math.max(0, Math.min(10000, Math.floor(ev.readerOrder || 0))),
      arcLabel: (ev.arcLabel || '').slice(0, 80),
      storyArcs: (ev.storyArcs || []).slice(0, 12),
      involvedCardIds: (ev.involvedCardIds || []).slice(0, 30),
      observerCardIds: (ev.observerCardIds || []).slice(0, 30),
      locationName: (ev.locationName || '').slice(0, 120),
      accentHex: (ev.accentHex || '#E5A93B').slice(0, 16),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (ev.docId) payload.docId = ev.docId.slice(0, 128);
    if (ev.sectionId) payload.sectionId = ev.sectionId.slice(0, 128);
    await setDoc(ref, payload);
  } catch {
    // non-fatal
  }
}

export async function deleteTimelineEventFromCloud(eventId: string, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  try {
    await deleteDoc(doc(db, 'timelineEvents', sanitizeId(eventId)));
  } catch {
    // non-fatal
  }
}

export async function fetchCloudTimelineEvents(uid: string): Promise<TimelineEvent[]> {
  if (!uid || uid === 'local-writer') return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'timelineEvents'), where('ownerId', '==', uid), limit(150))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        docId: data.docId || undefined,
        sectionId: data.sectionId || undefined,
        title: data.title,
        summary: data.summary || '',
        storyDate: data.storyDate || '',
        endDate: data.endDate || undefined,
        durationLabel: data.durationLabel || undefined,
        isSpanning: Boolean(data.isSpanning),
        ongoing: Boolean(data.ongoing),
        locked: Boolean(data.locked),
        chronologicalOrder: data.chronologicalOrder || 0,
        readerOrder: data.readerOrder || 0,
        arcLabel: data.arcLabel || undefined,
        storyArcs: Array.isArray(data.storyArcs) ? data.storyArcs : undefined,
        involvedCardIds: Array.isArray(data.involvedCardIds) ? data.involvedCardIds : [],
        observerCardIds: Array.isArray(data.observerCardIds) ? data.observerCardIds : undefined,
        locationName: data.locationName || undefined,
        accentHex: data.accentHex || '#E5A93B',
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
      };
    });
  } catch {
    return [];
  }
}

export async function syncCustomStickerToCloud(sticker: CustomSticker, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const stkId = sanitizeId(sticker.id);
  try {
    await setDoc(doc(db, 'stickers', stkId), {
      id: stkId,
      ownerId: uid,
      name: (sticker.name || 'Sticker').slice(0, 60),
      svgMarkup: sanitizeSvgMarkup(sticker.svgMarkup).slice(0, 31_500),
      createdAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

// ============================================================================
// Cross-Account Community Collections + Live onSnapshot Subscriptions
// ============================================================================

export async function syncForumCommunityToCloud(
  community: ForumCommunity,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const commId = sanitizeId(community.id);
  try {
    const batch = writeBatch(db);
    const commRef = doc(db, 'forumCommunities', commId);
    batch.set(commRef, {
      id: commId,
      creatorId: uid,
      slug: community.slug.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || commId,
      name: community.name.slice(0, 80),
      description: (community.description || '').slice(0, 400),
      memberCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const memberRef = doc(db, 'forumCommunities', commId, 'members', sanitizeId(uid));
    batch.set(memberRef, {
      uid: sanitizeId(uid),
      communityId: commId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `forumCommunities/${commId}`);
    }
    return false;
  }
}

export async function toggleJoinCommunityInCloud(
  communityId: string,
  currentlyJoined: boolean,
  uid: string
): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const commId = sanitizeId(communityId);
  const safeUid = sanitizeId(uid);
  try {
    const commRef = doc(db, 'forumCommunities', commId);
    const snap = await getDoc(commRef);
    if (!snap.exists()) return;
    const currentCount = Number(snap.data().memberCount || 0);
    const memberRef = doc(db, 'forumCommunities', commId, 'members', safeUid);
    const batch = writeBatch(db);
    if (currentlyJoined) {
      batch.delete(memberRef);
      batch.update(commRef, {
        memberCount: Math.max(0, currentCount - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(memberRef, {
        uid: safeUid,
        communityId: commId,
        createdAt: serverTimestamp(),
      });
      batch.update(commRef, {
        memberCount: currentCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch {
    // non-fatal for demo sample communities not in Firestore
  }
}

export function subscribeCommunities(
  onUpdate: (communities: ForumCommunity[]) => void
): Unsubscribe {
  const qComms = query(
    collection(db, 'forumCommunities'),
    orderBy('updatedAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    qComms,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id,
          creatorId: data.creatorId,
          slug: data.slug,
          name: data.name,
          description: data.description || '',
          memberCount: Number(data.memberCount || 1),
          createdAt: data.createdAt?.toMillis?.() || Date.now(),
          isDemoSample: false,
        } as ForumCommunity;
      });
      onUpdate(list);
    },
    (err) => {
      console.warn('Communities subscription error:', err.message);
    }
  );
}

export async function syncForumPostToCloud(post: ForumPost, uid: string): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const postId = sanitizeId(post.id);
  const safeUid = sanitizeId(uid);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'forumPosts', postId), {
      id: postId,
      communityId: sanitizeId(post.communityId),
      communitySlug: (post.communitySlug || 'CraftAndPlot').slice(0, 48),
      authorId: uid,
      authorName: (post.authorName || 'Writer').slice(0, 80),
      title: post.title.slice(0, 180),
      body: post.body.slice(0, 6000),
      postType: post.postType || 'discussion',
      upvotes: 1,
      replyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Record creator's initial upvote in /upvotes/{uid} so they cannot double-vote
    batch.set(doc(db, 'forumPosts', postId, 'upvotes', safeUid), {
      uid: safeUid,
      postId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `forumPosts/${postId}`);
    }
    return false;
  }
}

export async function toggleUpvoteForumPostInCloud(
  postId: string,
  uid: string
): Promise<{ ok: boolean; upvoted: boolean; upvotes?: number }> {
  if (!uid || uid === 'local-writer') return { ok: false, upvoted: false };
  const safeId = sanitizeId(postId);
  const safeUid = sanitizeId(uid);
  try {
    const postRef = doc(db, 'forumPosts', safeId);
    const voteRef = doc(db, 'forumPosts', safeId, 'upvotes', safeUid);
    const [postSnap, voteSnap] = await Promise.all([getDoc(postRef), getDoc(voteRef)]);
    if (!postSnap.exists()) return { ok: false, upvoted: false };

    const currentVotes = Number(postSnap.data().upvotes || 0);
    const batch = writeBatch(db);
    if (voteSnap.exists()) {
      const nextVotes = Math.max(0, currentVotes - 1);
      batch.delete(voteRef);
      batch.update(postRef, {
        upvotes: nextVotes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { ok: true, upvoted: false, upvotes: nextVotes };
    } else {
      const nextVotes = currentVotes + 1;
      batch.set(voteRef, {
        uid: safeUid,
        postId: safeId,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        upvotes: nextVotes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { ok: true, upvoted: true, upvotes: nextVotes };
    }
  } catch {
    return { ok: false, upvoted: false };
  }
}

export async function upvoteForumPostInCloud(postId: string, uid: string): Promise<boolean> {
  const res = await toggleUpvoteForumPostInCloud(postId, uid);
  return res.ok;
}

export async function fetchForumPostReplies(postId: string): Promise<ForumReply[]> {
  const safeId = sanitizeId(postId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'forumPosts', safeId, 'replies'),
        orderBy('createdAt', 'asc'),
        limit(100)
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        postId: data.postId,
        authorId: data.authorId,
        authorName: data.authorName || 'Writer',
        body: data.body || '',
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
      };
    });
  } catch {
    return [];
  }
}

export async function syncForumReplyBatch(
  post: ForumPost,
  reply: ForumReply,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const postId = sanitizeId(post.id);
  const replyId = sanitizeId(reply.id);
  try {
    const postRef = doc(db, 'forumPosts', postId);
    const postSnap = await getDoc(postRef);
    if (!postSnap.exists()) return false;
    const currentReplies = Number(postSnap.data().replyCount || 0);
    const batch = writeBatch(db);
    const replyRef = doc(db, 'forumPosts', postId, 'replies', replyId);
    batch.set(replyRef, {
      id: replyId,
      postId,
      authorId: uid,
      authorName: (reply.authorName || 'Writer').slice(0, 80),
      body: reply.body.slice(0, 3000),
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, {
      replyCount: currentReplies + 1,
      lastReplyId: replyId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `forumPosts/${postId}/replies/${replyId}`);
    }
    return false;
  }
}

export function subscribeForumPosts(onUpdate: (posts: ForumPost[]) => void): Unsubscribe {
  const qPosts = query(collection(db, 'forumPosts'), orderBy('updatedAt', 'desc'), limit(80));
  return onSnapshot(
    qPosts,
    async (snap) => {
      const posts = await Promise.all(
        snap.docs.map(async (d) => {
          const data = d.data();
          const replies =
            Number(data.replyCount || 0) > 0 ? await fetchForumPostReplies(data.id) : [];
          return {
            id: data.id,
            communityId: data.communityId,
            communitySlug: data.communitySlug || 'CraftAndPlot',
            authorId: data.authorId,
            authorName: data.authorName || 'Writer',
            title: data.title,
            body: data.body,
            postType: data.postType || 'discussion',
            upvotes: Number(data.upvotes || 1),
            replyCount: Number(data.replyCount || replies.length),
            replies,
            createdAt: data.createdAt?.toMillis?.() || Date.now(),
            updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
            isDemoSample: false,
          } as ForumPost;
        })
      );
      onUpdate(posts);
    },
    (err) => {
      console.warn('Forum posts subscription error:', err.message);
    }
  );
}

// Writing Groups (Subcollection per-member progress isolation: /writingGroups/{groupId}/memberProfiles/{uid})
export function writingGroupDocId(inviteCode: string): string {
  return `grp-${sanitizeId(inviteCode.trim().toUpperCase())}`;
}

async function fetchGroupMemberProfiles(
  groupId: string,
  dailyGoalWords: number
): Promise<WritingGroup['members']> {
  const safeId = sanitizeId(groupId);
  const todayKey = new Date().toISOString().slice(0, 10);
  try {
    const snap = await getDocs(
      query(collection(db, 'writingGroups', safeId, 'memberProfiles'), limit(30))
    );
    return snap.docs.map((d) => {
      const m = d.data();
      return {
        id: m.uid,
        name: m.name || 'Writer',
        handle: m.handle || 'writer',
        avatarColor: '#E5A93B',
        dailyGoalWords,
        logs: { [todayKey]: Number(m.wordsToday || 0) },
      };
    });
  } catch {
    return [];
  }
}

export async function syncWritingGroupToCloud(
  group: WritingGroup,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const docId = sanitizeId(group.id);
  const safeUid = sanitizeId(uid);
  const todayKey = new Date().toISOString().slice(0, 10);
  try {
    const ref = doc(db, 'writingGroups', docId);
    const snap = await getDoc(ref);
    const ownMember = group.members.find((m) => m.id === uid) || group.members[0];
    const wordsToday = ownMember ? Number(ownMember.logs?.[todayKey] || 0) : 0;

    if (!snap.exists()) {
      const batch = writeBatch(db);
      batch.set(ref, {
        id: docId,
        ownerId: uid,
        name: group.name.slice(0, 80),
        description: (group.description || '').slice(0, 400),
        inviteCode: group.inviteCode.trim().toUpperCase().slice(0, 32),
        dailyGoalWords: Math.max(50, Math.min(50000, Math.floor(group.dailyGoalWords || 300))),
        memberIds: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'writingGroups', docId, 'memberProfiles', safeUid), {
        uid: safeUid,
        groupId: docId,
        name: (ownMember?.name || 'Writer').slice(0, 80),
        handle: normalizeHandle(ownMember?.handle || 'writer'),
        wordsToday: Math.max(0, Math.min(200000, Math.floor(wordsToday))),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }

    // Existing group: update ONLY own memberProfile doc (never overwrite other members!)
    await updateOwnGroupProgressInCloud(docId, uid, {
      name: ownMember?.name || 'Writer',
      handle: ownMember?.handle || 'writer',
      wordsToday,
    });
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `writingGroups/${docId}`);
    }
    return false;
  }
}

export async function updateOwnGroupProgressInCloud(
  groupId: string,
  uid: string,
  data: { name: string; handle: string; wordsToday: number; statusNote?: string }
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const safeGroupId = sanitizeId(groupId);
  const safeUid = sanitizeId(uid);
  try {
    const profileRef = doc(db, 'writingGroups', safeGroupId, 'memberProfiles', safeUid);
    const payload: Record<string, unknown> = {
      uid: safeUid,
      groupId: safeGroupId,
      name: (data.name || 'Writer').slice(0, 80),
      handle: normalizeHandle(data.handle || 'writer'),
      wordsToday: Math.max(0, Math.min(200000, Math.floor(data.wordsToday || 0))),
      updatedAt: serverTimestamp(),
    };
    if (data.statusNote) {
      payload.statusNote = data.statusNote.slice(0, 240);
    }
    await setDoc(profileRef, payload);
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `writingGroups/${safeGroupId}/memberProfiles/${safeUid}`
      );
    }
    return false;
  }
}

export async function joinWritingGroupByCodeInCloud(
  inviteCode: string,
  member: WritingGroup['members'][number],
  uid: string
): Promise<WritingGroup | null> {
  if (!uid || uid === 'local-writer') return null;
  const docId = writingGroupDocId(inviteCode);
  const safeUid = sanitizeId(uid);
  const todayKey = new Date().toISOString().slice(0, 10);
  try {
    const ref = doc(db, 'writingGroups', docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    const existingMemberIds: string[] = Array.isArray(data.memberIds) ? data.memberIds : [];
    const alreadyMember = existingMemberIds.includes(uid);
    const nextMemberIds = alreadyMember
      ? existingMemberIds
      : [...existingMemberIds, uid].slice(0, 25);

    const wordsToday = Number(member.logs?.[todayKey] || 0);
    const batch = writeBatch(db);
    if (!alreadyMember) {
      batch.update(ref, {
        memberIds: nextMemberIds,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'writingGroups', docId, 'memberProfiles', safeUid), {
      uid: safeUid,
      groupId: docId,
      name: (member.name || 'Writer').slice(0, 80),
      handle: normalizeHandle(member.handle || 'writer'),
      wordsToday: Math.max(0, Math.min(200000, Math.floor(wordsToday))),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const members = await fetchGroupMemberProfiles(docId, Number(data.dailyGoalWords || 300));
    return {
      id: data.id,
      ownerId: data.ownerId,
      name: data.name,
      description: data.description || '',
      inviteCode: data.inviteCode,
      dailyGoalWords: Number(data.dailyGoalWords || 300),
      memberIds: nextMemberIds,
      members,
      createdAt: data.createdAt?.toMillis?.() || Date.now(),
      isDemoSample: false,
    };
  } catch {
    return null;
  }
}

export function subscribeWritingGroups(
  uid: string,
  onUpdate: (groups: WritingGroup[]) => void
): Unsubscribe {
  if (!uid || uid === 'local-writer') return () => {};
  const qGroups = query(
    collection(db, 'writingGroups'),
    where('memberIds', 'array-contains', uid),
    limit(30)
  );
  return onSnapshot(
    qGroups,
    async (snap) => {
      const list = await Promise.all(
        snap.docs.map(async (d) => {
          const data = d.data();
          const goal = Number(data.dailyGoalWords || 300);
          const members = await fetchGroupMemberProfiles(data.id, goal);
          return {
            id: data.id,
            ownerId: data.ownerId,
            name: data.name,
            description: data.description || '',
            inviteCode: data.inviteCode,
            dailyGoalWords: goal,
            memberIds: Array.isArray(data.memberIds) ? data.memberIds : [],
            members,
            createdAt: data.createdAt?.toMillis?.() || Date.now(),
            isDemoSample: false,
          } as WritingGroup;
        })
      );
      onUpdate(list);
    },
    (err) => {
      console.warn('Writing groups subscription error:', err.message);
    }
  );
}

// Critique Exchange (Subcollection-isolated responses & highlights)
export async function syncCritiqueItemToCloud(
  item: CritiqueExchangeItem,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const itemId = sanitizeId(item.id);
  try {
    const payload: Record<string, unknown> = {
      id: itemId,
      authorId: uid,
      title: item.title.slice(0, 160),
      authorName: (item.authorName || 'Writer').slice(0, 80),
      authorHandle: normalizeHandle(item.authorHandle || 'writer'),
      genre: (item.genre || 'Fiction').slice(0, 48),
      readTimeMin: Math.max(1, Math.min(120, Math.floor(item.readTimeMin || 3))),
      feedbackMode: item.feedbackMode || 'encouragement',
      wordCount: Math.max(1, Math.min(50000, Math.floor(item.wordCount || 50))),
      excerpt: item.excerpt.slice(0, 12000),
      feedbackWanted: (item.feedbackWanted || '').slice(0, 600),
      responseCount: 0,
      highlightCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.docId) payload.docId = item.docId.slice(0, 128);
    await setDoc(doc(db, 'critiqueExchange', itemId), payload);
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `critiqueExchange/${itemId}`);
    }
    return false;
  }
}

export async function appendCritiqueFeedbackInCloud(
  itemId: string,
  response: CritiqueResponse,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const safeId = sanitizeId(itemId);
  const respId = sanitizeId(response.id);
  try {
    const itemRef = doc(db, 'critiqueExchange', safeId);
    const snap = await getDoc(itemRef);
    if (!snap.exists()) return false;
    const currentCount = Number(snap.data().responseCount || 0);

    const respPayload: Record<string, unknown> = {
      id: respId,
      itemId: safeId,
      authorId: uid,
      reviewerName: (response.reviewerName || 'Writer').slice(0, 80),
      body: (response.body || '').slice(0, 3000),
      createdAt: serverTimestamp(),
    };
    if (response.quotedLine) {
      respPayload.quotedLine = response.quotedLine.slice(0, 500);
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'critiqueExchange', safeId, 'responses', respId), respPayload);
    batch.update(itemRef, {
      responseCount: currentCount + 1,
      lastResponseId: respId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `critiqueExchange/${safeId}/responses/${respId}`
      );
    }
    return false;
  }
}

export async function appendCritiqueHighlightInCloud(
  itemId: string,
  highlight: CritiqueHighlight,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const safeId = sanitizeId(itemId);
  const hlId = sanitizeId(highlight.id);
  try {
    const itemRef = doc(db, 'critiqueExchange', safeId);
    const snap = await getDoc(itemRef);
    if (!snap.exists()) return false;
    const currentCount = Number(snap.data().highlightCount || 0);

    const hlPayload: Record<string, unknown> = {
      id: hlId,
      itemId: safeId,
      authorId: uid,
      readerName: (highlight.readerName || 'Reader').slice(0, 80),
      lineText: (highlight.lineText || '').slice(0, 600),
      createdAt: serverTimestamp(),
    };
    if (highlight.note) {
      hlPayload.note = highlight.note.slice(0, 600);
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'critiqueExchange', safeId, 'highlights', hlId), hlPayload);
    batch.update(itemRef, {
      highlightCount: currentCount + 1,
      lastHighlightId: hlId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `critiqueExchange/${safeId}/highlights/${hlId}`
      );
    }
    return false;
  }
}

async function fetchCritiqueSubcollections(itemId: string): Promise<{
  critiques: CritiqueResponse[];
  highlightedLines: CritiqueHighlight[];
}> {
  const safeId = sanitizeId(itemId);
  try {
    const [respSnap, hlSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'critiqueExchange', safeId, 'responses'),
          orderBy('createdAt', 'asc'),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'critiqueExchange', safeId, 'highlights'),
          orderBy('createdAt', 'asc'),
          limit(100)
        )
      ),
    ]);
    return {
      critiques: respSnap.docs.map((d) => {
        const r = d.data();
        return {
          id: r.id,
          reviewerId: r.authorId,
          reviewerName: r.reviewerName || 'Writer',
          body: r.body || '',
          quotedLine: r.quotedLine || undefined,
          createdAt: r.createdAt?.toMillis?.() || Date.now(),
        };
      }),
      highlightedLines: hlSnap.docs.map((d) => {
        const h = d.data();
        return {
          id: h.id,
          readerId: h.authorId,
          readerName: h.readerName || 'Reader',
          lineText: h.lineText || '',
          note: h.note || undefined,
          createdAt: h.createdAt?.toMillis?.() || Date.now(),
        };
      }),
    };
  } catch {
    return { critiques: [], highlightedLines: [] };
  }
}

export function subscribeCritiqueQueue(
  onUpdate: (items: CritiqueExchangeItem[]) => void
): Unsubscribe {
  const qCrit = query(
    collection(db, 'critiqueExchange'),
    orderBy('updatedAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    qCrit,
    async (snap) => {
      const list = await Promise.all(
        snap.docs.map(async (d) => {
          const data = d.data();
          const hasSub =
            Number(data.responseCount || 0) > 0 || Number(data.highlightCount || 0) > 0;
          const subs = hasSub
            ? await fetchCritiqueSubcollections(data.id)
            : { critiques: [], highlightedLines: [] };
          return {
            id: data.id,
            docId: data.docId || undefined,
            authorId: data.authorId,
            title: data.title,
            authorName: data.authorName || 'Writer',
            authorHandle: data.authorHandle || 'writer',
            genre: data.genre || 'Fiction',
            readTimeMin: Number(data.readTimeMin || 3),
            feedbackMode: data.feedbackMode || 'encouragement',
            wordCount: Number(data.wordCount || 0),
            excerpt: data.excerpt || '',
            feedbackWanted: data.feedbackWanted || '',
            highlightedLines: subs.highlightedLines,
            critiques: subs.critiques,
            createdAt: data.createdAt?.toMillis?.() || Date.now(),
            isDemoSample: false,
          } as CritiqueExchangeItem;
        })
      );
      onUpdate(list);
    },
    (err) => {
      console.warn('Critique queue subscription error:', err.message);
    }
  );
}

// Curated Bookshelves
export async function syncBookshelfToCloud(
  shelf: CuratedBookshelf,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const shelfId = sanitizeId(shelf.id);
  try {
    const ref = doc(db, 'curatedBookshelves', shelfId);
    const snap = await getDoc(ref);
    await setDoc(ref, {
      id: shelfId,
      curatorId: snap.exists() ? snap.data().curatorId : uid,
      title: shelf.title.slice(0, 100),
      curatorName: (shelf.curatorName || 'Curator').slice(0, 80),
      curatorHandle: normalizeHandle(shelf.curatorHandle || 'writer'),
      description: (shelf.description || '').slice(0, 400),
      docIds: (shelf.docIds || []).slice(0, 60),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `curatedBookshelves/${shelfId}`);
    }
    return false;
  }
}

export function subscribeCuratedBookshelves(
  onUpdate: (shelves: CuratedBookshelf[]) => void
): Unsubscribe {
  const qShelves = query(
    collection(db, 'curatedBookshelves'),
    orderBy('updatedAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    qShelves,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id,
          curatorId: data.curatorId,
          title: data.title,
          curatorName: data.curatorName || 'Curator',
          curatorHandle: data.curatorHandle || 'writer',
          description: data.description || '',
          docIds: Array.isArray(data.docIds) ? data.docIds : [],
          createdAt: data.createdAt?.toMillis?.() || Date.now(),
          isDemoSample: false,
        } as CuratedBookshelf;
      });
      onUpdate(list);
    },
    (err) => {
      console.warn('Bookshelves subscription error:', err.message);
    }
  );
}

// ============================================================================
// Persistent Public Corners (/@handle) + Persistent Visitor Guestbooks
// ============================================================================

export async function syncPublicCornerToCloud(
  profile: UserProfile,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const handle = normalizeHandle(profile.handle || 'writer');
  try {
    const ref = doc(db, 'publicCorners', handle);
    const snap = await getDoc(ref);
    // Prevent overwriting another writer's handle
    if (snap.exists() && snap.data().uid !== uid) {
      return false;
    }
    const cornerConfig = stripUndefinedDeep(profile.corner || DEFAULT_WRITER_CORNER);
    await setDoc(ref, {
      handle,
      uid,
      displayName: (profile.displayName || 'Writer').slice(0, 80),
      bio: (profile.bio || '').slice(0, 500),
      pronouns: (profile.pronouns || '').slice(0, 40),
      avatarColor: (profile.avatarColor || '#E5A93B').slice(0, 32),
      avatarUrl: sanitizeMediaUrl(profile.avatarUrl || '').slice(0, 215_000),
      cornerConfig,
      followerCount: snap.exists() ? Number(snap.data().followerCount || 0) : 0,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `publicCorners/${handle}`);
    }
    return false;
  }
}

export async function fetchPublicCornerByHandle(
  rawHandle: string
): Promise<{ corner: PublicCornerRecord; guestbook: GuestbookEntry[] } | null> {
  const handle = normalizeHandle(rawHandle);
  try {
    const snap = await getDoc(doc(db, 'publicCorners', handle));
    if (!snap.exists()) return null;
    const data = snap.data();
    const gbSnap = await getDocs(
      query(
        collection(db, 'publicCorners', handle, 'guestbook'),
        orderBy('createdAt', 'desc'),
        limit(80)
      )
    );
    const guestbook: GuestbookEntry[] = gbSnap.docs.map((d) => {
      const g = d.data();
      return {
        id: g.id,
        authorName: g.authorName || 'Visitor',
        authorHandle: g.authorHandle || '',
        message: g.message || '',
        stamp: g.stamp || 'Wax Seal',
        createdAt: g.createdAt?.toMillis?.() || Date.now(),
      };
    });

    return {
      corner: {
        handle: data.handle,
        uid: data.uid,
        displayName: data.displayName || handle,
        bio: data.bio || '',
        pronouns: data.pronouns || '',
        avatarColor: data.avatarColor || '#E5A93B',
        avatarUrl: sanitizeMediaUrl(data.avatarUrl || ''),
        cornerConfig: data.cornerConfig || DEFAULT_WRITER_CORNER,
        followerCount: Number(data.followerCount || 0),
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      },
      guestbook,
    };
  } catch {
    return null;
  }
}

export async function signCornerGuestbookInCloud(
  rawHandle: string,
  entry: GuestbookEntry,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const handle = normalizeHandle(rawHandle);
  const entryId = sanitizeId(entry.id);
  try {
    await setDoc(doc(db, 'publicCorners', handle, 'guestbook', entryId), {
      id: entryId,
      handle,
      authorId: uid,
      authorName: (entry.authorName || 'Visitor').slice(0, 80),
      authorHandle: normalizeHandle(entry.authorHandle || 'writer'),
      message: entry.message.slice(0, 800),
      stamp: (entry.stamp || 'Wax Seal').slice(0, 40),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `publicCorners/${handle}/guestbook/${entryId}`);
    }
    return false;
  }
}

export async function toggleFollowCornerInCloud(
  rawHandle: string,
  currentlyFollowing: boolean,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const handle = normalizeHandle(rawHandle);
  const safeUid = sanitizeId(uid);
  try {
    const cornerRef = doc(db, 'publicCorners', handle);
    const snap = await getDoc(cornerRef);
    if (!snap.exists()) return false;
    const count = Number(snap.data().followerCount || 0);
    const followerRef = doc(db, 'publicCorners', handle, 'followers', safeUid);
    const batch = writeBatch(db);
    if (currentlyFollowing) {
      batch.delete(followerRef);
      batch.update(cornerRef, {
        followerCount: Math.max(0, count - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(followerRef, {
        uid: safeUid,
        handle,
        createdAt: serverTimestamp(),
      });
      batch.update(cornerRef, {
        followerCount: count + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

export function subscribeCornerGuestbook(
  rawHandle: string,
  onUpdate: (entries: GuestbookEntry[]) => void
): Unsubscribe {
  const handle = normalizeHandle(rawHandle);
  const qGb = query(
    collection(db, 'publicCorners', handle, 'guestbook'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    qGb,
    (snap) => {
      onUpdate(
        snap.docs.map((d) => {
          const g = d.data();
          return {
            id: g.id,
            authorName: g.authorName || 'Visitor',
            authorHandle: g.authorHandle || '',
            message: g.message || '',
            stamp: g.stamp || 'Wax Seal',
            createdAt: g.createdAt?.toMillis?.() || Date.now(),
          };
        })
      );
    },
    () => {
      // Corner may not be published yet
    }
  );
}

// ============================================================================
// Meaningful Activity Inbox (/users/{uid}/inbox/{notifId})
// ============================================================================

export async function pushInboxNotification(
  recipientUid: string,
  item: Omit<ActivityInboxItem, 'id' | 'read' | 'createdAt'>,
  actorUid: string
): Promise<boolean> {
  if (!actorUid || actorUid === 'local-writer' || !recipientUid || recipientUid === 'local-writer')
    return false;
  if (recipientUid === actorUid) return false;
  if (!item.sourceId) return false;
  const safeSourceId = sanitizeId(item.sourceId);
  const notifId = `ntf_${item.kind}_${safeSourceId}`.slice(0, 128);
  try {
    const payload: Record<string, unknown> = {
      id: notifId,
      recipientId: sanitizeId(recipientUid),
      actorId: sanitizeId(actorUid),
      actorName: (item.actorName || 'A writer').slice(0, 80),
      kind: item.kind,
      sourceId: safeSourceId,
      title: item.title.slice(0, 180),
      subtitle: (item.subtitle || '').slice(0, 240),
      read: false,
      createdAt: serverTimestamp(),
    };
    if (item.sourceHandle) payload.sourceHandle = normalizeHandle(item.sourceHandle);
    if (item.targetId) payload.targetId = sanitizeId(item.targetId);
    if (item.targetType) payload.targetType = item.targetType;
    await setDoc(doc(db, 'users', sanitizeId(recipientUid), 'inbox', notifId), payload);
    return true;
  } catch {
    return false;
  }
}

export function subscribeUserInbox(
  uid: string,
  onUpdate: (items: ActivityInboxItem[]) => void
): Unsubscribe {
  if (!uid || uid === 'local-writer') return () => {};
  const qInbox = query(
    collection(db, 'users', sanitizeId(uid), 'inbox'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    qInbox,
    (snap) => {
      onUpdate(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: data.id,
            recipientId: data.recipientId,
            actorId: data.actorId,
            actorName: data.actorName || 'A writer',
            kind: data.kind,
            title: data.title,
            subtitle: data.subtitle || '',
            targetId: data.targetId,
            targetType: data.targetType,
            read: Boolean(data.read),
            createdAt: data.createdAt?.toMillis?.() || Date.now(),
          };
        })
      );
    },
    (err) => {
      console.warn('Inbox subscription error:', err.message);
    }
  );
}

export async function markInboxItemReadInCloud(uid: string, notifId: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  try {
    await updateDoc(doc(db, 'users', sanitizeId(uid), 'inbox', sanitizeId(notifId)), {
      read: true,
    });
  } catch {
    // non-fatal
  }
}

// ============================================================================
// Persistent Moderation Reports (/safetyReports/{reportId})
// ============================================================================

export async function syncSafetyReportToCloud(
  report: SafetyReport,
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer') return false;
  const repId = sanitizeId(report.id);
  try {
    await setDoc(doc(db, 'safetyReports', repId), {
      id: repId,
      reporterId: uid,
      reporterName: (report.reporterName || 'Writer').slice(0, 80),
      ticketCode: report.ticketCode.slice(0, 40),
      targetType: report.targetType,
      targetId: (report.targetId || '').slice(0, 128),
      targetTitle: (report.targetTitle || '').slice(0, 160),
      reason: report.reason,
      details: report.details.slice(0, 2000),
      status: report.status,
      slaLabel: (report.slaLabel || '').slice(0, 200),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `safetyReports/${repId}`);
    }
    return false;
  }
}

export async function fetchUserSafetyReports(uid: string): Promise<SafetyReport[]> {
  if (!uid || uid === 'local-writer') return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'safetyReports'),
        where('reporterId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(30)
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ticketCode: data.ticketCode,
        targetType: data.targetType,
        targetId: data.targetId,
        targetTitle: data.targetTitle,
        reason: data.reason,
        details: data.details,
        reporterName: data.reporterName,
        status: data.status,
        slaLabel: data.slaLabel || '',
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
      };
    });
  } catch {
    return [];
  }
}

// ============================================================================
// Published Skins & User Profile Cloud Sync
// ============================================================================

export async function syncPublishedSkinToCloud(
  skin: PublishedOctoberSkin,
  uid: string
): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const skinId = sanitizeId(skin.id);
  try {
    const ref = doc(db, 'publishedSkins', skinId);
    const snap = await getDoc(ref);
    const validated = validateCustomizationInput(skin.customization);
    const safeConfig = validated.ok ? validated.config : DEFAULT_CUSTOMIZATION;
    const customizationJson = JSON.stringify(safeConfig).slice(0, 24_000);

    await setDoc(ref, {
      id: skinId,
      authorId: snap.exists() ? snap.data().authorId : uid,
      authorName: (skin.authorName || 'Writer').slice(0, 80),
      authorHandle: normalizeHandle(skin.authorHandle || 'writer'),
      title: (skin.title || 'Custom October').slice(0, 80),
      description: (skin.description || '').slice(0, 400),
      tags: (skin.tags || []).slice(0, 5),
      likes: snap.exists() ? snap.data().likes || 0 : 0,
      clones: snap.exists() ? snap.data().clones || 0 : 0,
      customizationJson,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `publishedSkins/${skinId}`);
    }
  }
}

export async function fetchPublishedSkinsFromCloud(): Promise<PublishedOctoberSkin[]> {
  try {
    const qSkins = query(
      collection(db, 'publishedSkins'),
      orderBy('updatedAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(qSkins);
    return snap.docs.map((d) => {
      const data = d.data();
      let parsedConfig = DEFAULT_CUSTOMIZATION;
      if (typeof data.customizationJson === 'string') {
        try {
          const parsed = JSON.parse(data.customizationJson);
          const validated = validateCustomizationInput(parsed);
          if (validated.ok) parsedConfig = validated.config;
        } catch {
          parsedConfig = DEFAULT_CUSTOMIZATION;
        }
      }
      return {
        id: data.id,
        authorId: data.authorId,
        authorName: data.authorName || 'Writer',
        authorHandle: data.authorHandle || 'writer',
        title: data.title || 'Custom October',
        description: data.description || '',
        tags: Array.isArray(data.tags) ? data.tags : [],
        likes: typeof data.likes === 'number' ? data.likes : 0,
        clones: typeof data.clones === 'number' ? data.clones : 0,
        customization: parsedConfig,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      } as PublishedOctoberSkin;
    });
  } catch {
    return [];
  }
}

export async function toggleLikePublishedSkinInCloud(
  skinId: string,
  uid: string
): Promise<{ ok: boolean; liked: boolean; likes?: number }> {
  if (!uid || uid === 'local-writer') return { ok: false, liked: false };
  const safeSkinId = sanitizeId(skinId);
  const safeUid = sanitizeId(uid);
  try {
    const skinRef = doc(db, 'publishedSkins', safeSkinId);
    const likeRef = doc(db, 'publishedSkins', safeSkinId, 'likes', safeUid);
    const [skinSnap, likeSnap] = await Promise.all([getDoc(skinRef), getDoc(likeRef)]);
    if (!skinSnap.exists()) return { ok: false, liked: false };
    const currentLikes = Number(skinSnap.data().likes || 0);
    const batch = writeBatch(db);
    if (likeSnap.exists()) {
      const nextLikes = Math.max(0, currentLikes - 1);
      batch.delete(likeRef);
      batch.update(skinRef, {
        likes: nextLikes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { ok: true, liked: false, likes: nextLikes };
    } else {
      const nextLikes = currentLikes + 1;
      batch.set(likeRef, {
        uid: safeUid,
        skinId: safeSkinId,
        createdAt: serverTimestamp(),
      });
      batch.update(skinRef, {
        likes: nextLikes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { ok: true, liked: true, likes: nextLikes };
    }
  } catch {
    return { ok: false, liked: false };
  }
}

export async function incrementPublishedSkinMetric(
  skin: PublishedOctoberSkin,
  field: 'likes' | 'clones',
  uid: string
): Promise<boolean> {
  if (!uid || uid === 'local-writer' || skin.isBuiltinShowcase) return false;
  const skinId = sanitizeId(skin.id);
  if (field === 'likes') {
    const res = await toggleLikePublishedSkinInCloud(skinId, uid);
    return res.ok;
  }
  try {
    const ref = doc(db, 'publishedSkins', skinId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const currentVal = Number(snap.data().clones || 0);
    await updateDoc(ref, {
      clones: currentVal + 1,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function deletePublishedSkinFromCloud(skinId: string, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const safeId = sanitizeId(skinId);
  try {
    await deleteDoc(doc(db, 'publishedSkins', safeId));
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.DELETE, `publishedSkins/${safeId}`);
    }
  }
}

export async function syncUserProfileToCloud(profile: UserProfile, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const safeUid = sanitizeId(uid);
  const handle = normalizeHandle(profile.handle || 'writer');
  try {
    const pubRef = doc(db, 'users', safeUid);
    const pubSnap = await getDoc(pubRef);
    await setDoc(pubRef, {
      uid: safeUid,
      displayName: (profile.displayName || 'Writer').slice(0, 80),
      handle,
      bio: (profile.bio || '').slice(0, 500),
      pronouns: (profile.pronouns || '').slice(0, 40),
      avatarColor: (profile.avatarColor || '#E5A93B').slice(0, 32),
      avatarUrl: sanitizeMediaUrl(profile.avatarUrl || '').slice(0, 215_000),
      critiqueKarma: Math.max(0, Math.min(100000, Math.floor(profile.critiqueKarma || 0))),
      createdAt: pubSnap.exists() ? pubSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const privRef = doc(db, 'users', safeUid, 'private', 'info');
    await setDoc(privRef, {
      uid: safeUid,
      email: (profile.email || 'writer@october.app').slice(0, 200),
      theme: profile.theme || 'obsidian',
      defaultMood: profile.defaultMood || 'casual',
      workspaceMode: profile.workspaceMode || 'simple',
      aiHelperEnabled: Boolean(profile.aiHelperEnabled),
      aiConsentGranted: Boolean(profile.aiConsentGranted),
      showDemoSamples: profile.showDemoSamples !== false,
      followedHandles: (profile.followedHandles || []).slice(0, 200),
      joinedCommunityIds: (profile.joinedCommunityIds || []).slice(0, 100),
      updatedAt: serverTimestamp(),
    });

    // Also sync their permanent public corner at /publicCorners/{handle}
    await syncPublicCornerToCloud({ ...profile, handle }, safeUid);
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, `users/${safeUid}`);
    }
  }
}

export async function fetchUserProfileFromCloud(
  uid: string
): Promise<Partial<UserProfile> | null> {
  if (!uid || uid === 'local-writer') return null;
  const safeUid = sanitizeId(uid);
  try {
    const [pubSnap, privSnap] = await Promise.all([
      getDoc(doc(db, 'users', safeUid)),
      getDoc(doc(db, 'users', safeUid, 'private', 'info')),
    ]);
    if (!pubSnap.exists() && !privSnap.exists()) return null;
    const pub = pubSnap.exists() ? pubSnap.data() : {};
    const priv = privSnap.exists() ? privSnap.data() : {};
    const handle = typeof pub.handle === 'string' ? pub.handle : undefined;
    let corner = undefined;
    let guestbook: GuestbookEntry[] | undefined = undefined;
    if (handle) {
      const cornerRes = await fetchPublicCornerByHandle(handle);
      if (cornerRes && cornerRes.corner.uid === safeUid) {
        corner = cornerRes.corner.cornerConfig;
        guestbook = cornerRes.guestbook;
      }
    }
    return {
      uid: safeUid,
      displayName: pub.displayName,
      handle,
      bio: pub.bio,
      pronouns: pub.pronouns,
      avatarColor: pub.avatarColor,
      avatarUrl: pub.avatarUrl,
      critiqueKarma: typeof pub.critiqueKarma === 'number' ? pub.critiqueKarma : undefined,
      email: priv.email,
      theme: priv.theme,
      defaultMood: priv.defaultMood,
      workspaceMode: priv.workspaceMode,
      aiHelperEnabled: priv.aiHelperEnabled,
      aiConsentGranted: priv.aiConsentGranted,
      showDemoSamples: priv.showDemoSamples,
      followedHandles: Array.isArray(priv.followedHandles) ? priv.followedHandles : undefined,
      joinedCommunityIds: Array.isArray(priv.joinedCommunityIds)
        ? priv.joinedCommunityIds
        : undefined,
      corner,
      guestbook,
    };
  } catch {
    return null;
  }
}

// ============================================================================
// October Island (3D Sculptable Literary Island + Community Island Library)
// ============================================================================

const LOCAL_ISLAND_KEY = 'october_my_island_v1';
const LOCAL_ISLAND_LIKES_KEY = 'october_liked_islands_v1';

export function loadLocalMyIsland(profile: {
  uid?: string;
  id?: string;
  displayName?: string;
  handle?: string;
}): OctoberIslandData {
  const saved = readScopedJson<Partial<OctoberIslandData> | null>(LOCAL_ISLAND_KEY, null);
  if (saved && Array.isArray(saved.heightsQ) && saved.heightsQ.length === 2401) {
    return sanitizeIslandData(saved);
  }
  const ownerId = sanitizeId(profile.uid || profile.id || 'local-writer');
  return createIslandFromTemplate(
    'october-harbour',
    {
      uid: ownerId,
      name: profile.displayName || 'Writer',
      handle: normalizeHandle(profile.handle || 'writer'),
    },
    { id: `island-${ownerId}` }
  );
}

export function saveLocalMyIsland(island: OctoberIslandData): boolean {
  try {
    writeScopedJson(LOCAL_ISLAND_KEY, sanitizeIslandData(island));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalLikedIslandIds(): string[] {
  const raw = readScopedJson<unknown>(LOCAL_ISLAND_LIKES_KEY, []);
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
}

export function saveLocalLikedIslandIds(ids: string[]): void {
  writeScopedJson(LOCAL_ISLAND_LIKES_KEY, ids.slice(0, 200));
}

function hydrateIslandFromDoc(raw: DocumentData, fallbackId: string): OctoberIslandData {
  const createdMs =
    raw.createdAt instanceof Timestamp
      ? raw.createdAt.toMillis()
      : typeof raw.createdAt === 'number'
        ? raw.createdAt
        : Date.now();
  const updatedMs =
    raw.updatedAt instanceof Timestamp
      ? raw.updatedAt.toMillis()
      : typeof raw.updatedAt === 'number'
        ? raw.updatedAt
        : createdMs;
  return sanitizeIslandData({
    id: typeof raw.id === 'string' ? raw.id : fallbackId,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : 'writer',
    ownerName: typeof raw.ownerName === 'string' ? raw.ownerName : 'Writer',
    ownerHandle: typeof raw.ownerHandle === 'string' ? raw.ownerHandle : 'writer',
    title: typeof raw.title === 'string' ? raw.title : 'October Island',
    description: typeof raw.description === 'string' ? raw.description : '',
    atmosphere: raw.atmosphere,
    gridSize: typeof raw.gridSize === 'number' ? raw.gridSize : 49,
    heightsQ: Array.isArray(raw.heightsQ) ? raw.heightsQ : undefined,
    paintBiomes: Array.isArray(raw.paintBiomes) ? raw.paintBiomes : undefined,
    items: Array.isArray(raw.items) ? raw.items : [],
    isPublic: Boolean(raw.isPublic),
    templateId: raw.templateId,
    likes: typeof raw.likes === 'number' ? raw.likes : 0,
    remixes: typeof raw.remixes === 'number' ? raw.remixes : 0,
    createdAt: createdMs,
    updatedAt: updatedMs,
  });
}

export async function syncIslandToCloud(
  island: OctoberIslandData,
  uid: string
): Promise<ServiceResult<OctoberIslandData>> {
  if (!uid || uid === 'local-writer') {
    return { ok: false, error: 'Sign in with a verified account to save your island to the cloud.' };
  }
  const safeUid = sanitizeId(uid);
  const clean = sanitizeIslandData({
    ...island,
    id: sanitizeId(island.id || `island-${safeUid}`),
    ownerId: safeUid,
    ownerHandle: normalizeHandle(island.ownerHandle || 'writer'),
  });
  const path = `islands/${clean.id}`;
  try {
    const ref = doc(db, 'islands', clean.id);
    const snap = await getDoc(ref);
    const serializedItems = clean.items.slice(0, 120).map((it) => {
      const base: Record<string, unknown> = {
        id: sanitizeId(it.id),
        kind: it.kind,
        x: it.x,
        z: it.z,
        rotationY: it.rotationY,
        scale: it.scale,
        createdAt: it.createdAt,
      };
      if (it.label) base.label = it.label.slice(0, 64);
      if (it.inscription) base.inscription = it.inscription.slice(0, 240);
      if (it.linkedDocId) base.linkedDocId = sanitizeId(it.linkedDocId);
      return base;
    });

    if (snap.exists()) {
      const existing = snap.data();
      if (existing.ownerId !== safeUid) {
        return { ok: false, error: 'You can only update your own island.' };
      }
      await updateDoc(ref, {
        ownerName: clean.ownerName.slice(0, 80),
        ownerHandle: clean.ownerHandle,
        title: clean.title.slice(0, 80),
        description: clean.description.slice(0, 320),
        atmosphere: clean.atmosphere,
        heightsQ: clean.heightsQ,
        paintBiomes: clean.paintBiomes,
        items: serializedItems,
        isPublic: Boolean(clean.isPublic),
        templateId: clean.templateId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: clean.id,
        ownerId: safeUid,
        ownerName: clean.ownerName.slice(0, 80),
        ownerHandle: clean.ownerHandle,
        title: clean.title.slice(0, 80),
        description: clean.description.slice(0, 320),
        atmosphere: clean.atmosphere,
        gridSize: 49,
        heightsQ: clean.heightsQ,
        paintBiomes: clean.paintBiomes,
        items: serializedItems,
        isPublic: Boolean(clean.isPublic),
        templateId: clean.templateId,
        likes: 0,
        remixes: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ok: true, data: clean };
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not sync island to cloud.',
    };
  }
}

export async function fetchUserIslandFromCloud(uid: string): Promise<OctoberIslandData | null> {
  if (!uid || uid === 'local-writer') return null;
  const safeUid = sanitizeId(uid);
  try {
    const q = query(
      collection(db, 'islands'),
      where('ownerId', '==', safeUid),
      orderBy('updatedAt', 'desc'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const first = snap.docs[0];
    return hydrateIslandFromDoc(first.data(), first.id);
  } catch {
    return null;
  }
}

export function subscribeCommunityIslands(
  onUpdate: (islands: OctoberIslandData[]) => void
): Unsubscribe {
  const starters = createStarterCommunityIslands();
  try {
    const q = query(
      collection(db, 'islands'),
      where('isPublic', '==', true),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        const cloud = snap.docs.map((d) => hydrateIslandFromDoc(d.data(), d.id));
        const seen = new Set(cloud.map((c) => c.id));
        onUpdate([...cloud, ...starters.filter((s) => !seen.has(s.id))]);
      },
      () => {
        onUpdate(starters);
      }
    );
  } catch {
    onUpdate(starters);
    return () => {};
  }
}

export async function toggleLikeIslandInCloud(
  islandId: string,
  uid: string
): Promise<{ ok: boolean; liked: boolean; likes?: number }> {
  if (!uid || uid === 'local-writer') return { ok: false, liked: false };
  const safeIslandId = sanitizeId(islandId);
  const safeUid = sanitizeId(uid);
  try {
    const islandRef = doc(db, 'islands', safeIslandId);
    const likeRef = doc(db, 'islands', safeIslandId, 'likes', safeUid);
    const [islandSnap, likeSnap] = await Promise.all([getDoc(islandRef), getDoc(likeRef)]);
    if (!islandSnap.exists() || islandSnap.data().isPublic !== true) {
      return { ok: false, liked: false };
    }
    const currentLikes = Number(islandSnap.data().likes || 0);
    const batch = writeBatch(db);
    if (likeSnap.exists()) {
      const nextLikes = Math.max(0, currentLikes - 1);
      batch.delete(likeRef);
      batch.update(islandRef, {
        likes: nextLikes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { ok: true, liked: false, likes: nextLikes };
    } else {
      const nextLikes = currentLikes + 1;
      batch.set(likeRef, {
        uid: safeUid,
        islandId: safeIslandId,
        createdAt: serverTimestamp(),
      });
      batch.update(islandRef, {
        likes: nextLikes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { ok: true, liked: true, likes: nextLikes };
    }
  } catch {
    return { ok: false, liked: false };
  }
}

export async function deleteIslandFromCloud(islandId: string, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const safeId = sanitizeId(islandId);
  try {
    await deleteDoc(doc(db, 'islands', safeId));
  } catch (err) {
    if (isPermissionErr(err)) {
      handleFirestoreError(err, OperationType.DELETE, `islands/${safeId}`);
    }
  }
}

