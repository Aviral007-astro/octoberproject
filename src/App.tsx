import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { onAuthStateChanged } from 'firebase/auth';
import { CardsView } from './components/CardsView';
import { EditorWorkspace } from './components/EditorWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlipbookModal } from './components/FlipbookModal';
import { ForumView } from './components/ForumView';
import { IndieStudioDrawer } from './components/IndieStudioDrawer';
import { MoodboardView } from './components/MoodboardView';
import { NotebookView } from './components/NotebookView';
import { OctoberAiPanel } from './components/OctoberAiPanel';
import { OfflineIndicator } from './components/PWAControls';
import { ProfileView, SettingsView } from './components/ProfileAndSettingsView';
import { PublicFeedView } from './components/PublicFeedView';
import { PublishSkinModal } from './components/PublishSkinModal';
import { Sidebar } from './components/Sidebar';
import { DEFAULT_COVERS } from './data/seedData';
import {
  DEFAULT_CUSTOMIZATION,
  getReadableContrastHex,
  loadNotebookCustomization,
  sanitizeAndScopeCss,
  saveNotebookCustomization,
  validateCustomizationInput,
} from './utils/notebookCustomizer';
import {
  auth,
  signInWithGoogle,
  signOutAccount,
  testFirestoreConnection,
} from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  clearLocalCache,
  countWordsFromHtml,
  deleteCardFromCloud,
  deleteDocumentFromCloud,
  deletePublishedSkinFromCloud,
  exportAllStoredData,
  fetchCloudCards,
  fetchCloudDocuments,
  fetchPublicFeedDocuments,
  fetchPublishedSkinsFromCloud,
  incrementPublishedSkinMetric,
  loadLocalCards,
  loadLocalChat,
  loadLocalComments,
  loadLocalCommunities,
  loadLocalDrafts,
  loadLocalDocuments,
  loadLocalMoodboard,
  loadLocalMoodboardConnections,
  loadLocalPalette,
  loadLocalPosts,
  loadLocalProfile,
  loadLocalPublishedSkins,
  loadLocalStickers,
  loadLocalVersions,
  saveLocalCards,
  saveLocalChat,
  saveLocalComments,
  saveLocalCommunities,
  saveLocalDrafts,
  saveLocalDocuments,
  saveLocalMoodboard,
  saveLocalMoodboardConnections,
  saveLocalPalette,
  saveLocalPosts,
  saveLocalProfile,
  saveLocalPublishedSkins,
  saveLocalCustomSticker,
  saveLocalVersions,
  syncCardToCloud,
  syncCommentToCloud,
  syncDocumentToCloud,
  syncForumReplyBatch,
  syncPublishedSkinToCloud,
  syncUserProfileToCloud,
} from './services/storageService';
import {
  AppTab,
  AppTheme,
  BookCoverDesign,
  CustomSticker,
  DocumentChatMessage,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  ForumCommunity,
  ForumPost,
  MoodboardConnection,
  MoodboardItem,
  NotebookCustomization,
  PublishedOctoberSkin,
  StoryCard,
  UserProfile,
  WritingDocument,
  WritingMood,
} from './types';

