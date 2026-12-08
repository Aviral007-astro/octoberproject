import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BUILTIN_STICKERS,
  SEED_CARDS,
  SEED_COMMENTS,
  SEED_COMMUNITIES,
  SEED_DOCUMENTS,
  SEED_DRAFTS,
  SEED_MOODBOARD,
  SEED_POSTS,
  SEED_VERSIONS,
} from '../data/seedData';
import {
  CustomSticker,
  DocumentChatMessage,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  ForumCommunity,
  ForumPost,
  ForumReply,
  MoodboardConnection,
  MoodboardItem,
  PublishedOctoberSkin,
  StoryCard,
  UserProfile,
  WritingDocument,
} from '../types';
import {
  DEFAULT_CUSTOMIZATION,
  SEED_PUBLISHED_SKINS,
  sanitizeMediaUrl,
  validateCustomizationInput,
} from '../utils/notebookCustomizer';

const KEYS = {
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
  POSTS: 'october_posts_v1',
  PROFILE: 'october_profile_v1',
  SKINS: 'october_published_skins_v1',
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('LocalStorage quota warning:', err);
  }
}

export function countWordsFromHtml(html: string): number {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

// Local-first getters & setters
export function loadLocalDocuments(): WritingDocument[] {
  const docs = readLocal<WritingDocument[]>(KEYS.DOCS, []);
  if (docs.length === 0) {
    writeLocal(KEYS.DOCS, SEED_DOCUMENTS);
    return SEED_DOCUMENTS;
  }
  return docs;
}

export function saveLocalDocuments(docs: WritingDocument[]): void {
  writeLocal(KEYS.DOCS, docs);
}

export function loadLocalDrafts(): Record<string, DocumentDraft[]> {
  const d = readLocal<Record<string, DocumentDraft[]>>(KEYS.DRAFTS, {});
  if (Object.keys(d).length === 0) {
    writeLocal(KEYS.DRAFTS, SEED_DRAFTS);
    return SEED_DRAFTS;
  }
  return d;
}

export function saveLocalDrafts(drafts: Record<string, DocumentDraft[]>): void {
  writeLocal(KEYS.DRAFTS, drafts);
}

export function loadLocalComments(): Record<string, DocumentComment[]> {
  const c = readLocal<Record<string, DocumentComment[]>>(KEYS.COMMENTS, {});
  if (Object.keys(c).length === 0) {
    writeLocal(KEYS.COMMENTS, SEED_COMMENTS);
    return SEED_COMMENTS;
  }
  return c;
}

export function saveLocalComments(comments: Record<string, DocumentComment[]>): void {
  writeLocal(KEYS.COMMENTS, comments);
}

export function loadLocalVersions(): Record<string, DocumentVersion[]> {
  const v = readLocal<Record<string, DocumentVersion[]>>(KEYS.VERSIONS, {});
  if (Object.keys(v).length === 0) {
    writeLocal(KEYS.VERSIONS, SEED_VERSIONS);
    return SEED_VERSIONS;
  }
  return v;
}

export function saveLocalVersions(versions: Record<string, DocumentVersion[]>): void {
  writeLocal(KEYS.VERSIONS, versions);
}

export function loadLocalChat(): Record<string, DocumentChatMessage[]> {
  return readLocal<Record<string, DocumentChatMessage[]>>(KEYS.CHAT, {});
}

export function saveLocalChat(chat: Record<string, DocumentChatMessage[]>): void {
  writeLocal(KEYS.CHAT, chat);
}

export function loadLocalCards(): StoryCard[] {
  const cards = readLocal<StoryCard[]>(KEYS.CARDS, []);
  if (cards.length === 0) {
    writeLocal(KEYS.CARDS, SEED_CARDS);
    return SEED_CARDS;
  }
  return cards;
}

export function saveLocalCards(cards: StoryCard[]): void {
  writeLocal(KEYS.CARDS, cards);
}

export function loadLocalMoodboard(): MoodboardItem[] {
  const items = readLocal<MoodboardItem[]>(KEYS.MOODBOARD, []);
  if (items.length === 0) {
    writeLocal(KEYS.MOODBOARD, SEED_MOODBOARD);
    return SEED_MOODBOARD;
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
  writeLocal(KEYS.MOODBOARD, items);
}

export function loadLocalMoodboardConnections(): MoodboardConnection[] {
  const conns = readLocal<MoodboardConnection[] | null>(KEYS.MOODBOARD_CONNECTIONS, null);
  if (conns === null) {
    const initial: MoodboardConnection[] = [
      { id: 'conn-seed-1', fromId: 'mb-1', toId: 'mb-2' },
      { id: 'conn-seed-2', fromId: 'mb-2', toId: 'mb-5' },
    ];
    writeLocal(KEYS.MOODBOARD_CONNECTIONS, initial);
    return initial;
  }
  return conns;
}

export function saveLocalMoodboardConnections(conns: MoodboardConnection[]): void {
  writeLocal(KEYS.MOODBOARD_CONNECTIONS, conns);
}

export function loadLocalPalette(): string[] {
  return readLocal<string[]>(KEYS.MOODBOARD_PALETTE, [
    '#141416',
    '#E5A93B',
    '#C85A32',
    '#8FB996',
    '#3B5B8C',
    '#F4F1EA',
  ]);
}

export function saveLocalPalette(palette: string[]): void {
  writeLocal(KEYS.MOODBOARD_PALETTE, palette);
}

export function loadLocalStickers(): CustomSticker[] {
  const custom = readLocal<CustomSticker[]>(KEYS.STICKERS, []);
  return [...custom, ...BUILTIN_STICKERS];
}

export function saveLocalCustomSticker(sticker: CustomSticker): CustomSticker[] {
  const custom = readLocal<CustomSticker[]>(KEYS.STICKERS, []);
  const next = [sticker, ...custom];
  writeLocal(KEYS.STICKERS, next);
  return [...next, ...BUILTIN_STICKERS];
}

export function loadLocalCommunities(): ForumCommunity[] {
  const comms = readLocal<ForumCommunity[]>(KEYS.COMMUNITIES, []);
  if (comms.length === 0) {
    writeLocal(KEYS.COMMUNITIES, SEED_COMMUNITIES);
    return SEED_COMMUNITIES;
  }
  return comms;
}

export function saveLocalCommunities(comms: ForumCommunity[]): void {
  writeLocal(KEYS.COMMUNITIES, comms);
}

export function loadLocalPosts(): ForumPost[] {
  const posts = readLocal<ForumPost[]>(KEYS.POSTS, []);
  if (posts.length === 0) {
    writeLocal(KEYS.POSTS, SEED_POSTS);
    return SEED_POSTS;
  }
  return posts;
}

export function saveLocalPosts(posts: ForumPost[]): void {
  writeLocal(KEYS.POSTS, posts);
}

export function loadLocalProfile(): UserProfile {
  return readLocal<UserProfile>(KEYS.PROFILE, {
    uid: 'local-writer',
    displayName: 'Writer',
    handle: 'october_writer',
    bio: 'Collecting late-night drafts, unsent letters, and story fragments.',
    pronouns: '',
    avatarColor: '#E5A93B',
    theme: 'obsidian',
    defaultMood: 'casual',
  });
}

export function saveLocalProfile(profile: UserProfile): void {
  writeLocal(KEYS.PROFILE, profile);
}

export function loadLocalPublishedSkins(): PublishedOctoberSkin[] {
  const skins = readLocal<PublishedOctoberSkin[]>(KEYS.SKINS, []);
  if (skins.length === 0) {
    writeLocal(KEYS.SKINS, SEED_PUBLISHED_SKINS);
    return SEED_PUBLISHED_SKINS;
  }
  return skins.map((skin) => {
    const validated = validateCustomizationInput(skin.customization);
    return {
      ...skin,
      customization: validated.ok ? validated.config : DEFAULT_CUSTOMIZATION,
    };
  });
}

export function saveLocalPublishedSkins(skins: PublishedOctoberSkin[]): void {
  writeLocal(KEYS.SKINS, skins);
}

export function clearLocalCache(): void {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}

export function exportAllStoredData(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: loadLocalProfile(),
      documents: loadLocalDocuments(),
      drafts: loadLocalDrafts(),
      comments: loadLocalComments(),
      cards: loadLocalCards(),
      moodboard: loadLocalMoodboard(),
      moodboardConnections: loadLocalMoodboardConnections(),
      forumPosts: loadLocalPosts(),
    },
    null,
    2
  );
}

