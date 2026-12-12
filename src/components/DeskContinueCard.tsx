import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Check, Link2, Plus } from 'lucide-react';
import { WritingDocument } from '../types';
import { IslandWritingProgress } from '../utils/islandBridge';
import { buildBookShareUrl, extractLastSentencePreview } from '../utils/editorialHelpers';
import { HardcoverBook } from './HardcoverBook';

interface DeskContinueCardProps {
  mostRecentDoc: WritingDocument | null;
  progress: IslandWritingProgress;
  onResumeDocument: (docId: string) => void;
  onOpenFlipbook?: (docId: string) => void;
  onBookLinkShared?: (docId: string) => void;
  onStartNewPage: () => void;
  onImportFiles?: (files: FileList) => void;
  onUpdateDailyGoal?: (nextGoal: number) => void;
  onOpenIsland?: () => void;
  onInviteBonfireSprint?: () => void;
}

function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/**
 * Calm, borderless editorial hero spread:
 * Tactile 2:3 book cover on the left · Fraunces title, italic last-sentence preview,
 * primary "Continue writing" button, and a whisper-thin warm daily progress rule on the right.
 */
export const DeskContinueCard: React.FC<DeskContinueCardProps> = ({
  mostRecentDoc,
  progress,
  onResumeDocument,
  onOpenFlipbook,
  onBookLinkShared,
  onStartNewPage,
  onUpdateDailyGoal,
  onOpenIsland,
  onInviteBonfireSprint,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(progress.dailyWordGoal));
  const [copiedLink, setCopiedLink] = useState(false);

  const lastSentence = useMemo(
    () => extractLastSentencePreview(mostRecentDoc, 175),
    [mostRecentDoc]
  );

  const lastChapterTitle =
    mostRecentDoc?.sections && mostRecentDoc.sections.length > 1
      ? mostRecentDoc.sections[mostRecentDoc.sections.length - 1]?.title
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

  const handleCopyShareLink = () => {
    if (!mostRecentDoc) return;
    const url = buildBookShareUrl(mostRecentDoc, window.location.origin);
    void navigator.clipboard?.writeText(url);
    onBookLinkShared?.(mostRecentDoc.id);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <section
      aria-label="Continue Writing"
      className="pt-4 pb-10 md:pt-8 md:pb-12 border-b border-[var(--border-hairline)]/60"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-8 md:gap-12">
        {/* Left: Tactile 2:3 Standing Book Cover */}
        {mostRecentDoc ? (
          <button
            type="button"
            onClick={() => onResumeDocument(mostRecentDoc.id)}
            aria-label={`Continue writing ${mostRecentDoc.title}`}
            className="group w-[138px] sm:w-[164px] shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] transition-transform duration-200 hover:-translate-y-1"
          >
            <HardcoverBook
              title={mostRecentDoc.title}
              author={mostRecentDoc.ownerName}
              coverUrl={mostRecentDoc.coverUrl}
              coverDesign={mostRecentDoc.coverDesign}
              mood={mostRecentDoc.mood}
              wordCount={mostRecentDoc.wordCount}
              size="md"
            />
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartNewPage}
            aria-label="Start your first manuscript"
            className="w-[138px] sm:w-[164px] aspect-[2/3] shrink-0 rounded-l-[2px] rounded-r-[5px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <Plus className="w-5 h-5 text-[var(--accent-primary)]" />
            <span className="font-editorial text-sm">New book</span>
          </button>
        )}

        {/* Right: Editorial Typography, Last Sentence Preview & Primary CTA */}
        <div className="flex-1 min-w-0 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] uppercase tracking-[0.11em] text-[var(--text-muted)]">
              <span className="text-[var(--accent-primary)] font-medium">On Your Desk</span>
              {mostRecentDoc && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Edited {formatRelativeTime(mostRecentDoc.updatedAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-nums normal-case tracking-normal">
                    {mostRecentDoc.wordCount.toLocaleString()} words
                  </span>
                  {lastChapterTitle && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="normal-case tracking-normal truncate max-w-[200px]">
                        {lastChapterTitle}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            <h1 className="font-editorial text-[34px] sm:text-[42px] font-medium tracking-[-0.025em] text-[var(--text-primary)] leading-[1.1] text-balance">
              {mostRecentDoc ? mostRecentDoc.title : 'Open a quiet page'}
            </h1>

            <p className="font-manuscript italic text-[17px] md:text-[18px] text-[var(--text-secondary)] leading-[1.72] max-w-[56ch]">
              {mostRecentDoc
                ? lastSentence
                  ? `“${lastSentence}”`
                  : 'Pick up right where your last sentence left off.'
                : 'A calm writing desk that turns your drafts into indie print books, connected to an autumn island where people read and write together.'}
            </p>
          </div>

          {/* One Clear Focal Primary CTA + Quiet Text Actions */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
            {mostRecentDoc ? (
              <button
                type="button"
                onClick={() => onResumeDocument(mostRecentDoc.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] text-[13.5px] font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-92 transition-opacity whitespace-nowrap"
              >
                <span>Continue writing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartNewPage}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] text-[13.5px] font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-92 transition-opacity whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Start writing</span>
              </button>
            )}

            {mostRecentDoc && onOpenFlipbook && (
              <button
                type="button"
                onClick={() => onOpenFlipbook(mostRecentDoc.id)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Read as book</span>
              </button>
            )}

            {mostRecentDoc && (
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--accent-saved)]" />
                    <span className="text-[var(--accent-saved)]">Book link copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Share link</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Whisper-Thin Warm Daily Progress Line */}
          <div className="pt-3 max-w-md space-y-2">
            <div
              className="h-[2px] w-full bg-[var(--border-hairline)]/80 overflow-hidden"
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

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-[var(--text-muted)]">
              <span className="font-mono-nums">
                {progress.todayWords.toLocaleString()} / {progress.dailyWordGoal.toLocaleString()} words today
              </span>
              {onUpdateDailyGoal && !editingGoal && (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(progress.dailyWordGoal));
                    setEditingGoal(true);
                  }}
                  className="hover:text-[var(--text-primary)] underline underline-offset-2"
                >
                  Edit
                </button>
              )}
              {editingGoal && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitGoal();
                  }}
                  className="inline-flex items-center"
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
                    className="w-20 px-1.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-mono-nums text-[11px]"
                  />
                </form>
              )}
              {progress.streakDays > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{progress.streakDays}-day streak</span>
                </>
              )}
              {onOpenIsland && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onOpenIsland}
                    className={`hover:underline underline-offset-2 ${
                      progress.goalMet
                        ? 'text-[var(--accent-saved)] font-medium'
                        : 'hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {progress.goalMet ? 'Island lantern lit' : 'Write on Island'}
                  </button>
                </>
              )}
              {onInviteBonfireSprint && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onInviteBonfireSprint}
                    className="hover:text-[var(--accent-primary)] hover:underline underline-offset-2 transition-colors"
                  >
                    Invite a friend to write (25m)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
