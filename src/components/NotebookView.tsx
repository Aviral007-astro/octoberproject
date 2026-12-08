import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Clock,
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
import { BookCoverDesign, WritingDocument, WritingMood } from '../types';
import { BookCoverStudioModal } from './BookCoverStudioModal';
import {
  SketchOpenNotebook,
  SketchQuillStamp,
  SketchTeacupPages,
} from './HandIllustrations';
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

  const copyShareUrl = (docId: string) => {
    const url = `${window.location.origin}/?doc=${encodeURIComponent(docId)}&circle=1`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(docId);
    setTimeout(() => setCopiedId(null), 1800);
    setMenuOpenId(null);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-7">
        {/* Top Row matching Ellipsus Notebook Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
              {title}{' '}
              <span className="font-mono-nums text-base font-normal text-[var(--text-muted)]">
                ({filteredDocs.length})
              </span>
            </h1>
            {!isSharedView && (
              <button
                onClick={() => setShowNewModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pages..."
                className="pl-8 pr-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)]/60 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-48"
              />
            </div>

            <div className="flex items-center gap-1">
              {(['all', 'casual', 'diary', 'letter', 'novel', 'zine'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMoodFilter(m)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    moodFilter === m
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m === 'all' ? 'All' : m.charAt(0).toUpperCase() + m.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Open Seamless Editorial Greeting (Ellipsus style, no heavy outer box) */}
        {!isSharedView && (
          <div className="py-3 pb-7 border-b border-[var(--border-hairline)]/45 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <SketchQuillStamp className="w-14 h-14 text-[var(--ink-warm)] shrink-0 hidden sm:block opacity-90" />
              <div className="space-y-2">
                <p className="text-[11px] font-mono-nums uppercase tracking-wider text-[var(--text-muted)]">
                  Casual Notes · Diaries · Letters · Novels
                </p>
                <h2 className="font-editorial text-xl md:text-2xl font-medium text-[var(--text-primary)] leading-snug">
                  Write however today feels, then share it as a 3D flipbook.
                </h2>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {(['casual', 'diary', 'letter', 'novel'] as WritingMood[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        setNewMood(m);
                        setShowNewModal(true);
                      }}
                      className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--ink-warm)] transition-colors whitespace-nowrap shrink-0"
                    >
                      + {MOOD_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <SketchTeacupPages className="w-24 h-20 text-[var(--text-muted)] hidden lg:block shrink-0 opacity-75" />
          </div>
        )}

        {/* Document Grid */}
        {filteredDocs.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-12 text-center space-y-3">
            <SketchOpenNotebook className="w-28 h-22 mx-auto text-[var(--text-muted)]" />
            <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
              {isSharedView ? 'No shared reading circles yet' : 'No pages match your filter'}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              {isSharedView
                ? 'Documents shared with you or reading circles you open will appear here for collaborative notes.'
                : 'Create a fresh casual note, letter, diary entry, or novel draft to begin writing offline or online.'}
            </p>
            {!isSharedView && (
              <button
                onClick={() => setShowNewModal(true)}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
              >
                <Plus className="w-3.5 h-3.5" />
                Create First Document
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocs.map((doc) => (
              <motion.div
                key={doc.id}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.16 }}
                className="group indie-surface relative border transition-colors flex flex-col justify-between overflow-hidden"
              >
                <div
                  onClick={() => onOpenDocument(doc.id)}
                  className="cursor-pointer p-4 space-y-3 flex-1"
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
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {MOOD_LABELS[doc.mood]}
                          {doc.isPublic ? ' · Public' : ''}
                        </p>
                        <h3 className="font-editorial text-[17px] font-medium text-[var(--text-primary)] truncate mt-0.5">
                          {doc.title}
                        </h3>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpenId(menuOpenId === doc.id ? null : doc.id);
                      }}
                      aria-label="Document options"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shrink-0"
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

                <div className="px-4 pb-3.5 pt-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    {formatRelativeTime(doc.updatedAt)}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-nums">{doc.wordCount}w</span>
                    <button
                      onClick={() => onOpenFlipbook(doc.id)}
                      className="text-[var(--text-secondary)] hover:text-[var(--ink-warm)] font-medium transition-colors"
                    >
                      Flipbook
                    </button>
                  </div>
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
                      {doc.isPublic ? 'Unpublish from Feed' : 'Publish to Feed'}
                    </button>
                    <button
                      onClick={() => copyShareUrl(doc.id)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedId === doc.id ? 'Copied Link!' : 'Copy Circle URL'}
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
