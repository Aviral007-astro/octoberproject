import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Link2,
  ListMusic,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { ambientAudio, SoundscapeId } from '../utils/ambientAudio';

interface TrackItem {
  id: string;
  title: string;
  src: string;
  sourceKind: 'file' | 'url';
}

interface EmbedInfo {
  provider: 'Spotify' | 'YouTube' | 'SoundCloud' | 'Apple Music';
  embedUrl: string;
  originalUrl: string;
}

interface WritingMusicPlayerProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayingStateChange: (active: boolean, label: string) => void;
}

function parseMusicEmbed(rawUrl: string): EmbedInfo | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  // Spotify: open.spotify.com/track|album|playlist|episode/ID
  if (host.includes('spotify.com')) {
    const cleanPath = parsed.pathname.replace(/^\/intl-[a-z-]+/i, '');
    const m = cleanPath.match(/^\/(track|album|playlist|episode|show)\/([a-zA-Z0-9]+)/);
    if (m) {
      return {
        provider: 'Spotify',
        embedUrl: `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`,
        originalUrl: trimmed,
      };
    }
  }

  // YouTube / YouTube Music
  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    let videoId = '';
    const listId = parsed.searchParams.get('list');
    if (host.includes('youtu.be')) {
      videoId = parsed.pathname.replace('/', '').split('/')[0];
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }

    if (videoId) {
      return {
        provider: 'YouTube',
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
        originalUrl: trimmed,
      };
    }
    if (listId) {
      return {
        provider: 'YouTube',
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        originalUrl: trimmed,
      };
    }
  }

  // SoundCloud
  if (host.includes('soundcloud.com')) {
    return {
      provider: 'SoundCloud',
      embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(
        parsed.toString()
      )}&color=%23d4a359&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
      originalUrl: trimmed,
    };
  }

  // Apple Music
  if (host.includes('music.apple.com')) {
    return {
      provider: 'Apple Music',
      embedUrl: parsed.toString().replace('music.apple.com', 'embed.music.apple.com'),
      originalUrl: trimmed,
    };
  }

  return null;
}

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

