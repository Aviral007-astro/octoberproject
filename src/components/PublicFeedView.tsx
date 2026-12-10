import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpDown,
  BookMarked,
  BookOpen,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  Heart,
  Layers,
  Lock,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import libraryAlcoveImg from '../assets/images/october_library_alcove_1796757091807.jpg';
import { DEFAULT_COVERS } from '../data/seedData';
import {
  CuratedBookshelf,
  GuestbookEntry,
  PublicationFormat,
  PublishedOctoberSkin,
  WritingDocument,
} from '../types';
import {
  exportSkinCode,
  getContrastGrade,
  getContrastRatio,
  getReadableContrastHex,
  sanitizeAndScopeCss,
} from '../utils/notebookCustomizer';
import { SafetyVerdict, screenFieldsForSafety } from '../utils/safetyModeration';
import { SketchOpenNotebook } from './HandIllustrations';
import { HardcoverBook } from './HardcoverBook';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';
import { SkinMiniDeskPreview } from './SkinMiniDeskPreview';

interface PublicFeedViewProps {
  documents: WritingDocument[];
  publishedSkins: PublishedOctoberSkin[];
  curatedBookshelves?: CuratedBookshelf[];
  currentUserId: string;
  currentUserName?: string;
  currentUserHandle?: string;
  previewingSkinId: string | null;
  onOpenFlipbook: (docId: string) => void;
  onCreateBookshelf?: (shelf: Omit<CuratedBookshelf, 'id' | 'createdAt'>) => void;
  onToggleBookInShelf?: (shelfId: string, docId: string) => void;
  onTrySkinLive: (skin: PublishedOctoberSkin) => void;
  onRemixSkin: (skin: PublishedOctoberSkin) => void;
  onLikeSkin: (skinId: string) => void;
  onDeleteSkin: (skinId: string) => void;
  onOpenPublishModal: () => void;
  onOpenIndieStudio?: () => void;
  onSignAuthorGuestbook?: (handle: string, authorName: string, message: string, stamp?: string) => Promise<boolean>;
  onOpenCornerUrl?: (handle: string) => void;
}

type SkinSortMode = 'popular' | 'clones' | 'newest';
type SkinToneFilter = 'all' | 'dark' | 'light';
type LibraryShelfTab =
  | 'all'
  | 'newly-published'
  | 'undiscovered'
  | 'poetry-essays'
  | 'ongoing-novels'
  | 'zines-letters'
  | 'bookshelves';

const FORMAT_LABELS: Record<PublicationFormat, string> = {
  novel: 'Novel',
  chapbook: 'Poetry & Essays',
  zine: 'Indie Zine',
  letter: 'Personal Letter',
};

const AUTHOR_CORNER_NOTES: Record<string, { tagline: string; reading: string; handle: string }> = {
  'Clara Sato': {
    tagline: 'Writing coastal poems on ferry stubs and brewing roasted barley tea.',
    reading: 'Selected Essays on Quiet Architecture',
    handle: 'clara_verse',
  },
  'Milo Park': {
    tagline: 'Stapling 16-page risograph zines at midnight copy shops.',
    reading: 'The Art of Zine Making',
    handle: 'milo_riso',
  },
  'Wren Alverez': {
    tagline: 'First-time fantasy novelist sharing one chapter every Sunday.',
    reading: 'A Wizard of Earthsea',
    handle: 'wren_firstdraft',
  },
  'Dev Menon': {
    tagline: 'Collecting overheard kindness from cross-town morning buses.',
    reading: 'Essays on Everyday Places',
    handle: 'dev_essays',
  },
};

function isLightSkin(skin: PublishedOctoberSkin): boolean {
  if (!skin.customization.customColors.enabled) return false;
  return getReadableContrastHex(skin.customization.customColors.canvasHex) === '#141416';
}

function getFormatLabel(doc: WritingDocument): string {
  if (doc.publication?.format) return FORMAT_LABELS[doc.publication.format];
  if (doc.mood === 'zine') return 'Indie Zine';
  if (doc.mood === 'letter') return 'Personal Letter';
  if (doc.mood === 'diary') return 'Journal Edition';
  return 'Novel';
}

