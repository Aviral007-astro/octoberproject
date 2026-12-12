import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Compass,
  Flame,
  HeartHandshake,
  Home,
  Link2,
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

export type CommonsSubTab = 'library' | 'circle' | 'island';

interface CommonsHubViewProps {
  initialSubTab?: CommonsSubTab;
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const islandReadyRef = useRef<boolean>(false);
  const pendingSprintCommandRef = useRef<{
    seq: number;
    action: 'join' | 'leave';
    location?: IslandSprintLocation;
    durationMinutes?: number;
  } | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
    if (initialSubTab === 'island') {
      setHasMountedIsland(true);
    }
  }, [initialSubTab]);

  useEffect(() => {
    if (subTab === 'island') {
      setHasMountedIsland(true);
    }
  }, [subTab]);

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

  // Push live state & pause/resume render loop whenever switching sub-tabs or changing theme/profile
  useEffect(() => {
    if (!hasMountedIsland) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const isIslandVisible = subTab === 'island';
    win.postMessage(buildSetPausedMessage(!isIslandVisible), window.location.origin);
    if (isIslandVisible) {
      postSyncToIsland();
    }
  }, [hasMountedIsland, subTab, postSyncToIsland]);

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
        setIslandOnlineCount(parsed.payload.onlineCount);
        postSyncToIsland();
        const win = iframeRef.current?.contentWindow;
        if (win && subTab !== 'island') {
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
    subTab,
    onSyncThemeFromIsland,
    onOpenFlipbook,
    onStartSprint,
    onSprintStateChange,
    postSyncToIsland,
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

  return (
    <div className="flex-1 h-full min-w-0 flex flex-col overflow-hidden">
      {/* Minimal Editorial Commons Strip */}
      <header className="shrink-0 px-5 md:px-8 h-11 border-b border-[var(--border-hairline)]/65 bg-[var(--bg-canvas)]/90 backdrop-blur-sm flex items-center justify-between gap-3 overflow-x-auto">
        <nav
          aria-label="Commons sections"
          role="tablist"
          className="flex items-center gap-5 shrink-0"
        >
          {(
            [
              { id: 'library', label: 'Public Library', icon: Compass },
              { id: 'circle', label: 'Reading Circle', icon: HeartHandshake },
              { id: 'island', label: 'October Island', icon: TreePine },
            ] as const
          ).map((item) => {
            const active = subTab === item.id;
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
        {subTab === 'island' && (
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
          </div>
        )}
      </header>

      {subTab === 'island' && islandNotice && (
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
        {subTab === 'library' && (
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

        {subTab === 'circle' && (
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
            data-island-active={subTab === 'island' ? 'true' : 'false'}
            aria-hidden={subTab !== 'island'}
            className={
              subTab === 'island'
                ? 'flex-1 relative h-full min-h-0 w-full flex'
                : 'pointer-events-none invisible absolute inset-0 h-full w-full overflow-hidden -z-10'
            }
          >
            <iframe
              ref={iframeRef}
              onLoad={() => {
                postSyncToIsland();
                if (subTab !== 'island') {
                  iframeRef.current?.contentWindow?.postMessage(
                    buildSetPausedMessage(true),
                    window.location.origin
                  );
                }
              }}
              className="block h-full min-h-0 w-full flex-1 border-0"
              src="/october-island/"
              title="October Island"
              allow="fullscreen"
            />
          </div>
        )}
      </div>
    </div>
  );
};
