import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { onAuthStateChanged } from 'firebase/auth';
import { CommonsHubView, CommonsSubTab } from './components/CommonsHubView';
import { CoWritingSprintModal, CoWritingSprintSession } from './components/CoWritingSprintModal';
import { EditorWorkspace } from './components/EditorWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LegalModalTab, LegalSafetyModal, ReportTargetContext } from './components/LegalSafetyModal';
import { NotebookView } from './components/NotebookView';
import { OnboardingFlow, OnboardingResult } from './components/OnboardingFlow';

import { OfflineIndicator } from './components/PWAControls';
import { ProfileView, SettingsView } from './components/ProfileAndSettingsView';
import { SafetyNoticeBanner } from './components/SafetyNoticeBanner';
import { Sidebar } from './components/Sidebar';
import {
  PublicRouteMatch,
  StandalonePublicView,
  parsePublicRouteFromLocation,
} from './components/StandalonePublicView';
import { StoryBibleTab } from './components/StoryBibleDrawer';
import { StoryBibleHubView } from './components/StoryBibleHubView';
import {
  buildClothCoverDesign,
  isLegacyAiAssetUrl,
  pickBookclothForBook,
} from './utils/bookclothPalette';
import {
  IslandSharedSprintState,
  IslandSprintLocation,
  computeWritingProgress,
  isLightTheme,
  normalizeAppTheme,
} from './utils/islandBridge';
import {
  buildBonfireSprintInviteUrl,
  copyTextSafely,
  generateSprintRoomCode,
  getSprintLocationLabel,
  parseSprintInviteFromLocation,
} from './utils/sprintInvite';

const FlipbookModal = lazy(() =>
  import('./components/FlipbookModal').then((m) => ({ default: m.FlipbookModal }))
);
const IndieStudioDrawer = lazy(() =>
  import('./components/IndieStudioDrawer').then((m) => ({ default: m.IndieStudioDrawer }))
);
const OctoberAiPanel = lazy(() =>
  import('./components/OctoberAiPanel').then((m) => ({ default: m.OctoberAiPanel }))
);
const PublishSkinModal = lazy(() =>
  import('./components/PublishSkinModal').then((m) => ({ default: m.PublishSkinModal }))
);
const ActivityInboxModal = lazy(() =>
  import('./components/ActivityInboxModal').then((m) => ({ default: m.ActivityInboxModal }))
);
import {
  auth,
  signInWithGoogle,
  signOutAccount,
  testFirestoreConnection,
} from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  classifyDocumentMutation,
  recordConfirmedBookPublication,
  recordConfirmedManuscriptSave,
  recordEditingActivity,
  recordFeedbackReceived,
  recordImportActivity,
  recordOriginalWritingActivity,
  recordReadingActivity,
  trackProductEvent,
} from './services/analyticsService';
import { migrateLegacyUserWorkspace } from './services/schemaMigrationService';
import {
  SyncStatusSnapshot,
  getSyncStatusSnapshot,
  subscribeSyncStatus,
} from './services/localFirstStore';
import {
  appendCritiqueFeedbackInCloud,
  appendCritiqueHighlightInCloud,
  clearLocalCache,
  countWordsFromHtml,
  deleteCardFromCloud,
  deleteDocumentFromCloud,
  deleteMoodboardConnectionFromCloud,
  deleteMoodboardItemFromCloud,
  deletePublishedSkinFromCloud,
  deleteTimelineEventFromCloud,
  exportAllStoredData,
  fetchCloudCards,
  fetchCloudDocumentsWithDiagnostics,
  fetchCloudMoodboardConnections,
  fetchCloudMoodboardItems,
  fetchCloudTimelineEvents,
  fetchDocumentComments,
  fetchDocumentDrafts,
  fetchDocumentVersions,
  fetchPublicBookComments,
  fetchPublicFeedDocuments,
  fetchPublishedSkinsFromCloud,
  fetchUserProfileFromCloud,
  fetchUserSafetyReports,
  flushOfflineSyncQueue,
  getDemoSampleBundle,
  getGuestMigrationCandidates,
  hydrateAccountStorage,
  hydrateGuestScopeForMigration,
  incrementPublishedSkinMetric,
  joinWritingGroupByCodeInCloud,
  loadLocalBookshelves,
  loadLocalCards,
  loadLocalChat,
  loadLocalComments,
  loadLocalCommunities,
  loadLocalCritiqueQueue,
  loadLocalCustomFonts,
  loadLocalDictionary,
  loadLocalDocuments,
  loadLocalDrafts,
  loadLocalInbox,
  loadLocalJoinedCommunities,
  loadLocalMoodboard,
  loadLocalMoodboardConnections,
  loadLocalPalette,
  loadLocalPosts,
  loadLocalProfile,
  loadLocalPublishedSkins,
  loadLocalStickers,
  loadLocalTimelineEvents,
  loadLocalVersions,
  loadLocalWritingGroups,
  makeId,
  markInboxItemReadInCloud,
  migrateGuestDocumentsToActiveAccount,
  publishBookToCloud,
  pushInboxNotification,
  revokeDocumentInvite,
  saveLocalBookshelves,
  saveLocalCards,
  saveLocalChat,
  saveLocalComments,
  saveLocalCommunities,
  saveLocalCritiqueQueue,
  saveLocalCustomFonts,
  saveLocalCustomSticker,
  saveLocalDictionary,
  saveLocalDocuments,
  saveLocalDocumentsConfirmed,
  saveLocalDrafts,
  saveLocalInbox,
  saveLocalJoinedCommunities,
  saveLocalMoodboard,
  saveLocalMoodboardConnections,
  saveLocalPalette,
  saveLocalPosts,
  saveLocalProfile,
  saveLocalPublishedSkins,
  saveLocalTimelineEvents,
  saveLocalVersions,
  saveLocalWritingGroups,
  signCornerGuestbookInCloud,
  slugifyBookTitle,
  subscribeCommunities,
  subscribeCornerGuestbook,
  subscribeCritiqueQueue,
  subscribeCuratedBookshelves,
  subscribeForumPosts,
  subscribeUserInbox,
  subscribeWritingGroups,
  syncBookshelfToCloud,
  syncCardToCloud,
  syncChatMessageToCloud,
  syncCommentReplyToCloud,
  syncCommentToCloud,
  syncCritiqueItemToCloud,
  syncCustomStickerToCloud,
  syncDocumentInviteToCloud,
  syncDocumentToCloud,
  syncDraftToCloud,
  syncForumCommunityToCloud,
  syncForumPostToCloud,
  syncForumReplyBatch,
  syncMoodboardConnectionToCloud,
  syncMoodboardItemToCloud,
  syncPublishedSkinToCloud,
  syncSafetyReportToCloud,
  syncTimelineEventToCloud,
  syncUserProfileToCloud,
  syncVersionToCloud,
  syncWritingGroupToCloud,
  toggleJoinCommunityInCloud,
  toggleLikePublishedSkinInCloud,
  toggleUpvoteForumPostInCloud,
  unpublishBookFromCloud,
  updateOwnGroupProgressInCloud,
} from './services/storageService';
import {
  ActivityInboxItem,
  AppTab,
  AppTheme,
  BetaReaderInvite,
  BookCoverDesign,
  BookInspirationNode,
  CritiqueExchangeItem,
  CuratedBookshelf,
  CustomFontAsset,
  CustomSticker,
  DictionaryEntry,
  DocumentChatMessage,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  ForumCommunity,
  ForumPost,
  GuestMigrationCandidate,
  GuestbookEntry,
  MoodboardConnection,
  MoodboardItem,
  NotebookCustomization,
  PublishedOctoberSkin,
  SafetyReportItem,
  StoryCard,
  SyncConflictRecord,
  TimelineEvent,
  UserProfile,
  WorkspaceMode,
  WritingDocument,
  WritingGroup,
  WritingMood,
} from './types';
import { syncCustomFontsToDocument } from './utils/fontAndDictionary';
import {
  downloadWorkspaceBackup,
  importManuscriptFiles,
  parseAndValidateWorkspaceBackup,
} from './utils/importExportEngine';
import {
  DEFAULT_CUSTOMIZATION,
  getReadableContrastHex,
  loadNotebookCustomization,
  resolveHeadingFontFamily,
  sanitizeAndScopeCss,
  saveNotebookCustomization,
  validateCustomizationInput,
} from './utils/notebookCustomizer';
import { SafetyVerdict, screenFieldsForSafety } from './utils/safetyModeration';

function mergeByIdWithSamples<T extends { id: string; isDemoSample?: boolean }>(
  realItems: T[],
  sampleItems: T[],
  showSamples: boolean
): T[] {
  const realMap = new Map<string, T>();
  for (const item of realItems) {
    if (!item.isDemoSample) {
      realMap.set(item.id, item);
    }
  }
  const merged = Array.from(realMap.values());
  if (showSamples) {
    for (const s of sampleItems) {
      if (!realMap.has(s.id)) {
        merged.push({ ...s, isDemoSample: true });
      }
    }
  }
  return merged;
}