export const PublicFeedView: React.FC<PublicFeedViewProps> = ({
  documents,
  publishedSkins,
  curatedBookshelves = [],
  currentUserId,
  currentUserName = 'Writer',
  currentUserHandle = 'october_writer',
  previewingSkinId,
  onOpenFlipbook,
  onCreateBookshelf,
  onToggleBookInShelf,
  onTrySkinLive,
  onRemixSkin,
  onLikeSkin,
  onDeleteSkin,
  onOpenPublishModal,
  onOpenIndieStudio,
  onSignAuthorGuestbook,
  onOpenCornerUrl,
}) => {
  const [feedSection, setFeedSection] = useState<'library' | 'skins'>('library');
  const [shelfTab, setShelfTab] = useState<LibraryShelfTab>('all');
  const [query, setQuery] = useState('');
  const [skinLayoutFilter, setSkinLayoutFilter] = useState<'all' | 'stream' | 'sheet' | 'folio'>('all');
  const [skinToneFilter, setSkinToneFilter] = useState<SkinToneFilter>('all');
  const [skinSort, setSkinSort] = useState<SkinSortMode>('popular');
  const [activeTag, setActiveTag] = useState<string>('all');
  const [copiedSkinId, setCopiedSkinId] = useState<string | null>(null);
  const [inspectedSkin, setInspectedSkin] = useState<PublishedOctoberSkin | null>(null);

  // Random Discovery ("Surprise Me")
  const [randomDiscoveryId, setRandomDiscoveryId] = useState<string | null>(null);

  // Curated Bookshelf Creation Modal
  const [showCreateShelf, setShowCreateShelf] = useState(false);
  const [newShelfTitle, setNewShelfTitle] = useState('');
  const [newShelfDesc, setNewShelfDesc] = useState('');
  const [newShelfDocIds, setNewShelfDocIds] = useState<string[]>([]);

  // Quick Author Corner Modal & Local Guestbook notes per author
  const [viewingAuthor, setViewingAuthor] = useState<string | null>(null);
  const [authorGuestbooks, setAuthorGuestbooks] = useState<Record<string, GuestbookEntry[]>>({});
  const [guestbookDraft, setGuestbookDraft] = useState('');
  const [guestbookSafetyAlert, setGuestbookSafetyAlert] = useState<SafetyVerdict | null>(null);

  // Strictly enforce First Publication Rights: private & restricted-link manuscripts never enter the public Library
  const libraryCatalog = useMemo(() => {
    return documents.filter((d) => {
      if (!d.isPublic) return false;
      if (d.publication?.visibility === 'private' || d.publication?.visibility === 'restricted-link') {
        return false;
      }
      return true;
    });
  }, [documents]);

  const weeklyEditorialPick = useMemo(() => {
    return (
      libraryCatalog.find((d) => d.publication?.shelfCategory === 'editorial-pick') ||
      libraryCatalog[0] ||
      null
    );
  }, [libraryCatalog]);

  const filteredLibraryDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return libraryCatalog
      .filter((d) => {
        const matchesQuery =
          !q ||
          d.title.toLowerCase().includes(q) ||
          d.ownerName.toLowerCase().includes(q) ||
          d.synopsis.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesQuery) return false;

        if (shelfTab === 'all' || shelfTab === 'bookshelves') return true;
        if (shelfTab === 'newly-published') {
          return d.publication?.shelfCategory === 'newly-published' || Date.now() - d.createdAt < 1000 * 60 * 60 * 48;
        }
        if (shelfTab === 'undiscovered') {
          return d.publication?.shelfCategory === 'undiscovered' || d.ownerId !== currentUserId;
        }
        if (shelfTab === 'poetry-essays') {
          return (
            d.publication?.shelfCategory === 'poetry-essays' ||
            d.publication?.format === 'chapbook' ||
            d.tags.some((t) => ['poetry', 'essay', 'chapbook'].includes(t.toLowerCase()))
          );
        }
        if (shelfTab === 'ongoing-novels') {
          return (
            Boolean(d.publication?.isOngoing) ||
            d.publication?.shelfCategory === 'ongoing-novels' ||
            (d.sections && d.sections.length > 1)
          );
        }
        if (shelfTab === 'zines-letters') {
          return (
            d.publication?.format === 'zine' ||
            d.publication?.format === 'letter' ||
            d.mood === 'zine' ||
            d.mood === 'letter'
          );
        }
        return true;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [libraryCatalog, query, shelfTab, currentUserId]);

  const randomDiscoveryDoc = useMemo(
    () => libraryCatalog.find((d) => d.id === randomDiscoveryId) || null,
    [libraryCatalog, randomDiscoveryId]
  );

  const handleSurpriseMe = () => {
    if (libraryCatalog.length === 0) return;
    const pool =
      libraryCatalog.length > 1
        ? libraryCatalog.filter((d) => d.id !== randomDiscoveryId)
        : libraryCatalog;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setRandomDiscoveryId(picked.id);
  };

  const popularTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const skin of publishedSkins) {
      for (const t of skin.tags) {
        const clean = t.trim();
        if (!clean) continue;
        counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [publishedSkins]);

  const filteredSkins = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = publishedSkins.filter((s) => {
      const matchesLayout =
        skinLayoutFilter === 'all' || s.customization.layoutMode === skinLayoutFilter;
      const matchesTone =
        skinToneFilter === 'all' ||
        (skinToneFilter === 'light' ? isLightSkin(s) : !isLightSkin(s));
      const matchesTag =
        activeTag === 'all' ||
        s.tags.some((t) => t.toLowerCase() === activeTag.toLowerCase());
      const matchesQ =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.authorName.toLowerCase().includes(q) ||
        s.authorHandle.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q));
      return matchesLayout && matchesTone && matchesTag && matchesQ;
    });

    return [...list].sort((a, b) => {
      if (skinSort === 'clones') return b.clones - a.clones;
      if (skinSort === 'newest') return b.createdAt - a.createdAt;
      return b.likes - a.likes;
    });
  }, [publishedSkins, query, skinLayoutFilter, skinToneFilter, activeTag, skinSort]);

  const handleCopyJson = async (skin: PublishedOctoberSkin) => {
    try {
      await navigator.clipboard.writeText(exportSkinCode(skin.customization));
      setCopiedSkinId(skin.id);
      setTimeout(() => setCopiedSkinId(null), 1600);
    } catch {
      // clipboard permission fallback
    }
  };

  const handleSubmitNewShelf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShelfTitle.trim() || !onCreateBookshelf) return;
    onCreateBookshelf({
      title: newShelfTitle.trim(),
      description:
        newShelfDesc.trim() || 'Handpicked books, poems, and zines from The October Library.',
      curatorName: currentUserName,
      curatorHandle: currentUserHandle,
      docIds: newShelfDocIds.length > 0 ? newShelfDocIds : libraryCatalog.slice(0, 2).map((d) => d.id),
    });
    setNewShelfTitle('');
    setNewShelfDesc('');
    setNewShelfDocIds([]);
    setShowCreateShelf(false);
    setShelfTab('bookshelves');
  };

  const handleSignAuthorGuestbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingAuthor || !guestbookDraft.trim()) return;
    const verdict = screenFieldsForSafety([guestbookDraft], 'guestbook');
    if (!verdict.allowed) {
      setGuestbookSafetyAlert(verdict);
      return;
    }
    setGuestbookSafetyAlert(null);
    const meta = AUTHOR_CORNER_NOTES[viewingAuthor] || {
      tagline: 'Independent writer sharing notebooks, chapbooks, and drafts on October.',
      reading: 'The October Library',
      handle: viewingAuthor.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    };
    const msg = guestbookDraft.trim();
    const entry: GuestbookEntry = {
      id: `gb-lib-${Date.now()}`,
      authorName: currentUserName,
      authorHandle: currentUserHandle,
      message: msg,
      stamp: 'Wax Seal',
      createdAt: Date.now(),
    };
    setAuthorGuestbooks((prev) => ({
      ...prev,
      [viewingAuthor]: [entry, ...(prev[viewingAuthor] || [])],
    }));
    setGuestbookDraft('');
    if (onSignAuthorGuestbook) {
      await onSignAuthorGuestbook(meta.handle, viewingAuthor, msg, 'Wax Seal');
    }
  };

  const shelfTabs: { id: LibraryShelfTab; label: string }[] = [
    { id: 'all', label: 'All Works' },
    { id: 'newly-published', label: 'New' },
    { id: 'poetry-essays', label: 'Poems & Essays' },
    { id: 'ongoing-novels', label: 'Novels' },
    { id: 'zines-letters', label: 'Zines & Letters' },
    { id: 'bookshelves', label: `Bookshelves (${curatedBookshelves.length})` },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-12 py-10">
      <div className="max-w-5xl mx-auto space-y-9">
        {/* Serene Illustrative Library Masthead */}
        <header className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8 space-y-3">
              <div>
                <p className="text-[12px] font-medium text-[var(--ink-warm)]">
                  Community Reading Room
                </p>
                <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)] mt-0.5">
                  {feedSection === 'library' ? 'The October Library' : 'Community Skins'}
                </h1>
                <p className="text-sm text-[var(--text-secondary)] mt-1.5 max-w-xl leading-relaxed">
                  {feedSection === 'library'
                    ? 'A quiet reader-first shelf of chapbooks, indie zines, letters, and undiscovered voices.'
                    : 'Custom writing-room atmospheres crafted by independent writers — preview or remix any look.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {feedSection === 'library' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleSurpriseMe}
                      className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Surprise Me
                    </button>
                    {onCreateBookshelf && (
                      <button
                        type="button"
                        onClick={() => setShowCreateShelf(true)}
                        className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Curate Shelf
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onOpenPublishModal}
                      className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Publish My Look
                    </button>
                    {onOpenIndieStudio && (
                      <button
                        type="button"
                        onClick={onOpenIndieStudio}
                        className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        Customize Room
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="md:col-span-4 hidden md:block">
              <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-[var(--border-hairline)]/65 bg-[var(--bg-surface)]">
                <img
                  src={libraryAlcoveImg}
                  alt="Cozy independent bookshop reading alcove filled with clothbound books and chapbooks"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Crisp Underline Switch + Single Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)]/55">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setFeedSection('library')}
                className={`pb-3 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                  feedSection === 'library'
                    ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Library
              </button>
              <button
                type="button"
                onClick={() => setFeedSection('skins')}
                className={`pb-3 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                  feedSection === 'skins'
                    ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Writing Room Skins ({publishedSkins.length})
              </button>
            </div>

            <div className="relative pb-2.5">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-[calc(50%-5px)] -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  feedSection === 'library'
                    ? 'Search books, poems, authors...'
                    : 'Search skins, creators...'
                }
                className="pl-8 pr-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)]/65 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--ink-warm)] w-56"
              />
            </div>
          </div>
        </header>

        <SafetyNoticeBanner
          verdict={guestbookSafetyAlert}
          onDismiss={() => setGuestbookSafetyAlert(null)}
        />

        {/* LIBRARY VIEW */}
        {feedSection === 'library' && (
          <div className="space-y-9">
            {/* Random Discovery Banner (when Surprise Me is clicked) */}
            <AnimatePresence>
              {randomDiscoveryDoc && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="rounded-xl border border-[var(--ink-warm)]/45 bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-warm)]">
                      Random Literary Discovery
                    </p>
                    <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                      {randomDiscoveryDoc.title}{' '}
                      <span className="text-sm font-normal text-[var(--text-muted)]">
                        by {randomDiscoveryDoc.ownerName}
                      </span>
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {randomDiscoveryDoc.synopsis}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenFlipbook(randomDiscoveryDoc.id)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap"
                    >
                      Open Edition
                    </button>
                    <button
                      type="button"
                      onClick={handleSurpriseMe}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                    >
                      Roll Again
                    </button>
                    <button
                      type="button"
                      onClick={() => setRandomDiscoveryId(null)}
                      aria-label="Dismiss discovery"
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Weekly Editorial Selection Spotlight (shown on All Works without search query) */}
            {shelfTab === 'all' && !query.trim() && weeklyEditorialPick && (
              <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 md:p-7">
                <div className="grid grid-cols-1 md:grid-cols-[175px_1fr] gap-6 items-center">
                  <button
                    type="button"
                    onClick={() => onOpenFlipbook(weeklyEditorialPick.id)}
                    className="mx-auto md:mx-0 w-40 md:w-full focus:outline-none group"
                  >
                    <HardcoverBook
                      title={weeklyEditorialPick.title}
                      author={weeklyEditorialPick.ownerName}
                      coverUrl={weeklyEditorialPick.coverUrl || DEFAULT_COVERS[2].url}
                      coverDesign={weeklyEditorialPick.coverDesign}
                      mood={weeklyEditorialPick.mood}
                      wordCount={weeklyEditorialPick.wordCount}
                      size="md"
                      className="w-full"
                    />
                  </button>

                  <div className="space-y-3 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                      <span className="font-semibold uppercase tracking-wider text-[11px] text-[var(--ink-warm)]">
                        Weekly Editorial Selection
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getFormatLabel(weeklyEditorialPick)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{weeklyEditorialPick.wordCount} words</span>
                    </div>

                    <div>
                      <h2 className="font-editorial text-2xl md:text-3xl font-medium text-[var(--text-primary)] tracking-tight">
                        {weeklyEditorialPick.title}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] mt-1">
                        by{' '}
                        <button
                          type="button"
                          onClick={() => setViewingAuthor(weeklyEditorialPick.ownerName)}
                          className="underline decoration-[var(--border-hairline)] hover:text-[var(--ink-warm)] transition-colors"
                        >
                          {weeklyEditorialPick.ownerName}
                        </button>
                      </p>
                    </div>

                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                      {weeklyEditorialPick.publication?.editorialNote || weeklyEditorialPick.synopsis}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenFlipbook(weeklyEditorialPick.id)}
                        className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Read Edition
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewingAuthor(weeklyEditorialPick.ownerName)}
                        className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <User className="w-3.5 h-3.5" />
                        Visit Author Corner
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Clean Underline Shelf Filter Strip */}
            <nav
              aria-label="Library shelves"
              className="flex items-center gap-5 overflow-x-auto border-b border-[var(--border-hairline)]/70"
            >
              {shelfTabs.map((tab) => {
                const isActive = shelfTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setShelfTab(tab.id)}
                    className={`pb-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 -mb-px ${
                      isActive
                        ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {/* Community-Curated Bookshelves View */}
            {shelfTab === 'bookshelves' ? (
              <div className="space-y-6">
                {curatedBookshelves.length === 0 ? (
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
                    <BookMarked className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
                    <p className="font-editorial text-lg text-[var(--text-primary)]">
                      No curated bookshelves yet
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Gather your favorite poems, chapbooks, and indie novels into a shared reading shelf.
                    </p>
                  </div>
                ) : (
                  curatedBookshelves.map((shelf) => {
                    const shelfBooks = shelf.docIds
                      .map((id) => libraryCatalog.find((d) => d.id === id))
                      .filter((d): d is WritingDocument => Boolean(d));
                    return (
                      <section
                        key={shelf.id}
                        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 md:p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                              {shelf.title}
                            </h3>
                            <p className="text-xs text-[var(--text-muted)]">
                              Curated by {shelf.curatorName} · @{shelf.curatorHandle} ·{' '}
                              <span className="font-mono-nums">{shelfBooks.length} works</span>
                              {shelf.isDemoSample ? ' · Sample' : ''}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)] max-w-2xl">
                              {shelf.description}
                            </p>
                          </div>

                          {onToggleBookInShelf && libraryCatalog.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  onToggleBookInShelf(shelf.id, e.target.value);
                                }
                              }}
                              aria-label={`Add or remove a book on ${shelf.title}`}
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)]"
                            >
                              <option value="">+ Add / Remove Work...</option>
                              {libraryCatalog.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {shelf.docIds.includes(d.id) ? '✓ ' : '+ '}
                                  {d.title}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        {shelfBooks.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)] italic">
                            Use the menu above to add published works to this shelf.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
                            {shelfBooks.map((book, idx) => (
                              <motion.button
                                key={book.id}
                                type="button"
                                whileHover={{ y: -4 }}
                                transition={{ duration: 0.16 }}
                                onClick={() => onOpenFlipbook(book.id)}
                                className="text-left flex flex-col gap-2 focus:outline-none"
                              >
                                <HardcoverBook
                                  title={book.title}
                                  author={book.ownerName}
                                  coverUrl={book.coverUrl || DEFAULT_COVERS[idx % DEFAULT_COVERS.length].url}
                                  coverDesign={book.coverDesign}
                                  mood={book.mood}
                                  wordCount={book.wordCount}
                                  size="sm"
                                  className="w-full"
                                />
                                <span className="text-xs text-[var(--text-muted)] truncate">
                                  {getFormatLabel(book)} · {book.ownerName}
                                </span>
                              </motion.button>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })
                )}
              </div>
            ) : filteredLibraryDocs.length === 0 ? (
              <div className="indie-surface rounded-xl border border-[var(--border-hairline)] p-12 text-center space-y-3">
                <SketchOpenNotebook className="w-28 h-22 mx-auto text-[var(--text-muted)]" />
                <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  No works on this shelf yet
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  Open any manuscript in the Creative Publishing Studio to publish a chapbook, zine, letter, or novel to The October Library.
                </p>
              </div>
            ) : (
              /* Library Hardcover Grid */
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-7 gap-y-9">
                {filteredLibraryDocs.map((book, idx) => {
                  const coverSrc = book.coverUrl || DEFAULT_COVERS[idx % DEFAULT_COVERS.length].url;
                  const formatLabel = getFormatLabel(book);
                  return (
                    <div key={book.id} className="flex flex-col gap-2.5">
                      <motion.button
                        type="button"
                        whileHover={{ y: -5 }}
                        transition={{ duration: 0.18 }}
                        onClick={() => onOpenFlipbook(book.id)}
                        className="group text-left focus:outline-none"
                      >
                        <HardcoverBook
                          title={book.title}
                          author={book.ownerName}
                          coverUrl={coverSrc}
                          coverDesign={book.coverDesign}
                          mood={book.mood}
                          wordCount={book.wordCount}
                          size="md"
                          className="w-full"
                        />
                      </motion.button>

                      <div className="px-0.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                          <span className="truncate">
                            {formatLabel}
                            {book.publication?.isOngoing ? ' · Ongoing' : ''}
                            {book.isDemoSample ? ' · Sample' : ''}
                          </span>
                          {book.readingCircleEnabled && (
                            <span className="flex items-center gap-1 text-[var(--ink-warm)] shrink-0">
                              <Users className="w-3 h-3" />
                              Circle
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                          {book.publication?.chapterUpdateNote || book.synopsis || 'Open in Creative Reader'}
                        </p>

                        <button
                          type="button"
                          onClick={() => setViewingAuthor(book.ownerName)}
                          className="text-[11px] text-[var(--text-muted)] hover:text-[var(--ink-warm)] transition-colors"
                        >
                          Author corner: {book.ownerName}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="pt-4 text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
              <Lock className="w-3 h-3 shrink-0" />
              Private manuscripts and restricted beta links remain hidden from The October Library to protect first-publication rights.
            </p>
          </div>
        )}

        {/* OCTOBER SKINS VIEW (Preserved Intact) */}
        {feedSection === 'skins' && (
          <>
            <div className="space-y-2.5 pt-1 border-t border-[var(--border-hairline)]/60">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {(['all', 'stream', 'sheet', 'folio'] as const).map((layout) => (
                      <button
                        key={layout}
                        type="button"
                        onClick={() => setSkinLayoutFilter(layout)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                          skinLayoutFilter === layout
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {layout}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {(['all', 'dark', 'light'] as SkinToneFilter[]).map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setSkinToneFilter(tone)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                          skinToneFilter === tone
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {tone === 'all' ? 'All Tones' : tone}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {(
                      [
                        { id: 'popular', label: 'Popular' },
                        { id: 'clones', label: 'Most Remixed' },
                        { id: 'newest', label: 'Newest' },
                      ] as { id: SkinSortMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSkinSort(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          skinSort === opt.id
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {popularTags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveTag('all')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      activeTag === 'all'
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    All Tags
                  </button>
                  {popularTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setActiveTag(activeTag === tag ? 'all' : tag)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        activeTag === tag
                          ? 'bg-[var(--ink-warm)] text-[#141416]'
                          : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredSkins.length === 0 ? (
              <div className="indie-surface rounded-xl border border-[var(--border-hairline)] p-12 text-center space-y-3">
                <SketchOpenNotebook className="w-28 h-22 mx-auto text-[var(--text-muted)]" />
                <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  No custom October skins match your filters
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  Clear a filter or craft your own desk aesthetic in the Indie Design Corner.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredSkins.map((skin) => {
                  const isActivePreview = previewingSkinId === skin.id;
                  const isOwner = !skin.isBuiltinShowcase && skin.authorId === currentUserId;
                  const cfg = skin.customization;
                  return (
                    <article
                      key={skin.id}
                      className={`indie-surface rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                        isActivePreview
                          ? 'border-[var(--ink-warm)]'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => setInspectedSkin(skin)}
                          className="w-full text-left group relative block focus:outline-none"
                          title="Click to inspect full skin specs & CSS"
                        >
                          <SkinMiniDeskPreview customization={cfg} title={skin.title} showTelemetry />
                          <span className="sr-only">Inspect {skin.title}</span>
                        </button>

                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setInspectedSkin(skin)}
                                className="font-editorial text-lg font-medium text-[var(--text-primary)] hover:text-[var(--ink-warm)] transition-colors truncate block max-w-full text-left"
                              >
                                {skin.title}
                              </button>
                              <p className="text-xs text-[var(--text-muted)] truncate">
                                by {skin.authorName} · @{skin.authorHandle}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 text-xs font-mono-nums text-[var(--text-muted)]">
                              <button
                                type="button"
                                onClick={() => onLikeSkin(skin.id)}
                                aria-label={`Like ${skin.title}`}
                                className="inline-flex items-center gap-1 hover:text-[var(--ink-warm)] transition-colors"
                              >
                                <Heart className="w-3.5 h-3.5" />
                                {skin.likes}
                              </button>
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteSkin(skin.id)}
                                  aria-label={`Delete ${skin.title}`}
                                  className="p-1 text-[var(--text-muted)] hover:text-red-400 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                            {skin.description || 'Custom indie notebook layout shared with the community.'}
                          </p>
                        </div>

                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)] font-mono-nums">
                          <span className="capitalize">{cfg.layoutMode}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{cfg.typography}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">
                            {cfg.surfacePattern === 'none' ? cfg.surfaceChrome : cfg.surfacePattern}
                          </span>
                          {skin.tags.slice(0, 2).map((tag) => (
                            <React.Fragment key={tag}>
                              <span aria-hidden="true">·</span>
                              <span>{tag}</span>
                            </React.Fragment>
                          ))}
                          <span aria-hidden="true">·</span>
                          <span>{skin.clones} remixes</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-hairline)]/60 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onTrySkinLive(skin)}
                          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                            isActivePreview
                              ? 'bg-[var(--ink-warm)] text-[#141416]'
                              : 'border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {isActivePreview ? 'Previewing Live' : 'Try Live'}
                        </button>

                        <button
                          type="button"
                          onClick={() => onRemixSkin(skin)}
                          className="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Remix
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyJson(skin)}
                          title="Copy JSON skin code"
                          aria-label={`Copy JSON code for ${skin.title}`}
                          className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shrink-0"
                        >
                          {copiedSkinId === skin.id ? (
                            <Check className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Curated Bookshelf Modal */}
      <AnimatePresence>
        {showCreateShelf && (
          <div
            data-protected-shell="true"
            className="fixed inset-0 z-[72] flex items-center justify-center bg-black/75 p-4"
            onClick={() => setShowCreateShelf(false)}
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmitNewShelf}
              className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  Curate a Community Bookshelf
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreateShelf(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Bookshelf Name
                </label>
                <input
                  required
                  value={newShelfTitle}
                  onChange={(e) => setNewShelfTitle(e.target.value)}
                  placeholder="e.g., Quiet Midnight Chapbooks"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Curator Note
                </label>
                <textarea
                  rows={2}
                  value={newShelfDesc}
                  onChange={(e) => setNewShelfDesc(e.target.value)}
                  placeholder="What mood or kind of stories belong on this shelf?"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Select Works from The October Library
                </label>
                <div className="max-h-44 overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 space-y-1">
                  {libraryCatalog.map((d) => {
                    const checked = newShelfDocIds.includes(d.id);
                    return (
                      <label
                        key={d.id}
                        className="flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-[var(--bg-elevated)]/60 cursor-pointer text-xs text-[var(--text-primary)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewShelfDocIds((prev) =>
                              checked ? prev.filter((id) => id !== d.id) : [...prev, d.id]
                            )
                          }
                          className="accent-[var(--ink-warm)]"
                        />
                        <span className="truncate flex-1">{d.title}</span>
                        <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                          {d.ownerName}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateShelf(false)}
                  className="px-3.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                >
                  Publish Bookshelf
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Author Corner & Visitor Guestbook Modal */}
      <AnimatePresence>
        {viewingAuthor && (() => {
          const meta = AUTHOR_CORNER_NOTES[viewingAuthor] || {
            tagline: 'Independent writer sharing notebooks, chapbooks, and drafts on October.',
            reading: 'The October Library',
            handle: viewingAuthor.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          };
          const authorBooks = libraryCatalog.filter((d) => d.ownerName === viewingAuthor);
          const notes = authorGuestbooks[viewingAuthor] || [];

          return (
            <div
              data-protected-shell="true"
              className="fixed inset-0 z-[72] flex items-center justify-center bg-black/75 p-4"
              onClick={() => setViewingAuthor(null)}
            >
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[var(--ink-warm)] font-semibold">
                      Indie Writer Corner
                    </p>
                    <h2 className="font-editorial text-2xl font-medium text-[var(--text-primary)] mt-0.5">
                      {viewingAuthor}
                    </h2>
                    <div className="flex items-center gap-3 mt-0.5">
                      <p className="text-xs text-[var(--text-muted)]">@{meta.handle}</p>
                      {onOpenCornerUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setViewingAuthor(null);
                            onOpenCornerUrl(meta.handle);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-[var(--ink-warm)] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Visit /@{meta.handle}
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingAuthor(null)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{meta.tagline}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Currently reading: <span className="text-[var(--text-primary)]">{meta.reading}</span>
                </p>

                <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Published Shelf ({authorBooks.length})
                  </p>
                  <div className="space-y-2">
                    {authorBooks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setViewingAuthor(null);
                          onOpenFlipbook(b.id);
                        }}
                        className="w-full text-left p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--ink-warm)] transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-editorial text-base text-[var(--text-primary)] truncate">
                            {b.title}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] truncate">
                            {getFormatLabel(b)} · {b.wordCount} words
                          </p>
                        </div>
                        <span className="text-xs text-[var(--ink-warm)] shrink-0">Read</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mini Visitor Guestbook */}
                <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Visitor Guestbook
                  </p>
                  <form onSubmit={handleSignAuthorGuestbook} className="flex gap-2">
                    <input
                      value={guestbookDraft}
                      onChange={(e) => setGuestbookDraft(e.target.value)}
                      placeholder={`Leave a warm note for ${viewingAuthor}...`}
                      className="flex-1 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap"
                    >
                      Sign Guestbook
                    </button>
                  </form>
                  {notes.length > 0 ? (
                    <div className="space-y-2">
                      {notes.map((n) => (
                        <div
                          key={n.id}
                          className="p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 text-xs"
                        >
                          <p className="text-[var(--text-primary)]">{n.message}</p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-1">
                            — {n.authorName} · {n.stamp || 'Note'}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      Be the first reader to sign {viewingAuthor}&apos;s guestbook today.
                    </p>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Skin Deep-Inspector Modal */}
      <AnimatePresence>
        {inspectedSkin && (() => {
          const cfg = inspectedSkin.customization;
          const paperBg =
            cfg.layoutMode === 'stream'
              ? cfg.customColors.canvasHex
              : cfg.customColors.paperHex || cfg.customColors.surfaceHex;
          const contrast = getContrastRatio(cfg.customColors.textHex, paperBg);
          const grade = getContrastGrade(contrast);
          const cssStats = sanitizeAndScopeCss(cfg.customCss);
          const isActivePreview = previewingSkinId === inspectedSkin.id;

          return (
            <div
              data-protected-shell="true"
              className="fixed inset-0 z-[72] flex items-center justify-center bg-black/75 p-4"
              onClick={() => setInspectedSkin(null)}
            >
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl"
              >
                <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-editorial text-2xl font-medium text-[var(--text-primary)]">
                      {inspectedSkin.title}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Crafted by {inspectedSkin.authorName} · @{inspectedSkin.authorHandle} ·{' '}
                      <span className="font-mono-nums">{inspectedSkin.likes} likes</span> ·{' '}
                      <span className="font-mono-nums">{inspectedSkin.clones} remixes</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedSkin(null)}
                    aria-label="Close skin inspector"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 space-y-5">
                  <SkinMiniDeskPreview
                    customization={cfg}
                    title={inspectedSkin.title}
                    showTelemetry
                    className="h-56"
                  />

                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {inspectedSkin.description}
                  </p>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wider text-[11px] text-[var(--text-muted)]">
                        Color System
                      </span>
                      <span className="font-mono-nums text-[var(--text-secondary)]">
                        Contrast {contrast.toFixed(1)}:1 · WCAG {grade.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {[
                        { label: 'Canvas', hex: cfg.customColors.canvasHex },
                        { label: 'Surface', hex: cfg.customColors.surfaceHex },
                        { label: 'Paper', hex: cfg.customColors.paperHex || cfg.customColors.surfaceHex },
                        { label: 'Ink', hex: cfg.customColors.textHex },
                        { label: 'Accent', hex: cfg.customColors.accentHex },
                      ].map((sw) => (
                        <div
                          key={sw.label}
                          className="rounded-lg border border-[var(--border-hairline)] p-2 space-y-1.5 bg-[var(--bg-canvas)]/60"
                        >
                          <div
                            style={{ backgroundColor: sw.hex }}
                            className="h-7 w-full rounded border border-black/20"
                          />
                          <div className="text-[10px] text-[var(--text-secondary)]">{sw.label}</div>
                          <div className="text-[10px] font-mono-nums text-[var(--text-muted)]">
                            {sw.hex.toUpperCase()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {[
                      { k: 'Layout', v: `${cfg.layoutMode} · ${cfg.surfaceChrome}` },
                      { k: 'Typography', v: `${cfg.headingFont || 'editorial'} / ${cfg.typography}` },
                      {
                        k: 'Type Rhythm',
                        v: `${cfg.fontSizePx || 16}px · ${(cfg.lineHeight || 1.78).toFixed(2)}`,
                      },
                      {
                        k: 'Atmosphere',
                        v: `${cfg.surfacePattern} · ${cfg.backgroundGlow || 'none'}`,
                      },
                    ].map((spec) => (
                      <div
                        key={spec.k}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 p-2.5"
                      >
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          {spec.k}
                        </div>
                        <div className="text-xs text-[var(--text-primary)] font-medium capitalize mt-0.5 truncate">
                          {spec.v}
                        </div>
                      </div>
                    ))}
                  </div>

                  {cfg.customCss.trim() && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span className="font-semibold uppercase tracking-wider flex items-center gap-1.5">
                          <Code2 className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                          Scoped Custom CSS ({cssStats.ruleCount} rules)
                        </span>
                      </div>
                      <pre className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono-nums text-[var(--text-secondary)] overflow-x-auto leading-relaxed">
                        {cfg.customCss}
                      </pre>
                    </div>
                  )}
                </div>

                <div className="px-6 py-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyJson(inspectedSkin)}
                    className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5"
                  >
                    {copiedSkinId === inspectedSkin.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        JSON Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Skin JSON
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onTrySkinLive(inspectedSkin);
                        setInspectedSkin(null);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        isActivePreview
                          ? 'bg-[var(--ink-warm)] text-[#141416]'
                          : 'border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {isActivePreview ? 'Previewing Live' : 'Try Live'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRemixSkin(inspectedSkin);
                        setInspectedSkin(null);
                      }}
                      className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 flex items-center gap-1.5"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Remix in Design Corner
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
};
