import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Flame,
  Music,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wheat,
  X,
} from 'lucide-react';
import { WritingDocument } from '../types';
import { IslandSharedSprintState, IslandSprintLocation } from '../utils/islandBridge';
import {
  buildBonfireSprintInviteUrl,
  copyTextSafely,
  generateSprintRoomCode,
} from '../utils/sprintInvite';
import { SoundscapeId, ambientAudio } from '../utils/ambientAudio';
import { WritingMusicPlayer } from './WritingMusicPlayer';

export interface CoWritingSprintSession {
  location: IslandSprintLocation;
  locationName: string;
  onlineCount: number;
  durationMinutes: number;
  roomCode?: string;
  invitedBy?: string;
}

interface CoWritingSprintModalProps {
  session: CoWritingSprintSession | null;
  sharedSprint?: IslandSharedSprintState | null;
  currentUserName?: string;
  activeDocument: WritingDocument | null;
  onClose: () => void;
  onLeaveSprint?: () => void;
  onJoinSharedSprint?: (location: IslandSprintLocation, durationMinutes: number) => void;
  onOpenEditor: (docId: string) => void;
  onAppendSprintText?: (docId: string, text: string) => void;
}

const SOUNDSCAPE_OPTIONS: { id: SoundscapeId; label: string }[] = [
  { id: 'hearth', label: 'Hearth' },
  { id: 'rain', label: 'Rain' },
  { id: 'library', label: 'Library' },
  { id: 'off', label: 'Quiet' },
];

const SPARK_OFFSETS = [
  { x: -72, y: -38, delay: '0ms' },
  { x: -34, y: -54, delay: '60ms' },
  { x: 0, y: -62, delay: '110ms' },
  { x: 38, y: -50, delay: '75ms' },
  { x: 74, y: -34, delay: '140ms' },
  { x: -54, y: -18, delay: '95ms' },
  { x: 56, y: -20, delay: '130ms' },
];

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function extractFavoriteLine(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  const candidate = sentences[sentences.length - 1] || cleaned;
  return candidate.slice(0, 180);
}

