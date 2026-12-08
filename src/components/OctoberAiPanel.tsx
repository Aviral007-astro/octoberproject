import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Compass,
  Download,
  HelpCircle,
  ImagePlus,
  LayoutGrid,
  ListChecks,
  Loader2,
  Pin,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AppTab, MoodboardItem, StoryCard, WritingDocument } from '../types';
import { compressDataUrlForCloud } from './CardsView';

type AiPanelMode = 'structure' | 'find' | 'ask' | 'art';

interface ThinkStep {
  heading: string;
  prompt: string;
}

interface WorkspaceMatch {
  kind: string;
  id: string;
  title: string;
  reason: string;
}

interface ThinkResponse {
  ok: boolean;
  reply: string;
  refusedProse: boolean;
  structureSteps: ThinkStep[];
  guidingQuestions: string[];
  workspaceMatches: WorkspaceMatch[];
  suggestedImagePrompt?: string;
}

interface OctoberAiPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: AppTab;
  activeDocTitle?: string;
  documents: WritingDocument[];
  cards: StoryCard[];
  moodboardItems: MoodboardItem[];
  onNavigateMatch: (kind: string, id: string) => void;
  onPinGeneratedArt: (title: string, imageDataUrl: string, prompt: string) => void;
}

const STARTER_PROMPTS: Record<'structure' | 'find' | 'ask', string[]> = {
  structure: [
    'Help me organize Act II turning points without writing any prose.',
    'List 4 structural beats to bridge my opening scene and midpoint.',
    'What tension questions should I resolve before finishing this draft?',
  ],
  find: [
    'Where did I mention the harbour radio, cassette, or tide key?',
    'Find all notes and cards related to Elias or Beacon Point.',
    'Which moodboard pins or cards fit a quiet night letter?',
  ],
  ask: [
    'What makes an epistolary dual-timeline mystery feel cohesive?',
    'How can sensory cues carry emotion instead of exposition?',
    'Ask me 5 questions to sharpen my antagonist’s hidden motive.',
  ],
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export const OctoberAiPanel: React.FC<OctoberAiPanelProps> = ({
  isOpen,
  onClose,
  activeTab,
  activeDocTitle,
  documents,
  cards,
  moodboardItems,
  onNavigateMatch,
  onPinGeneratedArt,
}) => {
  const [mode, setMode] = useState<AiPanelMode>('structure');
  const [prompt, setPrompt] = useState('');
  const [thinking, setThinking] = useState(false);
  const [thinkError, setThinkError] = useState('');
  const [result, setResult] = useState<ThinkResponse | null>(null);

  // Visual Art tab state
  const [artTarget, setArtTarget] = useState<'story-card' | 'book-cover' | 'moodboard'>('story-card');
  const [artStyle, setArtStyle] = useState('woodcut-tarot');
  const [artPrompt, setArtPrompt] = useState('');
  const [artLoading, setArtLoading] = useState(false);
  const [artError, setArtError] = useState('');
  const [generatedArtUrl, setGeneratedArtUrl] = useState('');
  const [pinnedNotice, setPinnedNotice] = useState(false);

  const workspaceIndex = useMemo(() => {
    const docItems = documents.slice(0, 30).map((d) => ({
      kind: 'doc',
      id: d.id,
      title: d.title,
      subtitle: `${d.mood} · ${d.wordCount}w`,
      snippet: `${d.synopsis} ${d.marginNotes || ''} ${stripHtml(d.contentHtml).slice(0, 160)}`.slice(
        0,
        220
      ),
    }));
    const cardItems = cards.slice(0, 30).map((c) => ({
      kind: 'card',
      id: c.id,
      title: c.title,
      subtitle: `${c.cardType} · ${c.subtitle}`,
      snippet: `${c.notes} ${(c.traits || []).join(', ')} ${c.backNotes || ''}`.slice(0, 220),
    }));
    const boardItems = moodboardItems.slice(0, 20).map((m) => ({
      kind: 'moodboard',
      id: m.id,
      title: m.title,
      subtitle: m.itemType,
      snippet: m.content.slice(0, 200),
    }));
    return [...docItems, ...cardItems, ...boardItems].slice(0, 80);
  }, [cards, documents, moodboardItems]);

  const handleRunThink = async (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const query = (overridePrompt ?? prompt).trim();
    if (!query || mode === 'art') return;
    if (overridePrompt) setPrompt(overridePrompt);

    setThinking(true);
    setThinkError('');
    try {
      const res = await fetch('/api/october-ai/think', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: query,
          mode,
          workspaceIndex,
          activeContext: {
            activeTab,
            activeDocTitle: activeDocTitle || '',
          },
        }),
      });
      const data = (await res.json()) as ThinkResponse & { error?: string };
      if (!res.ok || !data.ok) {
        setThinkError(data.error || 'Could not reach October AI right now.');
        return;
      }
      setResult(data);
    } catch {
      setThinkError('Network error while connecting to October AI.');
    } finally {
      setThinking(false);
    }
  };

  const handleGenerateArt = async (e: React.FormEvent) => {
    e.preventDefault();
    const desc = artPrompt.trim();
    if (!desc) return;
    setArtLoading(true);
    setArtError('');
    setPinnedNotice(false);
    try {
      const res = await fetch('/api/october-ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: desc,
          target: artTarget,
          styleHint: artStyle,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        imageDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.imageDataUrl) {
        setArtError(data.error || 'Could not generate artwork.');
        return;
      }
      const compressed = await compressDataUrlForCloud(data.imageDataUrl, 820);
      setGeneratedArtUrl(compressed);
    } catch {
      setArtError('Network error calling October AI Image Studio.');
    } finally {
      setArtLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ x: 460, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 460, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 34 }}
          data-protected-shell="true"
          aria-label="October AI Companion"
          className="fixed inset-y-0 right-0 z-[70] w-full max-w-[450px] border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[var(--ink-warm)]/15 border border-[var(--ink-warm)]/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[var(--ink-warm)]" />
              </span>
              <div className="min-w-0">
                <h2 className="font-editorial text-lg font-medium leading-tight truncate">
                  October AI
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Thinking, Navigation & Art · Personal Credits
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close October AI"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Anti-Ghostwriting Pledge */}
          <div className="px-5 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 flex items-start gap-2 text-[11px] text-[var(--text-secondary)] shrink-0">
            <ShieldCheck className="w-4 h-4 text-[var(--ink-warm)] shrink-0 mt-0.5" />
            <p className="leading-snug">
              <strong>Writer-First Rule:</strong> October AI never writes story prose or dialogue for you. It structures ideas, finds notes in your workspace, answers craft questions, and paints visual references on your own Gemini credits.
            </p>
          </div>

          {/* Mode Selector */}
          <div className="px-5 pt-3 pb-2 border-b border-[var(--border-hairline)] grid grid-cols-4 gap-1 shrink-0">
            {(
              [
                { id: 'structure', label: 'Structure', icon: ListChecks },
                { id: 'find', label: 'Find', icon: Search },
                { id: 'ask', label: 'Ask', icon: HelpCircle },
                { id: 'art', label: 'Visual Art', icon: ImagePlus },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`py-2 px-1.5 rounded-lg text-[11px] font-medium flex flex-col items-center gap-1 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--ink-warm)]' : ''}`} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Main Scrollable Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {mode !== 'art' ? (
              <>
                <form onSubmit={(e) => void handleRunThink(e)} className="space-y-2.5">
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={
                      mode === 'structure'
                        ? 'Dump messy ideas or ask for structural beats (never prose)...'
                        : mode === 'find'
                        ? 'Ask where a character, quote, lore card, or pin lives in your workspace...'
                        : 'Ask craft, pacing, worldbuilding, or continuity questions...'
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono-nums text-[var(--text-muted)]">
                      Indexed: {workspaceIndex.length} workspace items
                    </span>
                    <button
                      type="submit"
                      disabled={thinking || !prompt.trim()}
                      className="px-4 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {thinking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Compass className="w-3.5 h-3.5" />
                      )}
                      {thinking ? 'Thinking...' : 'Think Together'}
                    </button>
                  </div>
                </form>

                {/* Starter Prompts */}
                {!result && !thinking && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-mono-nums uppercase text-[var(--text-muted)]">
                      Try asking
                    </p>
                    <div className="space-y-1.5">
                      {STARTER_PROMPTS[mode].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => void handleRunThink(undefined, s)}
                          className="w-full text-left px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--ink-warm)]/60 transition-colors"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {thinkError && (
                  <div className="p-3.5 rounded-xl border border-amber-400/35 bg-amber-500/10 text-xs text-amber-200 leading-relaxed">
                    {thinkError}
                  </div>
                )}

                {result && (
                  <div className="space-y-4 pt-1">
                    {result.refusedProse && (
                      <div className="p-3 rounded-lg border border-[var(--ink-warm)]/40 bg-[var(--ink-warm)]/10 text-[11.5px] text-[var(--ink-warm)]">
                        Prose stayed in your hands — here is structural scaffolding and guiding questions instead.
                      </div>
                    )}

                    {result.reply && (
                      <p className="text-xs text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                        {result.reply}
                      </p>
                    )}

                    {result.structureSteps.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[10.5px] font-mono-nums uppercase tracking-wider text-[var(--text-muted)]">
                          Thinking Structure
                        </p>
                        <div className="space-y-2">
                          {result.structureSteps.map((st, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-1"
                            >
                              <p className="text-xs font-semibold text-[var(--text-primary)]">
                                {idx + 1}. {st.heading}
                              </p>
                              <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">
                                {st.prompt}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.guidingQuestions.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[10.5px] font-mono-nums uppercase tracking-wider text-[var(--text-muted)]">
                          Questions to Explore
                        </p>
                        <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc pl-4">
                          {result.guidingQuestions.map((q, idx) => (
                            <li key={idx} className="leading-snug">
                              {q}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {result.workspaceMatches.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[10.5px] font-mono-nums uppercase tracking-wider text-[var(--text-muted)]">
                          Where to Find It in October
                        </p>
                        <div className="space-y-1.5">
                          {result.workspaceMatches.map((m) => (
                            <button
                              key={`${m.kind}-${m.id}`}
                              type="button"
                              onClick={() => onNavigateMatch(m.kind, m.id)}
                              className="w-full text-left p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:border-[var(--ink-warm)] flex items-center justify-between gap-2 transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                                  <span className="font-mono-nums text-[10px] uppercase text-[var(--ink-warm)] mr-1.5">
                                    {m.kind}
                                  </span>
                                  {m.title}
                                </p>
                                <p className="text-[11px] text-[var(--text-muted)] truncate">
                                  {m.reason}
                                </p>
                              </div>
                              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.suggestedImagePrompt && (
                      <button
                        type="button"
                        onClick={() => {
                          setArtPrompt(result.suggestedImagePrompt || '');
                          setMode('art');
                        }}
                        className="w-full py-2 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--ink-warm)] hover:border-[var(--ink-warm)] flex items-center justify-center gap-1.5"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        Paint Suggested Visual in Art Tab
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              /* Visual Art Generator Tab */
              <form onSubmit={(e) => void handleGenerateArt(e)} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Target Format
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'story-card', label: 'Story Card (3:4)' },
                        { id: 'book-cover', label: 'Book Cover (3:4)' },
                        { id: 'moodboard', label: 'Moodboard (4:3)' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setArtTarget(t.id)}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors ${
                          artTarget === t.id
                            ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Aesthetic Style
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'woodcut-tarot', label: 'Woodcut Tarot' },
                      { id: 'celestial-portrait', label: 'Celestial Folio' },
                      { id: 'minimal-editorial', label: 'Minimal Print' },
                      { id: 'torn-noir', label: 'Noir Collage' },
                      { id: 'natural', label: 'Literary Press' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setArtStyle(s.id)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
                          artStyle === s.id
                            ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={artPrompt}
                  onChange={(e) => setArtPrompt(e.target.value)}
                  placeholder="Describe the character portrait, scene atmosphere, or cover art..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent-primary)]"
                />

                <button
                  type="submit"
                  disabled={artLoading || !artPrompt.trim()}
                  className="w-full py-2.5 rounded-lg bg-[var(--ink-warm)] text-[#141416] text-xs font-semibold hover:opacity-90 disabled:opacity-45 flex items-center justify-center gap-2"
                >
                  {artLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {artLoading ? 'Painting Artwork...' : 'Generate Artwork (Your Credits)'}
                </button>

                {artError && (
                  <div className="p-3 rounded-xl border border-amber-400/35 bg-amber-500/10 text-xs text-amber-200 leading-relaxed">
                    {artError}
                  </div>
                )}

                {generatedArtUrl && (
                  <div className="space-y-3 pt-1">
                    <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-canvas)]">
                      <img
                        src={generatedArtUrl}
                        alt={artPrompt || 'Generated art'}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-[320px] object-contain mx-auto"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onPinGeneratedArt(
                            artPrompt.slice(0, 42) || 'October AI Visual',
                            generatedArtUrl,
                            artPrompt
                          );
                          setPinnedNotice(true);
                        }}
                        className="flex-1 py-2 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium flex items-center justify-center gap-1.5"
                      >
                        <Pin className="w-3.5 h-3.5" />
                        {pinnedNotice ? 'Pinned to Moodboard!' : 'Pin to Moodboard'}
                      </button>

                      <a
                        href={generatedArtUrl}
                        download="october-ai-art.webp"
                        className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Save
                      </a>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                      <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                      Tip: You can also generate art directly inside Story Cards & Book Cover Studio.
                    </p>
                  </div>
                )}
              </form>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
