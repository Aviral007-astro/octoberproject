import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Compass,
  Flame,
  HeartHandshake,
  Home,
  Link2,
  RotateCw,
  TreePine,
  Users,
} from 'lucide-react';
import {
  AppTheme,
  CritiqueExchangeItem,
  CuratedBookshelf,
  ForumCommunity,
  ForumPost,
  PublishedOctoberSkin,
  UserProfile,
  WritingDocument,
  WritingGroup,
} from '../types';
import {
  IslandPublishedBookSummary,
  IslandSharedSprintState,
  IslandSprintLocation,
  IslandWritingProgress,
  buildPingMessage,
  buildPlaceStoryCottageMessage,
  buildSetPausedMessage,
  buildSprintActionMessage,
  buildSyncStateMessage,
  isSameOriginEvent,
  islandAtmosphereToTheme,
  parseIslandToParentMessage,
  summarizeBookForIsland,
  themeToIslandAtmosphere,
} from '../utils/islandBridge';
import {
  buildBonfireSprintInviteUrl,
  copyTextSafely,
  generateSprintRoomCode,
} from '../utils/sprintInvite';
import { CoWritingSprintSession } from './CoWritingSprintModal';
import { ForumView } from './ForumView';
import { LegalModalTab, ReportTargetContext } from './LegalSafetyModal';
import { PublicFeedView } from './PublicFeedView';
import { RiveCompanion } from './RiveCompanion';

export type CommonsSubTab = 'library' | 'circle' | 'island';

interface CommonsHubViewProps {
  initialSubTab?: CommonsSubTab;
  isVisible?: boolean;
  theme: AppTheme;
  onSyncThemeFromIsland: (theme: AppTheme) => void;
  profile: UserProfile;
  writingProgress: IslandWritingProgress;
  myDocuments: WritingDocument[];
  displayedDocuments: WritingDocument[];
  publishedSkins: PublishedOctoberSkin[];
  curatedBookshelves: CuratedBookshelf[];
  communities: ForumCommunity[];
  joinedCommunityIds: string[];
  posts: ForumPost[];
  writingGroups: WritingGroup[];
  critiqueQueue: CritiqueExchangeItem[];
  currentUserId: string;
  currentUserName: string;
  previewingSkinId: string | null;
  pendingCircleSlug?: string | null;
  onOpenFlipbook: (docId: string) => void;
  onStartSprint: (session: CoWritingSprintSession) => void;
  sharedSprint?: IslandSharedSprintState | null;
  onSprintStateChange?: (sprint: IslandSharedSprintState | null, onlineCount: number) => void;
  sprintCommand?: { seq: number; action: 'join' | 'leave'; location?: IslandSprintLocation; durationMinutes?: number } | null;
  onCreateBookshelf?: (shelf: Omit<CuratedBookshelf, 'id' | 'createdAt'>) => void;
  onToggleBookInShelf?: (shelfId: string, docId: string) => void;
  onTrySkinLive: (skin: PublishedOctoberSkin) => void;
  onRemixSkin: (skin: PublishedOctoberSkin) => void;
  onLikeSkin: (skinId: string) => void;
  onDeleteSkin: (skinId: string) => void;
  onOpenPublishSkinModal: () => void;
  onOpenIndieStudio: () => void;
  onSignAuthorGuestbook?: (
    handle: string,
    authorName: string,
    message: string,
    stamp?: string
  ) => Promise<boolean>;
  onOpenCornerUrl?: (handle: string) => void;
  onCreatePost: (payload: {
    communityId: string;
    communitySlug: string;
    title: string;
    body: string;
    postType: ForumPost['postType'];
  }) => void;
  onCreateCommunity: (payload: { slug: string; name: string; description: string }) => void;
  onToggleJoinCommunity: (communityId: string) => void;
  onUpdateWritingGroups: (groups: WritingGroup[]) => void;
  onSyncWritingGroup?: (group: WritingGroup) => void;
  onJoinGroupByCode?: (code: string) => Promise<WritingGroup | null>;
  onUpvotePost: (postId: string) => void;
  onAddReply: (postId: string, body: string) => void;
  onSubmitCritiqueFeedback?: (itemId: string, body: string, quotedLine?: string) => void;
  onHighlightCritiqueLine?: (itemId: string, lineText: string, note?: string) => void;
  onSaveInspirationLine?: (title: string, quoteText: string) => void;
  onPostToCritiqueExchange?: (item: Omit<CritiqueExchangeItem, 'id' | 'critiques' | 'createdAt'>) => void;
  onOpenLegal?: (tab?: LegalModalTab) => void;
  onReportContent?: (target: ReportTargetContext) => void;
}

