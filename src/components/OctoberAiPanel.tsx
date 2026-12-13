import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  FileSearch,
  HelpCircle,
  LayoutGrid,
  ListChecks,
  Loader2,
  Lock,
  MessageSquareText,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import { AppTab, MoodboardItem, StoryCard, WritingDocument } from '../types';
import { auth } from '../firebase';

type AiPanelMode = 'structure' | 'critique' | 'coach' | 'find';
type AiPersona = 'architect' | 'editor' | 'historian' | 'socratic';

interface ThinkStep {
  heading: string;
  prompt: string;
}

interface ContinuityNote {
  category: string;
  observation: string;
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
  continuityNotes: ContinuityNote[];
  guidingQuestions: string[];
  workspaceMatches: WorkspaceMatch[];
}

interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  mode: AiPanelMode;
  persona: AiPersona;
  text: string;
  response?: ThinkResponse;
}

interface AiConnectionStatus {
  checked: boolean;
  connected: boolean;
  model: string;
}

interface OctoberAiPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: AppTab;
  activeDocument?: WritingDocument | null;
  documents: WritingDocument[];
  cards: StoryCard[];
  moodboardItems: MoodboardItem[];
  onNavigateMatch: (kind: string, id: string) => void;
  onPinGeneratedArt?: (title: string, imageDataUrl: string, prompt: string) => void;
  onSendBeatsToMarginNotes?: (docId: string, notesBlock: string) => void;
  onCreateCardFromBeats?: (title: string, subtitle: string, details: string) => void;
  consentGranted?: boolean;
  onGrantConsent?: () => void;
}

const PERSONA_OPTIONS: { id: AiPersona; label: string; hint: string }[] = [
  { id: 'architect', label: 'Architect', hint: 'Structure & pacing' },
  { id: 'editor', label: 'Editor', hint: 'Craft diagnostics' },
  { id: 'historian', label: 'Historian', hint: 'Continuity & lore' },
  { id: 'socratic', label: 'Socratic', hint: 'Sharp questions' },
];