// Cloud Firestore Sync helpers (gracefully fall back to offline cache when unauthenticated or offline)
export async function syncDocumentToCloud(docItem: WritingDocument, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const docId = sanitizeId(docItem.id);
  const path = `documents/${docId}`;
  try {
    const ref = doc(db, 'documents', docId);
    const existingSnap = await getDoc(ref);
    const coverDesignJson = docItem.coverDesign
      ? JSON.stringify({
          ...docItem.coverDesign,
          drawingDataUrl: sanitizeMediaUrl(docItem.coverDesign.drawingDataUrl).slice(0, 210_000),
        }).slice(0, 235_000)
      : '';
    const payload = {
      id: docId,
      ownerId: existingSnap.exists() ? existingSnap.data().ownerId : uid,
      ownerName: (docItem.ownerName || 'Writer').slice(0, 80),
      title: (docItem.title || 'Untitled').slice(0, 160),
      mood: docItem.mood,
      contentHtml: docItem.contentHtml.slice(0, 390000),
      synopsis: (docItem.synopsis || '').slice(0, 600),
      coverUrl: (docItem.coverUrl || '').slice(0, 500),
      coverDesignJson,
      wordCount: Math.max(0, Math.min(500000, Math.floor(docItem.wordCount || 0))),
      wordGoal: Math.max(0, Math.min(500000, Math.floor(docItem.wordGoal || 500))),
      isPublic: Boolean(docItem.isPublic),
      readingCircleEnabled: Boolean(docItem.readingCircleEnabled),
      collaboratorIds: (docItem.collaboratorIds || []).slice(0, 20),
      tags: (docItem.tags || []).slice(0, 8),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function deleteDocumentFromCloud(docId: string, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const safeId = sanitizeId(docId);
  try {
    await deleteDoc(doc(db, 'documents', safeId));
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.DELETE, `documents/${safeId}`);
    }
  }
}

function parseCoverDesignJson(raw: unknown): WritingDocument['coverDesign'] {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw) as WritingDocument['coverDesign'];
    if (!parsed || typeof parsed !== 'object') return undefined;
    return {
      ...parsed,
      drawingDataUrl: parsed.drawingDataUrl ? sanitizeMediaUrl(parsed.drawingDataUrl) : undefined,
    };
  } catch {
    return undefined;
  }
}