export const WritingMusicPlayer: React.FC<WritingMusicPlayerProps> = ({
  isOpen,
  onClose,
  onPlayingStateChange,
}) => {
  const [tab, setTab] = useState<'playlist' | 'embed' | 'ambient'>('playlist');
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [activeTrackIdx, setActiveTrackIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopTrack, setLoopTrack] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioUrlInput, setAudioUrlInput] = useState('');

  // External Embed (Spotify / YouTube / SoundCloud / Apple Music)
  const [embedInput, setEmbedInput] = useState('');
  const [activeEmbed, setActiveEmbed] = useState<EmbedInfo | null>(() => {
    try {
      const saved = localStorage.getItem('october_music_embed_v1');
      return saved ? (JSON.parse(saved) as EmbedInfo) : null;
    } catch {
      return null;
    }
  });
  const [embedError, setEmbedError] = useState('');

  // Ambient Soundscape
  const [soundscape, setSoundscape] = useState<SoundscapeId>(ambientAudio.getMode());

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeTrack = tracks[activeTrackIdx] || null;

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    const active = isPlaying || soundscape !== 'off' || Boolean(activeEmbed);
    const label = isPlaying && activeTrack
      ? activeTrack.title
      : activeEmbed
      ? `${activeEmbed.provider} Connected`
      : soundscape !== 'off'
      ? `Ambient: ${soundscape}`
      : 'Music';
    onPlayingStateChange(active, label);
  }, [isPlaying, activeTrack, soundscape, activeEmbed, onPlayingStateChange]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added: TrackItem[] = files.map((file, idx) => ({
      id: `trk-${Date.now()}-${idx}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      src: URL.createObjectURL(file),
      sourceKind: 'file',
    }));

    const startIdx = tracks.length;
    setTracks((prev) => [...prev, ...added]);
    if (tracks.length === 0) {
      setActiveTrackIdx(0);
      setTimeout(() => {
        void audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
      }, 60);
    } else if (startIdx >= 0) {
      setActiveTrackIdx(startIdx);
      setTimeout(() => {
        void audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
      }, 60);
    }
    e.target.value = '';
  };

  const handleAddAudioUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = audioUrlInput.trim();
    if (!raw) return;
    // Check if user pasted a Spotify/YT/SoundCloud link here by mistake
    const maybeEmbed = parseMusicEmbed(raw);
    if (maybeEmbed) {
      setActiveEmbed(maybeEmbed);
      localStorage.setItem('october_music_embed_v1', JSON.stringify(maybeEmbed));
      setTab('embed');
      setAudioUrlInput('');
      return;
    }

    const name = raw.split('/').pop()?.split('?')[0] || 'Custom Audio Stream';
    const nextTrack: TrackItem = {
      id: `trk-${Date.now()}`,
      title: decodeURIComponent(name).replace(/\.[^.]+$/, ''),
      src: raw,
      sourceKind: 'url',
    };
    const nextIdx = tracks.length;
    setTracks((prev) => [...prev, nextTrack]);
    setActiveTrackIdx(nextIdx);
    setAudioUrlInput('');
    setTimeout(() => {
      void audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
    }, 60);
  };

  const togglePlayPause = () => {
    const el = audioRef.current;
    if (!el || !activeTrack) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      void el.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const playTrackAt = (idx: number) => {
    if (idx < 0 || idx >= tracks.length) return;
    setActiveTrackIdx(idx);
    setTimeout(() => {
      void audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
    }, 50);
  };

  const handleRemoveTrack = (idx: number) => {
    const target = tracks[idx];
    if (target?.sourceKind === 'file') {
      URL.revokeObjectURL(target.src);
    }
    const next = tracks.filter((_, i) => i !== idx);
    setTracks(next);
    if (next.length === 0) {
      setIsPlaying(false);
      setActiveTrackIdx(0);
    } else if (idx <= activeTrackIdx) {
      setActiveTrackIdx(Math.max(0, activeTrackIdx - 1));
    }
  };

  const handleLoadEmbed = (e: React.FormEvent) => {
    e.preventDefault();
    const info = parseMusicEmbed(embedInput);
    if (!info) {
      setEmbedError('Paste a valid Spotify, YouTube / YouTube Music, SoundCloud, or Apple Music URL.');
      return;
    }
    setEmbedError('');
    setActiveEmbed(info);
    localStorage.setItem('october_music_embed_v1', JSON.stringify(info));
    setEmbedInput('');
  };

  const handleSoundscape = (mode: SoundscapeId) => {
    ambientAudio.start(mode);
    setSoundscape(mode);
  };

  return (
    <>
      {/* Always-mounted audio element so music persists while writing */}
      <audio
        ref={audioRef}
        src={activeTrack?.src || undefined}
        loop={loopTrack}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => {
          if (!loopTrack && activeTrackIdx < tracks.length - 1) {
            playTrackAt(activeTrackIdx + 1);
          } else if (!loopTrack) {
            setIsPlaying(false);
          }
        }}
      />

      {/* Keep Embed Mounted while minimized */}
      <div
        className={`${
          isOpen
            ? 'fixed left-4 top-14 z-50 w-[330px] max-w-[calc(100vw-2rem)] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden'
            : 'hidden'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Disc3 className={`w-4 h-4 text-[var(--ink-warm)] ${isPlaying ? 'animate-spin' : ''}`} />
            <span className="font-editorial text-sm font-medium text-[var(--text-primary)]">
              Writing Music Deck
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            title="Minimize (keeps playing)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1.5 bg-[var(--bg-canvas)] border-b border-[var(--border-hairline)] text-[11px]">
          <button
            onClick={() => setTab('playlist')}
            className={`py-1.5 rounded-md font-medium flex items-center justify-center gap-1 transition-colors ${
              tab === 'playlist'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ListMusic className="w-3 h-3" />
            <span>My Audio</span>
          </button>
          <button
            onClick={() => setTab('embed')}
            className={`py-1.5 rounded-md font-medium flex items-center justify-center gap-1 transition-colors ${
              tab === 'embed'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Link2 className="w-3 h-3" />
            <span>Spotify / YT</span>
          </button>
          <button
            onClick={() => setTab('ambient')}
            className={`py-1.5 rounded-md font-medium flex items-center justify-center gap-1 transition-colors ${
              tab === 'ambient'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Volume2 className="w-3 h-3" />
            <span>Ambient</span>
          </button>
        </div>

        <div className="p-3.5 space-y-3 text-xs">
          {/* TAB 1: LOCAL AUDIO / DIRECT STREAM */}
          {tab === 'playlist' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium cursor-pointer hover:opacity-90">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Audio Files</span>
                  <input
                    type="file"
                    accept="audio/*"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <form onSubmit={handleAddAudioUrl} className="flex gap-1.5">
                <input
                  type="url"
                  value={audioUrlInput}
                  onChange={(e) => setAudioUrlInput(e.target.value)}
                  placeholder="Or paste direct .mp3 / stream URL..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!audioUrlInput.trim()}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>

              {activeTrack ? (
                <div className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-[var(--text-primary)] truncate">
                      {activeTrack.title}
                    </p>
                    <button
                      onClick={() => setLoopTrack((v) => !v)}
                      title="Loop track"
                      className={`p-1 rounded ${
                        loopTrack ? 'text-[var(--ink-warm)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Scrubber */}
                  <div className="space-y-1">
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={currentTime}
                      onChange={(e) => {
                        const t = Number(e.target.value);
                        if (audioRef.current) audioRef.current.currentTime = t;
                        setCurrentTime(t);
                      }}
                      className="w-full accent-[var(--ink-warm)] cursor-pointer h-1"
                    />
                    <div className="flex justify-between font-mono-nums text-[10px] text-[var(--text-muted)]">
                      <span>{formatSec(currentTime)}</span>
                      <span>{formatSec(duration)}</span>
                    </div>
                  </div>

                  {/* Transport & Volume */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => playTrackAt(Math.max(0, activeTrackIdx - 1))}
                        disabled={activeTrackIdx === 0}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <SkipBack className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={togglePlayPause}
                        className="w-8 h-8 rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] flex items-center justify-center hover:opacity-90"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                      </button>
                      <button
                        onClick={() => playTrackAt(Math.min(tracks.length - 1, activeTrackIdx + 1))}
                        disabled={activeTrackIdx >= tracks.length - 1}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 w-24">
                      <Volume2 className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        className="w-full accent-[var(--ink-warm)] h-1 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)] text-center py-3">
                  Upload MP3, WAV, M4A, or OGG tracks from your device to build your writing playlist.
                </p>
              )}

              {tracks.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {tracks.map((t, i) => (
                    <div
                      key={t.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer ${
                        i === activeTrackIdx
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
                      }`}
                      onClick={() => playTrackAt(i)}
                    >
                      <span className="truncate text-[11px]">{t.title}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveTrack(i);
                        }}
                        className="text-[var(--text-muted)] hover:text-red-400 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: EXTERNAL PLAYER EMBED (SPOTIFY / YOUTUBE / SOUNDCLOUD / APPLE MUSIC) */}
          {tab === 'embed' && (
            <div className="space-y-3">
              <form onSubmit={handleLoadEmbed} className="space-y-2">
                <label className="text-[11px] text-[var(--text-muted)] block">
                  Paste Spotify, YouTube / YT Music, SoundCloud, or Apple Music link
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    value={embedInput}
                    onChange={(e) => setEmbedInput(e.target.value)}
                    placeholder="https://open.spotify.com/playlist/..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium text-[11px]"
                  >
                    Load
                  </button>
                </div>
                {embedError && <p className="text-[11px] text-amber-400">{embedError}</p>}
              </form>

              {activeEmbed ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span>{activeEmbed.provider} Mini Player</span>
                    <button
                      onClick={() => {
                        setActiveEmbed(null);
                        localStorage.removeItem('october_music_embed_v1');
                      }}
                      className="text-[var(--text-muted)] hover:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                  <iframe
                    src={activeEmbed.embedUrl}
                    title={`${activeEmbed.provider} music player`}
                    width="100%"
                    height={activeEmbed.provider === 'YouTube' ? '168' : '152'}
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    className="rounded-lg border border-[var(--border-hairline)] bg-black"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)] py-3 text-center">
                  Load your own playlist or lo-fi stream—minimize this panel anytime and it keeps playing while you write.
                </p>
              )}
            </div>
          )}

          {/* TAB 3: OFFLINE AMBIENT SOUNDSCAPES */}
          {tab === 'ambient' && (
            <div className="space-y-1.5">
              {(
                [
                  { id: 'off', label: 'Silent', desc: 'No background audio' },
                  { id: 'rain', label: 'Rain on Glass', desc: 'Soft offline rainfall texture' },
                  { id: 'hearth', label: 'Warm Hearth', desc: 'Low crackle & room warmth' },
                  { id: 'library', label: 'Midnight Study', desc: 'Quiet atmospheric drone' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => handleSoundscape(opt.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                    soundscape === opt.id
                      ? 'border-[var(--ink-warm)]/60 bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <p className="font-medium text-xs">{opt.label}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">{opt.desc}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