const STARTER_PROMPTS: Record<AiPanelMode, string[]> = {
  structure: [
    'Break Act II into 4 causal beats without writing any prose.',
    'What structural bridge connects my opening mystery to the midpoint twist?',
    'Help me map rising stakes across three scenes for this chapter.',
  ],
  critique: [
    'Read my current draft and flag pacing dips or unclear character motives.',
    'Where does tension flatten in this draft, and what craft choices could tighten it?',
    'Check my open document for continuity gaps against my Story Cards.',
  ],
  coach: [
    'I feel stuck mid-scene. Ask me 4 sharp questions to unlock what happens next.',
    'Help me interrogate my protagonist’s secret flaw without giving me lines.',
    'Give me 3 structural angles I haven’t considered for this confrontation.',
  ],
  find: [
    'Where did I mention the harbour radio, cassette, or tide key?',
    'Find every document, card, and pin connected to Elias or Beacon Point.',
    'Which notes or moodboard items match a quiet autumn letter?',
  ],
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export const OctoberAiPanel: React.FC<OctoberAiPanelProps> = ({
  isOpen,
  onClose,
  activeTab,
  activeDocument,
  documents,
  cards,
  moodboardItems,
  onNavigateMatch,
  onSendBeatsToMarginNotes,
  onCreateCardFromBeats,
  consentGranted = false,
  onGrantConsent,
}) => {
  const [mode, setMode] = useState<AiPanelMode>('structure');
  const [persona, setPersona] = useState<AiPersona>('architect');
  const [includeActiveDraft, setIncludeActiveDraft] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [thinking, setThinking] = useState(false);
  const [thinkError, setThinkError] = useState('');
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [sentNoteTurnId, setSentNoteTurnId] = useState<string | null>(null);
  const [createdCardTurnId, setCreatedCardTurnId] = useState<string | null>(null);

  const [status, setStatus] = useState<AiConnectionStatus>({
    checked: false,
    connected: false,
    model: 'gemini-2.5-flash',
  });

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen || !consentGranted) return;
    let cancelled = false;
    fetch('/api/october-ai/status')
      .then((r) => r.json())
      .then((data: { ok?: boolean; connected?: boolean; model?: string }) => {
        if (!cancelled && data.ok) {
          setStatus({
            checked: true,
            connected: Boolean(data.connected),
            model: data.model || 'gemini-2.5-flash',
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus((prev) => ({ ...prev, checked: true }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, consentGranted]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns.length, thinking]);

  const workspaceIndex = useMemo(() => {
    if (!includeActiveDraft) return [];
    const docItems = documents.slice(0, 20).map((d) => ({
      kind: 'doc',
      id: d.id,
      title: d.title,
      subtitle: `${d.mood} · ${d.wordCount}w`,
      snippet: `${d.synopsis} ${d.marginNotes || ''} ${stripHtml(d.contentHtml).slice(0, 140)}`.slice(
        0,
        200
      ),
    }));
    const cardItems = cards.slice(0, 20).map((c) => ({
      kind: 'card',
      id: c.id,
      title: c.title,
      subtitle: `${c.customTypeLabel || c.cardType} · ${c.subtitle}`,
      snippet: `${c.notes} ${c.backNotes || ''} ${c.traits.join(', ')}`.slice(0, 200),
    }));
    const boardItems = moodboardItems.slice(0, 15).map((m) => ({
      kind: 'moodboard',
      id: m.id,
      title: m.title,
      subtitle: m.itemType,
      snippet: m.content.slice(0, 180),
    }));
    return [...docItems, ...cardItems, ...boardItems];
  }, [documents, cards, moodboardItems, includeActiveDraft]);

  const submitThink = async (customPrompt?: string, overrideMode?: AiPanelMode) => {
    if (!consentGranted) return;
    const activeMode: AiPanelMode = overrideMode || mode;
    const text = (customPrompt ?? prompt).trim();
    if (!text || thinking) return;

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setThinkError('Please sign in with a verified October account to use the optional Writing Helper.');
      return;
    }

    const userTurn: ConversationTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      mode: activeMode,
      persona,
      text,
    };

    const historyPayload = turns.slice(-8).map((t) => ({
      role: t.role,
      text: t.role === 'user' ? t.text : t.response?.reply || t.text,
    }));

    setTurns((prev) => [...prev, userTurn]);
    if (!customPrompt) setPrompt('');
    setThinking(true);
    setThinkError('');

    try {
      const idToken = await currentUser.getIdToken();
      const activeDocPayload =
        activeDocument && includeActiveDraft
          ? {
              title: activeDocument.title,
              mood: activeDocument.mood,
              wordCount: activeDocument.wordCount,
              synopsis: activeDocument.synopsis,
              marginNotes: activeDocument.marginNotes || '',
              excerpt: stripHtml(activeDocument.contentHtml).slice(0, 5800),
            }
          : null;

      const res = await fetch('/api/october-ai/think', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt: text,
          mode: activeMode,
          persona,
          history: historyPayload,
          workspaceIndex,
          activeContext: {
            activeTab,
            activeDocTitle: includeActiveDraft ? activeDocument?.title || '' : '',
          },
          activeDocument: activeDocPayload,
        }),
      });

      const data = (await res.json()) as ThinkResponse & { error?: string };
      if (!res.ok || !data.ok) {
        setThinkError(data.error || 'Writing Helper could not respond right now.');
      } else {
        const assistantTurn: ConversationTurn = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          mode: activeMode,
          persona,
          text: data.reply,
          response: data,
        };
        setTurns((prev) => [...prev, assistantTurn]);
      }
    } catch {
      setThinkError('Unable to reach the Writing Helper service.');
    } finally {
      setThinking(false);
    }
  };

  const handleSendToMarginNotes = (turn: ConversationTurn) => {
    if (!activeDocument || !onSendBeatsToMarginNotes || !turn.response) return;
    const lines: string[] = [`[Writing Helper · ${turn.mode.toUpperCase()}]`];
    if (turn.response.structureSteps.length > 0) {
      turn.response.structureSteps.forEach((step, idx) => {
        lines.push(`${idx + 1}. ${step.heading} — ${step.prompt}`);
      });
    }
    if (turn.response.continuityNotes.length > 0) {
      turn.response.continuityNotes.forEach((note) => {
        lines.push(`• [${note.category}] ${note.observation}`);
      });
    }
    if (turn.response.guidingQuestions.length > 0) {
      lines.push('Questions to answer:');
      turn.response.guidingQuestions.forEach((q) => lines.push(`? ${q}`));
    }
    onSendBeatsToMarginNotes(activeDocument.id, lines.join('\n'));
    setSentNoteTurnId(turn.id);
    setTimeout(() => setSentNoteTurnId(null), 1800);
  };

  const handleCreateCard = (turn: ConversationTurn) => {
    if (!onCreateCardFromBeats || !turn.response) return;
    const title = turn.response.structureSteps[0]?.heading || 'Story Architecture Notes';
    const subtitle = activeDocument ? `From ${activeDocument.title}` : 'Outline Notes';
    const detailLines: string[] = [];
    if (turn.response.structureSteps.length > 0) {
      turn.response.structureSteps.forEach((s, i) => {
        detailLines.push(`${i + 1}. ${s.heading}: ${s.prompt}`);
      });
    } else if (turn.response.reply) {
      detailLines.push(turn.response.reply);
    }
    if (turn.response.guidingQuestions.length > 0) {
      detailLines.push('');
      detailLines.push('Open Questions:');
      turn.response.guidingQuestions.forEach((q) => detailLines.push(`- ${q}`));
    }
    onCreateCardFromBeats(title.slice(0, 64), subtitle, detailLines.join('\n'));
    setCreatedCardTurnId(turn.id);
    setTimeout(() => setCreatedCardTurnId(null), 1800);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          data-protected-shell="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--ink-warm)] shrink-0" />
                  <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                    Optional Writing Helper
                  </h2>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Strictly opt-in craft coaching &amp; continuity checks — zero ghostwriting, zero AI art.
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {turns.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTurns([]);
                      setThinkError('');
                    }}
                    title="Clear conversation"
                    className="px-2 py-1 rounded-lg text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    New
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Writing Helper"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!consentGranted ? (
              <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                <div className="max-w-md space-y-5 p-5 rounded-[6px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                  <div className="flex items-center gap-2 text-[var(--ink-warm)]">
                    <Lock className="w-5 h-5 shrink-0" />
                    <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                      Explicit Consent Before Sending Text
                    </h3>
                  </div>
                  <div className="space-y-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <p>
                      October is a human-first writing studio. By default, none of your manuscripts
                      are ever sent to an external AI model.
                    </p>
                    <p>
                      If you choose to use this optional helper:
                    </p>
                    <ul className="list-disc pl-4 space-y-1">
                      <li>Only prompts you type—and, only if you toggle &ldquo;Share Draft Context&rdquo; on, up to 5,800 characters of your active manuscript—are sent to Gemini to answer your question.</li>
                      <li>It will never ghostwrite prose or generate AI artwork.</li>
                      <li>You can turn off the helper or revoke consent anytime in Settings.</li>
                    </ul>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]"
                    >
                      Keep Offline Only
                    </button>
                    <button
                      type="button"
                      onClick={() => onGrantConsent?.()}
                      className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
                    >
                      I Understand &amp; Consent
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Connection & Draft Context Banner */}
                <div className="px-5 py-2.5 border-b border-[var(--border-hairline)]/80 bg-[var(--bg-canvas)]/55 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-[var(--ink-warm)] shrink-0" />
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      <strong className="text-[var(--text-primary)]">Zero Ghostwriting</strong> ·
                      {status.checked
                        ? status.connected
                          ? ' Ready'
                          : ' AI key not configured'
                        : ' Checking connection…'}
                    </div>
                  </div>

                  {activeDocument && (
                    <button
                      type="button"
                      onClick={() => setIncludeActiveDraft((v) => !v)}
                      title="Toggle whether your active draft excerpt is shared with Gemini"
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                        includeActiveDraft
                          ? 'border-[var(--ink-warm)] text-[var(--ink-warm)] bg-[var(--ink-warm)]/10'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      {includeActiveDraft ? 'Draft Context On' : 'Draft Context Off'}
                    </button>
                  )}
                </div>

                {/* Mode Switcher (4 human-first writing modes — AI art removed) */}
                <div className="px-5 pt-2.5 pb-2 border-b border-[var(--border-hairline)] flex items-center gap-1 shrink-0 overflow-x-auto">
                  {(
                    [
                      { id: 'structure', label: 'Structure', icon: ListChecks },
                      { id: 'critique', label: 'Critique', icon: FileSearch },
                      { id: 'coach', label: 'Coach', icon: HelpCircle },
                      { id: 'find', label: 'Find', icon: Search },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Persona Strip */}
                <div className="px-5 py-2 border-b border-[var(--border-hairline)]/60 flex items-center justify-between gap-2 shrink-0 bg-[var(--bg-surface)]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
                    Helper Lens
                  </span>
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {PERSONA_OPTIONS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPersona(p.id)}
                        title={p.hint}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                          persona === p.id
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Main Scroll Area */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {activeDocument && includeActiveDraft && (
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen className="w-3.5 h-3.5 text-[var(--ink-warm)] shrink-0" />
                        <span className="text-[var(--text-secondary)] truncate">
                          Sharing excerpt of{' '}
                          <strong className="text-[var(--text-primary)]">
                            {activeDocument.title}
                          </strong>
                        </span>
                      </div>
                      <span className="font-mono-nums text-[var(--text-muted)] shrink-0">
                        {activeDocument.wordCount}w · read-only
                      </span>
                    </div>
                  )}

                  {turns.length === 0 && (
                    <div className="space-y-3 py-2">
                      <div className="space-y-1">
                        <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
                          {mode === 'structure' && 'Organize scenes, arcs & beats'}
                          {mode === 'critique' && 'Developmental craft diagnostics'}
                          {mode === 'coach' && 'Break writer’s block with Socratic prompts'}
                          {mode === 'find' && 'Search across your workspace notes'}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          Draft context starts <strong>Off</strong> for privacy—turn it on above
                          only when you want feedback on your active manuscript.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Try asking
                        </span>
                        {STARTER_PROMPTS[mode].map((sample) => (
                          <button
                            key={sample}
                            type="button"
                            onClick={() => void submitThink(sample, mode)}
                            className="w-full text-left px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 hover:border-[var(--ink-warm)] hover:bg-[var(--bg-elevated)]/60 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            {sample}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-4">
                    {turns.map((turn) => (
                      <div key={turn.id} className="space-y-2.5">
                        {turn.role === 'user' ? (
                          <div className="flex justify-end">
                            <div className="max-w-[88%] rounded-[6px] rounded-tr-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] leading-relaxed">
                              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1 font-mono-nums">
                                {turn.mode} · {turn.persona}
                              </div>
                              {turn.text}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-4">
                            {turn.response?.refusedProse && (
                              <div className="rounded-lg border border-[var(--ink-warm)]/40 bg-[var(--ink-warm)]/10 px-3 py-2 text-[11px] text-[var(--text-primary)] flex items-start gap-2">
                                <ShieldCheck className="w-3.5 h-3.5 text-[var(--ink-warm)] shrink-0 mt-0.5" />
                                <span>
                                  <strong>Voice Protected:</strong> This helper does not ghostwrite
                                  prose—here are structural prompts to guide your own words instead.
                                </span>
                              </div>
                            )}

                            <p className="text-xs text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                              {turn.response?.reply || turn.text}
                            </p>

                            {turn.response && turn.response.structureSteps.length > 0 && (
                              <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]/60">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                  Structural Beats
                                </span>
                                <ol className="space-y-1.5">
                                  {turn.response.structureSteps.map((step, i) => (
                                    <li
                                      key={i}
                                      className="rounded-lg border border-[var(--border-hairline)]/80 bg-[var(--bg-surface)]/80 p-2.5"
                                    >
                                      <div className="text-xs font-medium text-[var(--text-primary)]">
                                        <span className="font-mono-nums text-[var(--ink-warm)] mr-1.5">
                                          {i + 1}.
                                        </span>
                                        {step.heading}
                                      </div>
                                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                                        {step.prompt}
                                      </p>
                                    </li>
                                  ))}
                                </ol>
                              </div>
                            )}

                            {turn.response && turn.response.continuityNotes.length > 0 && (
                              <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]/60">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                  Craft &amp; Continuity Notes
                                </span>
                                <div className="space-y-1.5">
                                  {turn.response.continuityNotes.map((note, idx) => (
                                    <div
                                      key={idx}
                                      className="rounded-lg border border-[var(--border-hairline)]/70 bg-[var(--bg-surface)]/65 px-2.5 py-2 text-[11px]"
                                    >
                                      <span className="font-semibold text-[var(--ink-warm)] uppercase tracking-wider text-[10px]">
                                        {note.category}
                                      </span>
                                      <p className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                                        {note.observation}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {turn.response && turn.response.workspaceMatches.length > 0 && (
                              <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]/60">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                  Found in Your Workspace
                                </span>
                                <div className="space-y-1.5">
                                  {turn.response.workspaceMatches.map((m, idx) => (
                                    <button
                                      key={`${m.id}-${idx}`}
                                      type="button"
                                      onClick={() => onNavigateMatch(m.kind, m.id)}
                                      className="w-full text-left p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--ink-warm)] flex items-start justify-between gap-2 transition-colors"
                                    >
                                      <div className="min-w-0">
                                        <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                                          {m.title}
                                        </div>
                                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                                          {m.reason}
                                        </div>
                                      </div>
                                      <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ink-warm)] shrink-0 mt-0.5" />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {turn.response && turn.response.guidingQuestions.length > 0 && (
                              <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]/60">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                  Questions to Explore
                                </span>
                                <div className="space-y-1">
                                  {turn.response.guidingQuestions.map((q, i) => (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => setPrompt(`Regarding "${q}": `)}
                                      className="w-full text-left px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)]/70 hover:border-[var(--ink-warm)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-start gap-2 transition-colors"
                                    >
                                      <MessageSquareText className="w-3 h-3 text-[var(--ink-warm)] shrink-0 mt-0.5" />
                                      <span>{q}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {turn.response &&
                              (turn.response.structureSteps.length > 0 ||
                                turn.response.continuityNotes.length > 0) && (
                                <div className="pt-2.5 border-t border-[var(--border-hairline)]/60 flex flex-wrap items-center gap-2">
                                  {activeDocument && onSendBeatsToMarginNotes && (
                                    <button
                                      type="button"
                                      onClick={() => handleSendToMarginNotes(turn)}
                                      className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5"
                                    >
                                      {sentNoteTurnId === turn.id ? (
                                        <>
                                          <Check className="w-3 h-3 text-[var(--ink-warm)]" />
                                          Added to Margin Notes
                                        </>
                                      ) : (
                                        <>
                                          <StickyNote className="w-3 h-3 text-[var(--ink-warm)]" />
                                          Send to Margin Notes
                                        </>
                                      )}
                                    </button>
                                  )}

                                  {onCreateCardFromBeats && (
                                    <button
                                      type="button"
                                      onClick={() => handleCreateCard(turn)}
                                      className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5"
                                    >
                                      {createdCardTurnId === turn.id ? (
                                        <>
                                          <Check className="w-3 h-3 text-[var(--ink-warm)]" />
                                          Saved Story Card
                                        </>
                                      ) : (
                                        <>
                                          <LayoutGrid className="w-3 h-3 text-[var(--ink-warm)]" />
                                          Save as Story Card
                                        </>
                                      )}
                                    </button>
                                  )}
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    ))}

                    {thinking && (
                      <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 px-4 py-3 flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ink-warm)]" />
                        <span>Thinking through your notes as {persona}…</span>
                      </div>
                    )}

                    {thinkError && (
                      <div className="rounded-[6px] border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200 leading-relaxed">
                        {thinkError}
                      </div>
                    )}

                    <div ref={threadEndRef} />
                  </div>
                </div>

                {/* Bottom Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitThink();
                  }}
                  className="p-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2 shrink-0"
                >
                  <div className="flex items-end gap-2">
                    <textarea
                      rows={2}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void submitThink();
                        }
                      }}
                      placeholder="Ask for structure, pacing diagnostics, or Socratic questions…"
                      className="flex-1 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] leading-relaxed resize-none focus:outline-none focus:border-[var(--ink-warm)]"
                    />
                    <button
                      type="submit"
                      disabled={thinking || !prompt.trim()}
                      aria-label="Send to Writing Helper"
                      className="p-2.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-45 shrink-0"
                    >
                      {thinking ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                      <Compass className="w-3 h-3" />
                      Enter to send · Shift+Enter for new line
                    </span>
                    <span className="font-mono-nums">{status.model}</span>
                  </div>
                </form>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