export const CommonsHubView: React.FC<CommonsHubViewProps> = ({
  initialSubTab = 'library',
  isVisible = true,
  theme,
  onSyncThemeFromIsland,
  profile,
  writingProgress,
  myDocuments,
  displayedDocuments,
  publishedSkins,
  curatedBookshelves,
  communities,
  joinedCommunityIds,
  posts,
  writingGroups,
  critiqueQueue,
  currentUserId,
  currentUserName,
  previewingSkinId,
  pendingCircleSlug,
  onOpenFlipbook,
  onStartSprint,
  sharedSprint = null,
  onSprintStateChange,
  sprintCommand = null,
  onCreateBookshelf,
  onToggleBookInShelf,
  onTrySkinLive,
  onRemixSkin,
  onLikeSkin,
  onDeleteSkin,
  onOpenPublishSkinModal,
  onOpenIndieStudio,
  onSignAuthorGuestbook,
  onOpenCornerUrl,
  onCreatePost,
  onCreateCommunity,
  onToggleJoinCommunity,
  onUpdateWritingGroups,
  onSyncWritingGroup,
  onJoinGroupByCode,
  onUpvotePost,
  onAddReply,
  onSubmitCritiqueFeedback,
  onHighlightCritiqueLine,
  onSaveInspirationLine,
  onPostToCritiqueExchange,
  onOpenLegal,
  onReportContent,
}) => {
  const [subTab, setSubTab] = useState<CommonsSubTab>(initialSubTab);
  const [hasMountedIsland, setHasMountedIsland] = useState<boolean>(initialSubTab === 'island');
  const [islandOnlineCount, setIslandOnlineCount] = useState(1);
  const [islandNotice, setIslandNotice] = useState<string | null>(null);
  const [copiedSprintInvite, setCopiedSprintInvite] = useState(false);
  const [islandStatus, setIslandStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [islandErrorMsg, setIslandErrorMsg] = useState<string | null>(null);
  const [islandReloadNonce, setIslandReloadNonce] = useState(0);
  const [autoRetryCount, setAutoRetryCount] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const islandReadyRef = useRef<boolean>(false);
  const pendingSprintCommandRef = useRef<{
    seq: number;
    action: 'join' | 'leave';
    location?: IslandSprintLocation;
    durationMinutes?: number;
  } | null>(null);

  const hasCommunityActivity =
    posts.length > 0 || critiqueQueue.length > 0 || writingGroups.length > 0;
  const effectiveSubTab: CommonsSubTab =
    subTab === 'circle' && !hasCommunityActivity ? 'library' : subTab;

  const isIslandActive = isVisible && effectiveSubTab === 'island';

  useEffect(() => {
    setSubTab(initialSubTab === 'circle' && !hasCommunityActivity ? 'library' : initialSubTab);
    if (initialSubTab === 'island') {
      setHasMountedIsland(true);
    }
  }, [initialSubTab, hasCommunityActivity]);

  useEffect(() => {
    if (effectiveSubTab === 'island') {
      setHasMountedIsland(true);
    }
  }, [effectiveSubTab]);

  const handleReloadIsland = useCallback(() => {
    islandReadyRef.current = false;
    setIslandStatus('loading');
    setIslandErrorMsg(null);
    setAutoRetryCount(0);
    setIslandReloadNonce((n) => n + 1);
  }, []);

  const myPublishedBooks: IslandPublishedBookSummary[] = useMemo(
    () => myDocuments.filter((d) => d.isPublic).map(summarizeBookForIsland),
    [myDocuments]
  );

  const featuredCommunityBooks: IslandPublishedBookSummary[] = useMemo(
    () =>
      displayedDocuments
        .filter((d) => d.isPublic)
        .slice(0, 6)
        .map(summarizeBookForIsland),
    [displayedDocuments]
  );

  const postSyncToIsland = React.useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const msg = buildSyncStateMessage({
      theme,
      atmosphere: themeToIslandAtmosphere(theme),
      profile: {
        displayName: profile.displayName || 'Writer',
        handle: profile.handle || 'october_writer',
        avatarColor: profile.avatarColor || '#C25224',
      },
      writingProgress,
      publishedBooks: myPublishedBooks,
      featuredBooks: featuredCommunityBooks,
    });
    win.postMessage(msg, window.location.origin);
  }, [
    theme,
    profile.displayName,
    profile.handle,
    profile.avatarColor,
    writingProgress,
    myPublishedBooks,
    featuredCommunityBooks,
  ]);

  // Push live state & pause/resume render loop whenever switching tabs/sub-tabs or changing theme/profile
  useEffect(() => {
    if (!hasMountedIsland) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(buildSetPausedMessage(!isIslandActive), window.location.origin);
    if (isIslandActive) {
      postSyncToIsland();
      if (!islandReadyRef.current) {
        win.postMessage(buildPingMessage(), window.location.origin);
      }
    }
  }, [hasMountedIsland, isIslandActive, postSyncToIsland]);

  // Watchdog: if the 3D Island hasn't reported ready within 10s, retry once cleanly before offering manual reload
  useEffect(() => {
    if (!hasMountedIsland || !isIslandActive || islandStatus !== 'loading') return;
    const timer = window.setTimeout(() => {
      if (islandReadyRef.current) return;
      if (autoRetryCount < 1) {
        setAutoRetryCount((c) => c + 1);
        setIslandReloadNonce((n) => n + 1);
      } else {
        setIslandStatus('error');
        setIslandErrorMsg('Could not load October Island. Try reloading.');
      }
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [hasMountedIsland, isIslandActive, islandStatus, autoRetryCount, islandReloadNonce]);

  // Forward parent sprint join/leave commands into the mounted Island iframe (queuing until island-ready)
  useEffect(() => {
    if (!sprintCommand) return;
    pendingSprintCommandRef.current = sprintCommand;
    if (!hasMountedIsland || !islandReadyRef.current) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      buildSprintActionMessage({
        action: sprintCommand.action,
        location: sprintCommand.location,
        durationMinutes: sprintCommand.durationMinutes,
        displayName: profile.displayName || currentUserName || 'Writer',
        avatarColor: profile.avatarColor || '#C25224',
      }),
      window.location.origin
    );
    pendingSprintCommandRef.current = null;
  }, [sprintCommand, hasMountedIsland, profile.displayName, profile.avatarColor, currentUserName]);

  // Listen for Island -> Parent postMessage events
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isSameOriginEvent(event.origin, window.location.origin)) return;
      const parsed = parseIslandToParentMessage(event.data);
      if (!parsed) return;

      if (parsed.type === 'october:island-ready') {
        islandReadyRef.current = true;
        setIslandStatus('ready');
        setIslandErrorMsg(null);
        setIslandOnlineCount(parsed.payload.onlineCount);
        postSyncToIsland();
        const win = iframeRef.current?.contentWindow;
        if (win && !isIslandActive) {
          win.postMessage(buildSetPausedMessage(true), window.location.origin);
        }
        if (win && pendingSprintCommandRef.current) {
          const cmd = pendingSprintCommandRef.current;
          pendingSprintCommandRef.current = null;
          win.postMessage(
            buildSprintActionMessage({
              action: cmd.action,
              location: cmd.location,
              durationMinutes: cmd.durationMinutes,
              displayName: profile.displayName || currentUserName || 'Writer',
              avatarColor: profile.avatarColor || '#C25224',
            }),
            window.location.origin
          );
        }
        return;
      }

      if (parsed.type === 'october:island-error') {
        islandReadyRef.current = false;
        setIslandStatus('error');
        setIslandErrorMsg(parsed.payload.message);
        return;
      }

      if (parsed.type === 'october:online-count') {
        setIslandOnlineCount(parsed.payload.onlineCount);
        return;
      }

      if (parsed.type === 'october:sprint-state') {
        setIslandOnlineCount(parsed.payload.onlineCount);
        onSprintStateChange?.(parsed.payload.sprint, parsed.payload.onlineCount);
        return;
      }

      if (parsed.type === 'october:atmosphere-changed') {
        const nextTheme = islandAtmosphereToTheme(parsed.payload.atmosphere);
        if (nextTheme !== theme) {
          onSyncThemeFromIsland(nextTheme);
        }
        return;
      }

      if (parsed.type === 'october:open-library') {
        if (parsed.payload.bookId) {
          onOpenFlipbook(parsed.payload.bookId);
        } else {
          setSubTab('library');
        }
        return;
      }

      if (parsed.type === 'october:open-book') {
        onOpenFlipbook(parsed.payload.bookId);
        return;
      }

      if (parsed.type === 'october:start-sprint') {
        onStartSprint(parsed.payload);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [
    theme,
    isIslandActive,
    onSyncThemeFromIsland,
    onOpenFlipbook,
    onStartSprint,
    onSprintStateChange,
    postSyncToIsland,
    profile.displayName,
    profile.avatarColor,
    currentUserName,
  ]);

  const handlePlaceStoryCottage = () => {
    const firstBook = myPublishedBooks[0] || featuredCommunityBooks[0];
    if (!firstBook) {
      setIslandNotice('Publish any story from your Desk first to place a clickable Story Cottage on the island.');
      return;
    }
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage(buildPlaceStoryCottageMessage(firstBook), window.location.origin);
      setIslandNotice(`Story Cottage lit for “${firstBook.title}”. Visitors can click it to read.`);
    }
  };

  const handleInviteFriendToBonfire = () => {
    const roomCode = generateSprintRoomCode();
    const writerName = profile.displayName || currentUserName || 'Writer';
    const inviteUrl = buildBonfireSprintInviteUrl(window.location.origin, {
      location: 'bonfire',
      roomCode,
      hostName: writerName,
      durationMinutes: 25,
    });
    void copyTextSafely(inviteUrl);
    setCopiedSprintInvite(true);
    window.setTimeout(() => setCopiedSprintInvite(false), 2600);
    setIslandNotice('Bonfire invite link copied. Send it to drop a friend right beside you at the 25m timer.');

    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage(
        buildSprintActionMessage({
          action: 'join',
          location: 'bonfire',
          durationMinutes: 25,
          displayName: writerName,
          avatarColor: profile.avatarColor || '#C25224',
        }),
        window.location.origin
      );
    }
    onStartSprint({
      location: 'bonfire',
      locationName: 'October Bonfire Ring',
      onlineCount: Math.max(islandOnlineCount, sharedSprint?.participants.length || 1),
      durationMinutes: 25,
      roomCode,
    });
  };

  const showCommonsSubHeader = effectiveSubTab === 'island' || hasCommunityActivity;

  return (
    <div className="flex-1 h-full min-w-0 flex flex-col overflow-hidden">
      {/* Commons sub-strip shown only when Island controls or active Reading Circle are present */}
      {showCommonsSubHeader && (
      <header
        className={`shrink-0 px-5 md:px-8 h-11 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 overflow-x-auto ${
          effectiveSubTab === 'island'
            ? 'bg-[var(--bg-canvas)]'
            : 'bg-[var(--bg-canvas)]'
        }`}
      >
        <nav
          aria-label="Commons sections"
          role="tablist"
          className="flex items-center gap-5 shrink-0"
        >
          {(
            [
              { id: 'library', label: 'Library', icon: Compass },
              ...(hasCommunityActivity
                ? [{ id: 'circle' as const, label: 'Reading Circle', icon: HeartHandshake }]
                : []),
              { id: 'island', label: 'Island', icon: TreePine },
            ] as const
          ).map((item) => {
            const active = effectiveSubTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(item.id)}
                className={`relative h-11 inline-flex items-center text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent-primary)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Connected Island Controls when viewing October Island */}
        {effectiveSubTab === 'island' && (
          <div className="flex items-center gap-3.5 text-xs text-[var(--text-muted)] shrink-0">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Users className="w-3.5 h-3.5 text-[var(--accent-saved)]" />
              <span className="font-mono-nums">{islandOnlineCount} online</span>
            </span>
            <span aria-hidden="true" className="hidden lg:inline">·</span>
            <span className="hidden lg:inline-flex items-center gap-1 whitespace-nowrap">
              <Flame
                className={`w-3.5 h-3.5 ${
                  writingProgress.goalMet
                    ? 'text-[var(--accent-highlight)]'
                    : 'text-[var(--text-muted)]'
                }`}
              />
              <span>
                {writingProgress.goalMet
                  ? 'Lantern lit'
                  : `${writingProgress.todayWords}/${writingProgress.dailyWordGoal}w`}
              </span>
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <button
              type="button"
              onClick={handlePlaceStoryCottage}
              className="hidden sm:inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>Story Cottage</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const win = iframeRef.current?.contentWindow;
                if (win) {
                  win.postMessage(
                    buildSprintActionMessage({
                      action: 'join',
                      location: 'library',
                      durationMinutes: 25,
                      displayName: profile.displayName || currentUserName || 'Writer',
                      avatarColor: profile.avatarColor || '#C25224',
                    }),
                    window.location.origin
                  );
                }
                onStartSprint({
                  location: 'library',
                  locationName: 'Grand October Library',
                  onlineCount: Math.max(islandOnlineCount, sharedSprint?.participants.length || 1),
                  durationMinutes: 25,
                });
              }}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>Sit at Library</span>
            </button>
            <button
              type="button"
              onClick={handleInviteFriendToBonfire}
              className={`inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap ${
                copiedSprintInvite
                  ? 'text-[var(--accent-saved)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--accent-primary)]'
              }`}
            >
              {copiedSprintInvite ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent-saved)]" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              )}
              <span>
                {copiedSprintInvite ? 'Invite link copied' : 'Invite a friend to write (25m)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const win = iframeRef.current?.contentWindow;
                if (win) {
                  win.postMessage(
                    buildSprintActionMessage({
                      action: 'join',
                      location: sharedSprint?.location || 'bonfire',
                      durationMinutes: sharedSprint?.durationMinutes || 25,
                      displayName: profile.displayName || currentUserName || 'Writer',
                      avatarColor: profile.avatarColor || '#C25224',
                    }),
                    window.location.origin
                  );
                }
                onStartSprint({
                  location: sharedSprint?.location || 'bonfire',
                  locationName: sharedSprint?.locationName || 'October Bonfire Ring',
                  onlineCount: Math.max(islandOnlineCount, sharedSprint?.participants.length || 1),
                  durationMinutes: sharedSprint?.durationMinutes || 25,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[5px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium hover:opacity-92 transition-opacity whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>
                {sharedSprint && sharedSprint.participants.length > 0
                  ? `Sit & Write (${sharedSprint.participants.length})`
                  : 'Sit & Write (25m)'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleReloadIsland}
              title="Reload October Island"
              aria-label="Reload October Island"
              className="inline-flex items-center justify-center w-7 h-7 rounded-[5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <RotateCw className={`w-3.5 h-3.5 ${islandStatus === 'loading' ? 'animate-spin' : ''}`} />
            </button>
          </div>
        )}
      </header>
      )}

      {effectiveSubTab === 'island' && islandNotice && (
        <div className="shrink-0 px-5 py-2 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--text-primary)]">
          <span>{islandNotice}</span>
          <button
            type="button"
            onClick={() => setIslandNotice(null)}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Active Sub-View — Island iframe stays mounted once opened so WebGL scene, avatar & multiplayer socket survive tab switches */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {effectiveSubTab === 'library' && (
          <PublicFeedView
            documents={displayedDocuments}
            publishedSkins={publishedSkins}
            curatedBookshelves={curatedBookshelves}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            currentUserHandle={profile.handle}
            previewingSkinId={previewingSkinId}
            onOpenFlipbook={onOpenFlipbook}
            onCreateBookshelf={onCreateBookshelf}
            onToggleBookInShelf={onToggleBookInShelf}
            onTrySkinLive={onTrySkinLive}
            onRemixSkin={onRemixSkin}
            onLikeSkin={onLikeSkin}
            onDeleteSkin={onDeleteSkin}
            onOpenPublishModal={onOpenPublishSkinModal}
            onOpenIndieStudio={onOpenIndieStudio}
            onSignAuthorGuestbook={onSignAuthorGuestbook}
            onOpenCornerUrl={onOpenCornerUrl}
          />
        )}

        {effectiveSubTab === 'circle' && hasCommunityActivity && (
          <ForumView
            communities={communities}
            joinedCommunityIds={joinedCommunityIds}
            posts={posts}
            writingGroups={writingGroups}
            documents={displayedDocuments}
            critiqueQueue={critiqueQueue}
            critiqueKarma={profile.critiqueKarma ?? 2}
            profile={profile}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            onCreatePost={onCreatePost}
            onCreateCommunity={onCreateCommunity}
            onToggleJoinCommunity={onToggleJoinCommunity}
            onUpdateWritingGroups={onUpdateWritingGroups}
            onSyncWritingGroup={onSyncWritingGroup}
            onJoinGroupByCode={onJoinGroupByCode}
            initialCommunitySlug={pendingCircleSlug}
            onUpvotePost={onUpvotePost}
            onAddReply={onAddReply}
            onSubmitCritiqueFeedback={onSubmitCritiqueFeedback}
            onHighlightCritiqueLine={onHighlightCritiqueLine}
            onSaveInspirationLine={onSaveInspirationLine}
            onPostToCritiqueExchange={onPostToCritiqueExchange}
            onOpenLegal={onOpenLegal}
            onReportContent={onReportContent}
          />
        )}

        {hasMountedIsland && (
          <div
            data-island-container="true"
            data-island-active={isIslandActive ? 'true' : 'false'}
            data-island-status={islandStatus}
            aria-hidden={!isIslandActive}
            className={
              effectiveSubTab === 'island'
                ? 'flex-1 relative h-full min-h-0 w-full flex bg-[var(--bg-canvas)]'
                : 'pointer-events-none invisible absolute inset-0 h-full w-full overflow-hidden -z-10'
            }
          >
            <iframe
              key={islandReloadNonce}
              ref={iframeRef}
              onLoad={() => {
                const win = iframeRef.current?.contentWindow;
                if (!win) return;
                postSyncToIsland();
                win.postMessage(buildPingMessage(), window.location.origin);
                window.setTimeout(() => {
                  if (!islandReadyRef.current) {
                    iframeRef.current?.contentWindow?.postMessage(
                      buildPingMessage(),
                      window.location.origin
                    );
                  }
                }, 450);
                if (!isIslandActive) {
                  win.postMessage(buildSetPausedMessage(true), window.location.origin);
                }
              }}
              onError={() => {
                islandReadyRef.current = false;
                setIslandStatus('error');
                setIslandErrorMsg('Could not reach October Island. Click reload to try again.');
              }}
              className="block h-full min-h-0 w-full flex-1 border-0"
              src={
                islandReloadNonce > 0
                  ? `/october-island/?r=${islandReloadNonce}`
                  : '/october-island/'
              }
              title="October Island"
              allow="fullscreen"
            />

            {effectiveSubTab === 'island' && islandStatus === 'loading' && (
              <div
                data-island-loading-overlay="true"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6"
              >
                <RiveCompanion
                  variant="island-loader"
                  label={autoRetryCount > 0 ? 'Reconnecting...' : 'Loading Island...'}
                />
              </div>
            )}

            {effectiveSubTab === 'island' && islandStatus === 'error' && (
              <div
                role="alert"
                data-island-error-overlay="true"
                className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6"
              >
                <div className="max-w-sm w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center space-y-4">
                  <div className="mx-auto w-10 h-10 rounded-full bg-[var(--accent-primary)]/12 flex items-center justify-center text-[var(--accent-primary)]">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-editorial text-xl text-[var(--text-primary)]">
                      Could not load Island
                    </h2>
                    <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                      {islandErrorMsg || 'The 3D scene failed to initialize.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleReloadIsland}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[5px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-92 transition-opacity"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Reload</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
