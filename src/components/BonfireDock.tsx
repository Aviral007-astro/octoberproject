import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { AppTheme, UserProfile, WritingDocument } from '../types';
import {
  IslandPublishedBookSummary,
  IslandSharedSprintState,
  IslandWritingProgress,
  buildPingMessage,
  buildSetPausedMessage,
  buildSprintActionMessage,
  buildSyncStateMessage,
  isSameOriginEvent,
  parseIslandToParentMessage,
  summarizeBookForIsland,
  themeToIslandAtmosphere,
} from '../utils/islandBridge';
import {
  buildBonfireSprintInviteUrl,
  copyTextSafely,
  generateSprintRoomCode,
} from '../utils/sprintInvite';
import {
  CampfireSoundscape,
  createCampfireSoundscape,
  playBonfireSprintBell,
} from '../utils/campfireAudio';

export interface BonfireSprintBadgeState {
  running: boolean;
  remainingSeconds: number;
  completed: boolean;
  participantCount: number;
}

interface BonfireDockProps {
  mode: 'closed' | 'docked' | 'fullscreen';
  theme: AppTheme;
  profile: UserProfile;
  writingProgress: IslandWritingProgress;
  myDocuments: WritingDocument[];
  isTyping: boolean;
  initialRoomCode?: string | null;
  initialInvitedBy?: string | null;
  initialDurationMinutes?: number;
  autoStartSprint?: boolean;
  onModeChange: (next: 'closed' | 'docked' | 'fullscreen') => void;
  onSyncThemeFromIsland?: (theme: AppTheme) => void;
  onSprintBadgeChange?: (state: BonfireSprintBadgeState) => void;
  onOpenPublicBook?: (slugOrId: string) => void;
}