function OctoberApp() {
  const isOnline = useOnlineStatus();

  // Standalone public route detection (/book/:slug, /@:handle, /circle/:slug, /?doc=..., /?code=...)
  const [publicRoute, setPublicRoute] = useState<PublicRouteMatch | null>(() =>
    parsePublicRouteFromLocation()
  );
  const initialSprintInviteRef = useRef(
    typeof window !== 'undefined'
      ? parseSprintInviteFromLocation(window.location.search, window.location.pathname)
      : null
  );
  const [pendingCircleSlug, setPendingCircleSlug] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    initialSprintInviteRef.current ? 'island' : 'notebook'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(() => loadLocalProfile());
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot>(() => getSyncStatusSnapshot());

  const [documents, setDocuments] = useState<WritingDocument[]>(() => loadLocalDocuments(true));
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
  const [communities, setCommunities] = useState<ForumCommunity[]>(() => loadLocalCommunities());
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<string[]>(() =>
    loadLocalJoinedCommunities()
  );
  const [writingGroups, setWritingGroups] = useState<WritingGroup[]>(() =>
    loadLocalWritingGroups()
  );
  const [posts, setPosts] = useState<ForumPost[]>(() => loadLocalPosts());
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>(() =>
    loadLocalTimelineEvents()
  );
  const [customFonts, setCustomFonts] = useState<CustomFontAsset[]>(() => loadLocalCustomFonts());
  const [dictionary, setDictionary] = useState<DictionaryEntry[]>(() => loadLocalDictionary());
  const [curatedBookshelves, setCuratedBookshelves] = useState<CuratedBookshelf[]>(() =>
    loadLocalBookshelves()
  );
  const [critiqueQueue, setCritiqueQueue] = useState<CritiqueExchangeItem[]>(() =>
    loadLocalCritiqueQueue()
  );
  const [inboxItems, setInboxItems] = useState<ActivityInboxItem[]>(() => loadLocalInbox());
  const [showInboxModal, setShowInboxModal] = useState(false);

  const [activeEditorDocId, setActiveEditorDocId] = useState<string | null>(null);
  const [activeEditorSectionId, setActiveEditorSectionId] = useState<string | null>(null);
  const [pendingWikiCardId, setPendingWikiCardId] = useState<string | null>(null);
  const [flipbookDocId, setFlipbookDocId] = useState<string | null>(null);
  const [dailyWordGoal, setDailyWordGoal] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem('october_daily_word_goal_v1'));
      return Number.isFinite(saved) && saved >= 50 ? Math.min(20000, Math.round(saved)) : 500;
    } catch {
      return 500;
    }
  });
  const [activeSprintSession, setActiveSprintSession] = useState<CoWritingSprintSession | null>(
    () => {
      const inv = initialSprintInviteRef.current;
      if (!inv) return null;
      return {
        location: inv.location,
        locationName: getSprintLocationLabel(inv.location),
        onlineCount: 1,
        durationMinutes: inv.durationMinutes,
        roomCode: inv.roomCode,
        invitedBy: inv.hostName || undefined,
      };
    }
  );
  const [sharedSprint, setSharedSprint] = useState<IslandSharedSprintState | null>(null);
  const [sprintCommand, setSprintCommand] = useState<{
    seq: number;
    action: 'join' | 'leave';
    location?: IslandSprintLocation;
    durationMinutes?: number;
  } | null>(() => {
    const inv = initialSprintInviteRef.current;
    if (!inv) return null;
    return {
      seq: Date.now(),
      action: 'join',
      location: inv.location,
      durationMinutes: inv.durationMinutes,
    };
  });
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
  // First-visit welcome guide (auto-skipped for direct public links, sprint invites, and ?autostart=1)
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (parsePublicRouteFromLocation()) return false;
    if (initialSprintInviteRef.current) return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    try {
      return localStorage.getItem('october_onboarding_completed_v2') !== 'true';
    } catch {
      return false;
    }
  });
  const [activeSyncConflict, setActiveSyncConflict] = useState<SyncConflictRecord | null>(null);
  const [guestMigrationCandidates, setGuestMigrationCandidates] = useState<
    GuestMigrationCandidate[]
  >([]);
  const [selectedMigrationIds, setSelectedMigrationIds] = useState<string[]>([]);
  const [showGuestMigrationModal, setShowGuestMigrationModal] = useState(false);
  const docsRef = useRef<WritingDocument[]>(documents);
  docsRef.current = documents;
  const seenInboxIdsRef = useRef<Set<string>>(new Set());
  const [safetyReports, setSafetyReports] = useState<SafetyReportItem[]>(() => {
    try {
      const raw = localStorage.getItem('october_safety_reports_v1');
      const parsed = raw ? (JSON.parse(raw) as SafetyReportItem[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [legalModalState, setLegalModalState] = useState<{
    open: boolean;
    tab: LegalModalTab;
    reportTarget: ReportTargetContext | null;
  }>({ open: false, tab: 'terms', reportTarget: null });
  const [globalSafetyAlert, setGlobalSafetyAlert] = useState<SafetyVerdict | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const docSyncTimersRef = useRef<Record<string, number>>({});
  const moodboardSyncTimersRef = useRef<Record<string, number>>({});
  const fetchedSubcollectionsRef = useRef<Set<string>>(new Set());
  const migratedUidRef = useRef<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastBanner(message);
    window.setTimeout(() => {
      setToastBanner((curr) => (curr === message ? null : curr));
    }, 3800);
  }, []);

  // Listen to browser navigation (back/forward) for clean public URLs
  useEffect(() => {
    const onPopState = () => {
      setPublicRoute(parsePublicRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Announce arrival when landing from a friend's Bonfire Sprint invite link
  useEffect(() => {
    const inv = initialSprintInviteRef.current;
    if (!inv) return;
    const who = inv.hostName ? `${inv.hostName} invited you to` : 'Joining';
    showToast(`${who} a ${inv.durationMinutes}m writing sprint at ${getSprintLocationLabel(inv.location)}.`);
    if (window.location.search.includes('sprint=') || window.location.pathname.startsWith('/sprint/')) {
      window.history.replaceState({}, '', '/');
    }
  }, [showToast]);

  // Subscribe to local-first save/sync status
  useEffect(() => {
    return subscribeSyncStatus((snap) => setSyncStatus(snap));
  }, []);

  const openLegalModal = (tab: LegalModalTab = 'terms') => {
    setLegalModalState({ open: true, tab, reportTarget: null });
  };

  const openReportModal = (target: ReportTargetContext) => {
    setLegalModalState({ open: true, tab: 'grievance', reportTarget: target });
  };

  const handleSaveSafetyReport = (report: SafetyReportItem) => {
    setSafetyReports((prev) => {
      const next = [report, ...prev].slice(0, 50);
      try {
        localStorage.setItem('october_safety_reports_v1', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    if (authUid) {
      void syncSafetyReportToCloud(report, authUid);
    }
  };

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
    if (customization.surfacePattern === 'grid') return 'indie-pattern-grid';
    if (customization.surfacePattern === 'crosshatch') return 'indie-pattern-crosshatch';
    return '';
  }, [customization.surfacePattern]);

  const canvasInlineStyle = useMemo<React.CSSProperties>(() => {
    const baseVars: Record<string, string> = {
      '--editor-heading-font': resolveHeadingFontFamily(customization.headingFont),
      '--editor-font-size': `${customization.fontSizePx || 16}px`,
      '--editor-line-height': String(customization.lineHeight || 1.78),
    };
    if (!customization.customColors.enabled) {
      return baseVars as React.CSSProperties;
    }
    const { canvasHex, surfaceHex, paperHex, textHex, mutedHex, accentHex } =
      customization.customColors;
    return {
      ...baseVars,
      '--bg-canvas': canvasHex,
      '--bg-surface': surfaceHex,
      '--paper-surface': paperHex || surfaceHex,
      '--text-primary': textHex,
      '--paper-ink': textHex,
      ...(mutedHex ? { '--text-muted': mutedHex } : {}),
      '--ink-warm': accentHex,
      '--accent-primary': accentHex,
      '--accent-contrast': getReadableContrastHex(accentHex),
    } as React.CSSProperties;
  }, [
    customization.customColors,
    customization.headingFont,
    customization.fontSizePx,
    customization.lineHeight,
  ]);

  // Sync HTML theme, dark mode class, and browser chrome theme-color
  useEffect(() => {
    const root = window.document.documentElement;
    const normalized = normalizeAppTheme(profile.theme, 'autumn-folio');
    if (isLightTheme(normalized)) {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
    root.setAttribute('data-theme', normalized);
    const metaTheme = window.document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', normalized === 'autumn-folio' ? '#F7F1E6' : '#161210');
    }
  }, [profile.theme]);

  // Inject uploaded custom @font-face declarations dynamically
  useEffect(() => {
    syncCustomFontsToDocument(customFonts);
  }, [customFonts]);

  // Helper to hydrate all account-scoped local state after switching scope
  const reloadAccountScopedLocalState = useCallback((uid: string | null) => {
    const localProfile = loadLocalProfile(uid || 'local-writer');
    setProfile(localProfile);
    setDocuments(loadLocalDocuments(!uid));
    setDraftsByDoc(loadLocalDrafts());
    setCommentsByDoc(loadLocalComments());
    setVersionsByDoc(loadLocalVersions());
    setChatByDoc(loadLocalChat());
    setCards(loadLocalCards());
    setMoodboardItems(loadLocalMoodboard());
    setMoodboardConnections(loadLocalMoodboardConnections());
    setPalette(loadLocalPalette());
    setStickers(loadLocalStickers());
    setTimelineEvents(loadLocalTimelineEvents());
    setCustomFonts(loadLocalCustomFonts());
    setDictionary(loadLocalDictionary());
    setJoinedCommunityIds(loadLocalJoinedCommunities());
    setInboxItems(loadLocalInbox());
    setPublishedSkins(loadLocalPublishedSkins());
    setWritingGroups(loadLocalWritingGroups());
    return localProfile;
  }, []);

  // Test Firestore connection + subscribe to Auth + account-isolated IndexedDB hydration
  useEffect(() => {
    void testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (user) => {
      fetchedSubcollectionsRef.current.clear();
      await hydrateAccountStorage(user?.uid || null);
      const hydratedProfile = reloadAccountScopedLocalState(user?.uid || null);

      if (user) {
        setAuthUid(user.uid);
        const cloudProfile = await fetchUserProfileFromCloud(user.uid);
        const mergedProfile: UserProfile = {
          ...hydratedProfile,
          ...(cloudProfile || {}),
          uid: user.uid,
          displayName:
            (cloudProfile?.displayName || hydratedProfile.displayName) === 'Writer' &&
            user.displayName
              ? user.displayName
              : cloudProfile?.displayName || hydratedProfile.displayName,
          email: user.email || cloudProfile?.email || hydratedProfile.email,
        };
        setProfile(mergedProfile);
        saveLocalProfile(mergedProfile);
        void syncUserProfileToCloud(mergedProfile, user.uid);

        // Offer explicit guest-to-account manuscript migration if guest drafts exist
        try {
          const dismissedKey = `october_guest_migration_dismissed_${user.uid}`;
          if (sessionStorage.getItem(dismissedKey) !== 'true') {
            await hydrateGuestScopeForMigration();
            const candidates = getGuestMigrationCandidates();
            if (candidates.length > 0) {
              setGuestMigrationCandidates(candidates);
              setSelectedMigrationIds(candidates.map((c) => c.id));
              setShowGuestMigrationModal(true);
            }
          }
        } catch {
          // ignore storage errors
        }

        // Run idempotent legacy Firebase schema migration once per signed-in user
        if (migratedUidRef.current !== user.uid) {
          migratedUidRef.current = user.uid;
          const migrationReport = await migrateLegacyUserWorkspace(user.uid);
          if (migrationReport.errors.length > 0) {
            showToast(
              `Schema migration completed with ${migrationReport.errors.length} warning(s): ${migrationReport.errors[0]}`
            );
          }
        }

        const [
          cloudOwnedResult,
          cloudPublic,
          cloudCards,
          cloudMbItems,
          cloudMbConns,
          cloudTimeline,
          cloudSkins,
          cloudReports,
        ] = await Promise.all([
          fetchCloudDocumentsWithDiagnostics(user.uid),
          fetchPublicFeedDocuments(),
          fetchCloudCards(user.uid),
          fetchCloudMoodboardItems(user.uid),
          fetchCloudMoodboardConnections(user.uid),
          fetchCloudTimelineEvents(user.uid),
          fetchPublishedSkinsFromCloud(),
          fetchUserSafetyReports(user.uid),
        ]);

        const cloudOwned = cloudOwnedResult.documents;
        if (cloudOwnedResult.errors.length > 0) {
          const firstErr = cloudOwnedResult.errors[0];
          showToast(
            `Integrity error loading "${firstErr.title}": ${firstErr.error}`
          );
        }

        let mergedDocsSnapshot: WritingDocument[] = loadLocalDocuments(true);
        if (cloudOwned.length > 0 || cloudPublic.length > 0) {
          setDocuments((prev) => {
            const byId = new Map(prev.map((d) => [d.id, d]));
            for (const d of [...cloudOwned, ...cloudPublic]) {
              const existing = byId.get(d.id);
              if (!existing || d.updatedAt >= existing.updatedAt) {
                byId.set(d.id, d);
              }
            }
            const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
            mergedDocsSnapshot = merged;
            saveLocalDocuments(merged);
            return merged;
          });
        }

        // Flush any queued offline manuscript writes for this account
        void flushOfflineSyncQueue(user.uid, mergedDocsSnapshot).then((flushed) => {
          if (Object.keys(flushed.updatedRevisions).length > 0) {
            setDocuments((prev) => {
              const nextDocs = prev.map((d) => {
                const rev = flushed.updatedRevisions[d.id];
                return rev
                  ? {
                      ...d,
                      revision: rev.revision,
                      lastSyncedRevision: rev.revision,
                      contentHash: rev.contentHash,
                    }
                  : d;
              });
              saveLocalDocuments(nextDocs);
              return nextDocs;
            });
          }
          if (flushed.conflicts.length > 0) {
            setActiveSyncConflict(flushed.conflicts[0]);
          } else if (Object.keys(flushed.failedErrors).length > 0) {
            const failCount = Object.keys(flushed.failedErrors).length;
            showToast(
              `${failCount} offline manuscript update(s) could not sync yet. Click Sync to retry.`
            );
          }
        });

        if (cloudCards.length > 0) {
          setCards((prev) => {
            const byId = new Map(prev.map((c) => [c.id, c]));
            for (const c of cloudCards) {
              if (!byId.has(c.id) || c.updatedAt >= (byId.get(c.id)?.updatedAt || 0)) {
                byId.set(c.id, c);
              }
            }
            const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
            saveLocalCards(merged);
            return merged;
          });
        }

        if (cloudMbItems.length > 0) {
          setMoodboardItems((prev) => {
            const byId = new Map(prev.map((i) => [i.id, i]));
            for (const i of cloudMbItems) {
              byId.set(i.id, i);
            }
            const merged = Array.from(byId.values());
            saveLocalMoodboard(merged);
            return merged;
          });
        }

        if (cloudMbConns.length > 0) {
          setMoodboardConnections((prev) => {
            const byId = new Map(prev.map((c) => [c.id, c]));
            for (const c of cloudMbConns) {
              byId.set(c.id, c);
            }
            const merged = Array.from(byId.values());
            saveLocalMoodboardConnections(merged);
            return merged;
          });
        }

        if (cloudTimeline.length > 0) {
          setTimelineEvents((prev) => {
            const byId = new Map(prev.map((e) => [e.id, e]));
            for (const e of cloudTimeline) {
              byId.set(e.id, e);
            }
            const merged = Array.from(byId.values());
            saveLocalTimelineEvents(merged);
            return merged;
          });
        }

        if (cloudSkins.length > 0) {
          setPublishedSkins((prev) => {
            const byId = new Map(prev.map((s) => [s.id, s]));
            for (const s of cloudSkins) {
              if (!byId.has(s.id) || s.updatedAt >= (byId.get(s.id)?.updatedAt || 0)) {
                byId.set(s.id, s);
              }
            }
            const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
            saveLocalPublishedSkins(merged);
            return merged;
          });
        }

        if (cloudReports.length > 0) {
          setSafetyReports((prev) => {
            const byId = new Map(prev.map((r) => [r.id, r]));
            for (const r of cloudReports) {
              byId.set(r.id, r);
            }
            return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
          });
        }

      } else {
        setAuthUid(null);
        // Guests still see real published community books & skins
        const [cloudPublic, cloudSkins] = await Promise.all([
          fetchPublicFeedDocuments(),
          fetchPublishedSkinsFromCloud(),
        ]);
        if (cloudPublic.length > 0) {
          setDocuments((prev) => {
            const byId = new Map(prev.map((d) => [d.id, d]));
            for (const d of cloudPublic) {
              if (!byId.has(d.id) || d.updatedAt >= (byId.get(d.id)?.updatedAt || 0)) {
                byId.set(d.id, d);
              }
            }
            return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
          });
        }
        if (cloudSkins.length > 0) {
          setPublishedSkins((prev) => {
            const byId = new Map(prev.map((s) => [s.id, s]));
            for (const s of cloudSkins) {
              byId.set(s.id, s);
            }
            return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
          });
        }
      }
    });

    return () => unsub();
  }, [reloadAccountScopedLocalState]);

  // Flush offline sync queue whenever browser regains connectivity
  useEffect(() => {
    if (!authUid) return;
    const handleOnline = () => {
      void flushOfflineSyncQueue(authUid, docsRef.current).then((flushed) => {
        if (Object.keys(flushed.updatedRevisions).length > 0) {
          setDocuments((prev) => {
            const nextDocs = prev.map((d) => {
              const rev = flushed.updatedRevisions[d.id];
              return rev
                ? {
                    ...d,
                    revision: rev.revision,
                    lastSyncedRevision: rev.revision,
                    contentHash: rev.contentHash,
                  }
                : d;
            });
            saveLocalDocuments(nextDocs);
            return nextDocs;
          });
        }
        if (flushed.conflicts.length > 0) {
          setActiveSyncConflict(flushed.conflicts[0]);
        }
      });
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authUid]);

  // Real-time cross-account Firestore subscriptions for social collections
  useEffect(() => {
    if (publicRoute) return;
    const unsubComms = subscribeCommunities((cloudComms) => {
      setCommunities((prev) => {
        const localOnly = prev.filter((c) => !c.isDemoSample && !cloudComms.some((cc) => cc.id === c.id));
        const merged = [...cloudComms, ...localOnly];
        saveLocalCommunities(merged);
        return merged;
      });
    });

    const unsubPosts = subscribeForumPosts((cloudPosts) => {
      setPosts((prev) => {
        const localOnly = prev.filter((p) => !p.isDemoSample && !cloudPosts.some((cp) => cp.id === p.id));
        const merged = [...cloudPosts, ...localOnly].sort((a, b) => b.createdAt - a.createdAt);
        saveLocalPosts(merged);
        return merged;
      });
    });

    const unsubCritiques = subscribeCritiqueQueue((cloudItems) => {
      setCritiqueQueue((prev) => {
        const localOnly = prev.filter((c) => !c.isDemoSample && !cloudItems.some((ci) => ci.id === c.id));
        const merged = [...cloudItems, ...localOnly].sort((a, b) => b.createdAt - a.createdAt);
        saveLocalCritiqueQueue(merged);
        return merged;
      });
    });

    const unsubShelves = subscribeCuratedBookshelves((cloudShelves) => {
      setCuratedBookshelves((prev) => {
        const localOnly = prev.filter((s) => !s.isDemoSample && !cloudShelves.some((cs) => cs.id === s.id));
        const merged = [...cloudShelves, ...localOnly].sort((a, b) => b.createdAt - a.createdAt);
        saveLocalBookshelves(merged);
        return merged;
      });
    });

    return () => {
      unsubComms();
      unsubPosts();
      unsubCritiques();
      unsubShelves();
    };
  }, [publicRoute]);

  // Signed-in real-time subscriptions: writing groups, activity inbox, and own corner guestbook
  useEffect(() => {
    if (!authUid || publicRoute) return;

    const unsubGroups = subscribeWritingGroups(authUid, (cloudGroups) => {
      setWritingGroups((prev) => {
        const localOnly = prev.filter(
          (g) => !g.isDemoSample && !cloudGroups.some((cg) => cg.id === g.id)
        );
        const merged = [...cloudGroups, ...localOnly];
        saveLocalWritingGroups(merged);
        return merged;
      });
    });

    const unsubInbox = subscribeUserInbox(authUid, (cloudInbox) => {
      setInboxItems(cloudInbox);
      saveLocalInbox(cloudInbox);
      for (const item of cloudInbox) {
        if (seenInboxIdsRef.current.has(item.id)) continue;
        seenInboxIdsRef.current.add(item.id);
        if (
          !item.read &&
          item.actorId &&
          item.actorId !== authUid &&
          ['critique', 'highlight', 'comment', 'reply', 'guestbook'].includes(item.kind)
        ) {
          void recordFeedbackReceived({
            actorId: item.actorId,
            recipientUid: authUid,
            kind: item.kind as 'critique' | 'highlight' | 'comment' | 'reply' | 'guestbook',
            uid: authUid,
          });
        }
      }
    });

    const unsubCornerGb = profile.handle
      ? subscribeCornerGuestbook(profile.handle, (cloudEntries) => {
          if (cloudEntries.length === 0) return;
          setProfile((prev) => {
            const existing = prev.guestbook || [];
            const byId = new Map<string, GuestbookEntry>(existing.map((e) => [e.id, e]));
            for (const entry of cloudEntries) {
              byId.set(entry.id, entry);
            }
            const mergedGb = Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
            if (
              mergedGb.length === existing.length &&
              mergedGb[0]?.id === existing[0]?.id
            ) {
              return prev;
            }
            const next: UserProfile = {
              ...prev,
              guestbook: mergedGb,
            };
            saveLocalProfile(next);
            return next;
          });
        })
      : () => {};

    return () => {
      unsubGroups();
      unsubInbox();
      unsubCornerGb();
    };
  }, [authUid, profile.handle, publicRoute]);

  // Record separated reading analytics when opening a book in Flipbook reader
  useEffect(() => {
    if (!flipbookDocId) return;
    const target = documents.find((d) => d.id === flipbookDocId);
    if (!target) return;
    void recordReadingActivity({
      surface: 'flipbook',
      wordCount: target.wordCount,
      uid: authUid,
    });
  }, [flipbookDocId, authUid]);

  // Hydrate cloud comments, drafts, and versions when opening a document in Editor or Flipbook
  useEffect(() => {
    const docId = activeEditorDocId || flipbookDocId;
    if (!docId || fetchedSubcollectionsRef.current.has(docId)) return;
    const target = documents.find((d) => d.id === docId);
    if (!target || target.isDemoSample) return;

    fetchedSubcollectionsRef.current.add(docId);
    let active = true;
    const viewerUid = authUid || profile.uid || null;
    const isOwner = Boolean(
      viewerUid && (target.ownerId === viewerUid || target.ownerId === 'local-writer')
    );
    const isCollaborator = Boolean(
      viewerUid && Array.isArray(target.collaboratorIds) && target.collaboratorIds.includes(viewerUid)
    );

    const loadSubs = async () => {
      try {
        const privateCommentsPromise =
          isOwner || isCollaborator
            ? fetchDocumentComments(docId, { viewerUid, isOwner }).catch(() => [])
            : Promise.resolve([]);
        const publicCommentsPromise = target.isPublic
          ? fetchPublicBookComments(docId).catch(() => [])
          : Promise.resolve([]);

        const [privateComments, publicComments, cloudDrafts, cloudVersions] = await Promise.all([
          privateCommentsPromise,
          publicCommentsPromise,
          isOwner || isCollaborator ? fetchDocumentDrafts(docId).catch(() => []) : Promise.resolve([]),
          isOwner || isCollaborator ? fetchDocumentVersions(docId).catch(() => []) : Promise.resolve([]),
        ]);
        if (!active) return;

        const mergedComments = [...privateComments, ...publicComments];
        if (mergedComments.length > 0) {
          setCommentsByDoc((prev) => {
            const existing = prev[docId] || [];
            const byId = new Map(existing.map((c) => [c.id, c]));
            for (const c of mergedComments) {
              byId.set(c.id, c);
            }
            const next = {
              ...prev,
              [docId]: Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt),
            };
            saveLocalComments(next);
            return next;
          });
        }
        if (cloudDrafts.length > 0) {
          setDraftsByDoc((prev) => {
            const existing = prev[docId] || [];
            const byId = new Map(existing.map((d) => [d.id, d]));
            for (const d of cloudDrafts) {
              byId.set(d.id, d);
            }
            const next = {
              ...prev,
              [docId]: Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt),
            };
            saveLocalDrafts(next);
            return next;
          });
        }
        if (cloudVersions.length > 0) {
          setVersionsByDoc((prev) => {
            const existing = prev[docId] || [];
            const byId = new Map(existing.map((v) => [v.id, v]));
            for (const v of cloudVersions) {
              byId.set(v.id, v);
            }
            const next = {
              ...prev,
              [docId]: Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt),
            };
            saveLocalVersions(next);
            return next;
          });
        }
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error
              ? `Could not load manuscript notes: ${err.message}`
              : 'Could not load manuscript comments and drafts from cloud.'
          );
        }
      }
    };
    void loadSubs();
    return () => {
      active = false;
    };
  }, [activeEditorDocId, flipbookDocId, documents, authUid, profile.uid, showToast]);

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      Object.values(docSyncTimersRef.current).forEach((t) => window.clearTimeout(t));
      Object.values(moodboardSyncTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const currentUserId = authUid || profile.uid || 'local-writer';
  const currentUserName = profile.displayName || 'Writer';
  const showDemoSamples = profile.showDemoSamples !== false;
  const workspaceMode: WorkspaceMode = profile.workspaceMode || 'simple';
  const demoBundle = useMemo(() => getDemoSampleBundle(), []);

  // Merge cloud/local real data with clearly-labelled demo samples only when showDemoSamples is ON
  const displayedDocuments = useMemo(
    () =>
      mergeByIdWithSamples(
        documents,
        demoBundle.libraryDocs,
        showDemoSamples
      ).sort((a, b) => b.updatedAt - a.updatedAt),
    [documents, demoBundle.libraryDocs, showDemoSamples]
  );

  const displayedCommunities = useMemo(
    () => mergeByIdWithSamples(communities, demoBundle.communities, showDemoSamples),
    [communities, demoBundle.communities, showDemoSamples]
  );

  const displayedPosts = useMemo(
    () =>
      mergeByIdWithSamples(posts, demoBundle.posts, showDemoSamples).sort(
        (a, b) => b.createdAt - a.createdAt
      ),
    [posts, demoBundle.posts, showDemoSamples]
  );

  const displayedCritiqueQueue = useMemo(
    () =>
      mergeByIdWithSamples(critiqueQueue, demoBundle.critiques, showDemoSamples).sort(
        (a, b) => b.createdAt - a.createdAt
      ),
    [critiqueQueue, demoBundle.critiques, showDemoSamples]
  );

  const displayedBookshelves = useMemo(
    () => mergeByIdWithSamples(curatedBookshelves, demoBundle.bookshelves, showDemoSamples),
    [curatedBookshelves, demoBundle.bookshelves, showDemoSamples]
  );

  const displayedWritingGroups = useMemo(
    () => mergeByIdWithSamples(writingGroups, demoBundle.groups, showDemoSamples),
    [writingGroups, demoBundle.groups, showDemoSamples]
  );

  const activeCustomFont = useMemo(
    () => customFonts.find((f) => f.id === profile.activeCustomFontId) || null,
    [customFonts, profile.activeCustomFontId]
  );

  const activeEditorDoc = useMemo(
    () =>
      documents.find((d) => d.id === activeEditorDocId) ||
      displayedDocuments.find((d) => d.id === activeEditorDocId) ||
      null,
    [documents, displayedDocuments, activeEditorDocId]
  );

  const flipbookDoc = useMemo(
    () =>
      documents.find((d) => d.id === flipbookDocId) ||
      displayedDocuments.find((d) => d.id === flipbookDocId) ||
      null,
    [documents, displayedDocuments, flipbookDocId]
  );

  const myNotebookDocs = useMemo(
    () =>
      documents
        .filter((d) => {
          if (d.isDemoSample && !showDemoSamples) return false;
          return d.ownerId === currentUserId || d.ownerId === 'local-writer';
        })
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [documents, currentUserId, showDemoSamples]
  );

  const sharedDocs = useMemo(
    () =>
      displayedDocuments.filter(
        (d) =>
          (d.ownerId !== currentUserId && d.ownerId !== 'local-writer' && d.collaboratorIds.includes(currentUserId)) ||
          (d.ownerId !== currentUserId && d.ownerId !== 'local-writer' && d.isPublic)
      ),
    [displayedDocuments, currentUserId]
  );

  const unfinishedDoc = useMemo(() => {
    const ownedPrivate = myNotebookDocs.filter((d) => !d.isPublic && !d.isDemoSample);
    return ownedPrivate[0] || myNotebookDocs[0] || null;
  }, [myNotebookDocs]);

  const unreadInboxCount = useMemo(
    () => inboxItems.filter((i) => !i.read).length,
    [inboxItems]
  );

  const writingProgress = useMemo(
    () => computeWritingProgress(myNotebookDocs, dailyWordGoal),
    [myNotebookDocs, dailyWordGoal]
  );

  const handleUpdateDailyGoal = (nextGoal: number) => {
    const clamped = Math.max(50, Math.min(20000, Math.round(nextGoal)));
    setDailyWordGoal(clamped);
    try {
      window.localStorage.setItem('october_daily_word_goal_v1', String(clamped));
    } catch {
      // ignore storage quota errors
    }
  };

  // Handlers
  const handleUpdateProfile = (next: UserProfile) => {
    setProfile(next);
    saveLocalProfile(next);
    if (authUid) void syncUserProfileToCloud(next, authUid);
  };

  const handleChangeTheme = (theme: AppTheme) => {
    const normalized = normalizeAppTheme(theme, 'autumn-folio');
    handleUpdateProfile({ ...profile, theme: normalized });
  };

  const handleChangeWorkspaceMode = (mode: WorkspaceMode) => {
    handleUpdateProfile({ ...profile, workspaceMode: mode });
  };

  const runDocCloudSync = async (
    docItem: WritingDocument,
    forceOverwrite = false
  ): Promise<boolean> => {
    if (!authUid) return false;
    const res = await syncDocumentToCloud(docItem, authUid, { forceOverwrite });
    if (res.conflict) {
      setActiveSyncConflict(res.conflict);
      showToast(`Sync paused for "${docItem.title}" — newer version found on another device.`);
      return false;
    }
    if (!res.ok) {
      showToast(res.error || `Cloud sync failed for "${docItem.title}". Saved locally.`);
      return false;
    }
    if (typeof res.revision === 'number') {
      setDocuments((prev) => {
        const nextDocs = prev.map((d) =>
          d.id === docItem.id
            ? {
                ...d,
                revision: res.revision,
                lastSyncedRevision: res.revision,
                activeRevisionId: res.activeRevisionId || d.activeRevisionId,
                contentHash: res.contentHash || d.contentHash,
              }
            : d
        );
        saveLocalDocuments(nextDocs);
        return nextDocs;
      });
    }
    return true;
  };

  const scheduleDocCloudSync = (docItem: WritingDocument, immediate = false) => {
    if (!authUid) return;
    const prevTimer = docSyncTimersRef.current[docItem.id];
    if (prevTimer) {
      window.clearTimeout(prevTimer);
    }
    if (immediate) {
      delete docSyncTimersRef.current[docItem.id];
      void runDocCloudSync(docItem, false);
      return;
    }
    docSyncTimersRef.current[docItem.id] = window.setTimeout(() => {
      delete docSyncTimersRef.current[docItem.id];
      void runDocCloudSync(docItem, false);
    }, 900);
  };

  const handleResolveSyncConflict = async (choice: 'keep-local' | 'load-cloud') => {
    const conflict = activeSyncConflict;
    if (!conflict || !authUid) return;
    setActiveSyncConflict(null);
    if (choice === 'keep-local') {
      const ok = await runDocCloudSync(conflict.localDoc, true);
      if (ok) {
        showToast('Kept your local draft and updated cloud copy.');
      }
      return;
    }
    // Save the writer's local changes into Alternate Drafts before applying cloud version (zero data loss)
    const now = Date.now();
    const preservedDraft: DocumentDraft = {
      id: makeId('draft'),
      docId: conflict.docId,
      authorId: currentUserId,
      authorName: currentUserName,
      title: `Local Backup before Cloud Sync (${new Date(now).toLocaleTimeString()})`,
      contentHtml: conflict.localDoc.contentHtml,
      wordCount: conflict.localDoc.wordCount,
      createdAt: now,
      updatedAt: now,
    };
    const nextDrafts = {
      ...draftsByDoc,
      [conflict.docId]: [preservedDraft, ...(draftsByDoc[conflict.docId] || [])],
    };
    setDraftsByDoc(nextDrafts);
    saveLocalDrafts(nextDrafts);
    const draftRes = await syncDraftToCloud(preservedDraft, authUid);
    if (!draftRes.ok) {
      showToast(draftRes.error || 'Local backup draft saved offline; cloud upload failed.');
    }

    const nextDocs = documents.map((d) =>
      d.id === conflict.docId ? conflict.remoteDoc : d
    );
    setDocuments(nextDocs);
    const persisted = await saveLocalDocumentsConfirmed(nextDocs);
    if (!persisted) {
      showToast('Warning: could not persist the loaded cloud copy locally.');
      return;
    }
    showToast('Loaded newer cloud version. Your local draft was saved in Alternate Drafts.');
  };

  const handleConfirmGuestMigration = async () => {
    if (!authUid || selectedMigrationIds.length === 0) {
      setShowGuestMigrationModal(false);
      return;
    }
    const migrated = await migrateGuestDocumentsToActiveAccount(
      selectedMigrationIds,
      authUid,
      { displayName: profile.displayName, handle: profile.handle },
      true
    );
    setShowGuestMigrationModal(false);
    try {
      sessionStorage.setItem(`october_guest_migration_dismissed_${authUid}`, 'true');
    } catch {
      // ignore
    }
    if (migrated.length > 0) {
      setDocuments((prev) => {
        const merged = [...migrated, ...prev.filter((d) => !migrated.some((m) => m.id === d.id))];
        void saveLocalDocumentsConfirmed(merged);
        return merged;
      });
      for (const m of migrated) {
        void runDocCloudSync(m, false);
      }
      showToast(
        migrated.length === 1
          ? `Imported "${migrated[0].title}" into your signed-in account.`
          : `Imported ${migrated.length} guest manuscripts into your signed-in account.`
      );
    }
  };

  const handleDismissGuestMigration = () => {
    setShowGuestMigrationModal(false);
    if (authUid) {
      try {
        sessionStorage.setItem(`october_guest_migration_dismissed_${authUid}`, 'true');
      } catch {
        // ignore
      }
    }
  };

  const handleRetrySync = () => {
    if (!authUid) {
      void signInWithGoogle();
      return;
    }
    void syncUserProfileToCloud(profile, authUid);
    const target = activeEditorDoc || myNotebookDocs.find((d) => !d.isDemoSample);
    if (target) {
      void runDocCloudSync(target, false);
    }
    void flushOfflineSyncQueue(authUid, docsRef.current);
    showToast('Retrying cloud sync...');
  };

  const markOnboardingSeen = () => {
    try {
      localStorage.setItem('october_onboarding_completed_v1', 'true');
      localStorage.setItem('october_onboarding_completed_v2', 'true');
    } catch {
      // Ignore storage quota / private mode failures
    }
  };

  const handleSkipOnboarding = () => {
    markOnboardingSeen();
    setShowOnboarding(false);
  };

  const handleInviteFriendToBonfireSprint = useCallback(() => {
    const roomCode = generateSprintRoomCode();
    const hostName = profile.displayName || 'Writer';
    const inviteUrl = buildBonfireSprintInviteUrl(window.location.origin, {
      location: 'bonfire',
      roomCode,
      hostName,
      durationMinutes: 25,
    });
    void copyTextSafely(inviteUrl);
    setActiveEditorDocId(null);
    setActiveTab('island');
    setActiveSprintSession({
      location: 'bonfire',
      locationName: 'October Bonfire Ring',
      onlineCount: Math.max(1, sharedSprint?.participants.length || 1),
      durationMinutes: 25,
      roomCode,
    });
    setSprintCommand({
      seq: Date.now(),
      action: 'join',
      location: 'bonfire',
      durationMinutes: 25,
    });
    showToast('Bonfire sprint invite link copied! Send it to drop a friend right beside you.');
  }, [profile.displayName, sharedSprint?.participants.length, showToast]);

  const handleCompleteOnboarding = (result: OnboardingResult) => {
    markOnboardingSeen();
    const updatedProfile: UserProfile = {
      ...profile,
      displayName: result.displayName,
      handle: result.handle,
      pronouns: result.pronouns,
      theme: result.theme,
      defaultMood: result.defaultMood,
      termsAcceptance: result.termsAcceptance,
    };
    handleUpdateProfile(updatedProfile);
    setShowOnboarding(false);

    if (result.action === 'create-draft' && result.draftTitle) {
      setActiveTab('notebook');
      handleCreateDocument({
        title: result.draftTitle,
        mood: result.defaultMood,
        coverUrl: '',
        synopsis: '',
      });
    } else if (result.action === 'join-bonfire-sprint') {
      setActiveEditorDocId(null);
      setActiveTab('island');
      setActiveSprintSession({
        location: 'bonfire',
        locationName: 'October Bonfire Ring',
        onlineCount: Math.max(1, sharedSprint?.participants.length || 1),
        durationMinutes: 25,
        roomCode: generateSprintRoomCode(),
      });
      setSprintCommand({
        seq: Date.now(),
        action: 'join',
        location: 'bonfire',
        durationMinutes: 25,
      });
    } else {
      setActiveEditorDocId(null);
      setActiveTab(result.landingTab);
    }
  };

  const handleCreateDocument = (payload: {
    title: string;
    mood: WritingMood;
    coverUrl: string;
    coverDesign?: BookCoverDesign;
    synopsis: string;
  }) => {
    const now = Date.now();
    const docId = makeId('doc');
    const starterBody =
      payload.mood === 'letter'
        ? '<p>Dear friend,</p><p>Start here.</p>'
        : payload.mood === 'diary'
          ? '<p>Start here.</p>'
          : payload.mood === 'novel'
            ? '<h1>Chapter 1</h1><p>Start here.</p>'
            : '<p>Start here.</p>';

    const cleanCoverUrl = isLegacyAiAssetUrl(payload.coverUrl) ? '' : payload.coverUrl;
    const defaultClothDesign =
      payload.coverDesign || buildClothCoverDesign(pickBookclothForBook(payload.title || docId));

    const docItem: WritingDocument = {
      id: docId,
      slug: slugifyBookTitle(payload.title, docId),
      ownerId: currentUserId,
      ownerName: currentUserName,
      ownerHandle: profile.handle,
      title: payload.title,
      mood: payload.mood,
      contentHtml: starterBody,
      synopsis: payload.synopsis,
      coverUrl: cleanCoverUrl,
      coverDesign: defaultClothDesign,
      wordCount: countWordsFromHtml(starterBody),
      wordGoal: 500,
      isPublic: false,
      readingCircleEnabled: false,
      collaboratorIds: [],
      tags: [payload.mood],
      stickers: [],
      marginNotes: '',
      publication: {
        format:
          payload.mood === 'zine'
            ? 'zine'
            : payload.mood === 'letter'
              ? 'letter'
              : 'novel',
        pageLayout: 'classic-book',
        paperTexture: 'cream',
        showIllustrations: true,
        readingModeDefault: 'flipbook',
        visibility: 'private',
      },
      createdAt: now,
      updatedAt: now,
    };

    const next = [docItem, ...documents];
    setDocuments(next);
    setActiveEditorDocId(docItem.id);
    void saveLocalDocumentsConfirmed(next).then((persisted) => {
      if (persisted) {
        void recordConfirmedManuscriptSave({
          persisted: true,
          wordCount: docItem.wordCount,
          uid: authUid,
        });
      }
    });
    scheduleDocCloudSync(docItem, true);
  };

  const handleImportManuscriptFiles = async (files: FileList) => {
    try {
      const imported = await importManuscriptFiles(
        files,
        currentUserId,
        currentUserName,
        profile.handle
      );
      if (imported.length === 0) {
        showToast('No supported documents found (.docx, .md, .txt, .html).');
        return;
      }
      const next = [...imported, ...documents];
      setDocuments(next);
      const persisted = await saveLocalDocumentsConfirmed(next);
      for (const item of imported) {
        scheduleDocCloudSync(item, true);
      }
      markOnboardingSeen();
      setShowOnboarding(false);
      setActiveTab('notebook');
      setActiveEditorDocId(imported[0].id);
      if (persisted) {
        const totalImportedWords = imported.reduce((acc, item) => acc + item.wordCount, 0);
        void recordImportActivity({
          fileCount: imported.length,
          totalWords: totalImportedWords,
          uid: authUid,
        });
      } else {
        showToast('Imported files could not be confirmed in local storage.');
        return;
      }
      showToast(
        imported.length === 1
          ? `Imported "${imported[0].title}" privately into your desk.`
          : `Imported ${imported.length} manuscripts privately into your desk.`
      );
    } catch {
      showToast('Could not read one of the selected files. Try exporting as .docx or .md.');
    }
  };

  const handleUpdateDocument = (
    updated: WritingDocument,
    mutationSource: 'typed-writing' | 'restore-version' | 'suggestion-accepted' | 'metadata-only' = 'typed-writing'
  ) => {
    const prevDoc = documents.find((d) => d.id === updated.id);
    const enriched: WritingDocument = {
      ...updated,
      ownerHandle: updated.ownerHandle || profile.handle,
      slug: updated.slug || slugifyBookTitle(updated.title, updated.id),
    };
    const next = documents.some((d) => d.id === enriched.id)
      ? documents.map((d) => (d.id === enriched.id ? enriched : d))
      : [enriched, ...documents];
    setDocuments(next);

    const contentChanged =
      prevDoc?.contentHtml !== enriched.contentHtml ||
      JSON.stringify(prevDoc?.sections || []) !== JSON.stringify(enriched.sections || []);
    const wordDelta = enriched.wordCount - (prevDoc?.wordCount || 0);
    const activityKind = classifyDocumentMutation({
      prevWordCount: prevDoc?.wordCount || 0,
      nextWordCount: enriched.wordCount,
      source: mutationSource,
      contentChanged,
    });

    if (activityKind === 'original-writing' && wordDelta > 0) {
      void recordOriginalWritingActivity({ addedWords: wordDelta, uid: authUid });
    } else if (activityKind === 'edit') {
      void recordEditingActivity({
        editKind:
          mutationSource === 'restore-version'
            ? 'restore-version'
            : mutationSource === 'suggestion-accepted'
              ? 'suggestion-accepted'
              : wordDelta < 0
                ? 'deletion'
                : 'revision',
        deltaWords: wordDelta,
        uid: authUid,
      });
    }

    void saveLocalDocumentsConfirmed(next).then((persisted) => {
      if (!persisted) {
        showToast(`Could not save "${enriched.title}" to browser storage. Export a backup now.`);
        return;
      }
      if (activityKind === 'original-writing' && enriched.wordCount >= 10) {
        void recordConfirmedManuscriptSave({
          persisted: true,
          wordCount: enriched.wordCount,
          isImported: false,
          uid: authUid,
        });
      }
    });

    // Private manuscript edits ONLY sync /documents/{docId} and NEVER auto-republish
    // live /publicBooks/{bookId} editions. Writers must explicitly run Publish New Edition.
    const visibilityChanged =
      prevDoc?.isPublic !== enriched.isPublic ||
      prevDoc?.publication?.visibility !== enriched.publication?.visibility;
    scheduleDocCloudSync(enriched, visibilityChanged);
  };

  const handlePublishNewEdition = async (docId: string, overrideDoc?: WritingDocument) => {
    const base = overrideDoc || documents.find((d) => d.id === docId);
    if (!base) return;
    if (!authUid) {
      showToast('Sign in with Google to publish a public edition to The October Library.');
      return;
    }

    const sectionBody = (base.sections || [])
      .map((s) => `${s.title}\n${s.contentHtml}`)
      .join('\n');
    const verdict = screenFieldsForSafety(
      [base.title, base.synopsis, base.contentHtml, sectionBody],
      'public_publish'
    );
    if (!verdict.allowed) {
      setGlobalSafetyAlert(verdict);
      return;
    }

    const candidate: WritingDocument = {
      ...base,
      ownerHandle: base.ownerHandle || profile.handle,
      slug: base.slug || slugifyBookTitle(base.title, base.id),
      isPublic: true,
      publication: {
        format: base.publication?.format || 'novel',
        pageLayout: base.publication?.pageLayout || 'classic-book',
        paperTexture: base.publication?.paperTexture || 'cream',
        showIllustrations: base.publication?.showIllustrations ?? true,
        readingModeDefault: base.publication?.readingModeDefault || 'flipbook',
        ...(base.publication || {}),
        visibility: 'public-library',
      },
      updatedAt: Date.now(),
    };

    // Ensure private manuscript exists in cloud first before publishing an edition
    const syncedPrivate = await runDocCloudSync(candidate, false);
    if (!syncedPrivate) {
      return;
    }

    const pubRes = await publishBookToCloud(candidate, authUid);
    if (!pubRes.ok) {
      showToast(pubRes.error || 'Could not publish edition to The October Library.');
      return;
    }

    const isSubsequentEdition = Boolean(base.publishedEditionId);
    const publishedDoc: WritingDocument = {
      ...candidate,
      isPublic: true,
      publishedRevision: pubRes.publishedRevision,
      publishedEditionId: pubRes.editionId,
      publishedContentHash: pubRes.contentHash,
      publishedAt: Date.now(),
    };

    const next = documents.some((d) => d.id === publishedDoc.id)
      ? documents.map((d) => (d.id === publishedDoc.id ? publishedDoc : d))
      : [publishedDoc, ...documents];
    setDocuments(next);
    const persisted = await saveLocalDocumentsConfirmed(next);
    if (!persisted) {
      showToast('Published to cloud, but local storage failed to save the edition metadata.');
    }

    void recordConfirmedBookPublication({
      publishedOk: true,
      isNewEdition: isSubsequentEdition,
      editionNumber: pubRes.publishedRevision,
      uid: authUid,
    });
    showToast(
      `Published Edition v${pubRes.publishedRevision || 1} of "${publishedDoc.title}" to The October Library.`
    );
  };

  const handleUnpublishDocument = async (docId: string, overrideDoc?: WritingDocument) => {
    const base = overrideDoc || documents.find((d) => d.id === docId);
    if (!base) return;
    if (authUid) {
      const res = await unpublishBookFromCloud(docId, authUid);
      if (!res.ok) {
        showToast(res.error || 'Could not unpublish book. Public access may still be active.');
        return;
      }
    }

    const nextVisibility =
      overrideDoc?.publication?.visibility && overrideDoc.publication.visibility !== 'public-library'
        ? overrideDoc.publication.visibility
        : 'private';

    const unpublishedDoc: WritingDocument = {
      ...base,
      isPublic: false,
      publication: {
        format: base.publication?.format || 'novel',
        pageLayout: base.publication?.pageLayout || 'classic-book',
        paperTexture: base.publication?.paperTexture || 'cream',
        showIllustrations: base.publication?.showIllustrations ?? true,
        readingModeDefault: base.publication?.readingModeDefault || 'flipbook',
        ...(base.publication || {}),
        visibility: nextVisibility,
      },
      updatedAt: Date.now(),
    };

    const next = documents.map((d) => (d.id === docId ? unpublishedDoc : d));
    setDocuments(next);
    await saveLocalDocumentsConfirmed(next);
    if (authUid) {
      void runDocCloudSync(unpublishedDoc, false);
    }
    showToast(`Unpublished "${unpublishedDoc.title}". Public access has been removed.`);
  };

  const handleSyncRestrictedInvite = (
    docItem: WritingDocument,
    code: string,
    label = 'Restricted Beta Link',
    options?: { expiresInDays?: number; role?: BetaReaderInvite['role'] }
  ) => {
    if (!authUid) {
      showToast('Sign in with Google to activate a restricted beta-reader link.');
      return;
    }
    void syncDocumentInviteToCloud(docItem, code, label, authUid, options).then((res) => {
      if (!res.ok) {
        showToast(res.error || 'Could not publish restricted beta-reader invitation.');
      } else {
        showToast(`Restricted link active (${code}).`);
      }
    });
  };

  const handleRevokeRestrictedInvite = (code: string) => {
    if (!authUid) {
      showToast('Sign in with Google to revoke restricted beta-reader links.');
      return;
    }
    void revokeDocumentInvite(code, authUid).then((res) => {
      if (!res.ok) {
        showToast(res.error || `Failed to revoke link ${code}. Retry to confirm revocation.`);
      } else {
        showToast('Restricted beta-reader link revoked.');
      }
    });
  };

  const handleDeleteDocument = async (docId: string) => {
    const prevDocs = documents;
    const target = prevDocs.find((d) => d.id === docId);
    if (authUid) {
      const res = await deleteDocumentFromCloud(docId, authUid);
      if (!res.ok) {
        showToast(res.error || `Could not delete "${target?.title || 'manuscript'}" from cloud.`);
        return;
      }
    }
    const next = prevDocs.filter((d) => d.id !== docId);
    setDocuments(next);
    const persisted = await saveLocalDocumentsConfirmed(next);
    if (!persisted) {
      showToast('Deleted from cloud, but local storage failed to update.');
    }
    if (activeEditorDocId === docId) setActiveEditorDocId(null);
    if (flipbookDocId === docId) setFlipbookDocId(null);
  };

  const handleTogglePublish = async (docId: string) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    if (!target.isPublic) {
      await handlePublishNewEdition(docId);
    } else {
      await handleUnpublishDocument(docId);
    }
  };

  const handleCreateDraft = (docId: string, title: string) => {
    const parent = documents.find((d) => d.id === docId);
    const now = Date.now();
    const draft: DocumentDraft = {
      id: makeId('draft'),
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
    if (authUid) {
      void syncDraftToCloud(draft, authUid).then((res) => {
        if (!res.ok) {
          showToast(res.error || `Draft "${title}" saved locally, but cloud sync failed.`);
        }
      });
    }
  };

  const handleUpdateDraft = (draft: DocumentDraft) => {
    const list = draftsByDoc[draft.docId] || [];
    const next = {
      ...draftsByDoc,
      [draft.docId]: list.map((d) => (d.id === draft.id ? draft : d)),
    };
    setDraftsByDoc(next);
    saveLocalDrafts(next);
    if (authUid) {
      void syncDraftToCloud(draft, authUid).then((res) => {
        if (!res.ok) {
          showToast(res.error || `Draft "${draft.title}" saved locally, but cloud sync failed.`);
        }
      });
    }
  };

  const handleOpenManuscriptSection = (docId: string, sectionId?: string) => {
    setActiveEditorDocId(docId);
    setActiveEditorSectionId(sectionId || null);
  };

  const handleAddComment = (
    docId: string,
    payload: {
      quoteText: string;
      body: string;
      pageIndex: number;
      commentKind?: 'feedback' | 'suggestion' | 'private-note';
      suggestedText?: string;
      isPrivate?: boolean;
      sectionId?: string;
      sectionTitle?: string;
    }
  ) => {
    const verdict = screenFieldsForSafety(
      [payload.body, payload.suggestedText],
      'comment_or_chat'
    );
    if (!verdict.allowed) {
      setGlobalSafetyAlert(verdict);
      return;
    }
    const now = Date.now();
    const comment: DocumentComment = {
      id: makeId('cmt'),
      docId,
      authorId: currentUserId,
      authorName: currentUserName,
      quoteText: payload.quoteText,
      body: payload.body,
      pageIndex: payload.pageIndex,
      sectionId: payload.sectionId,
      sectionTitle: payload.sectionTitle,
      commentKind: payload.commentKind || 'feedback',
      suggestedText: payload.suggestedText,
      suggestionStatus: payload.commentKind === 'suggestion' ? 'open' : undefined,
      isPrivate: Boolean(payload.isPrivate),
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
    if (authUid) {
      const docTarget = displayedDocuments.find((d) => d.id === docId);
      const targetCol =
        docTarget?.isPublic && !comment.isPrivate ? 'publicBooks' : 'documents';
      void syncCommentToCloud(comment, authUid, targetCol).then((res) => {
        if (!res.ok) {
          showToast(res.error || 'Comment saved locally, but cloud sync failed.');
        }
      });
      if (docTarget && docTarget.ownerId !== authUid && !comment.isPrivate) {
        void pushInboxNotification(
          docTarget.ownerId,
          {
            recipientId: docTarget.ownerId,
            kind: 'comment',
            sourceId: comment.id,
            actorName: currentUserName,
            title: `${currentUserName} left a note on "${docTarget.title}"`,
            subtitle: payload.body.slice(0, 140),
            targetId: docTarget.id,
            targetType: 'book',
          },
          authUid
        );
      }
    }
  };

  const handleUpdateComment = (docId: string, updated: DocumentComment) => {
    const list = commentsByDoc[docId] || [];
    const next = {
      ...commentsByDoc,
      [docId]: list.map((c) => (c.id === updated.id ? updated : c)),
    };
    setCommentsByDoc(next);
    saveLocalComments(next);
    if (updated.suggestionStatus === 'accepted') {
      void recordEditingActivity({ editKind: 'suggestion-accepted', uid: authUid });
    }
    if (authUid) {
      const docTarget = displayedDocuments.find((d) => d.id === docId);
      const targetCol =
        docTarget?.isPublic && !updated.isPrivate ? 'publicBooks' : 'documents';
      void syncCommentToCloud(updated, authUid, targetCol).then((res) => {
        if (!res.ok) {
          showToast(res.error || 'Could not sync comment update to cloud.');
        }
      });
    }
  };

  const handleReplyComment = (docId: string, commentId: string, body: string) => {
    const verdict = screenFieldsForSafety([body], 'comment_or_chat');
    if (!verdict.allowed) {
      setGlobalSafetyAlert(verdict);
      return;
    }
    const list = commentsByDoc[docId] || [];
    const replyEntry = {
      id: makeId('rep'),
      authorName: currentUserName,
      body,
      createdAt: Date.now(),
    };
    let parentComment: DocumentComment | null = null;
    const next = {
      ...commentsByDoc,
      [docId]: list.map((c) => {
        if (c.id !== commentId) return c;
        parentComment = {
          ...c,
          replies: [...c.replies, replyEntry],
          updatedAt: Date.now(),
        };
        return parentComment;
      }),
    };
    setCommentsByDoc(next);
    saveLocalComments(next);
    if (authUid && parentComment) {
      const docTarget = displayedDocuments.find((d) => d.id === docId);
      const targetCol =
        docTarget?.isPublic && !(parentComment as DocumentComment).isPrivate
          ? 'publicBooks'
          : 'documents';
      void syncCommentReplyToCloud(docId, commentId, replyEntry, authUid, targetCol).then((res) => {
        if (!res.ok) {
          showToast(res.error || 'Reply saved locally, but cloud sync failed.');
        }
      });
    }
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
    if (authUid && updatedItem) {
      const docTarget = displayedDocuments.find((d) => d.id === docId);
      const targetCol =
        docTarget?.isPublic && !(updatedItem as DocumentComment).isPrivate
          ? 'publicBooks'
          : 'documents';
      void syncCommentToCloud(updatedItem, authUid, targetCol).then((res) => {
        if (!res.ok) {
          showToast(res.error || 'Could not sync comment status to cloud.');
        }
      });
    }
  };

  const handleSaveVersion = (docId: string, label: string) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    const version: DocumentVersion = {
      id: makeId('ver'),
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
    if (authUid) {
      void syncVersionToCloud(version, authUid).then((res) => {
        if (!res.ok) {
          showToast(res.error || `Version "${label}" saved locally, but cloud sync failed.`);
        }
      });
    }
  };

  const handleRestoreVersion = (docId: string, version: DocumentVersion) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    handleUpdateDocument(
      {
        ...target,
        contentHtml: version.contentHtml,
        wordCount: version.wordCount,
        updatedAt: Date.now(),
      },
      'restore-version'
    );
  };

  const handleSendChat = (docId: string, text: string) => {
    const verdict = screenFieldsForSafety([text], 'comment_or_chat');
    if (!verdict.allowed) {
      setGlobalSafetyAlert(verdict);
      return;
    }
    const msg: DocumentChatMessage = {
      id: makeId('chat'),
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
    if (authUid) void syncChatMessageToCloud(msg, authUid);
  };

  const handleSaveCustomSticker = (sticker: CustomSticker) => {
    const updated = saveLocalCustomSticker(sticker);
    setStickers(updated);
    if (authUid) void syncCustomStickerToCloud(sticker, authUid);
  };

  const handleAddCard = (card: StoryCard) => {
    const withId: StoryCard = { ...card, id: card.id || makeId('card') };
    setCards((prev) => {
      const next = [withId, ...prev];
      saveLocalCards(next);
      return next;
    });
    if (authUid) void syncCardToCloud(withId, authUid);
  };

  const handleUpdateCard = (updated: StoryCard) => {
    setCards((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      saveLocalCards(next);
      return next;
    });
    if (authUid) void syncCardToCloud(updated, authUid);
  };

  const handleDeleteCard = (cardId: string) => {
    setCards((prev) => {
      const next = prev.filter((c) => c.id !== cardId);
      saveLocalCards(next);
      return next;
    });
    if (authUid) void deleteCardFromCloud(cardId, authUid);
  };

  const handleAddTimelineEvent = (ev: TimelineEvent) => {
    const withId: TimelineEvent = { ...ev, id: ev.id || makeId('tl') };
    setTimelineEvents((prev) => {
      const next = [...prev, withId];
      saveLocalTimelineEvents(next);
      return next;
    });
    if (authUid) void syncTimelineEventToCloud(withId, authUid);
  };

  const handleUpdateTimelineEvent = (updated: TimelineEvent) => {
    setTimelineEvents((prev) => {
      const next = prev.map((ev) => (ev.id === updated.id ? updated : ev));
      saveLocalTimelineEvents(next);
      return next;
    });
    if (authUid) void syncTimelineEventToCloud(updated, authUid);
  };

  const handleDeleteTimelineEvent = (id: string) => {
    setTimelineEvents((prev) => {
      const next = prev.filter((ev) => ev.id !== id);
      saveLocalTimelineEvents(next);
      return next;
    });
    if (authUid) void deleteTimelineEventFromCloud(id, authUid);
  };

  const handlePublishSkin = (skin: PublishedOctoberSkin) => {
    const verdict = screenFieldsForSafety(
      [skin.title, skin.description, ...(skin.tags || [])],
      'bookshelf_or_skin'
    );
    if (!verdict.allowed) {
      setGlobalSafetyAlert(verdict);
      return;
    }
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
    if (target && authUid) {
      void toggleLikePublishedSkinInCloud(skinId, authUid).then((res) => {
        if (res.ok && typeof res.likes === 'number') {
          setPublishedSkins((prev) => {
            const next = prev.map((s) => (s.id === skinId ? { ...s, likes: res.likes! } : s));
            saveLocalPublishedSkins(next);
            return next;
          });
        }
      });
      return;
    }
    const next = publishedSkins.map((s) =>
      s.id === skinId ? { ...s, likes: s.likes + 1 } : s
    );
    setPublishedSkins(next);
    saveLocalPublishedSkins(next);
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
    const withId: MoodboardItem = { ...item, id: item.id || makeId('mb') };
    setMoodboardItems((prev) => {
      const next = [withId, ...prev];
      saveLocalMoodboard(next);
      return next;
    });
    if (authUid) void syncMoodboardItemToCloud(withId, authUid);
  };

  const handleUpdateMoodboardItem = (updated: MoodboardItem) => {
    setMoodboardItems((prev) => {
      const next = prev.map((i) => (i.id === updated.id ? updated : i));
      saveLocalMoodboard(next);
      return next;
    });
    if (authUid) {
      const prevTimer = moodboardSyncTimersRef.current[updated.id];
      if (prevTimer) window.clearTimeout(prevTimer);
      moodboardSyncTimersRef.current[updated.id] = window.setTimeout(() => {
        delete moodboardSyncTimersRef.current[updated.id];
        void syncMoodboardItemToCloud(updated, authUid);
      }, 650);
    }
  };

  const handleDeleteMoodboardItem = (id: string) => {
    setMoodboardItems((prev) => {
      const next = prev.filter((i) => i.id !== id);
      saveLocalMoodboard(next);
      return next;
    });
    const removedConns = moodboardConnections.filter((c) => c.fromId === id || c.toId === id);
    const nextConns = moodboardConnections.filter((c) => c.fromId !== id && c.toId !== id);
    setMoodboardConnections(nextConns);
    saveLocalMoodboardConnections(nextConns);
    if (authUid) {
      void deleteMoodboardItemFromCloud(id, authUid);
      for (const c of removedConns) {
        void deleteMoodboardConnectionFromCloud(c.id, authUid);
      }
    }
  };

  const handleAddMoodboardConnection = (conn: MoodboardConnection) => {
    const withId: MoodboardConnection = { ...conn, id: conn.id || makeId('mbc') };
    const next = [...moodboardConnections, withId];
    setMoodboardConnections(next);
    saveLocalMoodboardConnections(next);
    if (authUid) void syncMoodboardConnectionToCloud(withId, authUid);
  };

  const handleDeleteMoodboardConnection = (id: string) => {
    const next = moodboardConnections.filter((c) => c.id !== id);
    setMoodboardConnections(next);
    saveLocalMoodboardConnections(next);
    if (authUid) void deleteMoodboardConnectionFromCloud(id, authUid);
  };

  const handleUpdatePalette = (nextPalette: string[]) => {
    setPalette(nextPalette);
    saveLocalPalette(nextPalette);
  };

  const handleSaveInspirationToMoodboard = (node: BookInspirationNode) => {
    const item: MoodboardItem = {
      id: makeId('mb-tree'),
      ownerId: currentUserId,
      itemType: node.kind === 'image' ? 'image' : node.kind === 'quote' ? 'quote' : 'note',
      title: node.title,
      content: node.note || node.sourceUrl || '',
      imageUrl: node.imageUrl,
      sourceUrl: node.sourceUrl,
      x: 120 + Math.round(Math.random() * 180),
      y: 120 + Math.round(Math.random() * 140),
      width: 260,
      rotation: Number(((Math.random() - 0.5) * 3).toFixed(1)),
      createdAt: Date.now(),
    };
    handleAddMoodboardItem(item);
    showToast(`Saved "${node.title}" to your Story Atelier moodboard.`);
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
      id: makeId('post'),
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
    if (authUid) void syncForumPostToCloud(post, authUid);
  };

  const handleCreateCommunity = (payload: {
    slug: string;
    name: string;
    description: string;
  }) => {
    const comm: ForumCommunity = {
      id: makeId('comm'),
      creatorId: currentUserId,
      slug: payload.slug,
      name: payload.name,
      description: payload.description,
      memberCount: 1,
      createdAt: Date.now(),
    };
    const next = [...communities, comm];
    setCommunities(next);
    saveLocalCommunities(next);
    const nextJoined = Array.from(new Set([...joinedCommunityIds, comm.id]));
    setJoinedCommunityIds(nextJoined);
    saveLocalJoinedCommunities(nextJoined);
    if (authUid) void syncForumCommunityToCloud(comm, authUid);
  };

  const handleToggleJoinCommunity = (communityId: string) => {
    const alreadyJoined = joinedCommunityIds.includes(communityId);
    const nextJoined = alreadyJoined
      ? joinedCommunityIds.filter((id) => id !== communityId)
      : [...joinedCommunityIds, communityId];
    setJoinedCommunityIds(nextJoined);
    saveLocalJoinedCommunities(nextJoined);

    const nextComms = communities.map((c) => {
      if (c.id !== communityId) return c;
      const base = c.memberCount ?? 1;
      return { ...c, memberCount: Math.max(0, base + (alreadyJoined ? -1 : 1)) };
    });
    setCommunities(nextComms);
    saveLocalCommunities(nextComms);
    if (authUid) void toggleJoinCommunityInCloud(communityId, alreadyJoined, authUid);
  };

  const handleUpdateWritingGroups = (nextGroups: WritingGroup[]) => {
    setWritingGroups(nextGroups);
    saveLocalWritingGroups(nextGroups);
  };

  const handleSyncWritingGroup = (group: WritingGroup) => {
    if (!authUid) return;
    if (!group.creatorId || group.creatorId === authUid || group.creatorId === 'local-writer') {
      void syncWritingGroupToCloud(group, authUid);
      return;
    }
    // Non-creator members update only their own isolated /memberProfiles/{uid} record
    const me = group.members.find((m) => m.id === authUid || m.handle === profile.handle);
    if (me) {
      const todayKey = new Date().toISOString().slice(0, 10);
      void updateOwnGroupProgressInCloud(group.id, authUid, {
        name: me.name || currentUserName,
        handle: me.handle || profile.handle || 'october_writer',
        wordsToday: me.logs?.[todayKey] || 0,
      });
    }
  };

  const handleJoinGroupByCode = async (code: string): Promise<WritingGroup | null> => {
    if (!authUid) {
      showToast('Sign in to join another writer’s private accountability group across devices.');
      return null;
    }
    const joined = await joinWritingGroupByCodeInCloud(
      code,
      {
        id: authUid,
        name: currentUserName,
        handle: profile.handle || 'october_writer',
        avatarColor: profile.avatarColor || '#D4A359',
        avatarUrl: profile.avatarUrl,
        dailyGoalWords: 300,
        logs: {},
      },
      authUid
    );
    if (joined) {
      setWritingGroups((prev) => {
        const next = [joined, ...prev.filter((g) => g.id !== joined.id)];
        saveLocalWritingGroups(next);
        return next;
      });
      showToast(`Joined writing group "${joined.name}".`);
    }
    return joined;
  };

  const handleUpvotePost = (postId: string) => {
    const target = displayedPosts.find((p) => p.id === postId);
    if (authUid && target && !target.isDemoSample) {
      void toggleUpvoteForumPostInCloud(postId, authUid).then((res) => {
        if (res.ok && typeof res.upvotes === 'number') {
          setPosts((prev) => {
            const next = prev.map((p) =>
              p.id === postId ? { ...p, upvotes: res.upvotes! } : p
            );
            saveLocalPosts(next);
            return next;
          });
        }
      });
      return;
    }
    const next = posts.map((p) => (p.id === postId ? { ...p, upvotes: p.upvotes + 1 } : p));
    setPosts(next);
    saveLocalPosts(next);
  };

  const handleAddForumReply = (postId: string, body: string) => {
    const target = displayedPosts.find((p) => p.id === postId);
    if (!target) return;
    const reply = {
      id: makeId('fr'),
      postId,
      authorId: currentUserId,
      authorName: profile.handle || currentUserName,
      body,
      createdAt: Date.now(),
    };
    const next = posts.some((p) => p.id === postId)
      ? posts.map((p) =>
          p.id === postId
            ? {
                ...p,
                replies: [...(p.replies || []), reply],
                replyCount: (p.replies?.length || p.replyCount) + 1,
              }
            : p
        )
      : [
          {
            ...target,
            isDemoSample: false,
            replies: [...(target.replies || []), reply],
            replyCount: (target.replies?.length || target.replyCount) + 1,
          },
          ...posts,
        ];
    setPosts(next);
    saveLocalPosts(next);
    if (authUid && !target.isDemoSample) {
      void syncForumReplyBatch(target, reply, authUid);
      if (target.authorId && target.authorId !== authUid) {
        void pushInboxNotification(
          target.authorId,
          {
            recipientId: target.authorId,
            kind: 'reply',
            sourceId: reply.id,
            actorName: currentUserName,
            title: `${currentUserName} replied to "${target.title}"`,
            subtitle: body.slice(0, 140),
            targetId: target.id,
            targetType: 'post',
          },
          authUid
        );
      }
    }
  };

  const handleExportAllData = () => {
    downloadWorkspaceBackup(exportAllStoredData());
    showToast('Complete October JSON backup downloaded.');
  };

  const handleRestoreCompleteBackup = (jsonText: string): { ok: boolean; message: string } => {
    const parsed = parseAndValidateWorkspaceBackup(jsonText);
    if (!parsed.ok || !parsed.data) {
      return { ok: false, message: parsed.error || 'Invalid backup file.' };
    }
    const b = parsed.data;
    if (b.profile) {
      const nextProf: UserProfile = { ...profile, ...b.profile, uid: currentUserId };
      setProfile(nextProf);
      saveLocalProfile(nextProf);
    }
    if (b.documents) {
      setDocuments(b.documents);
      saveLocalDocuments(b.documents);
    }
    if (b.drafts) {
      setDraftsByDoc(b.drafts);
      saveLocalDrafts(b.drafts);
    }
    if (b.comments) {
      setCommentsByDoc(b.comments);
      saveLocalComments(b.comments);
    }
    if (b.versions) {
      setVersionsByDoc(b.versions);
      saveLocalVersions(b.versions);
    }
    if (b.chat) {
      setChatByDoc(b.chat);
      saveLocalChat(b.chat);
    }
    if (b.cards) {
      setCards(b.cards);
      saveLocalCards(b.cards);
    }
    if (b.moodboard) {
      setMoodboardItems(b.moodboard);
      saveLocalMoodboard(b.moodboard);
    }
    if (b.moodboardConnections) {
      setMoodboardConnections(b.moodboardConnections);
      saveLocalMoodboardConnections(b.moodboardConnections);
    }
    if (b.moodboardPalette) {
      setPalette(b.moodboardPalette);
      saveLocalPalette(b.moodboardPalette);
    }
    if (b.timelineEvents) {
      setTimelineEvents(b.timelineEvents);
      saveLocalTimelineEvents(b.timelineEvents);
    }
    if (b.customFonts) {
      setCustomFonts(b.customFonts);
      saveLocalCustomFonts(b.customFonts);
    }
    if (b.customDictionary) {
      setDictionary(b.customDictionary);
      saveLocalDictionary(b.customDictionary);
    }
    if (b.curatedBookshelves) {
      setCuratedBookshelves(b.curatedBookshelves);
      saveLocalBookshelves(b.curatedBookshelves);
    }
    if (b.writingGroups) {
      setWritingGroups(b.writingGroups);
      saveLocalWritingGroups(b.writingGroups);
    }
    const countDocs = b.documents?.length ?? 0;
    return {
      ok: true,
      message: `Backup restored cleanly (${countDocs} manuscripts loaded).`,
    };
  };

  const handleShareExcerptToForum = (payload: { title: string; body: string }) => {
    const critiqueComm =
      displayedCommunities.find((c) => c.id === 'comm-reviews' || c.slug === 'critique-circle') ||
      displayedCommunities[0];
    if (!critiqueComm) return;
    handleCreatePost({
      communityId: critiqueComm.id,
      communitySlug: critiqueComm.slug,
      title: payload.title,
      body: payload.body,
      postType: 'review',
    });
    setActiveEditorDocId(null);
    setActiveEditorSectionId(null);
    setActiveTab('forum');
  };

  const handleAddCustomFont = (font: CustomFontAsset) => {
    const next = [font, ...customFonts];
    setCustomFonts(next);
    saveLocalCustomFonts(next);
  };

  const handleDeleteCustomFont = (fontId: string) => {
    const next = customFonts.filter((f) => f.id !== fontId);
    setCustomFonts(next);
    saveLocalCustomFonts(next);
    if (profile.activeCustomFontId === fontId) {
      handleUpdateProfile({ ...profile, activeCustomFontId: undefined });
    }
  };

  const handleAddDictionaryEntry = (entry: Omit<DictionaryEntry, 'id' | 'createdAt'>) => {
    const clean = entry.word.trim();
    if (!clean) return;
    if (dictionary.some((d) => d.word.toLowerCase() === clean.toLowerCase())) return;
    const item: DictionaryEntry = {
      id: makeId('dict'),
      word: clean,
      category: entry.category,
      note: entry.note,
      createdAt: Date.now(),
    };
    const next = [item, ...dictionary];
    setDictionary(next);
    saveLocalDictionary(next);
  };

  const handleDeleteDictionaryEntry = (entryId: string) => {
    const next = dictionary.filter((d) => d.id !== entryId);
    setDictionary(next);
    saveLocalDictionary(next);
  };

  const handleImportWikiToDictionary = (): number => {
    const existing = new Set(dictionary.map((d) => d.word.toLowerCase()));
    const additions: DictionaryEntry[] = [];
    const nowTs = Date.now();
    for (const card of cards) {
      const cat: DictionaryEntry['category'] =
        card.wikiCategory === 'location'
          ? 'place'
          : card.wikiCategory === 'language'
            ? 'language'
            : card.cardType === 'character'
              ? 'character'
              : 'term';
      const candidates = [card.title, ...(card.aliases || [])];
      for (const raw of candidates) {
        const clean = raw.trim();
        if (!clean || existing.has(clean.toLowerCase())) continue;
        existing.add(clean.toLowerCase());
        additions.push({
          id: makeId('dict-wiki'),
          word: clean,
          category: cat,
          note: card.subtitle || 'Imported from Story Wiki',
          createdAt: nowTs,
        });
      }
    }
    if (additions.length > 0) {
      const next = [...additions, ...dictionary];
      setDictionary(next);
      saveLocalDictionary(next);
    }
    return additions.length;
  };

  const handleCreateBookshelf = (shelf: Omit<CuratedBookshelf, 'id' | 'createdAt'>) => {
    const verdict = screenFieldsForSafety(
      [shelf.title, shelf.description],
      'bookshelf_or_skin'
    );
    if (!verdict.allowed) {
      setGlobalSafetyAlert(verdict);
      return;
    }
    const item: CuratedBookshelf = {
      ...shelf,
      id: makeId('shelf'),
      curatorId: currentUserId,
      createdAt: Date.now(),
    };
    const next = [item, ...curatedBookshelves];
    setCuratedBookshelves(next);
    saveLocalBookshelves(next);
    if (authUid) void syncBookshelfToCloud(item, authUid);
  };

  const handleToggleBookInShelf = (shelfId: string, docId: string) => {
    let updatedShelf: CuratedBookshelf | null = null;
    let addedBook = false;
    const next = curatedBookshelves.map((shelf) => {
      if (shelf.id !== shelfId) return shelf;
      const exists = shelf.docIds.includes(docId);
      addedBook = !exists;
      updatedShelf = {
        ...shelf,
        docIds: exists ? shelf.docIds.filter((id) => id !== docId) : [...shelf.docIds, docId],
      };
      return updatedShelf;
    });
    setCuratedBookshelves(next);
    saveLocalBookshelves(next);
    if (authUid && updatedShelf) {
      void syncBookshelfToCloud(updatedShelf, authUid);
      if (addedBook) {
        const book = displayedDocuments.find((d) => d.id === docId);
        if (book && book.ownerId !== authUid && !book.isDemoSample) {
          void pushInboxNotification(
            book.ownerId,
            {
              recipientId: book.ownerId,
              kind: 'bookshelf',
              sourceId: (updatedShelf as CuratedBookshelf).id,
              actorName: currentUserName,
              title: `${currentUserName} added "${book.title}" to a shelf`,
              subtitle: `Shelved in "${(updatedShelf as CuratedBookshelf).title}"`,
              targetId: book.id,
              targetType: 'book',
            },
            authUid
          );
        }
      }
    }
  };

  const handleSubmitCritiqueFeedback = (itemId: string, body: string, quotedLine?: string) => {
    const nowTs = Date.now();
    const targetItem = displayedCritiqueQueue.find((c) => c.id === itemId);
    const response = {
      id: makeId('crit-rep'),
      reviewerId: currentUserId,
      reviewerName: currentUserName,
      body,
      quotedLine,
      createdAt: nowTs,
    };
    const nextQueue = critiqueQueue.some((i) => i.id === itemId)
      ? critiqueQueue.map((item) =>
          item.id === itemId
            ? { ...item, critiques: [...item.critiques, response] }
            : item
        )
      : targetItem
        ? [
            {
              ...targetItem,
              isDemoSample: false,
              critiques: [...targetItem.critiques, response],
            },
            ...critiqueQueue,
          ]
        : critiqueQueue;

    setCritiqueQueue(nextQueue);
    saveLocalCritiqueQueue(nextQueue);
    handleUpdateProfile({
      ...profile,
      critiqueKarma: (profile.critiqueKarma ?? 2) + 1,
    });

    if (authUid && targetItem && !targetItem.isDemoSample) {
      void appendCritiqueFeedbackInCloud(itemId, response, authUid);
      if (targetItem.authorId && targetItem.authorId !== authUid) {
        void pushInboxNotification(
          targetItem.authorId,
          {
            recipientId: targetItem.authorId,
            kind: 'critique',
            sourceId: response.id,
            actorName: currentUserName,
            title: `${currentUserName} left critique notes on "${targetItem.title}"`,
            subtitle: body.slice(0, 140),
            targetId: targetItem.id,
            targetType: 'critique',
          },
          authUid
        );
      }
    }
  };

  const handleHighlightCritiqueLine = (itemId: string, lineText: string, note?: string) => {
    const nowTs = Date.now();
    const targetItem = displayedCritiqueQueue.find((c) => c.id === itemId);
    const highlight = {
      id: makeId('hl'),
      lineText,
      readerId: currentUserId,
      readerName: currentUserName,
      note,
      createdAt: nowTs,
    };
    const nextQueue = critiqueQueue.some((i) => i.id === itemId)
      ? critiqueQueue.map((item) =>
          item.id === itemId
            ? { ...item, highlightedLines: [...(item.highlightedLines || []), highlight] }
            : item
        )
      : targetItem
        ? [
            {
              ...targetItem,
              isDemoSample: false,
              highlightedLines: [...(targetItem.highlightedLines || []), highlight],
            },
            ...critiqueQueue,
          ]
        : critiqueQueue;

    setCritiqueQueue(nextQueue);
    saveLocalCritiqueQueue(nextQueue);
    handleUpdateProfile({
      ...profile,
      critiqueKarma: (profile.critiqueKarma ?? 2) + 1,
    });

    if (authUid && targetItem && !targetItem.isDemoSample) {
      void appendCritiqueHighlightInCloud(itemId, highlight, authUid);
      if (targetItem.authorId && targetItem.authorId !== authUid) {
        void pushInboxNotification(
          targetItem.authorId,
          {
            recipientId: targetItem.authorId,
            kind: 'highlight',
            sourceId: highlight.id,
            actorName: currentUserName,
            title: `${currentUserName} highlighted a line in "${targetItem.title}"`,
            subtitle: `“${lineText.slice(0, 120)}”`,
            targetId: targetItem.id,
            targetType: 'critique',
          },
          authUid
        );
      }
    }
  };

  const handleSaveInspirationLine = (title: string, quoteText: string) => {
    const item: MoodboardItem = {
      id: makeId('mb-insp'),
      ownerId: currentUserId,
      itemType: 'quote',
      title,
      content: quoteText,
      x: 180 + Math.round(Math.random() * 140),
      y: 140 + Math.round(Math.random() * 120),
      width: 260,
      rotation: Number(((Math.random() - 0.5) * 3).toFixed(1)),
      createdAt: Date.now(),
    };
    handleAddMoodboardItem(item);
    showToast('Pinned line to your Story Atelier moodboard.');
  };

  const handlePostToCritiqueExchange = (
    payload: Omit<CritiqueExchangeItem, 'id' | 'critiques' | 'createdAt'>
  ) => {
    const currentKarma = profile.critiqueKarma ?? 2;
    if (currentKarma < 2) return;
    const item: CritiqueExchangeItem = {
      ...payload,
      id: makeId('crit'),
      authorId: currentUserId,
      critiques: [],
      createdAt: Date.now(),
    };
    const nextQueue = [item, ...critiqueQueue];
    setCritiqueQueue(nextQueue);
    saveLocalCritiqueQueue(nextQueue);
    handleUpdateProfile({
      ...profile,
      critiqueKarma: Math.max(0, currentKarma - 2),
    });
    if (authUid) void syncCritiqueItemToCloud(item, authUid);
  };

  const handleSignAuthorGuestbook = async (
    handle: string,
    authorName: string,
    message: string,
    stamp = 'Wax Seal'
  ): Promise<boolean> => {
    if (!authUid) {
      showToast('Note added locally. Sign in to save visitor guestbook notes publicly across devices.');
      return false;
    }
    const entry: GuestbookEntry = {
      id: makeId('gb'),
      authorId: authUid,
      authorName: currentUserName,
      authorHandle: profile.handle,
      message,
      stamp,
      createdAt: Date.now(),
    };
    const ok = await signCornerGuestbookInCloud(handle, entry, authUid);
    if (ok) {
      showToast(`Signed ${authorName}'s guestbook!`);
    }
    return ok;
  };

  const handleOpenCornerUrl = (handle: string) => {
    const clean = handle.replace(/^@+/, '');
    window.history.pushState({}, '', `/@${encodeURIComponent(clean)}`);
    setPublicRoute({ kind: 'corner', handle: clean });
  };

  const handleExitPublicRoute = useCallback((targetCircleSlug?: string) => {
    window.history.pushState({}, '', '/');
    setPublicRoute(null);
    if (targetCircleSlug) {
      setPendingCircleSlug(targetCircleSlug);
      setActiveTab('forum');
    }
  }, []);

  const handleMarkInboxRead = (id: string) => {
    const next = inboxItems.map((i) => (i.id === id ? { ...i, read: true } : i));
    setInboxItems(next);
    saveLocalInbox(next);
    if (authUid) void markInboxItemReadInCloud(authUid, id);
  };

  const handleMarkAllInboxRead = () => {
    const unread = inboxItems.filter((i) => !i.read);
    const next = inboxItems.map((i) => ({ ...i, read: true }));
    setInboxItems(next);
    saveLocalInbox(next);
    if (authUid) {
      for (const item of unread) {
        void markInboxItemReadInCloud(authUid, item.id);
      }
    }
  };

  const handleOpenInboxTarget = (item: ActivityInboxItem) => {
    setShowInboxModal(false);
    if (item.targetType === 'book' && item.targetId) {
      setFlipbookDocId(item.targetId);
    } else if (
      item.targetType === 'post' ||
      item.targetType === 'critique' ||
      item.kind === 'critique' ||
      item.kind === 'highlight' ||
      item.kind === 'reply'
    ) {
      setActiveEditorDocId(null);
      setActiveTab('forum');
    } else if (item.targetType === 'corner' || item.kind === 'guestbook') {
      setActiveEditorDocId(null);
      setActiveTab('profile');
    }
  };

  const handleClearCache = () => {
    void clearLocalCache().then(() => {
      reloadAccountScopedLocalState(authUid);
      showToast('Local workspace cache cleared for this account.');
    });
  };

  // Standalone public route view (/book/:slug, /@:handle, /circle/:slug, /?doc=..., /?code=...)
  if (publicRoute) {
    return (
      <StandalonePublicView
        route={publicRoute}
        currentUid={authUid}
        currentProfile={profile}
        onExitToStudio={handleExitPublicRoute}
        onRequestSignIn={() => void signInWithGoogle()}
        onSaveInspirationToMoodboard={handleSaveInspirationToMoodboard}
        onToggleFollowLocal={(handle) => {
          const prevList = profile.followedHandles || [];
          const exists = prevList.includes(handle);
          handleUpdateProfile({
            ...profile,
            followedHandles: exists
              ? prevList.filter((h) => h !== handle)
              : [...prevList, handle],
          });
        }}
      />
    );
  }

  const isCommonsTab =
    activeTab === 'commons' ||
    activeTab === 'feed' ||
    activeTab === 'forum' ||
    activeTab === 'island';

  return (
    <div
      data-protected-shell="true"
      className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      {activeEditorDoc ? (
        <div
          data-indie-canvas="true"
          data-chrome={customization.surfaceChrome}
          data-corners={customization.cornerStyle}
          data-glow={customization.backgroundGlow || 'none'}
          data-drop-caps={customization.dropCaps ? 'true' : 'false'}
          data-para-indent={customization.paragraphIndent ? 'true' : 'false'}
          style={canvasInlineStyle}
          className={`october-user-canvas flex-1 h-full min-w-0 flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] ${canvasPatternClass}`}
        >
          {scopedUserCss ? <style>{scopedUserCss}</style> : null}
          <EditorWorkspace
            document={activeEditorDoc}
            initialSectionId={activeEditorSectionId}
            drafts={draftsByDoc[activeEditorDoc.id] || []}
            comments={commentsByDoc[activeEditorDoc.id] || []}
            versions={versionsByDoc[activeEditorDoc.id] || []}
            chatMessages={chatByDoc[activeEditorDoc.id] || []}
            stickers={stickers}
            cards={cards}
            moodboardItems={moodboardItems}
            timelineEvents={timelineEvents}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            isOnline={isOnline}
            customization={customization}
            activeCustomFont={activeCustomFont}
            customDictionary={dictionary}
            onAddDictionaryWord={(word, category = 'term') =>
              handleAddDictionaryEntry({ word, category })
            }
            onOpenIndieStudio={() => setShowIndieStudio(true)}
            onOpenOctoberAi={
              profile.aiHelperEnabled ? () => setShowOctoberAi(true) : undefined
            }
            onBookLinkShared={() => void trackProductEvent('book_link_shared', authUid)}
            onSyncRestrictedInvite={handleSyncRestrictedInvite}
            onRevokeRestrictedInvite={handleRevokeRestrictedInvite}
            onBackToNotebook={() => {
              setActiveEditorDocId(null);
              setActiveEditorSectionId(null);
            }}
            onOpenSettings={() => {
              setActiveEditorDocId(null);
              setActiveEditorSectionId(null);
              setActiveTab('settings');
            }}
            onOpenFlipbook={() => setFlipbookDocId(activeEditorDoc.id)}
            onUpdateDocument={handleUpdateDocument}
            onTogglePublish={handleTogglePublish}
            onPublishNewEdition={handlePublishNewEdition}
            onCreateDraft={(title) => handleCreateDraft(activeEditorDoc.id, title)}
            onUpdateDraft={handleUpdateDraft}
            onAddComment={(payload) => handleAddComment(activeEditorDoc.id, payload)}
            onUpdateComment={(cmt) => handleUpdateComment(activeEditorDoc.id, cmt)}
            onReplyComment={(cid, body) => handleReplyComment(activeEditorDoc.id, cid, body)}
            onResolveComment={(cid) => handleResolveComment(activeEditorDoc.id, cid)}
            onSaveVersion={(label) => handleSaveVersion(activeEditorDoc.id, label)}
            onRestoreVersion={(ver) => handleRestoreVersion(activeEditorDoc.id, ver)}
            onSendChat={(text) => handleSendChat(activeEditorDoc.id, text)}
            onSaveCustomSticker={handleSaveCustomSticker}
            onAddCard={handleAddCard}
            onAddTimelineEvent={handleAddTimelineEvent}
            onUpdateTimelineEvent={handleUpdateTimelineEvent}
            onDeleteTimelineEvent={handleDeleteTimelineEvent}
            onOpenWikiCardInStudio={(cardId) => {
              setActiveEditorDocId(null);
              setActiveEditorSectionId(null);
              setPendingWikiCardId(cardId);
              setActiveTab('cards');
            }}
            onShareExcerptToForum={handleShareExcerptToForum}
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
            onOpenOctoberAi={() => {
              if (profile.aiHelperEnabled) {
                setShowOctoberAi(true);
              }
            }}
            onQuickCreatePage={() => {
              setActiveTab('notebook');
              handleCreateDocument({
                title: 'Untitled',
                mood: profile.defaultMood || 'casual',
                coverUrl: '',
                synopsis: '',
              });
            }}
            onReplayOnboarding={() => setShowOnboarding(true)}
            onOpenLegal={openLegalModal}
            workspaceMode={workspaceMode}
            onChangeWorkspaceMode={handleChangeWorkspaceMode}
            syncStatus={syncStatus}
            onRetrySync={handleRetrySync}
            unreadInboxCount={unreadInboxCount}
            onOpenInbox={() => setShowInboxModal(true)}
          />

          <div
            data-indie-canvas="true"
            data-chrome={customization.surfaceChrome}
            data-corners={customization.cornerStyle}
            data-glow={customization.backgroundGlow || 'none'}
            data-drop-caps={customization.dropCaps ? 'true' : 'false'}
            data-para-indent={customization.paragraphIndent ? 'true' : 'false'}
            style={canvasInlineStyle}
            className={`october-user-canvas flex-1 min-h-0 min-w-0 flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-11 md:pb-0 ${canvasPatternClass}`}
          >
            {scopedUserCss ? <style>{scopedUserCss}</style> : null}
            <main className="flex-1 h-full min-w-0 flex overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={isCommonsTab ? 'commons-hub' : activeTab}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="flex-1 h-full min-w-0 flex overflow-hidden"
                >
                  {activeTab === 'notebook' && (
                    <NotebookView
                      title="Desk"
                      documents={myNotebookDocs}
                      writingProgress={writingProgress}
                      onUpdateDailyGoal={handleUpdateDailyGoal}
                      onOpenDocument={(id) => setActiveEditorDocId(id)}
                      onOpenFlipbook={(id) => setFlipbookDocId(id)}
                      onCreateDocument={handleCreateDocument}
                      onUpdateDocument={handleUpdateDocument}
                      onTogglePublish={handleTogglePublish}
                      onDeleteDocument={handleDeleteDocument}
                      onNavigateTab={(tab) => setActiveTab(tab)}
                      onImportFiles={(files) => void handleImportManuscriptFiles(files)}
                      onBookLinkShared={() => void trackProductEvent('book_link_shared', authUid)}
                      onInviteBonfireSprint={handleInviteFriendToBonfireSprint}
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
                      onBookLinkShared={() => void trackProductEvent('book_link_shared', authUid)}
                      isSharedView
                    />
                  )}

                  {isCommonsTab && (
                    <CommonsHubView
                      initialSubTab={
                        (activeTab === 'island'
                          ? 'island'
                          : activeTab === 'forum'
                          ? 'circle'
                          : 'library') as CommonsSubTab
                      }
                      theme={normalizeAppTheme(profile.theme, 'autumn-folio')}
                      onSyncThemeFromIsland={handleChangeTheme}
                      profile={profile}
                      writingProgress={writingProgress}
                      myDocuments={myNotebookDocs}
                      displayedDocuments={displayedDocuments}
                      publishedSkins={publishedSkins}
                      curatedBookshelves={displayedBookshelves}
                      communities={displayedCommunities}
                      joinedCommunityIds={joinedCommunityIds}
                      posts={displayedPosts}
                      writingGroups={displayedWritingGroups}
                      critiqueQueue={displayedCritiqueQueue}
                      currentUserId={currentUserId}
                      currentUserName={currentUserName}
                      previewingSkinId={previewingSkin?.id || null}
                      pendingCircleSlug={pendingCircleSlug}
                      onOpenFlipbook={(id) => setFlipbookDocId(id)}
                      onStartSprint={(session) => setActiveSprintSession(session)}
                      sharedSprint={sharedSprint}
                      onSprintStateChange={(nextSprint) => setSharedSprint(nextSprint)}
                      sprintCommand={sprintCommand}
                      onCreateBookshelf={handleCreateBookshelf}
                      onToggleBookInShelf={handleToggleBookInShelf}
                      onTrySkinLive={handleTrySkinLive}
                      onRemixSkin={handleRemixSkin}
                      onLikeSkin={handleLikeSkin}
                      onDeleteSkin={handleDeleteSkin}
                      onOpenPublishSkinModal={() => setShowPublishSkinModal(true)}
                      onOpenIndieStudio={() => setShowIndieStudio(true)}
                      onSignAuthorGuestbook={handleSignAuthorGuestbook}
                      onOpenCornerUrl={handleOpenCornerUrl}
                      onCreatePost={handleCreatePost}
                      onCreateCommunity={handleCreateCommunity}
                      onToggleJoinCommunity={handleToggleJoinCommunity}
                      onUpdateWritingGroups={handleUpdateWritingGroups}
                      onSyncWritingGroup={handleSyncWritingGroup}
                      onJoinGroupByCode={handleJoinGroupByCode}
                      onUpvotePost={handleUpvotePost}
                      onAddReply={handleAddForumReply}
                      onSubmitCritiqueFeedback={handleSubmitCritiqueFeedback}
                      onHighlightCritiqueLine={handleHighlightCritiqueLine}
                      onSaveInspirationLine={handleSaveInspirationLine}
                      onPostToCritiqueExchange={handlePostToCritiqueExchange}
                      onOpenLegal={openLegalModal}
                      onReportContent={openReportModal}
                    />
                  )}

                  {(activeTab === 'story-bible' ||
                    activeTab === 'moodboard' ||
                    activeTab === 'cards' ||
                    activeTab === 'timeline') && (
                    <StoryBibleHubView
                      initialSubTab={
                        (activeTab === 'moodboard'
                          ? 'outline'
                          : activeTab === 'timeline'
                          ? 'timeline'
                          : 'wiki') as StoryBibleTab
                      }
                      documents={myNotebookDocs}
                      cards={cards}
                      moodboardItems={moodboardItems}
                      moodboardConnections={moodboardConnections}
                      palette={palette}
                      stickers={stickers}
                      timelineEvents={timelineEvents}
                      ownerId={currentUserId}
                      currentUserName={currentUserName}
                      pendingWikiCardId={pendingWikiCardId}
                      onConsumeFocusedCardId={() => setPendingWikiCardId(null)}
                      onAddCard={handleAddCard}
                      onUpdateCard={handleUpdateCard}
                      onDeleteCard={handleDeleteCard}
                      onAddMoodboardItem={handleAddMoodboardItem}
                      onUpdateMoodboardItem={handleUpdateMoodboardItem}
                      onDeleteMoodboardItem={handleDeleteMoodboardItem}
                      onAddMoodboardConnection={handleAddMoodboardConnection}
                      onDeleteMoodboardConnection={handleDeleteMoodboardConnection}
                      onUpdatePalette={handleUpdatePalette}
                      onAddTimelineEvent={handleAddTimelineEvent}
                      onUpdateTimelineEvent={handleUpdateTimelineEvent}
                      onDeleteTimelineEvent={handleDeleteTimelineEvent}
                      onOpenManuscriptSection={handleOpenManuscriptSection}
                    />
                  )}

                  {activeTab === 'profile' && (
                    <ProfileView
                      profile={profile}
                      documents={myNotebookDocs}
                      onSaveProfile={handleUpdateProfile}
                      onOpenFlipbook={(id) => setFlipbookDocId(id)}
                      onOpenLegal={openLegalModal}
                    />
                  )}

                  {activeTab === 'settings' && (
                    <SettingsView
                      profile={profile}
                      isSignedIn={Boolean(authUid)}
                      customFonts={customFonts}
                      dictionary={dictionary}
                      storyCards={cards}
                      onSignIn={() => void signInWithGoogle()}
                      onSignOut={() => void signOutAccount()}
                      onSaveProfile={handleUpdateProfile}
                      onAddCustomFont={handleAddCustomFont}
                      onDeleteCustomFont={handleDeleteCustomFont}
                      onAddDictionaryEntry={handleAddDictionaryEntry}
                      onDeleteDictionaryEntry={handleDeleteDictionaryEntry}
                      onImportWikiToDictionary={handleImportWikiToDictionary}
                      onExportData={handleExportAllData}
                      onRestoreBackup={handleRestoreCompleteBackup}
                      onClearCache={handleClearCache}
                      onOpenIndieStudio={() => setShowIndieStudio(true)}
                      onResetCustomization={handleResetCustomization}
                      onReplayOnboarding={() => setShowOnboarding(true)}
                      onOpenLegal={openLegalModal}
                      safetyReports={safetyReports}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        </>
      )}

      {showIndieStudio && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {profile.aiHelperEnabled && showOctoberAi && (
        <Suspense fallback={null}>
          <OctoberAiPanel
            isOpen={showOctoberAi}
            onClose={() => setShowOctoberAi(false)}
            activeTab={activeTab}
            activeDocument={activeEditorDoc}
            documents={myNotebookDocs}
            cards={cards}
            moodboardItems={moodboardItems}
            consentGranted={Boolean(profile.aiConsentGranted)}
            onGrantConsent={() =>
              handleUpdateProfile({ ...profile, aiConsentGranted: true })
            }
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
            onSendBeatsToMarginNotes={(docId, notesBlock) => {
              const target = documents.find((d) => d.id === docId);
              if (!target) return;
              const combined = target.marginNotes?.trim()
                ? `${target.marginNotes.trim()}\n\n${notesBlock}`
                : notesBlock;
              handleUpdateDocument({
                ...target,
                marginNotes: combined,
                updatedAt: Date.now(),
              });
            }}
            onCreateCardFromBeats={(title, subtitle, details) => {
              const now = Date.now();
              const newCard: StoryCard = {
                id: makeId('card'),
                ownerId: currentUserId,
                cardType: 'scene',
                customTypeLabel: 'Outline',
                title,
                subtitle,
                notes: details,
                accentHex: '#d4a359',
                traits: ['Outline', 'Beats'],
                stats: [],
                templateStyle: 'scene',
                frameStyle: 'minimal',
                createdAt: now,
                updatedAt: now,
              };
              handleAddCard(newCard);
            }}
          />
        </Suspense>
      )}

      {showInboxModal && (
        <Suspense fallback={null}>
          <ActivityInboxModal
            open={showInboxModal}
            onClose={() => setShowInboxModal(false)}
            items={inboxItems}
            unfinishedDoc={unfinishedDoc}
            onMarkRead={handleMarkInboxRead}
            onMarkAllRead={handleMarkAllInboxRead}
            onOpenTarget={handleOpenInboxTarget}
            onContinueUnfinished={(docId) => {
              setShowInboxModal(false);
              setActiveEditorDocId(docId);
            }}
          />
        </Suspense>
      )}

      <AnimatePresence>
        {showPublishSkinModal && (
          <Suspense fallback={null}>
            <PublishSkinModal
              customization={customization}
              profile={profile}
              onPublish={handlePublishSkin}
              onClose={() => setShowPublishSkinModal(false)}
            />
          </Suspense>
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
            className="fixed bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-[65] rounded-xl border border-white/15 bg-[#111113]/95 backdrop-blur-md px-4 py-2.5 shadow-2xl flex items-center gap-3 text-xs text-white"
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
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-canvas)]/90 backdrop-blur-sm text-sm text-[var(--text-secondary)]">
                Opening Flipbook Reader…
              </div>
            }
          >
            <FlipbookModal
              document={flipbookDoc}
              comments={commentsByDoc[flipbookDoc.id] || []}
              currentUserName={currentUserName}
              customFonts={customFonts}
              canEditPublication={
                flipbookDoc.ownerId === currentUserId || flipbookDoc.ownerId === 'local-writer'
              }
              moodboardItems={moodboardItems}
              onUpdateDocument={handleUpdateDocument}
              onPublishNewEdition={handlePublishNewEdition}
              onUnpublishBook={handleUnpublishDocument}
              onSaveInspirationToMoodboard={handleSaveInspirationToMoodboard}
              onBookLinkShared={() => void trackProductEvent('book_link_shared', authUid)}
              onSyncRestrictedInvite={handleSyncRestrictedInvite}
              onRevokeRestrictedInvite={handleRevokeRestrictedInvite}
              onAddAnnotation={(payload) => handleAddComment(flipbookDoc.id, payload)}
              onToggleResolve={(cid) => handleResolveComment(flipbookDoc.id, cid)}
              onToggleReadingCircle={() =>
                handleUpdateDocument(
                  {
                    ...flipbookDoc,
                    readingCircleEnabled: !flipbookDoc.readingCircleEnabled,
                    updatedAt: Date.now(),
                  },
                  'metadata-only'
                )
              }
              onClose={() => setFlipbookDocId(null)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toastBanner && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            data-protected-shell="true"
            className="fixed bottom-16 md:bottom-5 right-5 z-[76] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] shadow-2xl"
          >
            {toastBanner}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {globalSafetyAlert && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            data-protected-shell="true"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-2rem)] max-w-xl shadow-2xl bg-[var(--bg-canvas)] rounded-xl"
          >
            <SafetyNoticeBanner
              verdict={globalSafetyAlert}
              onDismiss={() => setGlobalSafetyAlert(null)}
              onOpenLegal={openLegalModal}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showOnboarding && (
          <OnboardingFlow
            profile={profile}
            onPreviewTheme={handleChangeTheme}
            onComplete={handleCompleteOnboarding}
            onSkip={handleSkipOnboarding}
            onOpenLegal={openLegalModal}
            onImportFiles={(files) => void handleImportManuscriptFiles(files)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {legalModalState.open && (
          <LegalSafetyModal
            initialTab={legalModalState.tab}
            reportTarget={legalModalState.reportTarget}
            reporterName={currentUserName}
            existingReports={safetyReports}
            onSubmitReport={handleSaveSafetyReport}
            onClose={() =>
              setLegalModalState((prev) => ({ ...prev, open: false, reportTarget: null }))
            }
          />
        )}
      </AnimatePresence>

      {/* Non-destructive Cloud Sync Conflict Resolver */}
      <AnimatePresence>
        {activeSyncConflict && (
          <div
            data-protected-shell="true"
            className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4"
            >
              <div className="space-y-1">
                <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                  Manuscript Updated on Another Device
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  &ldquo;{activeSyncConflict.localDoc.title}&rdquo; has a newer revision in cloud
                  storage (rev {activeSyncConflict.remoteDoc.revision || 1} vs local rev{' '}
                  {activeSyncConflict.localDoc.revision || 1}). Choose how to resolve without losing
                  any writing.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1">
                  <div className="font-medium text-[var(--text-primary)]">This Device</div>
                  <div className="text-[var(--text-muted)]">
                    {activeSyncConflict.localDoc.wordCount.toLocaleString()} words ·{' '}
                    {new Date(activeSyncConflict.localDoc.updatedAt).toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1">
                  <div className="font-medium text-[var(--text-primary)]">Cloud Version</div>
                  <div className="text-[var(--text-muted)]">
                    {activeSyncConflict.remoteDoc.wordCount.toLocaleString()} words ·{' '}
                    {new Date(activeSyncConflict.remoteDoc.updatedAt).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleResolveSyncConflict('load-cloud')}
                  className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  Load Cloud (Save Mine as Draft)
                </button>
                <button
                  type="button"
                  onClick={() => void handleResolveSyncConflict('keep-local')}
                  className="px-3.5 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
                >
                  Keep My Version
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Explicit Guest-to-Account Manuscript Migration Prompt */}
      <AnimatePresence>
        {showGuestMigrationModal && guestMigrationCandidates.length > 0 && (
          <div
            data-protected-shell="true"
            className="fixed inset-0 z-[79] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4"
            >
              <div className="space-y-1">
                <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                  Import Local Guest Manuscripts?
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  We found manuscripts saved while writing as a guest in this browser. Choose which
                  ones to move into your signed-in account.
                </p>
              </div>
              <div className="max-h-52 overflow-y-auto space-y-2">
                {guestMigrationCandidates.map((cand) => {
                  const checked = selectedMigrationIds.includes(cand.id);
                  return (
                    <label
                      key={cand.id}
                      className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedMigrationIds((prev) =>
                            checked ? prev.filter((id) => id !== cand.id) : [...prev, cand.id]
                          )
                        }
                        className="mt-0.5 accent-[var(--ink-warm)]"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {cand.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {cand.wordCount.toLocaleString()} words · Updated{' '}
                          {new Date(cand.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleDismissGuestMigration}
                  className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Keep Separate
                </button>
                <button
                  type="button"
                  disabled={selectedMigrationIds.length === 0}
                  onClick={() => void handleConfirmGuestMigration()}
                  className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium disabled:opacity-45 hover:opacity-90"
                >
                  Import Selected ({selectedMigrationIds.length})
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CoWritingSprintModal
        session={activeSprintSession}
        sharedSprint={sharedSprint}
        currentUserName={currentUserName}
        activeDocument={unfinishedDoc}
        onClose={() => setActiveSprintSession(null)}
        onLeaveSprint={() =>
          setSprintCommand({
            seq: Date.now(),
            action: 'leave',
          })
        }
        onJoinSharedSprint={(location, durationMinutes) =>
          setSprintCommand({
            seq: Date.now(),
            action: 'join',
            location,
            durationMinutes,
          })
        }
        onOpenEditor={(docId) => setActiveEditorDocId(docId)}
        onAppendSprintText={(docId, text) => {
          const target = documents.find((d) => d.id === docId);
          if (!target) return;
          const escaped = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          const paragraphs = escaped
            .split(/\n+/)
            .filter((line) => line.trim().length > 0)
            .map((line) => `<p>${line.trim()}</p>`)
            .join('');
          if (!paragraphs) return;
          const nextHtml = `${target.contentHtml || ''}\n${paragraphs}`;
          const nextWordCount = countWordsFromHtml(nextHtml);
          handleUpdateDocument({
            ...target,
            contentHtml: nextHtml,
            wordCount: nextWordCount,
            updatedAt: Date.now(),
          });
        }}
      />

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
