import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ImagePlus,
  Layers,
  Loader2,
  Palette,
  PenTool,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { BOOKCLOTH_PALETTE, isLegacyAiAssetUrl } from '../utils/bookclothPalette';
import {
  BookCoverDesign,
  BookCoverFont,
  BookCoverLayout,
  BookCoverPhotoFilter,
} from '../types';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';
import { CardSketchCanvas } from './CardSketchCanvas';
import { compressDataUrlForCloud } from './CardsView';
import { HardcoverBook } from './HardcoverBook';

interface BookCoverStudioModalProps {
  title: string;
  author: string;
  mood?: string;
  wordCount?: number;
  initialCoverUrl: string;
  initialCoverDesign?: BookCoverDesign;
  onSave: (payload: { coverUrl: string; coverDesign: BookCoverDesign }) => void;
  onClose: () => void;
}

type CoverStudioTab = 'layout' | 'palette' | 'image' | 'ai';

const DEFAULT_COVER_DESIGN: BookCoverDesign = {
  layout: 'classic-jacket',
  bgHex: '#18181B',
  textHex: '#FAF7F0',
  accentHex: '#D4A359',
  stripHex: '#EBE6DB',
  titleFont: 'editorial',
  titleAlign: 'center',
  showTitleOverlay: true,
  authorLine: '',
  artPlacement: 'top',
  photoFilter: 'original',
  tornSplitPercent: 44,
};

const COVER_PRESETS: {
  id: string;
  label: string;
  hint: string;
  design: Partial<BookCoverDesign>;
}[] = [
  {
    id: 'minimal-cream',
    label: 'Minimal Print',
    hint: 'Matte cream + tracked title',
    design: {
      layout: 'minimal-print',
      bgHex: '#EAE5D9',
      textHex: '#1D1B18',
      accentHex: '#C84B31',
      titleFont: 'typewriter',
      titleAlign: 'center',
      artPlacement: 'top',
      photoFilter: 'original',
      showTitleOverlay: true,
    },
  },
  {
    id: 'torn-noir',
    label: 'Torn Noir Collage',
    hint: 'Dark top + torn paper strip',
    design: {
      layout: 'torn-collage',
      bgHex: '#13161B',
      textHex: '#F4F1EA',
      accentHex: '#D4A359',
      stripHex: '#EBE6DB',
      titleFont: 'engraved',
      titleAlign: 'center',
      photoFilter: 'noir',
      tornSplitPercent: 44,
      showTitleOverlay: true,
    },
  },
  {
    id: 'classic-cloth',
    label: 'Classic Hardcover',
    hint: 'Foil rule + cloth jacket',
    design: {
      layout: 'classic-jacket',
      bgHex: '#161513',
      textHex: '#FAF7F0',
      accentHex: '#D4A359',
      titleFont: 'editorial',
      titleAlign: 'left',
      photoFilter: 'original',
      showTitleOverlay: true,
    },
  },
  {
    id: 'full-bleed',
    label: 'Full-Bleed Print',
    hint: 'Edge-to-edge artwork',
    design: {
      layout: 'full-bleed',
      bgHex: '#141416',
      textHex: '#FAF7F0',
      accentHex: '#D4A359',
      titleFont: 'sans-tracked',
      titleAlign: 'center',
      photoFilter: 'original',
      showTitleOverlay: true,
    },
  },
];