function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const BonfireDock: React.FC<BonfireDockProps> = ({
  mode,
  theme,
  profile,
  writingProgress,
  myDocuments,
  isTyping,
  initialRoomCode = null,
  initialInvitedBy = null,
  initialDurationMinutes = 25,
  autoStartSprint = false,
  onModeChange,
  onSyncThemeFromIsland,
  onSprintBadgeChange,
  onOpenPublicBook,
}) => {
  const isVisible = mode !== 'closed';
  const [hasMountedScene, setHasMountedScene] = useState(isVisible);
  const [sceneStatus, setSceneStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [onlineCount, setOnlineCount] = useState(1);
  const [sharedSprint, setSharedSprint] = useState<IslandSharedSprintState | null>(null);

  const [durationMinutes, setDurationMinutes] = useState<number>(initialDurationMinutes || 25);
  const [remainingSeconds, setRemainingSeconds] = useState<number>((initialDurationMinutes || 25) * 60);
  const [sprintRunning, setSprintRunning] = useState<boolean>(autoStartSprint);
  const [sprintCompleted, setSprintCompleted] = useState<boolean>(false);
  const [roomCode, setRoomCode] = useState<string>(() => initialRoomCode || generateSprintRoomCode());
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [fireAudioOn, setFireAudioOn] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const islandReadyRef = useRef(false);
  const soundscapeRef = useRef<CampfireSoundscape | null>(null);

  useEffect(() => {
    if (isVisible) {
      setHasMountedScene(true);
    }
  }, [isVisible]);

  // Clean up ambient campfire Web Audio on unmount
  useEffect(() => {
    return () => {
      soundscapeRef.current?.stop();
      soundscapeRef.current = null;
    };
  }, []);

  const toggleFireAudio = useCallback(() => {
    if (!soundscapeRef.current) {
      soundscapeRef.current = createCampfireSoundscape();
    }
    if (soundscapeRef.current.isPlaying()) {
      soundscapeRef.current.stop();
      setFireAudioOn(false);
    } else {
      soundscapeRef.current.start();
      setFireAudioOn(true);
    }
  }, []);

  // Countdown clock with soft bronze bell chime at 00:00
  useEffect(() => {
    if (!sprintRunning) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setSprintRunning(false);
          setSprintCompleted(true);
          playBonfireSprintBell();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sprintRunning]);

  // Bubble live timer & participant count back to The Page header
  useEffect(() => {
    onSprintBadgeChange?.({
      running: sprintRunning,
      remainingSeconds,
      completed: sprintCompleted,
      participantCount: Math.max(1, sharedSprint?.participants.length || 1),
    });
  }, [
    sprintRunning,
    remainingSeconds,
    sprintCompleted,
    sharedSprint?.participants.length,
    onSprintBadgeChange,
  ]);

  const myPublishedBooks: IslandPublishedBookSummary[] = useMemo(
    () => myDocuments.filter((d) => d.isPublic).map(summarizeBookForIsland),
    [myDocuments]
  );

  const postSyncToIsland = useCallback(() => {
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
      featuredBooks: myPublishedBooks.slice(0, 6),
    });
    win.postMessage(msg, window.location.origin);
  }, [
    theme,
    profile.displayName,
    profile.handle,
    profile.avatarColor,
    writingProgress,
    myPublishedBooks,
  ]);

  const sendJoinBonfire = useCallback(
    (mins: number) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(
        buildSprintActionMessage({
          action: 'join',
          location: 'bonfire',
          durationMinutes: mins,
          displayName: profile.displayName || 'Writer',
          avatarColor: profile.avatarColor || '#C25224',
        }),
        window.location.origin
      );
    },
    [profile.displayName, profile.avatarColor]
  );

  // Sync, pause/resume render loop, and toggle docked HUD mode
  useEffect(() => {
    if (!hasMountedScene) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(buildSetPausedMessage(!isVisible), window.location.origin);
    win.postMessage(
      {
        channel: 'october-island-bridge-v1',
        source: 'october-studio',
        type: 'october:set-dock-mode',
        payload: { docked: mode === 'docked' },
      },
      window.location.origin
    );
    if (isVisible) {
      postSyncToIsland();
    }
  }, [hasMountedScene, isVisible, mode, postSyncToIsland]);

  // Listen to 3D Island bridge events
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isSameOriginEvent(event.origin, window.location.origin)) return;
      const parsed = parseIslandToParentMessage(event.data);
      if (!parsed) return;

      if (parsed.type === 'october:island-ready') {
        islandReadyRef.current = true;
        setSceneStatus('ready');
        setOnlineCount(parsed.payload.onlineCount);
        postSyncToIsland();
        // Focus directly on the bonfire ring and apply docked HUD mode
        iframeRef.current?.contentWindow?.postMessage(
          {
            channel: 'october-island-bridge-v1',
            source: 'october-studio',
            type: 'october:set-dock-mode',
            payload: { docked: mode === 'docked' },
          },
          window.location.origin
        );
        iframeRef.current?.contentWindow?.postMessage(
          {
            channel: 'october-island-bridge-v1',
            source: 'october-studio',
            type: 'october:focus-landmark',
            payload: { landmarkId: 'bonfire' },
          },
          window.location.origin
        );
        if (sprintRunning) {
          sendJoinBonfire(durationMinutes);
        }
      } else if (parsed.type === 'october:island-error') {
        islandReadyRef.current = false;
        setSceneStatus('error');
      } else if (parsed.type === 'october:online-count') {
        setOnlineCount(parsed.payload.onlineCount);
      } else if (parsed.type === 'october:sprint-state') {
        setOnlineCount(parsed.payload.onlineCount);
        setSharedSprint(parsed.payload.sprint);
      } else if (parsed.type === 'october:atmosphere-changed' && onSyncThemeFromIsland) {
        onSyncThemeFromIsland(parsed.payload.atmosphere === 'dusk' ? 'hearth-dusk' : 'autumn-folio');
      } else if (parsed.type === 'october:open-book' && onOpenPublicBook) {
        onOpenPublicBook(parsed.payload.bookId);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [
    postSyncToIsland,
    sendJoinBonfire,
    sprintRunning,
    durationMinutes,
    onSyncThemeFromIsland,
    onOpenPublicBook,
  ]);

  // Safety timeout if 3D scene takes too long
  useEffect(() => {
    if (!hasMountedScene || sceneStatus !== 'loading') return;
    const t = window.setTimeout(() => {
      if (!islandReadyRef.current) {
        // Still allow viewing the iframe if postMessage handshake was delayed
        setSceneStatus('ready');
      }
    }, 6500);
    return () => window.clearTimeout(t);
  }, [hasMountedScene, sceneStatus, reloadNonce]);

  const handleStartOrToggleSprint = () => {
    if (sprintRunning) {
      setSprintRunning(false);
      return;
    }
    if (remainingSeconds <= 0) {
      setRemainingSeconds(durationMinutes * 60);
    }
    setSprintCompleted(false);
    setSprintRunning(true);
    sendJoinBonfire(durationMinutes);
  };

  const handleResetSprint = (nextMins = durationMinutes) => {
    setDurationMinutes(nextMins);
    setSprintRunning(false);
    setSprintCompleted(false);
    setRemainingSeconds(nextMins * 60);
  };

  const handleInviteFriend = async () => {
    const code = roomCode || generateSprintRoomCode();
    setRoomCode(code);
    const url = buildBonfireSprintInviteUrl(window.location.origin, {
      location: 'bonfire',
      roomCode: code,
      hostName: profile.displayName || '',
      durationMinutes,
    });
    await copyTextSafely(url);
    setCopiedInvite(true);
    if (!sprintRunning) {
      setSprintCompleted(false);
      setSprintRunning(true);
      sendJoinBonfire(durationMinutes);
    }
    window.setTimeout(() => setCopiedInvite(false), 2600);
  };

  const handleReloadScene = () => {
    islandReadyRef.current = false;
    setSceneStatus('loading');
    setReloadNonce((n) => n + 1);
  };

  if (!hasMountedScene && !isVisible) {
    return null;
  }

  const isFullscreen = mode === 'fullscreen';
  const participants = sharedSprint?.participants || [];
  const seatCount = Math.max(1, participants.length || 1);

  return (
    <aside
      data-bonfire-dock={mode}
      aria-label="October Bonfire co-writing window"
      aria-hidden={!isVisible}
      className={
        !isVisible
          ? 'hidden'
          : isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#14110F] text-[#F4EFE8]'
          : 'w-[320px] xl:w-[370px] shrink-0 h-full border-l border-[var(--border-hairline)] bg-[#14110F] text-[#F4EFE8] flex flex-col overflow-hidden transition-[width] duration-300'
      }
    >
      {/* Top Bar — Quiet typographic controls, minimal icons */}
      <div className="px-4 h-11 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {isFullscreen ? (
            <button
              type="button"
              onClick={() => onModeChange('docked')}
              className="text-xs font-medium text-[#F4EFE8] hover:text-[#E5A93B] transition-colors whitespace-nowrap"
            >
              ← Back to page
            </button>
          ) : (
            <span className="font-editorial text-sm text-[#F4EFE8] truncate">
              Bonfire
            </span>
          )}
          <span aria-hidden="true" className="text-white/25">·</span>
          <span className="text-[11px] font-mono-nums text-white/60 whitespace-nowrap">
            {onlineCount} {onlineCount === 1 ? 'writer' : 'writers'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleFireAudio}
            aria-label={fireAudioOn ? 'Mute campfire crackle' : 'Play campfire crackle'}
            title={fireAudioOn ? 'Mute fire crackle' : 'Soft fire crackle'}
            className={`p-1.5 rounded-[4px] transition-colors ${
              fireAudioOn
                ? 'text-[#E5A93B] bg-white/8'
                : 'text-white/55 hover:text-white/90 hover:bg-white/6'
            }`}
          >
            {fireAudioOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {!isFullscreen && (
            <button
              type="button"
              onClick={() => onModeChange('fullscreen')}
              className="text-[11px] text-white/70 hover:text-[#F4EFE8] px-1.5 py-1 rounded-[4px] hover:bg-white/6 transition-colors whitespace-nowrap"
            >
              Full island
            </button>
          )}

          <button
            type="button"
            onClick={() => onModeChange('closed')}
            aria-label="Close Bonfire window"
            className="p-1.5 rounded-[4px] text-white/55 hover:text-white hover:bg-white/8 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live 3D Autumn Bonfire Viewport */}
      <div
        className={`relative w-full overflow-hidden bg-[#120F0D] ${
          isFullscreen ? 'flex-1 min-h-0' : 'h-[230px] xl:h-[260px] shrink-0 border-b border-white/10'
        } ${isTyping ? 'october-bonfire-typing-glow' : ''}`}
      >
        <iframe
          key={reloadNonce}
          ref={iframeRef}
          onLoad={() => {
            const win = iframeRef.current?.contentWindow;
            if (!win) return;
            postSyncToIsland();
            win.postMessage(buildPingMessage(), window.location.origin);
          }}
          onError={() => {
            islandReadyRef.current = false;
            setSceneStatus('error');
          }}
          src={
            reloadNonce > 0
              ? `/october-island/?dock=1&r=${reloadNonce}`
              : '/october-island/?dock=1'
          }
          title="October Bonfire 3D Island"
          allow="fullscreen"
          className="block w-full h-full border-0"
        />

        {sceneStatus === 'loading' && (
          <div className="absolute inset-0 bg-[#14110F]/92 flex flex-col items-center justify-center gap-2 text-xs text-white/70">
            <span className="font-editorial text-base text-[#F4EFE8]">Lighting the fire…</span>
            <span className="text-[11px] text-white/45">Keep writing on the left</span>
          </div>
        )}

        {sceneStatus === 'error' && (
          <div className="absolute inset-0 bg-[#14110F] flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-xs text-white/70">Could not load the 3D scene.</p>
            <button
              type="button"
              onClick={handleReloadScene}
              className="px-3 py-1.5 rounded-[4px] bg-[#D9723F] text-[#14110F] text-xs font-medium"
            >
              Reload fire
            </button>
          </div>
        )}

        {/* Living typing lantern indicator overlay */}
        <div
          data-bonfire-typing={isTyping ? 'active' : 'idle'}
          className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px]"
        >
          <span
            className={`px-2 py-0.5 rounded-[4px] backdrop-blur-sm transition-colors ${
              isTyping
                ? 'bg-[#D9723F]/28 text-[#F8DFC1]'
                : 'bg-black/45 text-white/65'
            }`}
          >
            {isTyping
              ? `${profile.displayName || 'You'} · lantern lit`
              : initialInvitedBy
              ? `With ${initialInvitedBy} at the fire`
              : 'Bonfire ring'}
          </span>
          {!isFullscreen && (
            <span className="px-2 py-0.5 rounded-[4px] bg-black/45 text-white/55 font-mono-nums">
              {roomCode}
            </span>
          )}
        </div>
      </div>

      {/* Co-Writing Sprint Controls — Quiet Stationery Rhythm on Hearth Surface */}
      <div
        className={
          isFullscreen
            ? 'px-5 py-3 border-t border-white/10 bg-[#14110F] flex flex-wrap items-center justify-between gap-4 shrink-0'
            : 'flex-1 overflow-y-auto px-5 py-5 flex flex-col justify-between gap-6'
        }
      >
        <div className={isFullscreen ? 'flex items-center gap-6' : 'space-y-5'}>
          {/* Clock */}
          <div className={isFullscreen ? 'flex items-baseline gap-3' : 'space-y-1'}>
            <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">
              {sprintCompleted
                ? 'Sprint complete'
                : sprintRunning
                ? 'Co-writing sprint'
                : 'Quiet timer'}
            </p>
            <p
              data-bonfire-clock="true"
              className={`font-mono-nums tracking-tight text-[#F4EFE8] ${
                isFullscreen ? 'text-2xl' : 'text-4xl font-light'
              }`}
            >
              {formatClock(remainingSeconds)}
            </p>
          </div>

          {/* Duration choices (docked only) */}
          {!isFullscreen && (
            <div className="flex items-center gap-3 text-xs border-b border-white/10 pb-4">
              {[15, 25, 45].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleResetSprint(mins)}
                  className={`pb-0.5 border-b transition-colors font-mono-nums ${
                    durationMinutes === mins
                      ? 'border-[#D9723F] text-[#F4EFE8] font-medium'
                      : 'border-transparent text-white/45 hover:text-white/80'
                  }`}
                >
                  {mins}m
                </button>
              ))}
              <span className="ml-auto text-[11px] text-white/45">
                Fire audio: {fireAudioOn ? 'On' : 'Off'}
              </span>
            </div>
          )}

          {/* Primary Actions — Plain Typography, Zero Icon Clutter */}
          <div className={isFullscreen ? 'flex items-center gap-3' : 'space-y-2.5'}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartOrToggleSprint}
                className="flex-1 px-3.5 py-2 rounded-[4px] bg-[#D9723F] text-[#14110F] text-xs font-medium hover:opacity-92 transition-opacity whitespace-nowrap"
              >
                {sprintRunning
                  ? 'Pause sprint'
                  : sprintCompleted
                  ? `Start another ${durationMinutes}m`
                  : `Start ${durationMinutes}m sprint`}
              </button>
              {(sprintRunning || remainingSeconds !== durationMinutes * 60) && (
                <button
                  type="button"
                  onClick={() => handleResetSprint(durationMinutes)}
                  className="px-3 py-2 rounded-[4px] border border-white/15 text-xs text-white/75 hover:text-white hover:bg-white/6 transition-colors whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleInviteFriend()}
              className={`w-full px-3.5 py-2 rounded-[4px] border text-xs font-medium transition-colors text-center whitespace-nowrap ${
                copiedInvite
                  ? 'border-[#589670] text-[#8CD1A6] bg-[#589670]/12'
                  : 'border-white/15 text-[#F4EFE8] hover:border-[#D9723F]/70 hover:bg-white/5'
              }`}
            >
              {copiedInvite
                ? 'Invite link copied — send to a friend'
                : `Invite a friend to write (${durationMinutes}m)`}
            </button>
          </div>

          {sprintCompleted && !isFullscreen && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <p className="font-editorial text-sm text-[#F4EFE8]">
                The bell rang. Take a breath.
              </p>
              <button
                type="button"
                onClick={() => onModeChange('fullscreen')}
                className="text-xs font-medium text-[#E5A93B] hover:underline"
              >
                Step onto the Island →
              </button>
            </div>
          )}
        </div>

        {/* Around the fire footer (docked only) */}
        {!isFullscreen && (
          <div className="pt-4 border-t border-white/10 space-y-2 text-xs">
            <div className="flex items-center justify-between text-white/50">
              <span>Around the fire</span>
              <span className="font-mono-nums">{seatCount} seated</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#F4EFE8] truncate">
                  {profile.displayName || 'You'}
                </span>
                <span className="text-[11px] text-white/50">
                  {isTyping ? 'writing…' : 'at desk'}
                </span>
              </div>
              {participants
                .filter((p) => p.name !== (profile.displayName || 'Writer'))
                .slice(0, 4)
                .map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-[12px]">
                    <span className="text-white/80 truncate">{p.name}</span>
                    <span className="text-[11px] text-[#E5A93B]/80">by the fire</span>
                  </div>
                ))}
            </div>
            <button
              type="button"
              onClick={() => onModeChange('fullscreen')}
              className="pt-2 text-[11px] text-white/55 hover:text-[#F4EFE8] transition-colors block"
            >
              Step onto the full 3D Island →
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