export async function fetchCloudDocuments(uid: string): Promise<WritingDocument[]> {
  if (!uid || uid === 'local-writer') return [];
  try {
    const qOwned = query(
      collection(db, 'documents'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(qOwned);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        ownerName: data.ownerName,
        title: data.title,
        mood: data.mood,
        contentHtml: data.contentHtml,
        synopsis: data.synopsis || '',
        coverUrl: data.coverUrl || '',
        coverDesign: parseCoverDesignJson(data.coverDesignJson),
        wordCount: data.wordCount || 0,
        wordGoal: data.wordGoal || 500,
        isPublic: Boolean(data.isPublic),
        readingCircleEnabled: Boolean(data.readingCircleEnabled),
        collaboratorIds: data.collaboratorIds || [],
        tags: data.tags || [],
        stickers: [],
        marginNotes: '',
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      } as WritingDocument;
    });
  } catch {
    return [];
  }
}

export async function fetchPublicFeedDocuments(): Promise<WritingDocument[]> {
  try {
    const qPublic = query(
      collection(db, 'documents'),
      where('isPublic', '==', true),
      limit(30)
    );
    const snap = await getDocs(qPublic);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        ownerName: data.ownerName,
        title: data.title,
        mood: data.mood,
        contentHtml: data.contentHtml,
        synopsis: data.synopsis || '',
        coverUrl: data.coverUrl || '',
        coverDesign: parseCoverDesignJson(data.coverDesignJson),
        wordCount: data.wordCount || 0,
        wordGoal: data.wordGoal || 500,
        isPublic: true,
        readingCircleEnabled: Boolean(data.readingCircleEnabled),
        collaboratorIds: data.collaboratorIds || [],
        tags: data.tags || [],
        stickers: [],
        marginNotes: '',
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      } as WritingDocument;
    });
  } catch {
    return [];
  }
}