export const BookCoverStudioModal: React.FC<BookCoverStudioModalProps> = ({
  title,
  author,
  mood,
  wordCount,
  initialCoverUrl,
  initialCoverDesign,
  onSave,
  onClose,
}) => {
  const [tab, setTab] = useState<CoverStudioTab>('layout');
  const [coverUrl, setCoverUrl] = useState(
    initialCoverUrl && !isLegacyAiAssetUrl(initialCoverUrl) ? initialCoverUrl : ''
  );
  const [design, setDesign] = useState<BookCoverDesign>({
    ...DEFAULT_COVER_DESIGN,
    authorLine: author ? author : '',
    ...initialCoverDesign,
  });

  const [imageInputMode, setImageInputMode] = useState<'upload' | 'draw'>(
    initialCoverDesign?.drawingDataUrl ? 'draw' : 'upload'
  );
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiStyle, setAiStyle] = useState<
    'minimal-editorial' | 'torn-noir' | 'woodcut-tarot' | 'celestial-portrait' | 'natural'
  >(design.layout === 'torn-collage' ? 'torn-noir' : design.layout === 'minimal-print' ? 'minimal-editorial' : 'natural');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const patchDesign = (patch: Partial<BookCoverDesign>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result || '');
      if (!raw) return;
      const compressed = await compressDataUrlForCloud(raw, 760);
      patchDesign({ drawingDataUrl: compressed });
      setImageInputMode('upload');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerateAiCover = async () => {
    const promptText =
      aiPrompt.trim() ||
      `Book cover art for "${title || 'Untitled Book'}" (${mood || 'literary'} tone)`;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/october-ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          target: 'book-cover',
          styleHint: aiStyle,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        imageDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.imageDataUrl) {
        setAiError(data.error || 'Could not generate cover art.');
        return;
      }
      const compressed = await compressDataUrlForCloud(data.imageDataUrl, 760);
      patchDesign({ drawingDataUrl: compressed });
    } catch {
      setAiError('Network error calling October AI Image Studio.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHttpCover =
      coverUrl.startsWith('data:') || isLegacyAiAssetUrl(coverUrl)
        ? ''
        : sanitizeMediaUrl(coverUrl);
    const finalDrawing = coverUrl.startsWith('data:')
      ? coverUrl
      : design.drawingDataUrl;

    onSave({
      coverUrl: cleanHttpCover,
      coverDesign: {
        ...design,
        drawingDataUrl: sanitizeMediaUrl(finalDrawing) || undefined,
      },
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
    >
      <motion.form
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        onSubmit={handleSave}
        className="w-full max-w-5xl max-h-[92vh] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl flex flex-col md:flex-row overflow-hidden"
      >
        {/* Left Stage: Live 3D Hardcover Preview */}
        <div className="md:w-[360px] shrink-0 bg-[var(--bg-canvas)] border-b md:border-b-0 md:border-r border-[var(--border-hairline)] p-6 flex flex-col items-center justify-between gap-4 overflow-y-auto">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-mono-nums uppercase tracking-wider text-[var(--text-muted)]">
              Live Book Jacket
            </span>
            <span className="text-[11px] text-[var(--ink-warm)] font-medium">
              {design.layout.replace('-', ' ')}
            </span>
          </div>

          <div className="w-56 sm:w-64 my-auto py-2">
            <HardcoverBook
              title={title || 'Untitled Book'}
              author={author}
              coverUrl={coverUrl}
              coverDesign={design}
              mood={mood}
              wordCount={wordCount}
              size="lg"
            />
          </div>

          <div className="w-full space-y-1.5">
            <p className="text-[11px] text-[var(--text-muted)] text-center">Quick Archetypes</p>
            <div className="grid grid-cols-2 gap-1.5">
              {COVER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => patchDesign(p.design)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                    design.layout === p.design.layout
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]'
                  }`}
                >
                  <div className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                    {p.label}
                  </div>
                  <div className="text-[9.5px] text-[var(--text-muted)] truncate">{p.hint}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
            <div>
              <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                Book Cover Studio
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Design minimalist print jackets, torn-paper noir collages, hand-drawn covers, or AI cover art.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Book Cover Studio"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-6 pt-3 pb-2 border-b border-[var(--border-hairline)] flex items-center gap-1.5 overflow-x-auto shrink-0">
            {(
              [
                { id: 'layout', label: 'Layout & Type', icon: Layers },
                { id: 'palette', label: 'Colors & Filter', icon: Palette },
                { id: 'image', label: 'Upload / Draw Cover', icon: PenTool },
                { id: 'ai', label: 'October AI Cover', icon: Sparkles },
              ] as const
            ).map((t) => {
              const TabIcon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    tab === t.id
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {tab === 'layout' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Cover Layout Style
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'minimal-print', label: 'Minimal Print' },
                        { id: 'torn-collage', label: 'Torn Collage' },
                        { id: 'classic-jacket', label: 'Classic Foil' },
                        { id: 'full-bleed', label: 'Full Bleed' },
                      ] as { id: BookCoverLayout; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => patchDesign({ layout: opt.id })}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                          design.layout === opt.id
                            ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Cover Title Typography
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'editorial', label: 'Editorial Serif' },
                          { id: 'engraved', label: 'Engraved Caps' },
                          { id: 'sans-tracked', label: 'Tracked Sans' },
                          { id: 'typewriter', label: 'Typewriter' },
                        ] as { id: BookCoverFont; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => patchDesign({ titleFont: f.id })}
                          className={`py-1.5 px-2.5 rounded-lg border text-xs transition-colors ${
                            design.titleFont === f.id
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Author / Byline Credit
                    </label>
                    <input
                      type="text"
                      value={design.authorLine}
                      onChange={(e) => patchDesign({ authorLine: e.target.value })}
                      placeholder="e.g., NOVEL BY JULIANA SILVA"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    />
                    <div className="flex items-center gap-3 pt-1 text-xs text-[var(--text-secondary)]">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={design.showTitleOverlay}
                          onChange={(e) => patchDesign({ showTitleOverlay: e.target.checked })}
                        />
                        Show Title on Cover
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          patchDesign({
                            titleAlign: design.titleAlign === 'center' ? 'left' : 'center',
                          })
                        }
                        className="text-[var(--ink-warm)] hover:underline"
                      >
                        Align: {design.titleAlign}
                      </button>
                    </div>
                  </div>
                </div>

                {design.layout === 'minimal-print' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Illustration Placement
                    </label>
                    <div className="flex gap-2">
                      {(['top', 'center', 'bottom'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => patchDesign({ artPlacement: pos })}
                          className={`px-3 py-1.5 rounded-lg border text-xs capitalize ${
                            design.artPlacement === pos
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {design.layout === 'torn-collage' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-medium text-[var(--text-secondary)]">
                        Torn Paper Seam Height
                      </label>
                      <span className="font-mono-nums text-[var(--text-muted)]">
                        {design.tornSplitPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={28}
                      max={60}
                      value={design.tornSplitPercent}
                      onChange={(e) =>
                        patchDesign({ tornSplitPercent: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--ink-warm)]"
                    />
                  </div>
                )}
              </>
            )}

            {tab === 'palette' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-2 text-xs">
                    <span className="block text-[var(--text-secondary)]">Cover Base</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={design.bgHex}
                        onChange={(e) => patchDesign({ bgHex: e.target.value })}
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                      <span className="font-mono-nums text-[11px]">{design.bgHex}</span>
                    </div>
                  </label>

                  <label className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-2 text-xs">
                    <span className="block text-[var(--text-secondary)]">Title Ink</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={design.textHex}
                        onChange={(e) => patchDesign({ textHex: e.target.value })}
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                      <span className="font-mono-nums text-[11px]">{design.textHex}</span>
                    </div>
                  </label>

                  <label className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-2 text-xs">
                    <span className="block text-[var(--text-secondary)]">Torn Paper Strip</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={design.stripHex}
                        onChange={(e) => patchDesign({ stripHex: e.target.value })}
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                      <span className="font-mono-nums text-[11px]">{design.stripHex}</span>
                    </div>
                  </label>

                  <label className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-2 text-xs">
                    <span className="block text-[var(--text-secondary)]">Foil Accent</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={design.accentHex}
                        onChange={(e) => patchDesign({ accentHex: e.target.value })}
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                      <span className="font-mono-nums text-[11px]">{design.accentHex}</span>
                    </div>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Artwork / Photo Tone Filter
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'original', label: 'Original' },
                        { id: 'noir', label: 'High-Contrast Noir' },
                        { id: 'sepia', label: 'Archival Sepia' },
                        { id: 'soft', label: 'Muted Pastel' },
                      ] as { id: BookCoverPhotoFilter; label: string }[]
                    ).map((fl) => (
                      <button
                        key={fl.id}
                        type="button"
                        onClick={() => patchDesign({ photoFilter: fl.id })}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                          design.photoFilter === fl.id
                            ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {fl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'image' && (
              <div className="space-y-4">
                <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] w-fit">
                  <button
                    type="button"
                    onClick={() => setImageInputMode('upload')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${
                      imageInputMode === 'upload'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Upload / URL / Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageInputMode('draw')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${
                      imageInputMode === 'draw'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    Draw Cover Yourself
                  </button>
                </div>

                {imageInputMode === 'draw' ? (
                  <CardSketchCanvas
                    value={design.drawingDataUrl}
                    backdropImageUrl={coverUrl}
                    accentHex={design.accentHex}
                    aspect="portrait"
                    onChange={(dataUrl) => patchDesign({ drawingDataUrl: dataUrl })}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleUploadFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload Image
                      </button>

                      <input
                        type="text"
                        value={coverUrl.startsWith('data:') ? '' : coverUrl}
                        onChange={(e) => {
                          setCoverUrl(e.target.value);
                          patchDesign({ drawingDataUrl: undefined });
                        }}
                        placeholder="Paste image URL..."
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                      />

                      {design.drawingDataUrl && (
                        <button
                          type="button"
                          onClick={() => patchDesign({ drawingDataUrl: undefined })}
                          className="px-2.5 py-2 text-xs text-[var(--text-muted)] hover:text-red-400"
                        >
                          Clear Custom
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Clothbound Bindings
                      </span>
                      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                        {BOOKCLOTH_PALETTE.map((swatch) => (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => {
                              setCoverUrl('');
                              patchDesign({
                                bgHex: swatch.bgHex,
                                textHex: swatch.textHex,
                                accentHex: swatch.accentHex,
                                stripHex: swatch.stripHex,
                                drawingDataUrl: undefined,
                              });
                            }}
                            title={swatch.label}
                            style={{ backgroundColor: swatch.bgHex, color: swatch.textHex }}
                            className={`w-14 h-18 rounded-[4px] border flex flex-col justify-between p-2 text-left transition-all shrink-0 ${
                              !coverUrl && !design.drawingDataUrl && design.bgHex === swatch.bgHex
                                ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40 scale-105'
                                : 'border-black/15 opacity-85 hover:opacity-100'
                            }`}
                          >
                            <span
                              className="w-3.5 h-[1.5px] opacity-70"
                              style={{ backgroundColor: swatch.accentHex }}
                            />
                            <span className="text-[9px] font-medium leading-tight">
                              {swatch.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'ai' && (
              <div className="space-y-4">
                <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[var(--ink-warm)]" />
                      Generate Custom Cover Art
                    </span>
                    <span className="text-[10px] font-mono-nums text-[var(--text-muted)]">
                      Runs on your personal Gemini credits
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'minimal-editorial', label: 'Minimal Gouache Print' },
                        { id: 'torn-noir', label: 'Noir Motion Photo' },
                        { id: 'woodcut-tarot', label: 'Woodcut Engraving' },
                        { id: 'celestial-portrait', label: 'Celestial Folio' },
                        { id: 'natural', label: 'Literary Press' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setAiStyle(s.id)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
                          aiStyle === s.id
                            ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder={`e.g., A single red cherry held by a painted hand on warm cream paper, or blurry monochrome portrait looking sideways...`}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                  />

                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleGenerateAiCover()}
                    className="w-full py-2.5 rounded-lg bg-[var(--ink-warm)] text-[#141416] text-xs font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    {aiLoading ? 'Generating Book Cover Art...' : 'Generate Book Cover Art'}
                  </button>

                  {aiError && (
                    <p className="text-xs text-amber-300 leading-relaxed">{aiError}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
            >
              Apply Cover Design
            </button>
          </div>
        </div>
      </motion.form>
    </motion.div>
  );
};
