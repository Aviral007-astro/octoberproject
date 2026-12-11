import React, { Suspense, lazy, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Copy,
  Edit3,
  Globe,
  MoreHorizontal,
  Palette,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_COVERS } from '../data/seedData';
import { AppTab, BookCoverDesign, WritingDocument, WritingMood } from '../types';
import { DeskContinueCard } from './DeskContinueCard';
import { SketchOpenNotebook } from './HandIllustrations';
import { HardcoverBook } from './HardcoverBook';
import { IslandWritingProgress, computeWritingProgress } from '../utils/islandBridge';
import { buildBookShareUrl } from '../utils/editorialHelpers';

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
  isSharedView?: boolean;
}

const MOOD_LABELS: Record<WritingMood, string> = {
  casual: 'Note',
  diary: 'Diary',
  letter: 'Letter',
  novel: 'Novel',
  zine: 'Zine',
};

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
  isSharedView = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<WritingMood | 'all'>('all');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [coverStudioDocId, setCoverStudioDocId] = useState<string | null>(null);
  const [showNewCoverStudio, setShowNewCoverStudio] = useState(false);

  // New document modal state
  const [newTitle, setNewTitle] = useState('');
  const [newMood, setNewMood] = useState<WritingMood>('novel');
  const [newCover, setNewCover] = useState(DEFAULT_COVERS[0].url);
  const [newCoverDesign, setNewCoverDesign] = useState<BookCoverDesign | undefined>(undefined);
  const [newSynopsis, setNewSynopsis] = useState('');

  const coverStudioDoc = useMemo(
    () => documents.find((d) => d.id === coverStudioDocId) || null,
    [coverStudioDocId, documents]
  );

  const filteredDocs = useMemo(() => {
    return documents.filter((d) => {
      const matchesMood = moodFilter === 'all' || d.mood === moodFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.synopsis.toLowerCase().includes(q) ||
        d.ownerName.toLowerCase().includes(q);
      return matchesMood && matchesQuery;
    });
  }, [documents, moodFilter, searchQuery]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = newTitle.trim() || `Untitled ${MOOD_LABELS[newMood]}`;
    onCreateDocument({
      title: finalTitle,
      mood: newMood,
      coverUrl: newCover,
      coverDesign: newCoverDesign,
      synopsis: newSynopsis.trim(),
    });
    setNewTitle('');
    setNewSynopsis('');
    setNewCoverDesign(undefined);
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

  return (
    <div
      className="flex-1 h-full overflow-y-auto px-6 sm:px-10 md:px-14 py-8 md:py-12"
      onClick={() => {
        if (menuOpenId) setMenuOpenId(null);
      }}
    >
      <div className="max-w-[980px] mx-auto space-y-12">
        {/* 1. Unmistakable Focal Hero Spread (Zero Box Borders) */}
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
          />
        ) : (
          <section className="pb-6 border-b border-[var(--border-hairline)]/60 space-y-1.5">
            <h1 className="font-editorial text-3xl md:text-4xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="font-manuscript italic text-base text-[var(--text-secondary)]">
              Manuscripts shared with you for quiet reading and margin notes.
            </p>
          </section>
        )}

        {/* 2. Gallery-Style Bookshelf (Pure 2:3 Covers, Whisper-Quiet Controls) */}
        <section aria-label={isSharedView ? 'Shared Bookshelf' : 'Your Bookshelf'} className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)]/55 pb-3">
            <div className="flex items-baseline gap-6 flex-wrap">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-[var(--text-primary)]">
                  {isSharedView ? 'Shared Pages' : 'Your Shelf'}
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
                  className="pl-5 pr-2 py-1 bg-transparent border-b border-transparent focus:border-[var(--accent-primary)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-36 focus:w-44 transition-[width,border-color]"
                />
              </div>
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <SketchOpenNotebook className="w-24 h-18 mx-auto text-[var(--text-muted)] opacity-70" />
              <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                {isSharedView ? 'Nothing shared yet' : 'An open, quiet shelf'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                {isSharedView
                  ? 'Books shared with you for reading and margin notes will appear here.'
                  : 'Start a fresh story, letter, diary entry, or chapbook whenever a line arrives.'}
              </p>
              {!isSharedView && (
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-[6px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New book
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-11">
              {filteredDocs.map((doc) => (
                <div key={doc.id} className="group relative flex flex-col">
                  {/* Tactile Standing 2:3 Book Cover — No SaaS Box Wrapper */}
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc.id)}
                    aria-label={`Edit ${doc.title}`}
                    className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] transition-transform duration-200 group-hover:-translate-y-1.5"
                  >
                    <HardcoverBook
                      title={doc.title}
                      author={doc.ownerName}
                      coverUrl={doc.coverUrl}
                      coverDesign={doc.coverDesign}
                      mood={MOOD_LABELS[doc.mood]}
                      wordCount={doc.wordCount}
                      size="md"
                    />
                  </button>

                  {/* Clean Title + Whisper-Small Metadata Beneath Cover */}
                  <div className="pt-3.5 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDocument(doc.id)}
                        className="font-editorial text-[16px] leading-[1.28] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors text-left line-clamp-2 min-w-0"
                      >
                        {doc.title}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpenId(menuOpenId === doc.id ? null : doc.id);
                        }}
                        aria-label={`Options for ${doc.title}`}
                        className="opacity-50 group-hover:opacity-100 p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 shrink-0 transition-opacity"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-muted)]">
                      <span className="font-mono-nums truncate">
                        {doc.wordCount.toLocaleString()}w · {doc.isPublic ? 'Library' : 'Private'}
                      </span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenFlipbook(doc.id)}
                          className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)] font-medium transition-colors"
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          onClick={() => copyShareUrl(doc)}
                          className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
                          title="Copy shareable book link"
                        >
                          {copiedId === doc.id ? (
                            <Check className="w-3.5 h-3.5 text-[var(--accent-saved)]" />
                          ) : (
                            'Share'
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quiet Contextual Options Menu */}
                  {menuOpenId === doc.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 bottom-10 z-30 w-48 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl text-xs"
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
                        Open in Editor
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
                        Read as Flipbook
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
                          Design Book Cover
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
                        {doc.isPublic ? 'Remove from Library' : 'Publish to Library'}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyShareUrl(doc)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedId === doc.id ? 'Copied Link!' : 'Copy Book Link'}
                      </button>
                      {!isSharedView && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDocument(doc.id);
                            setMenuOpenId(null);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-left text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Create New Document Modal */}
      <AnimatePresence>
        {showNewModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
          >
            <motion.form
              initial={{ scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              onSubmit={handleCreateSubmit}
              className="w-full max-w-lg rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  Begin a New Book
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
                  placeholder="e.g., Midnight Train Notes, Chapter 1, Letter to Sam..."
                  className="w-full px-3.5 py-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">Form</label>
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
                    Book Cover
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewCoverStudio(true)}
                    className="text-xs text-[var(--accent-primary)] hover:underline flex items-center gap-1"
                  >
                    <Palette className="w-3 h-3" />
                    Cover Studio
                  </button>
                </div>
                <div className="flex items-center gap-3.5 overflow-x-auto pb-2 pt-1">
                  {DEFAULT_COVERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setNewCover(c.url);
                        setNewCoverDesign(undefined);
                      }}
                      title={c.label}
                      className={`relative w-12 shrink-0 rounded-[4px] p-0.5 transition-all ${
                        newCover === c.url && !newCoverDesign
                          ? 'ring-2 ring-[var(--accent-primary)] scale-105 opacity-100'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      <HardcoverBook title={c.label} coverUrl={c.url} size="sm" />
                    </button>
                  ))}
                  <label className="w-12 aspect-[2/3] rounded-[4px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-1 text-[10px] text-[var(--text-muted)] cursor-pointer hover:border-[var(--accent-primary)] shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Short Blurb (optional)
                </label>
                <textarea
                  rows={2}
                  value={newSynopsis}
                  onChange={(e) => setNewSynopsis(e.target.value)}
                  placeholder="One sentence for the jacket or shared reader link..."
                  className="w-full px-3.5 py-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-[6px] text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-[6px] text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                >
                  Start Writing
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
              title={newTitle || `Untitled ${MOOD_LABELS[newMood]}`}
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