function OctoberApp() {
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<AppTab>('notebook');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(() => loadLocalProfile());
  const [authUid, setAuthUid] = useState<string | null>(null);

  const [documents, setDocuments] = useState<WritingDocument[]>(() => loadLocalDocuments());
  const [draftsByDoc, setDraftsByDoc] = useState<Record<string, DocumentDraft[]>>(() =>
    loadLocalDrafts()
  );
  const [commentsByDoc, setCommentsByDoc] = useState<Record<string, DocumentComment[]>>(() =>
    loadLocalComments()
  );
  const [versionsByDoc, setVersionsByDoc] = useState<Record<string, DocumentVersion[]>>(() =>
    loadLocalVersions()
  );
  const [chatByDoc, setChatByDoc] = useState<Record<string, DocumentChatMessage[]>>(() =>
    loadLocalChat()
  );
  const [cards, setCards] = useState<StoryCard[]>(() => loadLocalCards());
  const [moodboardItems, setMoodboardItems] = useState<MoodboardItem[]>(() =>
    loadLocalMoodboard()
  );
  const [moodboardConnections, setMoodboardConnections] = useState<MoodboardConnection[]>(() =>
    loadLocalMoodboardConnections()
  );
  const [palette, setPalette] = useState<string[]>(() => loadLocalPalette());
  const [stickers, setStickers] = useState<CustomSticker[]>(() => loadLocalStickers());
  const [communities, setCommunities] = useState<ForumCommunity[]>(() =>
    loadLocalCommunities()
  );
  const [posts, setPosts] = useState<ForumPost[]>(() => loadLocalPosts());

  const [activeEditorDocId, setActiveEditorDocId] = useState<string | null>(null);
  const [flipbookDocId, setFlipbookDocId] = useState<string | null>(null);
  const [customization, setCustomization] = useState<NotebookCustomization>(() =>
    loadNotebookCustomization()
  );
  const [showIndieStudio, setShowIndieStudio] = useState(false);
  const [showOctoberAi, setShowOctoberAi] = useState(false);
  const [publishedSkins, setPublishedSkins] = useState<PublishedOctoberSkin[]>(() =>
    loadLocalPublishedSkins()
  );
  const [showPublishSkinModal, setShowPublishSkinModal] = useState(false);
  const [previewingSkin, setPreviewingSkin] = useState<PublishedOctoberSkin | null>(null);
  const [previewRollbackConfig, setPreviewRollbackConfig] =
    useState<NotebookCustomization | null>(null);

  const handleChangeCustomization = (next: NotebookCustomization) => {
    setCustomization(next);
    if (!previewingSkin) {
      saveNotebookCustomization(next);
    }
  };

  const handleResetCustomization = () => {
    setPreviewingSkin(null);
    setPreviewRollbackConfig(null);
    setCustomization(DEFAULT_CUSTOMIZATION);
    saveNotebookCustomization(DEFAULT_CUSTOMIZATION);
  };

  const scopedUserCss = useMemo(
    () => sanitizeAndScopeCss(customization.customCss).scopedCss,
    [customization.customCss]
  );

  const canvasPatternClass = useMemo(() => {
    if (customization.surfacePattern === 'dots') return 'indie-pattern-dots';
    if (customization.surfacePattern === 'ruled') return 'indie-pattern-ruled';
    if (customization.surfacePattern === 'grain') return 'indie-pattern-grain';
    return '';
  }, [customization.surfacePattern]);

  const canvasInlineStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!customization.customColors.enabled) return undefined;
    const { canvasHex, surfaceHex, textHex, accentHex } = customization.customColors;
    return {
      '--bg-canvas': canvasHex,
      '--bg-surface': surfaceHex,
      '--paper-surface': surfaceHex,
      '--text-primary': textHex,
      '--paper-ink': textHex,
      '--ink-warm': accentHex,
      '--accent-primary': accentHex,
      '--accent-contrast': getReadableContrastHex(accentHex),
    } as React.CSSProperties;
  }, [customization.customColors]);

  // Sync HTML theme & dark mode class
  useEffect(() => {
    const root = window.document.documentElement;
    if (profile.theme === 'paper') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
    root.setAttribute('data-theme', profile.theme);
  }, [profile.theme]);

  // Test Firestore connection + subscribe to Auth
  useEffect(() => {
    void testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setAuthUid(user.uid);
        setProfile((prev) => {
          const next: UserProfile = {
            ...prev,
            uid: user.uid,
            displayName: prev.displayName === 'Writer' && user.displayName ? user.displayName : prev.displayName,
            email: user.email || prev.email,
          };
          saveLocalProfile(next);
          void syncUserProfileToCloud(next, user.uid);
          return next;
        });

        const [cloudOwned, cloudPublic, cloudCards, cloudSkins] = await Promise.all([
          fetchCloudDocuments(user.uid),
          fetchPublicFeedDocuments(),
          fetchCloudCards(user.uid),
          fetchPublishedSkinsFromCloud(),
        ]);
        if (cloudOwned.length > 0 || cloudPublic.length > 0) {
          setDocuments((prev) => {
            const byId = new Map(prev.map((d) => [d.id, d]));
            for (const d of [...cloudOwned, ...cloudPublic]) {
              if (!byId.has(d.id) || d.updatedAt > (byId.get(d.id)?.updatedAt || 0)) {
                byId.set(d.id, d);
              }
            }
            const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
            saveLocalDocuments(merged);
            return merged;
          });
        }
        if (cloudCards.length > 0) {
          setCards((prev) => {
            const byId = new Map(prev.map((c) => [c.id, c]));
            for (const c of cloudCards) {
              if (!byId.has(c.id) || c.updatedAt > (byId.get(c.id)?.updatedAt || 0)) {
                byId.set(c.id, c);
              }
            }
            const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
            saveLocalCards(merged);
            return merged;
          });
        }
        if (cloudSkins.length > 0) {
          setPublishedSkins((prev) => {
            const byId = new Map(prev.map((s) => [s.id, s]));
            for (const s of cloudSkins) {
              if (!byId.has(s.id) || s.updatedAt > (byId.get(s.id)?.updatedAt || 0)) {
                byId.set(s.id, s);
              }
            }
            const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
            saveLocalPublishedSkins(merged);
            return merged;
          });
        }
      } else {
        setAuthUid(null);
      }
    });

    return () => unsub();
  }, []);

  // Deep-link support for Shared Reading Circles (?doc=...&circle=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedDocId = params.get('doc');
    const isCircle = params.get('circle') === '1';
    if (sharedDocId && documents.some((d) => d.id === sharedDocId)) {
      if (isCircle) {
        setFlipbookDocId(sharedDocId);
      } else {
        setActiveEditorDocId(sharedDocId);
      }
    }
  }, []);

  const currentUserId = authUid || profile.uid || 'local-writer';
  const currentUserName = profile.displayName || 'Writer';

  const activeEditorDoc = useMemo(
    () => documents.find((d) => d.id === activeEditorDocId) || null,
    [documents, activeEditorDocId]
  );

  const flipbookDoc = useMemo(
    () => documents.find((d) => d.id === flipbookDocId) || null,
    [documents, flipbookDocId]
  );

  const myNotebookDocs = useMemo(
    () =>
      documents.filter(
        (d) => d.ownerId === currentUserId || d.ownerId === 'local-writer'
      ),
    [documents, currentUserId]
  );

  const sharedDocs = useMemo(
    () =>
      documents.filter(
        (d) =>
          (d.ownerId !== currentUserId && d.ownerId !== 'local-writer') ||
          d.collaboratorIds.includes(currentUserId) ||
          d.readingCircleEnabled
      ),
    [documents, currentUserId]
  );

  // Handlers
  const handleUpdateProfile = (next: UserProfile) => {
    setProfile(next);
    saveLocalProfile(next);
    if (authUid) void syncUserProfileToCloud(next, authUid);
  };

  const handleChangeTheme = (theme: AppTheme) => {
    handleUpdateProfile({ ...profile, theme });
  };

  const handleCreateDocument = (payload: {
    title: string;
    mood: WritingMood;
    coverUrl: string;
    coverDesign?: BookCoverDesign;
    synopsis: string;
  }) => {
    const now = Date.now();
    const starterBody =
      payload.mood === 'letter'
        ? '<p>Dear friend,</p><p>Start writing your letter here...</p>'
        : payload.mood === 'diary'
        ? '<p>Today felt quiet enough to finally put down on paper...</p>'
        : payload.mood === 'novel'
        ? '<h1>Chapter One</h1><p>Begin your story here...</p>'
        : '<p>Start writing freely...</p>';

    const docItem: WritingDocument = {
      id: `doc-${now}`,
      ownerId: currentUserId,
      ownerName: currentUserName,
      title: payload.title,
      mood: payload.mood,
      contentHtml: starterBody,
      synopsis: payload.synopsis,
      coverUrl: payload.coverUrl || DEFAULT_COVERS[0].url,
      coverDesign: payload.coverDesign,
      wordCount: countWordsFromHtml(starterBody),
      wordGoal: 500,
      isPublic: false,
      readingCircleEnabled: true,
      collaboratorIds: [],
      tags: [payload.mood],
      stickers: [],
      marginNotes: '',
      createdAt: now,
      updatedAt: now,
    };

    const next = [docItem, ...documents];
    setDocuments(next);
    saveLocalDocuments(next);
    setActiveEditorDocId(docItem.id);
    if (authUid) void syncDocumentToCloud(docItem, authUid);
  };

  const handleUpdateDocument = (updated: WritingDocument) => {
    const next = documents.map((d) => (d.id === updated.id ? updated : d));
    setDocuments(next);
    saveLocalDocuments(next);
    if (authUid) void syncDocumentToCloud(updated, authUid);
  };

  const handleDeleteDocument = (docId: string) => {
    const next = documents.filter((d) => d.id !== docId);
    setDocuments(next);
    saveLocalDocuments(next);
    if (activeEditorDocId === docId) setActiveEditorDocId(null);
    if (authUid) void deleteDocumentFromCloud(docId, authUid);
  };

  const handleTogglePublish = (docId: string) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    handleUpdateDocument({ ...target, isPublic: !target.isPublic, updatedAt: Date.now() });
  };

  const handleCreateDraft = (docId: string, title: string) => {
    const parent = documents.find((d) => d.id === docId);
    const now = Date.now();
    const draft: DocumentDraft = {
      id: `draft-${now}`,
      docId,
      authorId: currentUserId,
      authorName: currentUserName,
      title,
      contentHtml: parent?.contentHtml || '<p></p>',
      wordCount: parent?.wordCount || 0,
      createdAt: now,
      updatedAt: now,
    };
    const next = {
      ...draftsByDoc,
      [docId]: [draft, ...(draftsByDoc[docId] || [])],
    };
    setDraftsByDoc(next);
    saveLocalDrafts(next);
  };

  const handleUpdateDraft = (draft: DocumentDraft) => {
    const list = draftsByDoc[draft.docId] || [];
    const next = {
      ...draftsByDoc,
      [draft.docId]: list.map((d) => (d.id === draft.id ? draft : d)),
    };
    setDraftsByDoc(next);
    saveLocalDrafts(next);
  };

  const handleAddComment = (
    docId: string,
    payload: { quoteText: string; body: string; pageIndex: number }
  ) => {
    const now = Date.now();
    const comment: DocumentComment = {
      id: `cmt-${now}`,
      docId,
      authorId: currentUserId,
      authorName: currentUserName,
      quoteText: payload.quoteText,
      body: payload.body,
      pageIndex: payload.pageIndex,
      resolved: false,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = {
      ...commentsByDoc,
      [docId]: [comment, ...(commentsByDoc[docId] || [])],
    };
    setCommentsByDoc(next);
    saveLocalComments(next);
    if (authUid) void syncCommentToCloud(comment, authUid);
  };

  const handleReplyComment = (docId: string, commentId: string, body: string) => {
    const list = commentsByDoc[docId] || [];
    const next = {
      ...commentsByDoc,
      [docId]: list.map((c) =>
        c.id === commentId
          ? {
              ...c,
              replies: [
                ...c.replies,
                { id: `rep-${Date.now()}`, authorName: currentUserName, body, createdAt: Date.now() },
              ],
              updatedAt: Date.now(),
            }
          : c
      ),
    };
    setCommentsByDoc(next);
    saveLocalComments(next);
  };

  const handleResolveComment = (docId: string, commentId: string) => {
    const list = commentsByDoc[docId] || [];
    let updatedItem: DocumentComment | null = null;
    const next = {
      ...commentsByDoc,
      [docId]: list.map((c) => {
        if (c.id === commentId) {
          updatedItem = { ...c, resolved: !c.resolved, updatedAt: Date.now() };
          return updatedItem;
        }
        return c;
      }),
    };
    setCommentsByDoc(next);
    saveLocalComments(next);
    if (authUid && updatedItem) void syncCommentToCloud(updatedItem, authUid);
  };

  const handleSaveVersion = (docId: string, label: string) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    const version: DocumentVersion = {
      id: `ver-${Date.now()}`,
      docId,
      authorName: currentUserName,
      label,
      contentHtml: target.contentHtml,
      wordCount: target.wordCount,
      createdAt: Date.now(),
    };
    const next = {
      ...versionsByDoc,
      [docId]: [version, ...(versionsByDoc[docId] || [])],
    };
    setVersionsByDoc(next);
    saveLocalVersions(next);
  };

  const handleRestoreVersion = (docId: string, version: DocumentVersion) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    handleUpdateDocument({
      ...target,
      contentHtml: version.contentHtml,
      wordCount: version.wordCount,
      updatedAt: Date.now(),
    });
  };

  const handleSendChat = (docId: string, text: string) => {
    const msg: DocumentChatMessage = {
      id: `chat-${Date.now()}`,
      docId,
      authorId: currentUserId,
      authorName: currentUserName,
      text,
      createdAt: Date.now(),
    };
    const next = {
      ...chatByDoc,
      [docId]: [...(chatByDoc[docId] || []), msg],
    };
    setChatByDoc(next);
    saveLocalChat(next);
  };

  const handleSaveCustomSticker = (sticker: CustomSticker) => {
    const updated = saveLocalCustomSticker(sticker);
    setStickers(updated);
  };

  const handleAddCard = (card: StoryCard) => {
    const next = [card, ...cards];
    setCards(next);
    saveLocalCards(next);
    if (authUid) void syncCardToCloud(card, authUid);
  };

  const handleUpdateCard = (updated: StoryCard) => {
    const next = cards.map((c) => (c.id === updated.id ? updated : c));
    setCards(next);
    saveLocalCards(next);
    if (authUid) void syncCardToCloud(updated, authUid);
  };

  const handleDeleteCard = (cardId: string) => {
    const next = cards.filter((c) => c.id !== cardId);
    setCards(next);
    saveLocalCards(next);
    if (authUid) void deleteCardFromCloud(cardId, authUid);
  };

  const handlePublishSkin = (skin: PublishedOctoberSkin) => {
    const next = [skin, ...publishedSkins];
    setPublishedSkins(next);
    saveLocalPublishedSkins(next);
    if (authUid) void syncPublishedSkinToCloud(skin, authUid);
  };

  const handleTrySkinLive = (skin: PublishedOctoberSkin) => {
    if (previewingSkin?.id === skin.id) {
      if (previewRollbackConfig) {
        setCustomization(previewRollbackConfig);
      }
      setPreviewingSkin(null);
      setPreviewRollbackConfig(null);
      return;
    }
    const validated = validateCustomizationInput(skin.customization);
    const safeConfig = validated.ok ? validated.config : DEFAULT_CUSTOMIZATION;
    if (!previewRollbackConfig) {
      setPreviewRollbackConfig(customization);
    }
    setPreviewingSkin(skin);
    setCustomization(safeConfig);
  };

  const handleKeepPreviewSkin = () => {
    if (!previewingSkin) return;
    saveNotebookCustomization(customization);
    const nextSkins = publishedSkins.map((s) =>
      s.id === previewingSkin.id ? { ...s, clones: s.clones + 1 } : s
    );
    setPublishedSkins(nextSkins);
    saveLocalPublishedSkins(nextSkins);
    if (authUid) void incrementPublishedSkinMetric(previewingSkin, 'clones', authUid);
    setPreviewingSkin(null);
    setPreviewRollbackConfig(null);
  };

  const handleRevertPreviewSkin = () => {
    if (previewRollbackConfig) {
      setCustomization(previewRollbackConfig);
    }
    setPreviewingSkin(null);
    setPreviewRollbackConfig(null);
  };

  const handleRemixSkin = (skin: PublishedOctoberSkin) => {
    const validated = validateCustomizationInput(skin.customization);
    const safeConfig = validated.ok ? validated.config : DEFAULT_CUSTOMIZATION;
    setPreviewingSkin(null);
    setPreviewRollbackConfig(null);
    setCustomization(safeConfig);
    saveNotebookCustomization(safeConfig);
    const nextSkins = publishedSkins.map((s) =>
      s.id === skin.id ? { ...s, clones: s.clones + 1 } : s
    );
    setPublishedSkins(nextSkins);
    saveLocalPublishedSkins(nextSkins);
    if (authUid) void incrementPublishedSkinMetric(skin, 'clones', authUid);
    setShowIndieStudio(true);
  };

  const handleLikeSkin = (skinId: string) => {
    const target = publishedSkins.find((s) => s.id === skinId);
    const next = publishedSkins.map((s) =>
      s.id === skinId ? { ...s, likes: s.likes + 1 } : s
    );
    setPublishedSkins(next);
    saveLocalPublishedSkins(next);
    if (target && authUid) void incrementPublishedSkinMetric(target, 'likes', authUid);
  };

  const handleDeleteSkin = (skinId: string) => {
    const next = publishedSkins.filter((s) => s.id !== skinId);
    setPublishedSkins(next);
    saveLocalPublishedSkins(next);
    if (authUid) void deletePublishedSkinFromCloud(skinId, authUid);
    if (previewingSkin?.id === skinId) {
      handleRevertPreviewSkin();
    }
  };

  const handleAddMoodboardItem = (item: MoodboardItem) => {
    const next = [item, ...moodboardItems];
    setMoodboardItems(next);
    saveLocalMoodboard(next);
  };

  const handleUpdateMoodboardItem = (updated: MoodboardItem) => {
    const next = moodboardItems.map((i) => (i.id === updated.id ? updated : i));
    setMoodboardItems(next);
    saveLocalMoodboard(next);
  };

  const handleDeleteMoodboardItem = (id: string) => {
    const next = moodboardItems.filter((i) => i.id !== id);
    setMoodboardItems(next);
    saveLocalMoodboard(next);
    const nextConns = moodboardConnections.filter((c) => c.fromId !== id && c.toId !== id);
    setMoodboardConnections(nextConns);
    saveLocalMoodboardConnections(nextConns);
  };

  const handleAddMoodboardConnection = (conn: MoodboardConnection) => {
    const next = [...moodboardConnections, conn];
    setMoodboardConnections(next);
    saveLocalMoodboardConnections(next);
  };

  const handleDeleteMoodboardConnection = (id: string) => {
    const next = moodboardConnections.filter((c) => c.id !== id);
    setMoodboardConnections(next);
    saveLocalMoodboardConnections(next);
  };

  const handleUpdatePalette = (nextPalette: string[]) => {
    setPalette(nextPalette);
    saveLocalPalette(nextPalette);
  };

  const handleCreatePost = (payload: {
    communityId: string;
    communitySlug: string;
    title: string;
    body: string;
    postType: ForumPost['postType'];
  }) => {
    const now = Date.now();
    const post: ForumPost = {
      id: `post-${now}`,
      communityId: payload.communityId,
      communitySlug: payload.communitySlug,
      authorId: currentUserId,
      authorName: profile.handle || currentUserName,
      title: payload.title,
      body: payload.body,
      postType: payload.postType,
      upvotes: 1,
      replyCount: 0,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [post, ...posts];
    setPosts(next);
    saveLocalPosts(next);
  };

  const handleCreateCommunity = (payload: {
    slug: string;
    name: string;
    description: string;
  }) => {
    const comm: ForumCommunity = {
      id: `comm-${Date.now()}`,
      creatorId: currentUserId,
      slug: payload.slug,
      name: payload.name,
      description: payload.description,
      createdAt: Date.now(),
    };
    const next = [...communities, comm];
    setCommunities(next);
    saveLocalCommunities(next);
  };

  const handleUpvotePost = (postId: string) => {
    const next = posts.map((p) => (p.id === postId ? { ...p, upvotes: p.upvotes + 1 } : p));
    setPosts(next);
    saveLocalPosts(next);
  };

  const handleAddForumReply = (postId: string, body: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const reply = {
      id: `fr-${Date.now()}`,
      postId,
      authorId: currentUserId,
      authorName: profile.handle || currentUserName,
      body,
      createdAt: Date.now(),
    };
    const next = posts.map((p) =>
      p.id === postId
        ? {
            ...p,
            replies: [...(p.replies || []), reply],
            replyCount: (p.replies?.length || p.replyCount) + 1,
          }
        : p
    );
    setPosts(next);
    saveLocalPosts(next);
    if (authUid) void syncForumReplyBatch(target, reply, authUid);
  };

  const handleExportAllData = () => {
    const json = exportAllStoredData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `october-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearCache = () => {
    clearLocalCache();
    setDocuments(loadLocalDocuments());
    setDraftsByDoc(loadLocalDrafts());
    setCommentsByDoc(loadLocalComments());
    setCards(loadLocalCards());
    setMoodboardItems(loadLocalMoodboard());
    setMoodboardConnections(loadLocalMoodboardConnections());
    setPosts(loadLocalPosts());
  };

  return (
    <div
      data-protected-shell="true"
      className={`h-screen w-screen flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] ${
        !activeEditorDoc && customization.sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {activeEditorDoc ? (
        <div
          data-indie-canvas="true"
          data-chrome={customization.surfaceChrome}
          data-corners={customization.cornerStyle}
          style={canvasInlineStyle}
          className={`october-user-canvas flex-1 h-full min-w-0 flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] ${canvasPatternClass}`}
        >
          {scopedUserCss ? <style>{scopedUserCss}</style> : null}
          <EditorWorkspace
            document={activeEditorDoc}
            drafts={draftsByDoc[activeEditorDoc.id] || []}
            comments={commentsByDoc[activeEditorDoc.id] || []}
            versions={versionsByDoc[activeEditorDoc.id] || []}
            chatMessages={chatByDoc[activeEditorDoc.id] || []}
            stickers={stickers}
            cards={cards}
            moodboardItems={moodboardItems}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            isOnline={isOnline}
            customization={customization}
            onOpenIndieStudio={() => setShowIndieStudio(true)}
            onOpenOctoberAi={() => setShowOctoberAi(true)}
            onBackToNotebook={() => setActiveEditorDocId(null)}
            onOpenSettings={() => {
              setActiveEditorDocId(null);
              setActiveTab('settings');
            }}
            onOpenFlipbook={() => setFlipbookDocId(activeEditorDoc.id)}
            onUpdateDocument={handleUpdateDocument}
            onCreateDraft={(title) => handleCreateDraft(activeEditorDoc.id, title)}
            onUpdateDraft={handleUpdateDraft}
            onAddComment={(payload) => handleAddComment(activeEditorDoc.id, payload)}
            onReplyComment={(cid, body) => handleReplyComment(activeEditorDoc.id, cid, body)}
            onResolveComment={(cid) => handleResolveComment(activeEditorDoc.id, cid)}
            onSaveVersion={(label) => handleSaveVersion(activeEditorDoc.id, label)}
            onRestoreVersion={(ver) => handleRestoreVersion(activeEditorDoc.id, ver)}
            onSendChat={(text) => handleSendChat(activeEditorDoc.id, text)}
            onSaveCustomSticker={handleSaveCustomSticker}
          />
        </div>
      ) : (
        <>
          <Sidebar
            activeTab={activeTab}
            onSelectTab={(tab) => setActiveTab(tab)}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
            theme={profile.theme}
            onChangeTheme={handleChangeTheme}
            profile={profile}
            isSignedIn={Boolean(authUid)}
            onSignIn={() => void signInWithGoogle()}
            onSignOut={() => void signOutAccount()}
            isOnline={isOnline}
            sidebarPosition={customization.sidebarPosition}
            onOpenIndieStudio={() => setShowIndieStudio(true)}
            onOpenOctoberAi={() => setShowOctoberAi(true)}
          />

          <div
            data-indie-canvas="true"
            data-chrome={customization.surfaceChrome}
            data-corners={customization.cornerStyle}
            style={canvasInlineStyle}
            className={`october-user-canvas flex-1 h-full min-w-0 flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] ${canvasPatternClass}`}
          >
            {scopedUserCss ? <style>{scopedUserCss}</style> : null}
            <main className="flex-1 h-full min-w-0 flex overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="flex-1 h-full min-w-0 flex overflow-hidden"
                >
                  {activeTab === 'notebook' && (
                    <NotebookView
                      title="Notebook"
                      documents={myNotebookDocs}
                      onOpenDocument={(id) => setActiveEditorDocId(id)}
                      onOpenFlipbook={(id) => setFlipbookDocId(id)}
                      onCreateDocument={handleCreateDocument}
                      onUpdateDocument={handleUpdateDocument}
                      onTogglePublish={handleTogglePublish}
                      onDeleteDocument={handleDeleteDocument}
                    />
                  )}

                  {activeTab === 'shared' && (
                    <NotebookView
                      title="Shared with me"
                      documents={sharedDocs}
                      onOpenDocument={(id) => setActiveEditorDocId(id)}
                      onOpenFlipbook={(id) => setFlipbookDocId(id)}
                      onCreateDocument={handleCreateDocument}
                      onUpdateDocument={handleUpdateDocument}
                      onTogglePublish={handleTogglePublish}
                      onDeleteDocument={handleDeleteDocument}
                      isSharedView
                    />
                  )}

                  {activeTab === 'feed' && (
                    <PublicFeedView
                      documents={documents}
                      publishedSkins={publishedSkins}
                      currentUserId={currentUserId}
                      previewingSkinId={previewingSkin?.id || null}
                      onOpenFlipbook={(id) => setFlipbookDocId(id)}
                      onTrySkinLive={handleTrySkinLive}
                      onRemixSkin={handleRemixSkin}
                      onLikeSkin={handleLikeSkin}
                      onDeleteSkin={handleDeleteSkin}
                      onOpenPublishModal={() => setShowPublishSkinModal(true)}
                    />
                  )}

                  {activeTab === 'forum' && (
                    <ForumView
                      communities={communities}
                      posts={posts}
                      currentUserId={currentUserId}
                      currentUserName={currentUserName}
                      onCreatePost={handleCreatePost}
                      onCreateCommunity={handleCreateCommunity}
                      onUpvotePost={handleUpvotePost}
                      onAddReply={handleAddForumReply}
                    />
                  )}

                  {activeTab === 'moodboard' && (
                    <MoodboardView
                      items={moodboardItems}
                      connections={moodboardConnections}
                      palette={palette}
                      stickers={stickers}
                      ownerId={currentUserId}
                      onAddItem={handleAddMoodboardItem}
                      onUpdateItem={handleUpdateMoodboardItem}
                      onDeleteItem={handleDeleteMoodboardItem}
                      onAddConnection={handleAddMoodboardConnection}
                      onDeleteConnection={handleDeleteMoodboardConnection}
                      onUpdatePalette={handleUpdatePalette}
                    />
                  )}

                  {activeTab === 'cards' && (
                    <CardsView
                      cards={cards}
                      ownerId={currentUserId}
                      onAddCard={handleAddCard}
                      onUpdateCard={handleUpdateCard}
                      onDeleteCard={handleDeleteCard}
                    />
                  )}

                  {activeTab === 'profile' && (
                    <ProfileView
                      profile={profile}
                      documents={documents}
                      onSaveProfile={handleUpdateProfile}
                      onOpenFlipbook={(id) => setFlipbookDocId(id)}
                    />
                  )}

                  {activeTab === 'settings' && (
                    <SettingsView
                      profile={profile}
                      isSignedIn={Boolean(authUid)}
                      onSignIn={() => void signInWithGoogle()}
                      onSignOut={() => void signOutAccount()}
                      onSaveProfile={handleUpdateProfile}
                      onExportData={handleExportAllData}
                      onClearCache={handleClearCache}
                      onOpenIndieStudio={() => setShowIndieStudio(true)}
                      onResetCustomization={handleResetCustomization}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        </>
      )}

      <IndieStudioDrawer
        isOpen={showIndieStudio}
        customization={customization}
        onChange={handleChangeCustomization}
        onReset={handleResetCustomization}
        onPublishToShowcase={() => {
          setShowIndieStudio(false);
          setShowPublishSkinModal(true);
        }}
        onClose={() => setShowIndieStudio(false)}
      />

      <OctoberAiPanel
        isOpen={showOctoberAi}
        onClose={() => setShowOctoberAi(false)}
        activeTab={activeTab}
        activeDocTitle={activeEditorDoc?.title}
        documents={documents}
        cards={cards}
        moodboardItems={moodboardItems}
        onNavigateMatch={(kind, id) => {
          if (kind === 'doc') {
            setActiveEditorDocId(id);
            setShowOctoberAi(false);
          } else if (kind === 'card') {
            setActiveEditorDocId(null);
            setActiveTab('cards');
            setShowOctoberAi(false);
          } else if (kind === 'moodboard') {
            setActiveEditorDocId(null);
            setActiveTab('moodboard');
            setShowOctoberAi(false);
          }
        }}
        onPinGeneratedArt={(title, imageDataUrl, prompt) => {
          const item: MoodboardItem = {
            id: `mb-${Date.now()}`,
            ownerId: currentUserId,
            itemType: 'image',
            title,
            content: prompt,
            imageUrl: imageDataUrl,
            x: 80 + Math.round(Math.random() * 140),
            y: 80 + Math.round(Math.random() * 120),
            width: 240,
            rotation: Math.round((Math.random() - 0.5) * 4),
            createdAt: Date.now(),
          };
          handleAddMoodboardItem(item);
        }}
      />

      <AnimatePresence>
        {showPublishSkinModal && (
          <PublishSkinModal
            customization={customization}
            profile={profile}
            onPublish={handlePublishSkin}
            onClose={() => setShowPublishSkinModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Protected Live Skin Preview Bar (cannot be hidden by custom CSS) */}
      <AnimatePresence>
        {previewingSkin && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            data-protected-shell="true"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[65] rounded-xl border border-white/15 bg-[#111113]/95 backdrop-blur-md px-4 py-2.5 shadow-2xl flex items-center gap-3 text-xs text-white"
          >
            <span className="text-white/80 whitespace-nowrap">
              Previewing <strong>{previewingSkin.title}</strong> by @{previewingSkin.authorHandle}
            </span>
            <button
              type="button"
              onClick={handleKeepPreviewSkin}
              className="px-3 py-1 rounded-lg bg-[#d4a359] text-[#141416] font-semibold hover:opacity-90 whitespace-nowrap"
            >
              Keep Skin
            </button>
            <button
              type="button"
              onClick={() => handleRemixSkin(previewingSkin)}
              className="px-3 py-1 rounded-lg border border-white/20 text-white/90 hover:bg-white/10 whitespace-nowrap"
            >
              Remix
            </button>
            <button
              type="button"
              onClick={handleRevertPreviewSkin}
              className="px-2.5 py-1 rounded-lg text-white/65 hover:text-white whitespace-nowrap"
            >
              Revert
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {flipbookDoc && (
          <FlipbookModal
            document={flipbookDoc}
            comments={commentsByDoc[flipbookDoc.id] || []}
            currentUserName={currentUserName}
            onAddAnnotation={(payload) => handleAddComment(flipbookDoc.id, payload)}
            onToggleResolve={(cid) => handleResolveComment(flipbookDoc.id, cid)}
            onToggleReadingCircle={() =>
              handleUpdateDocument({
                ...flipbookDoc,
                readingCircleEnabled: !flipbookDoc.readingCircleEnabled,
                updatedAt: Date.now(),
              })
            }
            onClose={() => setFlipbookDocId(null)}
          />
        )}
      </AnimatePresence>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OctoberApp />
    </ErrorBoundary>
  );
}
