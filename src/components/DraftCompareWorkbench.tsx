import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  Check,
  CopyPlus,
  GitBranch,
  History,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
} from 'lucide-react';
import {
  CutParagraphItem,
  DocumentDraft,
  DocumentVersion,
} from '../types';
import { diffParagraphs, escapeHtml } from '../utils/manuscriptUtils';

interface DraftCompareWorkbenchProps {
  sectionTitle: string;
  currentHtml: string;
  drafts: DocumentDraft[];
  versions: DocumentVersion[];
  cuttings: CutParagraphItem[];
  onCreateAlternateDraft: (title: string) => void;
  onSelectDraftForEdit: (draftId: string | null) => void;
  onSaveCheckpoint: (label: string) => void;
  onRestoreWholeHtml: (html: string, label: string) => void;
  onMergeParagraphIntoCurrent: (paragraphText: string) => void;
  onSaveCutting: (text: string, reason: string) => void;
  onDeleteCutting: (id: string) => void;
}

type WorkbenchTab = 'compare' | 'alternates' | 'cuttings';

export const DraftCompareWorkbench: React.FC<DraftCompareWorkbenchProps> = ({
  sectionTitle,
  currentHtml,
  drafts,
  versions,
  cuttings,
  onCreateAlternateDraft,
  onSelectDraftForEdit,
  onSaveCheckpoint,
  onRestoreWholeHtml,
  onMergeParagraphIntoCurrent,
  onSaveCutting,
  onDeleteCutting,
}) => {
  const [tab, setTab] = useState<WorkbenchTab>('compare');
  const [newAltTitle, setNewAltTitle] = useState('');
  const [checkpointLabel, setCheckpointLabel] = useState('');
  const [cutText, setCutText] = useState('');
  const [cutReason, setCutReason] = useState('');
  const [mergedIds, setMergedIds] = useState<Record<string, boolean>>({});

  // Build unified list of comparable sources (Alternate Drafts + Saved Checkpoints)
  const sources = useMemo(() => {
    const items: { id: string; kind: 'draft' | 'checkpoint'; title: string; html: string; words: number; createdAt: number }[] = [];
    drafts.forEach((d) => {
      items.push({
        id: `draft:${d.id}`,
        kind: 'draft',
        title: `Alternate: ${d.title}`,
        html: d.contentHtml,
        words: d.wordCount,
        createdAt: d.updatedAt,
      });
    });
    versions.forEach((v) => {
      items.push({
        id: `ver:${v.id}`,
        kind: 'checkpoint',
        title: `Saved Snapshot: ${v.label}`,
        html: v.contentHtml,
        words: v.wordCount,
        createdAt: v.createdAt,
      });
    });
    return items.sort((a, b) => b.createdAt - a.createdAt);
  }, [drafts, versions]);

  const [selectedSourceId, setSelectedSourceId] = useState<string>(sources[0]?.id || '');
  const activeSource = useMemo(
    () => sources.find((s) => s.id === selectedSourceId) || sources[0] || null,
    [selectedSourceId, sources]
  );

  const diffBlocks = useMemo(() => {
    if (!activeSource) return [];
    return diffParagraphs(activeSource.html, currentHtml);
  }, [activeSource, currentHtml]);

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let changed = 0;
    diffBlocks.forEach((b) => {
      if (b.status === 'added') added += 1;
      else if (b.status === 'removed') removed += 1;
      else if (b.status === 'changed') changed += 1;
    });
    return { added, removed, changed };
  }, [diffBlocks]);

  const handleCherryPick = (blockId: string, text: string) => {
    onMergeParagraphIntoCurrent(text);
    setMergedIds((prev) => ({ ...prev, [blockId]: true }));
  };

  return (
    <div className="h-full flex flex-col bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-editorial text-base font-medium truncate">
              Draft History & Creative Journey
            </h3>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              Experiment freely on {sectionTitle}. Compare versions and keep every abandoned line.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)]/70">
          {(
            [
              { id: 'compare', label: 'Compare & Merge', icon: ArrowLeftRight },
              { id: 'alternates', label: `Alternate Drafts (${drafts.length})`, icon: GitBranch },
              { id: 'cuttings', label: `Cuttings (${cuttings.length})`, icon: Scissors },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* TAB 1: HUMAN-FRIENDLY SIDE-BY-SIDE COMPARE & CHERRY-PICK MERGE */}
        {tab === 'compare' && (
          <>
            {/* Quick Checkpoint Saver */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const lbl =
                  checkpointLabel.trim() ||
                  `Milestone · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                onSaveCheckpoint(lbl);
                setCheckpointLabel('');
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={checkpointLabel}
                onChange={(e) => setCheckpointLabel(e.target.value)}
                placeholder="Save a milestone before rewriting (e.g. Before darker ending)..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none focus:border-[var(--ink-warm)]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium whitespace-nowrap hover:opacity-90"
              >
                Save Snapshot
              </button>
            </form>

            {sources.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-[var(--border-hairline)] rounded-lg px-4">
                <History className="w-6 h-6 mx-auto text-[var(--text-muted)]" />
                <p className="text-xs font-medium">No saved snapshots or alternate drafts yet</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Save a snapshot above or create an Alternate Ending to compare versions paragraph by paragraph.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={activeSource?.id || ''}
                    onChange={(e) => setSelectedSourceId(e.target.value)}
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                  >
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.words}w)
                      </option>
                    ))}
                  </select>
                  {activeSource && (
                    <button
                      type="button"
                      onClick={() => onRestoreWholeHtml(activeSource.html, activeSource.title)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restore Full Version
                    </button>
                  )}
                </div>

                {/* Plain-language summary */}
                <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                  <span>{stats.added} new paragraphs</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.changed} rewritten</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.removed} removed since selected version</span>
                </div>

                {/* Paragraph-by-paragraph visual comparison */}
                <div className="space-y-2.5">
                  {diffBlocks.map((block) => {
                    const alreadyMerged = mergedIds[block.id];
                    if (block.status === 'same') {
                      return (
                        <div
                          key={block.id}
                          className="px-3 py-2 rounded-lg border border-[var(--border-hairline)]/50 text-xs text-[var(--text-muted)] leading-relaxed"
                        >
                          {block.rightText}
                        </div>
                      );
                    }
                    if (block.status === 'removed') {
                      return (
                        <div
                          key={block.id}
                          className="p-3 rounded-lg border border-amber-500/35 bg-amber-500/8 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-medium text-amber-400">
                              Earlier paragraph (not in current draft)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCherryPick(block.id, block.leftText)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/40 text-amber-300 hover:bg-amber-500/15 text-[11px] font-medium whitespace-nowrap"
                            >
                              {alreadyMerged ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  Brought Back
                                </>
                              ) : (
                                <>
                                  <CopyPlus className="w-3 h-3" />
                                  Bring Back Paragraph
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                            {block.leftText}
                          </p>
                        </div>
                      );
                    }
                    if (block.status === 'added') {
                      return (
                        <div
                          key={block.id}
                          className="p-3 rounded-lg border border-emerald-500/35 bg-emerald-500/8 space-y-1.5"
                        >
                          <span className="text-[11px] font-medium text-emerald-400">
                            Added in your current draft
                          </span>
                          <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                            {block.rightText}
                          </p>
                        </div>
                      );
                    }
                    // Changed paragraph (side-by-side / stacked choice)
                    return (
                      <div
                        key={block.id}
                        className="p-3 rounded-lg border border-[var(--ink-warm)]/35 bg-[var(--bg-elevated)]/40 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-medium text-[var(--ink-warm)]">
                            Rewritten paragraph
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCherryPick(block.id, block.leftText)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] whitespace-nowrap"
                          >
                            {alreadyMerged ? (
                              <>
                                <Check className="w-3 h-3" />
                                Merged Older Take
                              </>
                            ) : (
                              <>
                                <CopyPlus className="w-3 h-3" />
                                Insert Earlier Take
                              </>
                            )}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-2 text-xs">
                          <div className="p-2.5 rounded bg-black/15 border border-[var(--border-hairline)]/60">
                            <p className="text-[10px] text-[var(--text-muted)] mb-1">
                              From selected version
                            </p>
                            <p className="leading-relaxed text-[var(--text-secondary)]">
                              {block.leftText}
                            </p>
                          </div>
                          <div className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                            <p className="text-[10px] text-[var(--text-muted)] mb-1">
                              In current manuscript
                            </p>
                            <p className="leading-relaxed text-[var(--text-primary)]">
                              {block.rightText}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* TAB 2: INFINITE ALTERNATE DRAFTS / ENDINGS */}
        {tab === 'alternates' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name = newAltTitle.trim() || `Alternate Ending #${drafts.length + 1}`;
                onCreateAlternateDraft(name);
                setNewAltTitle('');
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newAltTitle}
                onChange={(e) => setNewAltTitle(e.target.value)}
                placeholder="Name a new creative branch (e.g., Darker Ending, Clara POV)..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none focus:border-[var(--ink-warm)]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Branch Draft
              </button>
            </form>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onSelectDraftForEdit(null)}
                className="w-full p-3 rounded-lg border border-[var(--border-hairline)] hover:border-[var(--ink-warm)] text-left transition-colors"
              >
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Main Manuscript
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Return to editing the primary manuscript line.
                </p>
              </button>

              {drafts.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{d.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {d.wordCount} words · {new Date(d.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectDraftForEdit(d.id)}
                        className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] text-xs font-medium hover:opacity-90 whitespace-nowrap"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSourceId(`draft:${d.id}`);
                          setTab('compare');
                        }}
                        className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                      >
                        Compare
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: CUTTINGS ARCHIVE (ABANDONED PARAGRAPHS & FRAGMENTS) */}
        {tab === 'cuttings' && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Save cut sentences, abandoned openings, and stray paragraphs here instead of deleting them forever.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cutText.trim()) return;
                onSaveCutting(cutText.trim(), cutReason.trim());
                setCutText('');
                setCutReason('');
              }}
              className="space-y-2 p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60"
            >
              <textarea
                rows={3}
                value={cutText}
                onChange={(e) => setCutText(e.target.value)}
                placeholder="Paste a cut paragraph or alternate line you want to preserve..."
                className="w-full bg-transparent text-xs leading-relaxed resize-none focus:outline-none"
              />
              <div className="flex items-center gap-2 pt-1 border-t border-[var(--border-hairline)]">
                <input
                  type="text"
                  value={cutReason}
                  onChange={(e) => setCutReason(e.target.value)}
                  placeholder="Why was it cut? (optional note)"
                  className="flex-1 bg-transparent text-[11px] text-[var(--text-secondary)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-md bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium whitespace-nowrap"
                >
                  Preserve Cutting
                </button>
              </div>
            </form>

            {cuttings.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                <Archive className="w-5 h-5 mx-auto mb-1.5 opacity-60" />
                No saved cuttings yet. Highlight any paragraph in the editor to send it here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {cuttings.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/40 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className="truncate">
                        {item.sectionTitle || 'Manuscript Cutting'} ·{' '}
                        {new Date(item.savedAt).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteCutting(item.id)}
                        aria-label="Delete cutting"
                        className="p-1 rounded hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      {item.text}
                    </p>
                    {item.reason && (
                      <p className="text-[11px] italic text-[var(--text-muted)]">
                        Note: {item.reason}
                      </p>
                    )}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => onMergeParagraphIntoCurrent(item.text)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-warm)] hover:underline"
                      >
                        <CopyPlus className="w-3 h-3" />
                        Restore into current chapter
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export function appendParagraphHtml(currentHtml: string, paragraphText: string): string {
  const clean = `<p>${escapeHtml(paragraphText)}</p>`;
  return currentHtml.trim() ? `${currentHtml}\n${clean}` : clean;
}
