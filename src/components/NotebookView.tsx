import React, { Suspense, lazy, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Copy,
  Edit3,
  Globe,
  LayoutGrid,
  List,
  MoreHorizontal,
  Palette,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BOOKCLOTH_PALETTE,
  buildClothCoverDesign,
  isLegacyAiAssetUrl,
} from '../utils/bookclothPalette';
import { AppTab, BookCoverDesign, WritingDocument, WritingMood } from '../types';
import { DeskContinueCard } from './DeskContinueCard';
import { HardcoverBook } from './HardcoverBook';
import { IslandWritingProgress, computeWritingProgress } from '../utils/islandBridge';
import { buildBookShareUrl, extractLastSentencePreview } from '../utils/editorialHelpers';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';

const BookCoverStudioModal = lazy(() =>
  import('./BookCoverStudioModal').then((m) => ({ default: m.BookCoverStudioModal }))
);

interface NotebookViewProps {
  title: string;
  documents: WritingDocument[];
  writingProgress?: IslandWritingProgress;
  onUpdateDailyGoal?: (nextGoal: number) => void;
  onOpenDocument: (docId: string) => void;
  onOpenFlipbook: (docId: string) => void;
  onCreateDocument: (payload: {
    title: string;
    mood: WritingMood;
    coverUrl: string;
    coverDesign?: BookCoverDesign;
    synopsis: string;
  }) => void;
  onUpdateDocument: (updated: WritingDocument) => void;
  onTogglePublish: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
  onNavigateTab?: (tab: AppTab) => void;
  onImportFiles?: (files: FileList) => void;
  onBookLinkShared?: (docId: string) => void;
  onInviteBonfireSprint?: () => void;
  isSharedView?: boolean;
}

const MOOD_LABELS: Record<WritingMood, string> = {
  casual: 'Note',
  diary: 'Diary',
  letter: 'Letter',
  novel: 'Novel',
  zine: 'Zine',
};

