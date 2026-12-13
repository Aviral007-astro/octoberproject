import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alignment,
  Fit,
  Layout,
  Rive,
  RuntimeLoader,
  useRive,
} from '@rive-app/react-canvas';
import { Eye, Sparkles, X } from 'lucide-react';
import type { IslandWritingProgress } from '../utils/islandBridge';

// Ensure Rive loads its WebAssembly runtime from our own origin with zero CDN dependency.
RuntimeLoader.setWasmUrl('/assets/rive/rive.wasm');
try {
  // CharacterStateMachine uses standard state-machine inputs (`mood`, `accents`).
  (Rive as unknown as { suppressDeprecationWarnings?: string[] }).suppressDeprecationWarnings = [
    'state-machine-inputs',
  ];
} catch {
  // Ignore if runtime is frozen
}

export type RiveCompanionVariant = 'desk' | 'island-loader';

interface RiveCompanionProps {
  variant?: RiveCompanionVariant;
  progress?: IslandWritingProgress;
  writerName?: string;
  src?: string;
  label?: string;
  sublabel?: string;
  className?: string;
}

const HIDE_STORAGE_KEY = 'october_rive_companion_hidden_v1';
const STATE_MACHINE_NAME = 'CharacterStateMachine';

// Owly CharacterStateMachine `mood` numeric index -> expressive studio persona
const STUDIO_MOODS: ReadonlyArray<{ moodIndex: number; name: string; quip: string }> = [
  { moodIndex: 2, name: 'Waving', quip: 'Warm ink, quiet desk — ready when you are.' },
  { moodIndex: 1, name: 'Cheerful', quip: 'One honest sentence beats a perfect outline.' },
  { moodIndex: 4, name: 'Thinking', quip: 'Every chapter begins with a brave rough draft.' },
  { moodIndex: 6, name: 'Listening', quip: 'The library lanterns stay lit while you write.' },
  { moodIndex: 7, name: 'Chatty', quip: 'Share a book link when a chapter feels ready.' },
  { moodIndex: 8, name: 'Cozy', quip: 'Pause for tea, then follow the next line.' },
];

