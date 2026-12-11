import React, { useEffect, useState } from 'react';
import {
  Flame,
  Music,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  Wheat,
  X,
} from 'lucide-react';
import { WritingDocument } from '../types';
import { SoundscapeId, ambientAudio } from '../utils/ambientAudio';
import { WritingMusicPlayer } from './WritingMusicPlayer';

export interface CoWritingSprintSession {
  location: 'bonfire' | 'cider-mill';
  locationName: string;
  onlineCount: number;
  durationMinutes: number;
}

interface CoWritingSprintModalProps {
  session: CoWritingSprintSession | null;
  activeDocument: WritingDocument | null;
  onClose: () => void;
  onOpenEditor: (docId: string) => void;
}

const SOUNDSCAPE_OPTIONS: { id: SoundscapeId; label: string }[] = [
  { id: 'hearth', label: 'Crackling Hearth' },
  { id: 'rain', label: 'Autumn Rain' },
  { id: 'library', label: 'Library Hush' },
  { id: 'off', label: 'Silence' },
];

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CoWritingSprintModal: React.FC<CoWritingSprintModalProps> = ({
  session,
  activeDocument,
  onClose,
  onOpenEditor,
}) => {
  const initialSec = (session?.durationMinutes || 25) * 60;
  const [secondsLeft, setSecondsLeft] = useState(initialSec);
  const [running, setRunning] = useState(true);
  const [soundscape, setSoundscape] = useState<SoundscapeId>('off');
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);
  const [musicLabel, setMusicLabel] = useState('Open Music Player');
  const [sprintNote, setSprintNote] = useState('');

  useEffect(() => {
    if (!session) return;
    setSecondsLeft(session.durationMinutes * 60);
    setRunning(true);
    setSoundscape(ambientAudio.getMode());
  }, [session]);

  useEffect(() => {
    if (!session || !running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, running]);

  if (!session) return null;

  const isBonfire = session.location === 'bonfire';
  const totalSec = session.durationMinutes * 60;
  const elapsedPercent = Math.min(100, Math.round(((totalSec - secondsLeft) / totalSec) * 100));
  const sprintWords = sprintNote.trim() ? sprintNote.trim().split(/\s+/).length : 0;

  const handleSelectSoundscape = (nextMode: SoundscapeId) => {
    setSoundscape(nextMode);
    if (nextMode === 'off') {
      ambientAudio.stop();
    } else {
      ambientAudio.start(nextMode);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sprint-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--border-hairline)]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
              {isBonfire ? <Flame className="w-3.5 h-3.5" /> : <Wheat className="w-3.5 h-3.5" />}
              <span>Live Island Co-Writing Sprint</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <Users className="w-3 h-3" />
                {session.onlineCount} {session.onlineCount === 1 ? 'writer' : 'writers'} on the island
              </span>
            </div>
            <h2 id="sprint-modal-title" className="font-editorial text-2xl font-medium tracking-tight">
              {session.locationName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close co-writing sprint"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Timer + Controls */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {secondsLeft === 0 ? 'Sprint complete — well written!' : 'Silent Sprint Timer'}
              </p>
              <div className="font-mono-nums text-4xl font-medium tracking-tight text-[var(--text-primary)]">
                {formatTimer(secondsLeft)}
              </div>
              <div className="w-48 h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all duration-300"
                  style={{ width: `${elapsedPercent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-sm font-medium hover:opacity-90 transition-opacity"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'Pause' : 'Resume'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(session.durationMinutes * 60);
                }}
                title="Reset timer"
                aria-label="Reset sprint timer"
                className="p-2 rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Ambient Soundscape + Writing Music Player */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                {soundscape === 'off' ? (
                  <VolumeX className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                )}
                <span>Island Atmosphere Soundscape</span>
              </div>
              <button
                type="button"
                onClick={() => setShowMusicPlayer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <Music className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>{musicLabel}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {SOUNDSCAPE_OPTIONS.map((opt) => {
                const active = soundscape === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectSoundscape(opt.id)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Sprint Scratchpad */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <label htmlFor="sprint-scratchpad" className="font-medium text-[var(--text-secondary)]">
                Quick Sprint Scratchpad
              </label>
              <span className="font-mono-nums">{sprintWords} words</span>
            </div>
            <textarea
              id="sprint-scratchpad"
              rows={3}
              value={sprintNote}
              onChange={(e) => setSprintNote(e.target.value)}
              placeholder={
                isBonfire
                  ? 'Write by the crackling autumn fire…'
                  : 'Jot a scene while the cider mill sails turn…'
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm font-manuscript text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--text-muted)]">
            Hitting your daily word goal lights your Writer&apos;s Lantern on October Island.
          </span>
          <div className="flex items-center gap-2">
            {activeDocument && (
              <button
                type="button"
                onClick={() => {
                  onOpenEditor(activeDocument.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 transition-opacity"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Write in “{activeDocument.title.slice(0, 26)}”</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Done
            </button>
          </div>
        </div>
      </div>

      <WritingMusicPlayer
        isOpen={showMusicPlayer}
        onClose={() => setShowMusicPlayer(false)}
        onPlayingStateChange={(active, label) => {
          setMusicLabel(active ? label : 'Open Music Player');
        }}
      />
    </div>
  );
};
