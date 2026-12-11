import React, { useState } from 'react';
import { ArrowRight, Flame, Plus, Target, Upload } from 'lucide-react';
import { WritingDocument } from '../types';
import { IslandWritingProgress } from '../utils/islandBridge';

interface DeskContinueCardProps {
  mostRecentDoc: WritingDocument | null;
  progress: IslandWritingProgress;
  onResumeDocument: (docId: string) => void;
  onStartNewPage: () => void;
  onImportFiles?: (files: FileList) => void;
  onUpdateDailyGoal?: (nextGoal: number) => void;
  onOpenIsland?: () => void;
}

function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const DeskContinueCard: React.FC<DeskContinueCardProps> = ({
  mostRecentDoc,
  progress,
  onResumeDocument,
  onStartNewPage,
  onImportFiles,
  onUpdateDailyGoal,
  onOpenIsland,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(progress.dailyWordGoal));

  const lastChapterTitle =
    mostRecentDoc?.sections && mostRecentDoc.sections.length > 0
      ? mostRecentDoc.sections[mostRecentDoc.sections.length - 1].title
      : null;

  const commitGoal = () => {
    const parsed = parseInt(goalDraft, 10);
    if (Number.isFinite(parsed) && parsed >= 100 && parsed <= 20000) {
      onUpdateDailyGoal?.(parsed);
    } else {
      setGoalDraft(String(progress.dailyWordGoal));
    }
    setEditingGoal(false);
  };

  return (
    <section
      aria-label="Continue Writing"
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 md:p-7 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Left: Focal Manuscript Resume */}
        <div className="space-y-2.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[var(--text-muted)]">
            <span className="text-[var(--accent-primary)]">Continue Writing</span>
            {mostRecentDoc && (
              <>
                <span aria-hidden="true">·</span>
                <span>Edited {formatRelativeTime(mostRecentDoc.updatedAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">{mostRecentDoc.wordCount.toLocaleString()} words</span>
              </>
            )}
          </div>

          <h1 className="font-editorial text-2xl md:text-[32px] font-medium tracking-tight text-[var(--text-primary)] leading-[1.16] truncate">
            {mostRecentDoc ? mostRecentDoc.title : 'Begin a quiet new manuscript'}
          </h1>

          <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl">
            {mostRecentDoc
              ? lastChapterTitle
                ? `Last chapter: ${lastChapterTitle}`
                : mostRecentDoc.synopsis || 'Pick up right where your last sentence left off.'
              : 'Draft privately in Newsreader prose, keep your Story Bible beside you, and publish to the Commons whenever the words feel ready.'}
          </p>
        </div>

        {/* Right: Primary CTA + Quiet Secondary Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {mostRecentDoc ? (
            <button
              type="button"
              onClick={() => onResumeDocument(mostRecentDoc.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-92 transition-opacity whitespace-nowrap"
            >
              <span>Resume Writing</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={onStartNewPage}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              mostRecentDoc
                ? 'border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                : 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-92'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>New Page</span>
          </button>

          {onImportFiles && (
            <label
              title="Import Word (.docx), Markdown (.md), HTML, or TXT"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/50 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>Import</span>
              <input
                type="file"
                multiple
                accept=".docx,.md,.markdown,.txt,.html,.htm"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onImportFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* Daily Word Goal Progress Strip (zero-pill typography, synced to Island Lantern) */}
      <div className="pt-4 border-t border-[var(--border-hairline)]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <Target className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="font-medium text-[var(--text-primary)]">Daily Word Goal</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">
                {progress.todayWords.toLocaleString()} / {progress.dailyWordGoal.toLocaleString()} words
              </span>
              {onUpdateDailyGoal && !editingGoal && (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(progress.dailyWordGoal));
                    setEditingGoal(true);
                  }}
                  className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] underline underline-offset-2 ml-1"
                >
                  Edit goal
                </button>
              )}
              {editingGoal && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitGoal();
                  }}
                  className="inline-flex items-center gap-1 ml-1"
                >
                  <input
                    type="number"
                    min={100}
                    max={20000}
                    step={50}
                    aria-label="Daily word goal"
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    onBlur={commitGoal}
                    autoFocus
                    className="w-20 px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono-nums text-xs"
                  />
                </form>
              )}
            </div>

            <div className="flex items-center gap-2.5 text-[var(--text-muted)]">
              <span>
                {progress.streakDays > 0
                  ? `${progress.streakDays}-day streak`
                  : 'Start today’s streak'}
              </span>
              <span aria-hidden="true">·</span>
              {progress.goalMet ? (
                <button
                  type="button"
                  onClick={onOpenIsland}
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent-saved)] hover:underline"
                >
                  <Flame className="w-3.5 h-3.5 text-[var(--accent-highlight)]" />
                  <span>Island Lantern lit</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenIsland}
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  Hit goal to light your Island Lantern →
                </button>
              )}
            </div>
          </div>

          <div
            className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden"
            role="progressbar"
            aria-valuenow={progress.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Daily writing goal progress"
          >
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${progress.progressPercent}%`,
                backgroundColor: progress.goalMet
                  ? 'var(--accent-saved)'
                  : 'var(--accent-primary)',
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
