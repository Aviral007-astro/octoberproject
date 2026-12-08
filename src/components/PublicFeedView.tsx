import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Copy,
  Eye,
  Heart,
  Layers,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { DEFAULT_COVERS } from '../data/seedData';
import { PublishedOctoberSkin, WritingDocument, WritingMood } from '../types';
import { exportSkinCode } from '../utils/notebookCustomizer';
import { SketchOpenNotebook } from './HandIllustrations';
import { HardcoverBook } from './HardcoverBook';
import { SkinMiniDeskPreview } from './SkinMiniDeskPreview';

interface PublicFeedViewProps {
  documents: WritingDocument[];
  publishedSkins: PublishedOctoberSkin[];
  currentUserId: string;
  previewingSkinId: string | null;
  onOpenFlipbook: (docId: string) => void;
  onTrySkinLive: (skin: PublishedOctoberSkin) => void;
  onRemixSkin: (skin: PublishedOctoberSkin) => void;
  onLikeSkin: (skinId: string) => void;
  onDeleteSkin: (skinId: string) => void;
  onOpenPublishModal: () => void;
}

export const PublicFeedView: React.FC<PublicFeedViewProps> = ({
  documents,
  publishedSkins,
  currentUserId,
  previewingSkinId,
  onOpenFlipbook,
  onTrySkinLive,
  onRemixSkin,
  onLikeSkin,
  onDeleteSkin,
  onOpenPublishModal,
}) => {
  const [feedSection, setFeedSection] = useState<'books' | 'skins'>('books');
  const [query, setQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<WritingMood | 'all'>('all');
  const [skinLayoutFilter, setSkinLayoutFilter] = useState<'all' | 'stream' | 'sheet' | 'folio'>('all');
  const [copiedSkinId, setCopiedSkinId] = useState<string | null>(null);

  const publicDocs = useMemo(() => {
    return documents.filter((d) => {
      if (!d.isPublic) return false;
      const matchesMood = moodFilter === 'all' || d.mood === moodFilter;
      const q = query.trim().toLowerCase();
      const matchesQ =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.ownerName.toLowerCase().includes(q) ||
        d.synopsis.toLowerCase().includes(q);
      return matchesMood && matchesQ;
    });
  }, [documents, moodFilter, query]);

  const filteredSkins = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedSkins.filter((s) => {
      const matchesLayout =
        skinLayoutFilter === 'all' || s.customization.layoutMode === skinLayoutFilter;
      const matchesQ =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.authorName.toLowerCase().includes(q) ||
        s.authorHandle.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q));
      return matchesLayout && matchesQ;
    });
  }, [publishedSkins, query, skinLayoutFilter]);

  const handleCopyJson = async (skin: PublishedOctoberSkin) => {
    try {
      await navigator.clipboard.writeText(exportSkinCode(skin.customization));
      setCopiedSkinId(skin.id);
      setTimeout(() => setCopiedSkinId(null), 1600);
    } catch {
      // clipboard permission fallback
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-6xl mx-auto space-y-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
                Public Feed
              </h1>

              {/* Primary Section Switch: Bookshelf vs October Skins */}
              <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <button
                  type="button"
                  onClick={() => setFeedSection('books')}
                  className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    feedSection === 'books'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Bookshelf
                </button>
                <button
                  type="button"
                  onClick={() => setFeedSection('skins')}
                  className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    feedSection === 'skins'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  October Skins
                </button>
              </div>
            </div>

            <p className="text-sm text-[var(--text-secondary)]">
              {feedSection === 'books'
                ? 'Hardcover editions published by October writers. Pick any book off the shelf to flip through its pages and join its Reading Circle.'
                : 'Show off and try custom versions of October crafted by indie writers—complete with layout, typography, colors, and safe CSS.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  feedSection === 'books'
                    ? 'Search books or authors...'
                    : 'Search skins, creators, tags...'
                }
                className="pl-8 pr-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] w-52"
              />
            </div>

            {feedSection === 'books' ? (
              <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                {(['all', 'novel', 'letter', 'diary', 'zine'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMoodFilter(m)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                      moodFilter === m
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            ) : (
              <>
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

                <button
                  type="button"
                  onClick={onOpenPublishModal}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Publish My October
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tab 1: Bookshelf Hardcover Grid */}
        {feedSection === 'books' &&
          (publicDocs.length === 0 ? (
            <div className="indie-surface rounded-xl border border-[var(--border-hairline)] p-12 text-center space-y-3">
              <SketchOpenNotebook className="w-28 h-22 mx-auto text-[var(--text-muted)]" />
              <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                No published books match this filter
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                Publish any document from your Notebook Share panel to feature it here with a hardcover jacket.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-7 gap-y-9">
              {publicDocs.map((book, idx) => {
                const coverSrc = book.coverUrl || DEFAULT_COVERS[idx % DEFAULT_COVERS.length].url;
                return (
                  <motion.button
                    key={book.id}
                    whileHover={{ y: -5 }}
                    transition={{ duration: 0.18 }}
                    onClick={() => onOpenFlipbook(book.id)}
                    className="group text-left flex flex-col gap-3 focus:outline-none"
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

                    <div className="px-0.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="truncate">{book.synopsis || 'Open 3D Flipbook'}</span>
                      {book.readingCircleEnabled && (
                        <span className="flex items-center gap-1 text-[var(--ink-warm)] shrink-0 ml-2">
                          <Users className="w-3 h-3" />
                          Circle
                        </span>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          ))}

        {/* Tab 2: October Skins Community Showcase */}
        {feedSection === 'skins' &&
          (filteredSkins.length === 0 ? (
            <div className="indie-surface rounded-xl border border-[var(--border-hairline)] p-12 text-center space-y-3">
              <SketchOpenNotebook className="w-28 h-22 mx-auto text-[var(--text-muted)]" />
              <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                No custom October versions match your search
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                Publish your own version of October to kick off a new aesthetic in the community shelf.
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
                    className="indie-surface rounded-2xl border border-[var(--border-hairline)] p-4 flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-3">
                      <SkinMiniDeskPreview customization={cfg} title={skin.title} />

                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)] truncate">
                              {skin.title}
                            </h3>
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

                      {/* Unboxed metadata row (zero static pill boxes) */}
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
                        <span>{skin.clones} clones</span>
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
          ))}
      </div>
    </div>
  );
};
