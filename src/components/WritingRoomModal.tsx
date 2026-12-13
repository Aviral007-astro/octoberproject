import React from 'react';
import {
  Flame,
  Headphones,
  LampDesk,
  RotateCcw,
  Sparkles,
  Type,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  AmbientSoundTrack,
  WritingRoomConfig,
  WritingRoomCursor,
  WritingRoomFont,
  WritingRoomLighting,
  WritingRoomTexture,
} from '../types';
import {
  DEFAULT_WRITING_ROOM,
  getWritingRoomLightingStyle,
} from '../utils/manuscriptUtils';

interface WritingRoomModalProps {
  projectTitle: string;
  config: WritingRoomConfig;
  onChange: (next: WritingRoomConfig) => void;
  onClose: () => void;
}

const LIGHTING_OPTIONS: WritingRoomLighting[] = [
  'studio',
  'candlelight',
  'rainy-dusk',
  'morning-study',
  'starlit-ink',
  'botanical',
];

const TEXTURE_OPTIONS: { id: WritingRoomTexture; label: string }[] = [
  { id: 'default', label: 'Smooth' },
  { id: 'linen', label: 'Woven Linen' },
  { id: 'parchment', label: 'Aged Parchment' },
  { id: 'grain', label: 'Cold-Press Grain' },
  { id: 'ruled', label: 'Ruled Sheet' },
  { id: 'dots', label: 'Dot Grid' },
  { id: 'midnight', label: 'Midnight Matte' },
];

const FONT_OPTIONS: { id: WritingRoomFont; label: string; sample: string }[] = [
  { id: 'editorial', label: 'Editorial Serif', sample: 'Newsreader & Ink' },
  { id: 'garamond', label: 'Literary Folio', sample: 'Cormorant Classic' },
  { id: 'typewriter', label: 'Typewriter', sample: 'Mono Draft' },
  { id: 'sans', label: 'Clean Humanist', sample: 'Modern Prose' },
];

const CURSOR_OPTIONS: { id: WritingRoomCursor; label: string; desc: string }[] = [
  { id: 'classic', label: 'Classic Hairline', desc: 'Crisp standard caret' },
  { id: 'ink-bar', label: 'Warm Ink Caret', desc: 'Amber editorial glow' },
  { id: 'block', label: 'Typewriter Ribbon', desc: 'Bold amber focus' },
  { id: 'soft-pulse', label: 'Gentle Candle', desc: 'Calm warm rhythm' },
];

const AMBIENT_TRACKS: { id: AmbientSoundTrack; label: string; hint: string }[] = [
  { id: 'none', label: 'Silence', hint: 'Quiet room' },
  { id: 'rain', label: 'Window Rain', hint: 'Steady rainfall' },
  { id: 'fireplace', label: 'Hearth Fire', hint: 'Low amber crackle' },
  { id: 'cafe', label: 'Distant Café', hint: 'Soft murmur' },
  { id: 'night-wind', label: 'Coastal Wind', hint: 'Gentle breeze' },
  { id: 'brown-noise', label: 'Deep Focus', hint: 'Warm brown noise' },
];

export const WritingRoomModal: React.FC<WritingRoomModalProps> = ({
  projectTitle,
  config,
  onChange,
  onClose,
}) => {
  const patch = (partial: Partial<WritingRoomConfig>) => {
    onChange({ ...config, ...partial });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-editorial text-lg font-medium truncate">
              Writing Room · {projectTitle}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Saved specifically for this project — shape paper, lighting, type, cursor, and ambient sound.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChange(DEFAULT_WRITING_ROOM)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Room
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Writing Room"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Desk Lighting & Atmosphere */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <LampDesk className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
              <span>Room Lighting & Atmosphere</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {LIGHTING_OPTIONS.map((id) => {
                const info = getWritingRoomLightingStyle(id);
                const active = config.lighting === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => patch({ lighting: id })}
                    className={`p-2.5 rounded-lg border text-left transition-colors flex items-center gap-2.5 ${
                      active
                        ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/50'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md border border-black/20 shrink-0"
                      style={{ background: info.canvasBg || info.swatch }}
                    />
                    <span className="text-xs font-medium truncate">{info.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Paper Texture */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
              <span>Paper Texture</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TEXTURE_OPTIONS.map((tex) => {
                const active = config.paperTexture === tex.id;
                return (
                  <button
                    key={tex.id}
                    type="button"
                    onClick={() => patch({ paperTexture: tex.id })}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tex.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Typography & Rhythm */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Type className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
              <span>Typography & Reading Rhythm</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FONT_OPTIONS.map((f) => {
                const active = config.typography === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => patch({ typography: f.id })}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/50'
                    }`}
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)]">{f.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{f.sample}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span>Text Size</span>
                  <span className="font-mono-nums text-[var(--text-primary)]">{config.fontSizePx}px</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={23}
                  value={config.fontSizePx}
                  onChange={(e) => patch({ fontSizePx: Number(e.target.value) })}
                  className="w-full accent-[var(--ink-warm)]"
                />
              </label>

              <label className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span>Line Spacing</span>
                  <span className="font-mono-nums text-[var(--text-primary)]">
                    {config.lineHeight.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={220}
                  step={5}
                  value={Math.round(config.lineHeight * 100)}
                  onChange={(e) => patch({ lineHeight: Number(e.target.value) / 100 })}
                  className="w-full accent-[var(--ink-warm)]"
                />
              </label>
            </div>
          </section>

          {/* 4. Cursor Style */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Flame className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
              <span>Cursor Style</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CURSOR_OPTIONS.map((cur) => {
                const active = config.cursorStyle === cur.id;
                return (
                  <button
                    key={cur.id}
                    type="button"
                    onClick={() => patch({ cursorStyle: cur.id })}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/50'
                    }`}
                  >
                    <div className="text-xs font-medium">{cur.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{cur.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Built-in Ambient Soundscape Mixer */}
          <section className="space-y-3 pt-1 border-t border-[var(--border-hairline)]">
            <div className="flex items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <Headphones className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                <span>Ambient Room Soundscape</span>
              </div>
              {config.ambientSound !== 'none' && (
                <button
                  type="button"
                  onClick={() => patch({ ambientSound: 'none' })}
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  Mute
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AMBIENT_TRACKS.map((tr) => {
                const active = config.ambientSound === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => patch({ ambientSound: tr.id })}
                    className={`p-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        {tr.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{tr.hint}</div>
                    </div>
                    {active && tr.id !== 'none' && (
                      <Wind className="w-3.5 h-3.5 text-[var(--ink-warm)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {config.ambientSound !== 'none' && (
              <div className="flex items-center gap-3 pt-1">
                <Volume2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={config.ambientVolume}
                  onChange={(e) => patch({ ambientVolume: Number(e.target.value) })}
                  className="flex-1 accent-[var(--ink-warm)]"
                />
                <span className="text-xs font-mono-nums text-[var(--text-secondary)] w-9 text-right">
                  {config.ambientVolume}%
                </span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