export const RiveCompanion: React.FC<RiveCompanionProps> = ({
  variant = 'desk',
  progress,
  writerName,
  src = '/assets/rive/owly-moods.riv',
  label,
  sublabel,
  className = '',
}) => {
  const [hidden, setHidden] = useState<boolean>(() => {
    if (variant !== 'desk') return false;
    try {
      return localStorage.getItem(HIDE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [riveStatus, setRiveStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [tapCount, setTapCount] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isBouncing, setIsBouncing] = useState(false);
  const bounceTimerRef = useRef<number | null>(null);

  const riveLayout = useMemo(
    () =>
      new Layout({
        fit: Fit.Contain,
        alignment: Alignment.Center,
      }),
    []
  );

  const { rive, RiveComponent } = useRive(
    hidden
      ? null
      : {
          src,
          stateMachine: STATE_MACHINE_NAME,
          autoplay: true,
          layout: riveLayout,
          onLoad: () => {
            setRiveStatus('ready');
          },
          onLoadError: () => {
            setRiveStatus('error');
          },
        },
    {
      shouldResizeCanvasToContainer: true,
    }
  );

  const activeMoodEntry =
    tapCount > 0 ? STUDIO_MOODS[(tapCount - 1) % STUDIO_MOODS.length] : null;

  const targetMoodValue = useMemo(() => {
    if (variant === 'island-loader') return 3; // loading animation
    if (activeMoodEntry) return activeMoodEntry.moodIndex;
    if (isHovered) return 2; // friendly wave on hover
    if (progress?.goalMet) return 1; // happy celebration when daily word goal is met
    if (progress && progress.todayWords > 0) return 6; // attentive listening mid-session
    return 0; // calm idle
  }, [variant, activeMoodEntry, isHovered, progress]);

  const applyRiveMood = useCallback(
    (moodValue: number, showAccents: boolean) => {
      if (!rive) return;
      try {
        const inputs = rive.stateMachineInputs(STATE_MACHINE_NAME) || [];
        for (const inp of inputs) {
          if (inp.name === 'mood') {
            inp.value = moodValue;
          } else if (inp.name === 'accents') {
            inp.value = showAccents;
          }
        }
      } catch {
        // Ignore if state machine inputs are unavailable during teardown
      }
    },
    [rive]
  );

  useEffect(() => {
    if (!rive) return;
    setRiveStatus('ready');
    applyRiveMood(targetMoodValue, variant === 'island-loader' || Boolean(progress?.goalMet) || tapCount > 0);
  }, [rive, targetMoodValue, variant, progress?.goalMet, tapCount, applyRiveMood]);

  useEffect(() => {
    return () => {
      if (bounceTimerRef.current !== null) {
        window.clearTimeout(bounceTimerRef.current);
      }
    };
  }, []);

  const handleTap = () => {
    setTapCount((c) => c + 1);
    setIsBouncing(true);
    if (bounceTimerRef.current !== null) {
      window.clearTimeout(bounceTimerRef.current);
    }
    bounceTimerRef.current = window.setTimeout(() => {
      setIsBouncing(false);
      bounceTimerRef.current = null;
    }, 320);
  };

  const handleHide = () => {
    setHidden(true);
    try {
      localStorage.setItem(HIDE_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleShow = () => {
    setHidden(false);
    try {
      localStorage.removeItem(HIDE_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const deskCaption = useMemo(() => {
    if (activeMoodEntry) {
      return activeMoodEntry.quip;
    }
    if (progress?.goalMet) {
      return 'Daily goal reached — your lantern is lit on the Island.';
    }
    if (progress && progress.todayWords > 0) {
      const remaining = Math.max(0, progress.dailyWordGoal - progress.todayWords);
      return `${remaining.toLocaleString()} words left to light today’s lantern.`;
    }
    const greeting = writerName ? `Hello, ${writerName}. ` : '';
    return `${greeting}Click Pip anytime for a quiet nudge.`;
  }, [activeMoodEntry, progress, writerName]);

  if (variant === 'island-loader') {
    return (
      <div
        data-rive-companion="island-loader"
        data-rive-status={riveStatus}
        className={`flex flex-col items-center justify-center text-center gap-3 ${className}`}
      >
        <div className="w-32 h-32 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)]/80 overflow-hidden shadow-sm flex items-center justify-center p-1">
          <RiveComponent className="w-full h-full block" />
        </div>
        <div className="space-y-1 max-w-xs">
          <p className="font-editorial text-lg text-[var(--text-primary)]">
            {label || 'Waking October Island…'}
          </p>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {sublabel || 'Lighting the lanterns and gathering the autumn meadow.'}
          </p>
        </div>
      </div>
    );
  }

  if (hidden) {
    return (
      <div className={`flex justify-end ${className}`}>
        <button
          type="button"
          onClick={handleShow}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-hairline)] transition-colors"
        >
          <Eye className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>Show studio owl</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Pip, your October studio companion"
      data-rive-companion="desk"
      data-rive-status={riveStatus}
      data-rive-mood={String(targetMoodValue)}
      className={`group relative w-full md:w-[220px] shrink-0 rounded-[8px] border border-[var(--border-hairline)]/75 bg-[var(--bg-surface)]/85 p-3.5 transition-colors hover:border-[var(--accent-primary)]/45 ${className}`}
    >
      <button
        type="button"
        onClick={handleHide}
        aria-label="Hide studio companion"
        title="Hide companion"
        className="absolute top-2.5 right-2.5 p-1 rounded-[4px] text-[var(--text-muted)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] transition-all"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div className="flex md:flex-col items-center gap-3.5 md:gap-2.5 text-left md:text-center">
        <button
          type="button"
          onClick={handleTap}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          aria-label="Interact with Pip the studio owl"
          title="Click Pip to switch moods"
          className={`relative w-[96px] h-[96px] md:w-[132px] md:h-[132px] shrink-0 rounded-[8px] bg-transparent overflow-hidden cursor-pointer transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
            isBouncing ? 'scale-105 -translate-y-0.5' : 'hover:scale-[1.03]'
          }`}
        >
          <RiveComponent className="w-full h-full block pointer-events-none" />
          {riveStatus === 'error' && (
            <span className="absolute inset-0 flex items-center justify-center text-xs text-[var(--text-muted)]">
              Pip is resting
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1 md:w-full space-y-1">
          <div className="flex items-center md:justify-center gap-1.5">
            <span className="font-editorial text-[14px] font-medium text-[var(--text-primary)]">
              Pip
            </span>
            <span className="text-[10.5px] text-[var(--text-muted)]">
              · {activeMoodEntry ? activeMoodEntry.name : 'Studio Owl'}
            </span>
            {progress?.goalMet && (
              <Sparkles
                className="w-3 h-3 text-[var(--accent-highlight)] shrink-0"
                aria-hidden="true"
              />
            )}
          </div>
          <p className="text-[11.5px] leading-[1.45] text-[var(--text-secondary)]">
            {deskCaption}
          </p>
        </div>
      </div>
    </aside>
  );
};
