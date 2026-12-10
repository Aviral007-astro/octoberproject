import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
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
import deskHeroImg from '../assets/images/october_desk_hero_1796757093539.jpg';
import storyAtelierImg from '../assets/images/october_story_atelier_1796757092915.jpg';
import { DEFAULT_COVERS } from '../data/seedData';
import { AppTab, BookCoverDesign, WritingDocument, WritingMood } from '../types';
import { BookCoverStudioModal } from './BookCoverStudioModal';
import { SketchOpenNotebook } from './HandIllustrations';
import { HardcoverBook } from './HardcoverBook';

interface NotebookViewProps {
  title: string;
  documents: WritingDocument[];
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
  casual: 'Casual Note',
  diary: 'Diary Entry',
  letter: 'Letter',
  novel: 'Novel',
  zine: 'Zine',
};

function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const NotebookView: React.FC<NotebookViewProps> = ({
  title,
  documents,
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
  const [newMood, setNewMood] = useState<WritingMood>('casual');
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
    const slugOrId = doc.slug || doc.id;
    const base = `${window.location.origin}/book/${encodeURIComponent(slugOrId)}`;
    const url =
      doc.publication?.visibility === 'restricted-link' && doc.publication.restrictedCode
        ? `${base}?code=${encodeURIComponent(doc.publication.restrictedCode)}`
        : base;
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

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-12 py-8 md:py-10">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Illustrative Editorial Hero — Calm Split Layout */}
        {!isSharedView ? (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-9 border-b border-[var(--border-hairline)]/45">
            <div className="lg:col-span-6 flex flex-col justify-between gap-6 py-1">
              <div className="space-y-4">
                <p className="text-[12px] font-medium text-[var(--ink-warm)]">
                  Your Writing Room
                </p>
                <h1 className="font-editorial text-3xl md:text-[40px] font-medium tracking-tight text-[var(--text-primary)] leading-[1.12] [text-wrap:balance]">
                  A quiet desk for everything you want to write.
                </h1>
                <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed max-w-md">
                  Draft privately, weave stories at your own pace, and share when the words feel ready.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Start writing
                  </button>

                  {onImportFiles && (
                    <label
                      title="Supports Word (.docx), Google Docs exported as .docx, Markdown (.md), HTML, and TXT (multi-file supported)"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                      Import draft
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

                  {mostRecentDoc && (
                    <button
                      type="button"
                      onClick={() => onOpenDocument(mostRecentDoc.id)}
                      className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--ink-warm)] transition-colors truncate max-w-[260px]"
                    >
                      Continue “{mostRecentDoc.title}” →
                    </button>
                  )}
                </div>

                {onNavigateTab && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('feed')}
                      className="hover:text-[var(--text-primary)] transition-colors"
                    >
                      Explore Library
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('forum')}
                      className="hover:text-[var(--text-primary)] transition-colors"
                    >
                      Reading Circle
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('profile')}
                      className="hover:text-[var(--text-primary)] transition-colors"
                    >
                      My Corner
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[220px] rounded-2xl overflow-hidden border border-[var(--border-hairline)]/65 bg-[var(--bg-surface)]">
                <img
                  src={deskHeroImg}
                  alt="Warm sunlit autumn writer's desk with an open notebook, fountain pen, and steaming teacup"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </section>
        ) : (
          <section className="pb-6 border-b border-[var(--border-hairline)]/45 space-y-1">
            <h1 className="font-editorial text-3xl font-medium tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Manuscripts shared with you for private reading and gentle notes.
            </p>
          </section>
        )}

        {/* Calm Start Strip & Story Atelier Entry (Only on Main Desk) */}
        {!isSharedView && (
          <section className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  {
                    mood: 'novel' as WritingMood,
                    title: 'Novel & Chapters',
                    desc: 'Long-form manuscripts, scenes, and alternate drafts.',
                  },
                  {
                    mood: 'zine' as WritingMood,
                    title: 'Poetry & Zine',
                    desc: 'Chapbooks, illustrated pages, and handmade covers.',
                  },
                  {
                    mood: 'letter' as WritingMood,
                    title: 'Letters & Daily Pages',
                    desc: 'Quiet personal essays, journals, and notes.',
                  },
                ] as const
              ).map((card) => (
                <button
                  key={card.mood}
                  type="button"
                  onClick={() => {
                    setNewMood(card.mood);
                    setShowNewModal(true);
                  }}
                  className="text-left p-4 rounded-xl border border-[var(--border-hairline)]/70 bg-[var(--bg-surface)]/75 hover:border-[var(--ink-warm)]/60 transition-colors flex flex-col justify-between gap-3 group"
                >
                  <div className="space-y-1">
                    <p className="font-editorial text-[16px] font-medium text-[var(--text-primary)] group-hover:text-[var(--ink-warm)] transition-colors">
                      {card.title}
                    </p>
                    <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                      {card.desc}
                    </p>
                  </div>
                  <span className="text-[11.5px] font-medium text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors">
                    Begin page →
                  </span>
                </button>
              ))}
            </div>

            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('moodboard')}
                className="md:col-span-4 text-left rounded-xl border border-[var(--border-hairline)]/70 bg-[var(--bg-surface)]/75 hover:border-[var(--ink-warm)]/60 transition-colors overflow-hidden flex items-stretch group"
              >
                <div className="w-28 shrink-0 bg-[var(--bg-elevated)] overflow-hidden">
                  <img
                    src={storyAtelierImg}
                    alt="Writer's corkboard and clothbound journal flatlay with pressed autumn leaves"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex flex-col justify-between gap-2 min-w-0">
                  <div className="space-y-1">
                    <p className="font-editorial text-[16px] font-medium text-[var(--text-primary)] group-hover:text-[var(--ink-warm)] transition-colors">
                      Story Atelier
                    </p>
                    <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                      Pin outlines, character sheets, and timelines on one visual board.
                    </p>
                  </div>
                  <span className="text-[11.5px] font-medium text-[var(--ink-warm)]">
                    Open board →
                  </span>
                </div>
              </button>
            )}
          </section>
        )}

        {/* Quiet Bookshelf Controls */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)]/45 pb-3">
            <div className="flex items-center gap-6 flex-wrap">
              <div className="flex items-center gap-2.5">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  {isSharedView ? 'Shared Pages' : 'Your Bookshelf'}
                </h2>
                <span className="text-xs font-mono-nums text-[var(--text-muted)]">
                  {filteredDocs.length}
                </span>
              </div>

              <div className="flex items-center gap-4 -mb-3">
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
                    className={`pb-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      moodFilter === m.id
                        ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search bookshelf..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-hairline)]/60 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-44"
              />
            </div>
          </div>

          {/* Document Grid */}
          {filteredDocs.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-hairline)]/70 bg-[var(--bg-surface)]/50 p-14 text-center space-y-3">
              <SketchOpenNotebook className="w-24 h-18 mx-auto text-[var(--text-muted)] opacity-75" />
              <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                {isSharedView ? 'Nothing shared yet' : 'A quiet blank desk'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                {isSharedView
                  ? 'Documents shared with you for beta reading will appear here.'
                  : 'Start a fresh note, letter, diary entry, or novel whenever inspiration strikes.'}
              </p>
              {!isSharedView && (
                <button
                  onClick={() => setShowNewModal(true)}
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create First Piece
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredDocs.map((doc) => (
                <motion.div
                  key={doc.id}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.16 }}
                  className="group indie-surface relative border border-[var(--border-hairline)]/75 hover:border-[var(--text-muted)]/60 rounded-xl transition-colors flex flex-col justify-between overflow-hidden"
                >
                  <div
                    onClick={() => onOpenDocument(doc.id)}
                    className="cursor-pointer p-5 space-y-3.5 flex-1"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {doc.coverUrl ? (
                          <div className="w-11 shrink-0">
                            <HardcoverBook
                              title={doc.title}
                              author={doc.ownerName}
                              coverUrl={doc.coverUrl}
                              coverDesign={doc.coverDesign}
                              size="xs"
                            />
                          </div>
                        ) : (
                          <div className="w-11 h-14 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                            <BookOpen className="w-4 h-4 text-[var(--text-muted)]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-editorial text-[17px] font-medium text-[var(--text-primary)] truncate group-hover:text-[var(--ink-warm)] transition-colors">
                            {doc.title}
                          </h3>
                          <p className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                            {MOOD_LABELS[doc.mood]}
                            {doc.isPublic ? ' · Library' : ' · Private'}
                            {doc.isDemoSample ? ' · Sample' : ''}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpenId(menuOpenId === doc.id ? null : doc.id);
                        }}
                        aria-label="Document options"
                        className="opacity-60 group-hover:opacity-100 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shrink-0 transition-opacity"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>

                    {doc.synopsis && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                        {doc.synopsis}
                      </p>
                    )}
                  </div>

                  <div className="px-5 pb-4 pt-2 border-t border-[var(--border-hairline)]/40 flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
                    <span className="font-mono-nums">
                      {doc.wordCount} words · {formatRelativeTime(doc.updatedAt)}
                    </span>
                    <button
                      onClick={() => onOpenFlipbook(doc.id)}
                      className="text-[var(--text-secondary)] hover:text-[var(--ink-warm)] font-medium transition-colors"
                    >
                      Read
                    </button>
                  </div>

                {menuOpenId === doc.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-4 top-12 z-30 w-48 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1.5 shadow-2xl text-xs"
                  >
                    <button
                      onClick={() => {
                        onOpenDocument(doc.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Open in Editor
                    </button>
                    <button
                      onClick={() => {
                        onOpenFlipbook(doc.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Open Flipbook
                    </button>
                    {!isSharedView && (
                      <button
                        onClick={() => {
                          setCoverStudioDocId(doc.id);
                          setMenuOpenId(null);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        Design Book Cover
                      </button>
                    )}
                    <button
                      onClick={() => {
                        onTogglePublish(doc.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {doc.isPublic ? 'Remove from Library' : 'Publish to Library'}
                    </button>
                    <button
                      onClick={() => copyShareUrl(doc)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedId === doc.id ? 'Copied Link!' : 'Copy Share Link'}
                    </button>
                    {!isSharedView && (
                      <button
                        onClick={() => {
                          onDeleteDocument(doc.id);
                          setMenuOpenId(null);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
        </div>
      </div>

      {/* Create New Document Modal */}
      <AnimatePresence>
        {showNewModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onSubmit={handleCreateSubmit}
              className="w-full max-w-lg rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  Create New Page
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
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">Writing Mood</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['casual', 'diary', 'letter', 'novel', 'zine'] as WritingMood[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setNewMood(m)}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                        newMood === m
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Book Cover (choose a preset, upload, or design freely)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewCoverStudio(true)}
                    className="text-xs text-[var(--ink-warm)] hover:underline flex items-center gap-1"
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
                      className={`relative w-14 shrink-0 rounded-md p-0.5 transition-all ${
                        newCover === c.url && !newCoverDesign
                          ? 'ring-2 ring-[var(--ink-warm)] scale-105 opacity-100'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      <HardcoverBook title={c.label} coverUrl={c.url} size="sm" />
                    </button>
                  ))}
                  <label className="w-14 h-[74px] rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-1 text-[10px] text-[var(--text-muted)] cursor-pointer hover:border-[var(--accent-primary)] shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Short Synopsis (optional)
                </label>
                <textarea
                  rows={2}
                  value={newSynopsis}
                  onChange={(e) => setNewSynopsis(e.target.value)}
                  placeholder="One-line blurb for your notebook or public feed..."
                  className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-lg text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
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
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNewCoverStudio && (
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
        )}
      </AnimatePresence>
    </div>
  );
};
