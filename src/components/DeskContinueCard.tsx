import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Flame,
  Link2,
  Pencil,
  Plus,
  Upload,
} from 'lucide-react';
import { WritingDocument } from '../types';
import { IslandWritingProgress } from '../utils/islandBridge';
import { buildBookShareUrl, extractLastSentencePreview } from '../utils/editorialHelpers';
import { copyTextSafely } from '../utils/sprintInvite';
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

export const DeskContinueCard: React.FC<DeskContinueCardProps> = ({
  mostRecentDoc,
  progress,
  onResumeDocument,
  onOpenFlipbook,
  onBookLinkShared,
  onStartNewPage,
  onImportFiles,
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
    void copyTextSafely(url);
    onBookLinkShared?.(mostRecentDoc.id);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <section
      aria-label="Continue Writing"
      className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] shadow-[0_2px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.24)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-7 md:gap-10">
        {mostRecentDoc && (
          <button
            type="button"
            onClick={() => onResumeDocument(mostRecentDoc.id)}
            aria-label={`Continue ${mostRecentDoc.title}`}
            className="group w-[124px] sm:w-[144px] shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] transition-transform duration-200 hover:-translate-y-0.5"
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
        )}

        <div className="flex-1 min-w-0 space-y-5">
          <div className="space-y-2.5">
            {mostRecentDoc && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                <span>Edited {formatRelativeTime(mostRecentDoc.updatedAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">
                  {mostRecentDoc.wordCount.toLocaleString()}{' '}
                  {mostRecentDoc.wordCount === 1 ? 'word' : 'words'}
                </span>
                {lastChapterTitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[220px]">{lastChapterTitle}</span>
                  </>
                )}
              </div>
            )}

            <h1 className="font-editorial text-[34px] sm:text-[42px] font-medium tracking-[-0.02em] text-[var(--text-primary)] leading-[1.12] text-balance">
              {mostRecentDoc ? mostRecentDoc.title : 'No books yet'}
            </h1>

            <p className="font-manuscript text-[17px] text-[var(--text-secondary)] leading-[1.68] max-w-[60ch]">
              {mostRecentDoc
                ? lastSentence || 'Empty draft.'
                : 'Start a new draft or import a document.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {mostRecentDoc ? (
              <button
                type="button"
                onClick={() => onResumeDocument(mostRecentDoc.id)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13.5px] font-medium bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 transition-colors whitespace-nowrap"
              >
                <span>Continue writing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onStartNewPage}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13.5px] font-medium bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>New book</span>
                </button>
                {onImportFiles && (
                  <label className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Import draft</span>
                    <input
                      type="file"
                      multiple
                      accept=".txt,.md,.markdown,.html,.htm,.json,.zip"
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
              </>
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
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--accent-saved)]" />
                    <span className="text-[var(--accent-saved)]">Link copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Share link</span>
                  </>
                )}
              </button>
            )}

            {onInviteBonfireSprint && (
              <button
                type="button"
                onClick={onInviteBonfireSprint}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>25m sprint</span>
              </button>
            )}

            {onOpenIsland && (
              <button
                type="button"
                onClick={onOpenIsland}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Write on Island</span>
              </button>
            )}
          </div>

          <div className="pt-2 max-w-sm space-y-2">
            <div
              className="h-1.5 rounded-full w-full bg-[var(--bg-elevated)] overflow-hidden"
              role="progressbar"
              aria-valuenow={progress.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Daily writing goal progress"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progress.progressPercent}%`,
                  backgroundColor: progress.goalMet
                    ? 'var(--accent-saved)'
                    : 'var(--accent-primary)',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
              {!editingGoal ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!onUpdateDailyGoal) return;
                    setGoalDraft(String(progress.dailyWordGoal));
                    setEditingGoal(true);
                  }}
                  title={onUpdateDailyGoal ? 'Click to change daily word goal' : undefined}
                  className="inline-flex items-center gap-1.5 font-mono-nums hover:text-[var(--text-primary)] transition-colors"
                >
                  <span>
                    {progress.todayWords.toLocaleString()} / {progress.dailyWordGoal.toLocaleString()} words today
                  </span>
                  {onUpdateDailyGoal && <Pencil className="w-3 h-3 opacity-60" />}
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitGoal();
                  }}
                  className="inline-flex items-center gap-1.5"
                >
                  <span className="font-mono-nums">{progress.todayWords.toLocaleString()} /</span>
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
                    className="w-20 px-1.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-mono-nums text-xs"
                  />
                  <span>words today</span>
                </form>
              )}
              {progress.streakDays > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{progress.streakDays}-day streak</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