export const CoWritingSprintModal: React.FC<CoWritingSprintModalProps> = ({
  session,
  sharedSprint = null,
  currentUserName = 'Writer',
  activeDocument,
  onClose,
  onLeaveSprint,
  onJoinSharedSprint,
  onOpenEditor,
  onAppendSprintText,
}) => {
  const initialSec = (session?.durationMinutes || 25) * 60;
  const [secondsLeft, setSecondsLeft] = useState(initialSec);
  const [running, setRunning] = useState(true);
  const [soundscape, setSoundscape] = useState<SoundscapeId>('off');
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);
  const [musicLabel, setMusicLabel] = useState('Music');
  const [sprintNote, setSprintNote] = useState('');
  const [showCelebration, setShowCelebration] = useState(false);
  const [appendedNotice, setAppendedNotice] = useState(false);
  const [sharedSummary, setSharedSummary] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [roomCode, setRoomCode] = useState(() => generateSprintRoomCode(session?.roomCode));

  const isSyncedWithServer = Boolean(sharedSprint && sharedSprint.endsAtMs > Date.now());

  useEffect(() => {
    if (!session) return;
    if (sharedSprint && sharedSprint.endsAtMs > Date.now()) {
      setSecondsLeft(Math.max(0, Math.ceil((sharedSprint.endsAtMs - Date.now()) / 1000)));
    } else {
      setSecondsLeft(session.durationMinutes * 60);
    }
    setRunning(true);
    setShowCelebration(false);
    setAppendedNotice(false);
    setSharedSummary(false);
    setCopiedInvite(false);
    setRoomCode(generateSprintRoomCode(session.roomCode));
    const currentAudio = ambientAudio.getMode();
    if (currentAudio === 'off') {
      const preferred: SoundscapeId = session.location === 'library' ? 'library' : 'hearth';
      setSoundscape(preferred);
    } else {
      setSoundscape(currentAudio);
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    if (sharedSprint && sharedSprint.endsAtMs > 0) {
      const syncTick = () => {
        const rem = Math.max(0, Math.ceil((sharedSprint.endsAtMs - Date.now()) / 1000));
        setSecondsLeft(rem);
        if (rem === 0) {
          setRunning(false);
          setShowCelebration(true);
        }
      };
      syncTick();
      const timer = window.setInterval(syncTick, 1000);
      return () => window.clearInterval(timer);
    }
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setShowCelebration(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, running, sharedSprint]);

  if (!session) return null;

  const effectiveLocation = sharedSprint?.location || session.location;
  const effectiveLocationName = sharedSprint?.locationName || session.locationName;
  const effectiveDuration = sharedSprint?.durationMinutes || session.durationMinutes;
  const isBonfire = effectiveLocation === 'bonfire';
  const isLibrary = effectiveLocation === 'library';
  const totalSec = effectiveDuration * 60;
  const elapsedPercent = Math.min(100, Math.round(((totalSec - secondsLeft) / totalSec) * 100));
  const sprintWords = sprintNote.trim() ? sprintNote.trim().split(/\s+/).length : 0;
  const participants = sharedSprint?.participants || [];
  const onlineCount = Math.max(session.onlineCount, participants.length || 1);
  const favoriteLine = extractFavoriteLine(sprintNote);

  const handleSelectSoundscape = (nextMode: SoundscapeId) => {
    setSoundscape(nextMode);
    if (nextMode === 'off') {
      ambientAudio.stop();
    } else {
      ambientAudio.start(nextMode);
    }
  };

  const handleSwitchSpot = (nextLocation: IslandSprintLocation) => {
    onJoinSharedSprint?.(nextLocation, effectiveDuration);
  };

  const handleAppendToManuscript = () => {
    if (!activeDocument || !sprintNote.trim()) return;
    onAppendSprintText?.(activeDocument.id, sprintNote.trim());
    setAppendedNotice(true);
    window.setTimeout(() => setAppendedNotice(false), 2400);
  };

  const handleCopyShareCard = () => {
    const shareText = favoriteLine
      ? `Wrote ${sprintWords} words during a quiet sprint at ${effectiveLocationName} on October Island: “${favoriteLine}”`
      : `Completed a ${effectiveDuration}-minute writing sprint at ${effectiveLocationName} on October Island (${sprintWords} words).`;
    void navigator.clipboard?.writeText(shareText);
    setSharedSummary(true);
    window.setTimeout(() => setSharedSummary(false), 2400);
  };

  const handleCopyInviteFriend = () => {
    const inviteUrl = buildBonfireSprintInviteUrl(window.location.origin, {
      location: effectiveLocation,
      roomCode,
      hostName: currentUserName,
      durationMinutes: effectiveDuration,
    });
    void copyTextSafely(inviteUrl);
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2600);
  };

  const handleLeaveAndClose = () => {
    onLeaveSprint?.();
    onClose();
  };

  const LocationIcon = isLibrary ? BookOpen : isBonfire ? Flame : Wheat;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="sprint-lounge-title"
      data-sprint-lounge="true"
      className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-3 sm:px-6 pointer-events-none"
    >
      <div className="pointer-events-auto relative w-full max-w-2xl rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 backdrop-blur-md text-[var(--text-primary)] shadow-2xl overflow-hidden">
        {/* Whisper-thin progress line along top edge */}
        <div className="h-[2px] w-full bg-[var(--border-hairline)]/40">
          <div
            className="h-full bg-[var(--accent-primary)] transition-all duration-300"
            style={{ width: `${elapsedPercent}%` }}
          />
        </div>

        {/* Compact Lounge Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[var(--border-hairline)]/65">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2">
              <LocationIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div>
                <h2
                  id="sprint-lounge-title"
                  className="font-editorial text-base font-medium leading-tight text-[var(--text-primary)] truncate"
                >
                  {effectiveLocationName}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3 text-[var(--accent-saved)]" />
                    {onlineCount} {onlineCount === 1 ? 'writer' : 'writers'} seated
                  </span>
                  {session.invitedBy && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--accent-primary)] font-medium">
                        Invited by {session.invitedBy}
                      </span>
                    </>
                  )}
                  {isSyncedWithServer && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--accent-saved)]">Live sync</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Quick seat switcher: Bonfire / Grand Library */}
            {onJoinSharedSprint && (
              <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-[var(--border-hairline)]/65 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleSwitchSpot('bonfire')}
                  className={`transition-colors ${
                    isBonfire
                      ? 'text-[var(--accent-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Bonfire
                </button>
                <span className="text-[var(--border-hairline)]">/</span>
                <button
                  type="button"
                  onClick={() => handleSwitchSpot('library')}
                  className={`transition-colors ${
                    isLibrary
                      ? 'text-[var(--accent-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Grand Library
                </button>
              </div>
            )}
          </div>

          {/* Right: Countdown + Controls (always single-row right-aligned) */}
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <span className="font-mono-nums text-lg font-medium tracking-tight text-[var(--text-primary)] pr-1">
              {formatTimer(secondsLeft)}
            </span>

            {!isSyncedWithServer && (
              <>
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  aria-label={running ? 'Pause sprint timer' : 'Resume sprint timer'}
                  className="p-1.5 rounded-[5px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setShowCelebration(false);
                    setSecondsLeft(effectiveDuration * 60);
                  }}
                  aria-label="Reset sprint timer"
                  className="p-1.5 rounded-[5px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleLeaveAndClose}
              aria-label="Stand up and close lounge"
              className="p-1.5 rounded-[5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Celebration Spark Burst State OR Translucent Writing Sheet */}
        {showCelebration ? (
          <div className="relative px-6 py-7 text-center space-y-4 overflow-hidden">
            {/* Gentle Warm Spark Burst */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-12 flex justify-center"
            >
              {SPARK_OFFSETS.map((spark, i) => (
                <span
                  key={i}
                  style={{
                    transform: `translate(${spark.x}px, ${spark.y}px)`,
                    animationDelay: spark.delay,
                  }}
                  className="absolute w-1.5 h-1.5 rounded-full bg-[var(--accent-highlight)] opacity-85 animate-ping"
                />
              ))}
            </div>

            <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[var(--accent-highlight)]/15 text-[var(--accent-highlight)]">
              <Sparkles className="w-4 h-4" />
            </div>

            <div className="space-y-1">
              <h3 className="font-editorial text-2xl font-medium text-[var(--text-primary)]">
                Well written, {currentUserName}.
              </h3>
              <p className="text-xs text-[var(--text-secondary)] font-mono-nums">
                {sprintWords} {sprintWords === 1 ? 'word' : 'words'} written at {effectiveLocationName}
              </p>
            </div>

            {favoriteLine && (
              <blockquote className="max-w-lg mx-auto px-4 py-2.5 border-l-2 border-[var(--accent-primary)] bg-[var(--bg-canvas)]/70 rounded-r-[4px] font-manuscript italic text-sm text-[var(--text-secondary)] text-left">
                “{favoriteLine}”
              </blockquote>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {activeDocument && sprintNote.trim() && onAppendSprintText && (
                <button
                  type="button"
                  onClick={handleAppendToManuscript}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-92 transition-opacity"
                >
                  {appendedNotice ? <Check className="w-3.5 h-3.5" /> : <PenTool className="w-3.5 h-3.5" />}
                  <span>
                    {appendedNotice
                      ? 'Appended to manuscript'
                      : `Append to “${activeDocument.title.slice(0, 22)}”`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyShareCard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
              >
                {sharedSummary ? <Check className="w-3.5 h-3.5 text-[var(--accent-sage)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{sharedSummary ? 'Copied session note' : 'Share favorite line'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCelebration(false);
                  setSecondsLeft(effectiveDuration * 60);
                  setRunning(true);
                }}
                className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-1"
              >
                Write another 25m
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Seated Writers, 1-Click Friend Invite & Ambient Soundscape Strip */}
            <div className="px-4 sm:px-5 py-2 border-b border-[var(--border-hairline)]/45 bg-[var(--bg-canvas)]/55 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2.5 text-[var(--text-muted)]">
                {(participants.length > 0
                  ? participants
                  : [{ id: 'local', name: currentUserName, color: '#C25224', seatIndex: 0 }]
                )
                  .slice(0, 5)
                  .map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: p.color || '#C25224' }}
                      />
                      <span className="text-[var(--text-secondary)]">{p.name}</span>
                    </span>
                  ))}
                <span aria-hidden="true" className="text-[var(--border-hairline)]">·</span>
                <button
                  type="button"
                  onClick={handleCopyInviteFriend}
                  className={`inline-flex items-center gap-1 font-medium transition-colors whitespace-nowrap ${
                    copiedInvite
                      ? 'text-[var(--accent-saved)]'
                      : 'text-[var(--accent-primary)] hover:underline underline-offset-2'
                  }`}
                >
                  {copiedInvite ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>
                    {copiedInvite
                      ? 'Invite link copied'
                      : `Invite a friend to write (${effectiveDuration}m)`}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {soundscape === 'off' ? (
                  <VolumeX className="w-3 h-3 text-[var(--text-muted)]" />
                ) : (
                  <Volume2 className="w-3 h-3 text-[var(--accent-primary)]" />
                )}
                {SOUNDSCAPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectSoundscape(opt.id)}
                    className={`px-1.5 py-0.5 rounded-[4px] transition-colors ${
                      soundscape === opt.id
                        ? 'text-[var(--accent-primary)] font-medium bg-[var(--accent-primary)]/10'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowMusicPlayer((v) => !v)}
                  className="inline-flex items-center gap-1 pl-1.5 ml-1 border-l border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Music className="w-3 h-3 text-[var(--accent-primary)]" />
                  <span className="hidden sm:inline">{musicLabel}</span>
                </button>
              </div>
            </div>

            {/* Translucent Paper Writing Sheet */}
            <div className="px-4 sm:px-5 pt-3 pb-2">
              <textarea
                id="sprint-scratchpad"
                aria-label="Co-writing lounge writing sheet"
                rows={4}
                value={sprintNote}
                onChange={(e) => setSprintNote(e.target.value)}
                placeholder={
                  isLibrary
                    ? 'Quiet pages turn under the Grand Library lanterns… write freely for 25 minutes.'
                    : isBonfire
                      ? 'Embers rise above the Bonfire Ring… let the next paragraph flow.'
                      : 'The cider mill sails turn slowly… jot your scene here.'
                }
                className="w-full resize-none bg-transparent text-[16px] leading-[1.7] font-manuscript text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/75 focus:outline-none"
              />
            </div>

            {/* Compact Footer */}
            <div className="px-4 sm:px-5 py-2.5 border-t border-[var(--border-hairline)]/55 bg-[var(--bg-canvas)]/55 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3 text-[var(--text-muted)]">
                <span className="font-mono-nums text-[var(--text-primary)] font-medium">
                  {sprintWords} {sprintWords === 1 ? 'word' : 'words'}
                </span>
                {activeDocument && sprintNote.trim() && onAppendSprintText && (
                  <button
                    type="button"
                    onClick={handleAppendToManuscript}
                    className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline font-medium"
                  >
                    {appendedNotice ? <Check className="w-3 h-3" /> : <PenTool className="w-3 h-3" />}
                    <span>
                      {appendedNotice
                        ? 'Appended!'
                        : `Append to “${activeDocument.title.slice(0, 18)}”`}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                {activeDocument && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenEditor(activeDocument.id);
                      onClose();
                    }}
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    Open full desk
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setShowCelebration(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-92 transition-opacity"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Finish &amp; Share</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <WritingMusicPlayer
        isOpen={showMusicPlayer}
        onClose={() => setShowMusicPlayer(false)}
        onPlayingStateChange={(active, label) => {
          setMusicLabel(active ? label.slice(0, 16) : 'Music');
        }}
      />
    </div>
  );
};