export async function syncCommentToCloud(comment: DocumentComment, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const docId = sanitizeId(comment.docId);
  const commentId = sanitizeId(comment.id);
  const path = `documents/${docId}/comments/${commentId}`;
  try {
    const ref = doc(db, 'documents', docId, 'comments', commentId);
    const snap = await getDoc(ref);
    await setDoc(ref, {
      id: commentId,
      docId,
      authorId: snap.exists() ? snap.data().authorId : uid,
      authorName: (comment.authorName || 'Reader').slice(0, 80),
      quoteText: (comment.quoteText || '').slice(0, 500),
      body: comment.body.slice(0, 2000),
      pageIndex: comment.pageIndex,
      resolved: Boolean(comment.resolved),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function syncCardToCloud(card: StoryCard, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const cardId = sanitizeId(card.id);
  try {
    const ref = doc(db, 'cards', cardId);
    const snap = await getDoc(ref);
    const safeImageUrl = sanitizeMediaUrl(card.imageUrl).slice(0, 220_000);
    const safeDrawingUrl = sanitizeMediaUrl(card.drawingDataUrl).slice(0, 220_000);
    const extraPayload = JSON.stringify({
      stats: (card.stats || []).slice(0, 12),
      customFields: (card.customFields || []).slice(0, 16),
      customBlocks: (card.customBlocks || []).slice(0, 24),
      sensoryPrompts: (card.sensoryPrompts || []).slice(0, 10),
      showRadarChart: Boolean(card.showRadarChart),
      frameStyle: card.frameStyle || 'woodcut',
      paperTone: card.paperTone || 'theme',
      paperHex: card.paperHex || '',
      inkHex: card.inkHex || '',
      cardFont: card.cardFont || 'editorial',
      artLayout: card.artLayout || 'framed',
      cardCode: (card.cardCode || '').slice(0, 24),
      showTraitsRow: card.showTraitsRow !== false,
      showHeaderBadge: card.showHeaderBadge !== false,
      backTitle: (card.backTitle || '').slice(0, 100),
      backNotes: (card.backNotes || '').slice(0, 2000),
      backFields: (card.backFields || []).slice(0, 16),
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
      traits: (card.traits || []).slice(0, 6),
      extraJson: extraPayload,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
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
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.DELETE, `cards/${safeId}`);
    }
  }
}

export async function fetchCloudCards(uid: string): Promise<StoryCard[]> {
  if (!uid || uid === 'local-writer') return [];
  try {
    const qCards = query(
      collection(db, 'cards'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(qCards);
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
        cardFont: (extra.cardFont as StoryCard['cardFont']) || undefined,
        artLayout: (extra.artLayout as StoryCard['artLayout']) || undefined,
        cardCode: typeof extra.cardCode === 'string' ? extra.cardCode : undefined,
        showTraitsRow: typeof extra.showTraitsRow === 'boolean' ? extra.showTraitsRow : true,
        showHeaderBadge: typeof extra.showHeaderBadge === 'boolean' ? extra.showHeaderBadge : true,
        backTitle: typeof extra.backTitle === 'string' ? extra.backTitle : undefined,
        backNotes: typeof extra.backNotes === 'string' ? extra.backNotes : undefined,
        backFields: Array.isArray(extra.backFields)
          ? (extra.backFields as StoryCard['backFields'])
          : undefined,
        createdAt: data.createdAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      } as StoryCard;
    });
  } catch {
    return [];
  }
}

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
      authorHandle: (skin.authorHandle || 'writer').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 40),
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
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `publishedSkins/${skinId}`);
    }
  }
}

export async function fetchPublishedSkinsFromCloud(): Promise<PublishedOctoberSkin[]> {
  try {
    const qSkins = query(
      collection(db, 'publishedSkins'),
      orderBy('updatedAt', 'desc'),
      limit(30)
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

export async function incrementPublishedSkinMetric(
  skin: PublishedOctoberSkin,
  field: 'likes' | 'clones',
  uid: string
): Promise<void> {
  if (!uid || uid === 'local-writer' || skin.isBuiltinShowcase) return;
  const skinId = sanitizeId(skin.id);
  try {
    const ref = doc(db, 'publishedSkins', skinId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const currentVal = Number(snap.data()[field] || 0);
    await setDoc(
      ref,
      {
        ...snap.data(),
        [field]: currentVal + 1,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // non-fatal offline / unauthenticated fallback
  }
}

export async function deletePublishedSkinFromCloud(skinId: string, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const safeId = sanitizeId(skinId);
  try {
    await deleteDoc(doc(db, 'publishedSkins', safeId));
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.DELETE, `publishedSkins/${safeId}`);
    }
  }
}

export async function syncUserProfileToCloud(profile: UserProfile, uid: string): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const safeUid = sanitizeId(uid);
  try {
    const pubRef = doc(db, 'users', safeUid);
    const pubSnap = await getDoc(pubRef);
    await setDoc(pubRef, {
      uid: safeUid,
      displayName: (profile.displayName || 'Writer').slice(0, 80),
      handle: (profile.handle || 'writer').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 40),
      bio: (profile.bio || '').slice(0, 500),
      pronouns: (profile.pronouns || '').slice(0, 40),
      avatarColor: (profile.avatarColor || '#E5A93B').slice(0, 32),
      createdAt: pubSnap.exists() ? pubSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const privRef = doc(db, 'users', safeUid, 'private', 'info');
    await setDoc(privRef, {
      uid: safeUid,
      email: (profile.email || 'writer@october.app').slice(0, 200),
      theme: profile.theme,
      defaultMood: profile.defaultMood,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `users/${safeUid}`);
    }
  }
}

export async function syncForumReplyBatch(
  post: ForumPost,
  reply: ForumReply,
  uid: string
): Promise<void> {
  if (!uid || uid === 'local-writer') return;
  const postId = sanitizeId(post.id);
  const replyId = sanitizeId(reply.id);
  try {
    const batch = writeBatch(db);
    const replyRef = doc(db, 'forumPosts', postId, 'replies', replyId);
    batch.set(replyRef, {
      id: replyId,
      postId,
      authorId: uid,
      authorName: reply.authorName.slice(0, 80),
      body: reply.body.slice(0, 3000),
      createdAt: serverTimestamp(),
    });
    const postRef = doc(db, 'forumPosts', postId);
    batch.update(postRef, {
      replyCount: post.replyCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `forumPosts/${postId}/replies/${replyId}`);
    }
  }
}