function formatUpdatedDate(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function hasUploadedCover(doc: WritingDocument): boolean {
  const rawDrawing = isLegacyAiAssetUrl(doc.coverDesign?.drawingDataUrl)
    ? ''
    : sanitizeMediaUrl(doc.coverDesign?.drawingDataUrl);
  const rawPhoto = isLegacyAiAssetUrl(doc.coverUrl) ? '' : sanitizeMediaUrl(doc.coverUrl);
  return Boolean(rawDrawing || rawPhoto);
}

export const NotebookView: React.FC<NotebookViewProps> = ({
  title,
  documents,
  writingProgress,
  onUpdateDailyGoal,
  onOpenDocument,
  onOpenFlipbook,
  onCreateDocument,
  onUpdateDocument,
  onTogglePublish,
  onDeleteDocument,
  onNavigateTab,
  onImportFiles,
  onBookLinkShared,
  onInviteBonfireSprint,
  isSharedView = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<WritingMood | 'all'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [coverStudioDocId, setCoverStudioDocId] = useState<string | null>(null);
  const [showNewCoverStudio, setShowNewCoverStudio] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newMood, setNewMood] = useState<WritingMood>('novel');
  const [newCover, setNewCover] = useState('');
  const [newCoverDesign, setNewCoverDesign] = useState<BookCoverDesign | undefined>(() =>
    buildClothCoverDesign(BOOKCLOTH_PALETTE[0])
  );
  const [newSynopsis, setNewSynopsis] = useState('');

  const coverStudioDoc = useMemo(
    () => documents.find((d) => d.id === coverStudioDocId) || null,
    [coverStudioDocId, documents]
  );

  const filteredDocs = useMemo(() => {
    return documents
      .filter((d) => {
        const matchesMood = moodFilter === 'all' || d.mood === moodFilter;
        const q = searchQuery.trim().toLowerCase();
        const matchesQuery =
          !q ||
          d.title.toLowerCase().includes(q) ||
          d.synopsis.toLowerCase().includes(q) ||
          d.ownerName.toLowerCase().includes(q);
        return matchesMood && matchesQuery;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [documents, moodFilter, searchQuery]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = newTitle.trim() || `Untitled ${MOOD_LABELS[newMood].toLowerCase()}`;
    onCreateDocument({
      title: finalTitle,
      mood: newMood,
      coverUrl: newCover,
      coverDesign: newCoverDesign,
      synopsis: newSynopsis.trim(),
    });
    setNewTitle('');
    setNewSynopsis('');
    setNewCover('');
    setNewCoverDesign(buildClothCoverDesign(BOOKCLOTH_PALETTE[0]));
    setShowNewModal(false);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewCover(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const copyShareUrl = (doc: WritingDocument) => {
    const url = buildBookShareUrl(doc, window.location.origin);
    void navigator.clipboard?.writeText(url);
    onBookLinkShared?.(doc.id);
    setCopiedId(doc.id);
    setTimeout(() => setCopiedId(null), 1800);
    setMenuOpenId(null);
  };

  const mostRecentDoc = useMemo(() => {
    if (documents.length === 0) return null;
    return [...documents].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  }, [documents]);

  const effectiveProgress = useMemo(
    () => writingProgress || computeWritingProgress(documents, 500),
    [writingProgress, documents]
  );

  const renderContextMenu = (doc: WritingDocument) => (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute right-0 top-full mt-1 z-30 w-48 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-lg text-xs"
    >
      <button
        type="button"
        onClick={() => {
          onOpenDocument(doc.id);
          setMenuOpenId(null);
        }}
        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70"
      >
        <Edit3 className="w-3.5 h-3.5" />
        Open in editor
      </button>
      <button
        type="button"
        onClick={() => {
          onOpenFlipbook(doc.id);
          setMenuOpenId(null);
        }}
        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70"
      >
        <BookOpen className="w-3.5 h-3.5" />
        Read
      </button>
      {!isSharedView && (
        <button
          type="button"
          onClick={() => {
            setCoverStudioDocId(doc.id);
            setMenuOpenId(null);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70"
        >
          <Palette className="w-3.5 h-3.5" />
          Edit cover
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          onTogglePublish(doc.id);
          setMenuOpenId(null);
        }}
        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70"
      >
        <Globe className="w-3.5 h-3.5" />
        {doc.isPublic ? 'Unpublish' : 'Publish to Library'}
      </button>
      <button
        type="button"
        onClick={() => copyShareUrl(doc)}
        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70"
      >
        <Copy className="w-3.5 h-3.5" />
        {copiedId === doc.id ? 'Link copied' : 'Copy link'}
      </button>
      {!isSharedView && (
        <button
          type="button"
          onClick={() => {
            onDeleteDocument(doc.id);
            setMenuOpenId(null);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
      )}
    </div>
  );

  return (
    <div
      className="flex-1 h-full overflow-y-auto px-6 sm:px-10 md:px-14 py-8 md:py-12"
      onClick={() => {
        if (menuOpenId) setMenuOpenId(null);
      }}
    >
      <div className="max-w-[920px] mx-auto space-y-11">
        {!isSharedView ? (
          <DeskContinueCard
            mostRecentDoc={mostRecentDoc}
            progress={effectiveProgress}
            onResumeDocument={onOpenDocument}
            onOpenFlipbook={onOpenFlipbook}
            onBookLinkShared={onBookLinkShared}
            onStartNewPage={() => setShowNewModal(true)}
            onImportFiles={onImportFiles}
            onUpdateDailyGoal={onUpdateDailyGoal}
            onOpenIsland={onNavigateTab ? () => onNavigateTab('island') : undefined}
            onInviteBonfireSprint={onInviteBonfireSprint}
          />
        ) : (
          <section className="pb-6 border-b border-[var(--border-hairline)] space-y-1.5">
            <h1 className="font-editorial text-3xl md:text-4xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Books shared with you.
            </p>
          </section>
        )}

        <section aria-label={isSharedView ? 'Shared books' : 'Your books'} className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-baseline gap-6 flex-wrap">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-[var(--text-primary)]">
                  {isSharedView ? 'Shared with you' : 'Your books'}
                </h2>
                <span className="text-xs font-mono-nums text-[var(--text-muted)]">
                  {filteredDocs.length}
                </span>
              </div>

              <div className="flex items-center gap-5 -mb-3">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'novel', label: 'Novels' },
                    { id: 'zine', label: 'Zines' },
                    { id: 'letter', label: 'Letters' },
                    { id: 'diary', label: 'Diary' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMoodFilter(m.id)}
                    className={`pb-3 text-[12.5px] border-b-[1.5px] transition-colors whitespace-nowrap shrink-0 ${
                      moodFilter === m.id
                        ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4">
              {!isSharedView && (
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:opacity-85 transition-opacity whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New book</span>
                </button>
              )}

              {!isSharedView && onImportFiles && (
                <label
                  title="Import Word (.docx), Markdown (.md), HTML, or TXT"
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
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

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-0 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find a book..."
                  aria-label="Find a book"
                  className="pl-5 pr-2 py-1 bg-transparent border-b border-transparent focus:border-[var(--accent-primary)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-32 focus:w-44 transition-[width,border-color]"
                />
              </div>

              <div className="inline-flex items-center border border-[var(--border-hairline)] rounded-[5px] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  title="List view"
                  className={`p-1 rounded-[3px] transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Cover grid view"
                  title="Cover grid view"
                  className={`p-1 rounded-[3px] transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                {isSharedView ? 'Nothing shared yet' : 'No books yet'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                {isSharedView
                  ? 'Books shared with you will show up here.'
                  : 'Create a new draft or import an existing file.'}
              </p>
              {!isSharedView && (
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-[5px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New book
                </button>
              )}
            </div>
          ) : viewMode === 'list' ? (
            /* Clean Editorial Index (No fake uniform covers for plain drafts) */
            <div className="divide-y divide-[var(--border-hairline)]">
              {filteredDocs.map((doc) => {
                const showCoverThumb = hasUploadedCover(doc);
                const snippet = doc.synopsis || extractLastSentencePreview(doc, 110);
                return (
                  <div
                    key={doc.id}
                    className="group relative py-4 flex items-center justify-between gap-4 hover:bg-[var(--bg-surface)]/70 -mx-3 px-3 rounded-[5px] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc.id)}
                      aria-label={`Open ${doc.title}`}
                      className="flex-1 min-w-0 flex items-center gap-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      {showCoverThumb && (
                        <div className="w-9 shrink-0">
                          <HardcoverBook
                            title={doc.title}
                            author={doc.ownerName}
                            coverUrl={doc.coverUrl}
                            coverDesign={doc.coverDesign}
                            size="xs"
                          />
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-editorial text-[19px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors truncate">
                            {doc.title}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                            {MOOD_LABELS[doc.mood]}
                          </span>
                        </div>
                        {snippet && (
                          <p className="text-xs text-[var(--text-muted)] truncate max-w-[54ch]">
                            {snippet}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-4 shrink-0 text-xs text-[var(--text-muted)]">
                      <span className="hidden sm:inline font-mono-nums">
                        {doc.wordCount.toLocaleString()} {doc.wordCount === 1 ? 'word' : 'words'}
                      </span>
                      <span className="hidden md:inline">
                        {doc.isPublic ? 'Public' : 'Private'}
                      </span>
                      <span className="hidden sm:inline font-mono-nums w-16 text-right">
                        {formatUpdatedDate(doc.updatedAt)}
                      </span>

                      <div className="relative flex items-center gap-3 pl-1">
                        <button
                          type="button"
                          onClick={() => onOpenFlipbook(doc.id)}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors"
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          onClick={() => copyShareUrl(doc)}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                          title="Copy share link"
                        >
                          {copiedId === doc.id ? (
                            <Check className="w-3.5 h-3.5 text-[var(--accent-saved)]" />
                          ) : (
                            'Share'
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenId(menuOpenId === doc.id ? null : doc.id);
                          }}
                          aria-label={`Options for ${doc.title}`}
                          className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {menuOpenId === doc.id && renderContextMenu(doc)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Optional Cover Grid View */
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-7 gap-y-10">
              {filteredDocs.map((doc) => (
                <div key={doc.id} className="group relative flex flex-col">
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc.id)}
                    aria-label={`Open ${doc.title}`}
                    className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] transition-transform duration-200 group-hover:-translate-y-1"
                  >
                    <HardcoverBook
                      title={doc.title}
                      author={doc.ownerName}
                      coverUrl={doc.coverUrl}
                      coverDesign={doc.coverDesign}
                      size="md"
                    />
                  </button>

                  <div className="pt-2.5 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-mono-nums truncate">
                      {doc.wordCount.toLocaleString()}w · {doc.isPublic ? 'Public' : 'Private'}
                    </span>
                    <div className="relative flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenFlipbook(doc.id)}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors"
                      >
                        Read
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpenId(menuOpenId === doc.id ? null : doc.id);
                        }}
                        aria-label={`Options for ${doc.title}`}
                        className="p-0.5 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                      {menuOpenId === doc.id && renderContextMenu(doc)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Create New Book Modal */}
      <AnimatePresence>
        {showNewModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          >
            <motion.form
              initial={{ scale: 0.98, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.98, opacity: 0 }}
              onSubmit={handleCreateSubmit}
              className="w-full max-w-lg rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  New book
                </h2>
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Untitled"
                  className="w-full px-3 py-2 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">Type</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['novel', 'zine', 'letter', 'diary', 'casual'] as WritingMood[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setNewMood(m)}
                      className={`py-2 px-2 rounded-[5px] border text-xs font-medium transition-colors ${
                        newMood === m
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {MOOD_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Cover (optional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewCoverStudio(true)}
                    className="text-xs text-[var(--accent-primary)] hover:underline flex items-center gap-1"
                  >
                    <Palette className="w-3 h-3" />
                    Customize
                  </button>
                </div>
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-1">
                  {BOOKCLOTH_PALETTE.map((swatch) => {
                    const selected = !newCover && newCoverDesign?.bgHex === swatch.bgHex;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => {
                          setNewCover('');
                          setNewCoverDesign(buildClothCoverDesign(swatch));
                        }}
                        title={swatch.label}
                        className={`relative w-11 shrink-0 rounded-[4px] p-0.5 transition-all ${
                          selected
                            ? 'ring-2 ring-[var(--accent-primary)] opacity-100'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <HardcoverBook
                          title={swatch.label}
                          coverUrl=""
                          coverDesign={buildClothCoverDesign(swatch)}
                          size="sm"
                        />
                      </button>
                    );
                  })}
                  <label className="w-11 aspect-[2/3] rounded-[4px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-1 text-[10px] text-[var(--text-muted)] cursor-pointer hover:border-[var(--accent-primary)] shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Summary (optional)
                </label>
                <textarea
                  rows={2}
                  value={newSynopsis}
                  onChange={(e) => setNewSynopsis(e.target.value)}
                  placeholder="Short description..."
                  className="w-full px-3 py-2 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-[5px] text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-[5px] text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                >
                  Create
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {coverStudioDoc && (
          <Suspense fallback={null}>
            <BookCoverStudioModal
              title={coverStudioDoc.title}
              author={coverStudioDoc.ownerName}
              mood={coverStudioDoc.mood}
              wordCount={coverStudioDoc.wordCount}
              initialCoverUrl={coverStudioDoc.coverUrl}
              initialCoverDesign={coverStudioDoc.coverDesign}
              onSave={({ coverUrl, coverDesign }) => {
                onUpdateDocument({
                  ...coverStudioDoc,
                  coverUrl,
                  coverDesign,
                  updatedAt: Date.now(),
                });
                setCoverStudioDocId(null);
              }}
              onClose={() => setCoverStudioDocId(null)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNewCoverStudio && (
          <Suspense fallback={null}>
            <BookCoverStudioModal
              title={newTitle || `Untitled ${MOOD_LABELS[newMood].toLowerCase()}`}
              author="You"
              mood={newMood}
              initialCoverUrl={newCover}
              initialCoverDesign={newCoverDesign}
              onSave={({ coverUrl, coverDesign }) => {
                setNewCover(coverUrl);
                setNewCoverDesign(coverDesign);
                setShowNewCoverStudio(false);
              }}
              onClose={() => setShowNewCoverStudio(false)}
            />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
};
