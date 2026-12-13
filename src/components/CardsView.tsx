import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  MapPin,
  Package,
  Palette,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  CardArtHeight,
  CardArtLayout,
  CardArtShape,
  CardCornerRadius,
  CardFontStyle,
  CardFrameStyle,
  CardPaperTone,
  CardTemplateStyle,
  CardTexture,
  StoryCard,
  WikiCategory,
} from '../types';
import { CardSketchCanvas } from './CardSketchCanvas';
import { CharacterSheetBuilder } from './CharacterSheetBuilder';
import { StoryCardRenderer } from './StoryCardRenderer';

interface CardsViewProps {
  cards: StoryCard[];
  ownerId: string;
  initialFocusedCardId?: string | null;
  onConsumeFocusedCardId?: () => void;
  onAddCard: (card: StoryCard) => void;
  onUpdateCard: (card: StoryCard) => void;
  onDeleteCard: (cardId: string) => void;
}

type CardFilter = 'all' | StoryCard['cardType'];
type EditorTab = 'identity' | 'style' | 'artwork' | 'details' | 'back';

const FILTER_OPTIONS: {
  id: CardFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'all', label: 'All Cards', icon: Layers },
  { id: 'character', label: 'Characters', icon: User },
  { id: 'scene', label: 'Locations', icon: MapPin },
  { id: 'item', label: 'Relics & Items', icon: Package },
  { id: 'lore', label: 'World Lore', icon: Compass },
];

const TEMPLATE_OPTIONS: { id: CardTemplateStyle; label: string }[] = [
  { id: 'trading', label: 'Trading Card' },
  { id: 'profile', label: 'Character Profile' },
  { id: 'rpg', label: 'RPG Sheet' },
  { id: 'scene', label: 'Scene & Place' },
  { id: 'freeform', label: 'Freeform Folio' },
];

const FRAME_OPTIONS: { id: CardFrameStyle; label: string }[] = [
  { id: 'archival', label: 'Archival' },
  { id: 'woodcut', label: 'Woodcut' },
  { id: 'celestial', label: 'Celestial' },
  { id: 'parchment', label: 'Parchment' },
  { id: 'minimal', label: 'Minimal' },
];

const PAPER_TONE_OPTIONS: { id: CardPaperTone; label: string }[] = [
  { id: 'theme', label: 'Studio Theme' },
  { id: 'aged-cream', label: 'Aged Cream' },
  { id: 'midnight-ink', label: 'Midnight Ink' },
  { id: 'sage-folio', label: 'Sage Folio' },
  { id: 'charcoal-press', label: 'Charcoal Press' },
  { id: 'custom', label: 'Custom Hex' },
];

const FONT_OPTIONS: { id: CardFontStyle; label: string }[] = [
  { id: 'editorial', label: 'Editorial Serif' },
  { id: 'engraved', label: 'Engraved' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'sans', label: 'Clean Sans' },
];

const TEXTURE_OPTIONS: { id: CardTexture; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'grain', label: 'Paper Grain' },
  { id: 'dots', label: 'Dot Grid' },
  { id: 'ruled', label: 'Ruled Lines' },
  { id: 'grid', label: 'Graph Grid' },
];

const CORNER_OPTIONS: { id: CardCornerRadius; label: string }[] = [
  { id: 'sharp', label: 'Sharp' },
  { id: 'soft', label: 'Soft' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'pill', label: 'Pill' },
];

const ART_LAYOUT_OPTIONS: { id: CardArtLayout; label: string }[] = [
  { id: 'framed', label: 'Framed' },
  { id: 'top-banner', label: 'Top Banner' },
  { id: 'full-bleed', label: 'Full Bleed' },
  { id: 'none', label: 'Text Only' },
];

const ART_SHAPE_OPTIONS: { id: CardArtShape; label: string }[] = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'arch', label: 'Arch' },
  { id: 'circle', label: 'Portrait Circle' },
  { id: 'polaroid', label: 'Polaroid' },
];

const ART_HEIGHT_OPTIONS: { id: CardArtHeight; label: string }[] = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'tall', label: 'Tall' },
];

const ACCENT_SWATCHES = ['#C25224', '#3F5D47', '#D48A29', '#374757', '#6C4A58', '#8C3B2B'];

export async function compressDataUrlForCloud(dataUrl: string, maxDim = 760): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.startsWith('data:image/svg+xml')) {
    return dataUrl;
  }
  if (dataUrl.length < 180_000) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const webp = canvas.toDataURL('image/webp', 0.84);
      if (webp.startsWith('data:image/webp') && webp.length < 190_000) {
        resolve(webp);
        return;
      }
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size < 180_000) {
        resolve(raw);
        return;
      }
      void compressDataUrlForCloud(raw, 760).then(resolve);
    };
    reader.readAsDataURL(file);
  });
}

function defaultWikiCategory(cardType: StoryCard['cardType']): WikiCategory {
  if (cardType === 'character') return 'character';
  if (cardType === 'scene') return 'location';
  if (cardType === 'item') return 'object';
  return 'lore';
}

function createDraftCard(ownerId: string, cardType: StoryCard['cardType'] = 'character'): StoryCard {
  const now = Date.now();
  return {
    id: `card-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    ownerId,
    cardType,
    wikiCategory: defaultWikiCategory(cardType),
    templateStyle: cardType === 'character' ? 'profile' : cardType === 'scene' ? 'scene' : 'trading',
    frameStyle: 'archival',
    paperTone: 'aged-cream',
    cardFont: 'editorial',
    cardTexture: 'grain',
    cornerRadius: 'soft',
    artLayout: 'framed',
    artShape: 'rounded',
    artHeight: 'standard',
    artMode: 'image',
    showTraitsRow: true,
    showHeaderBadge: true,
    showSummaryNotes: true,
    title: '',
    subtitle: '',
    notes: '',
    accentHex: '#C25224',
    traits: [],
    stats:
      cardType === 'character'
        ? [
            { label: 'Resolve', value: 75 },
            { label: 'Intuition', value: 80 },
            { label: 'Charm', value: 60 },
          ]
        : [],
    customFields: [],
    backTitle: 'Secrets & Lore',
    backNotes: '',
    backFields: [],
    createdAt: now,
    updatedAt: now,
  };
}

export const CardsView: React.FC<CardsViewProps> = ({
  cards,
  ownerId,
  initialFocusedCardId,
  onConsumeFocusedCardId,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
}) => {
  const [filter, setFilter] = useState<CardFilter>('all');
  const [search, setSearch] = useState('');
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [sheetCardId, setSheetCardId] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<StoryCard | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('identity');
  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [traitDraft, setTraitDraft] = useState('');

  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!initialFocusedCardId) return;
    const match = cards.find((c) => c.id === initialFocusedCardId);
    if (match) {
      if (match.cardType === 'character' || match.wikiCategory === 'character') {
        setSheetCardId(match.id);
      } else {
        setEditingCard({ ...match });
        setIsCreatingNew(false);
        setEditorTab('identity');
      }
    }
    onConsumeFocusedCardId?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFocusedCardId]);

  const characterCards = useMemo(
    () => cards.filter((c) => c.cardType === 'character' || c.wikiCategory === 'character'),
    [cards]
  );

  const activeSheetCard = useMemo(
    () => (sheetCardId ? cards.find((c) => c.id === sheetCardId) || null : null),
    [cards, sheetCardId]
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((card) => {
      if (filter !== 'all' && card.cardType !== filter) return false;
      if (!q) return true;
      return (
        card.title.toLowerCase().includes(q) ||
        (card.subtitle || '').toLowerCase().includes(q) ||
        (card.notes || '').toLowerCase().includes(q) ||
        (card.traits || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [cards, filter, search]);

  const handleDuplicate = (card: StoryCard) => {
    const now = Date.now();
    const copy: StoryCard = {
      ...card,
      id: `card-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${card.title || 'Untitled'} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    onAddCard(copy);
  };

  const handleOpenNewCard = (cardType: StoryCard['cardType'] = 'character') => {
    setEditingCard(createDraftCard(ownerId, cardType));
    setIsCreatingNew(true);
    setEditorTab('identity');
    setPreviewFlipped(false);
  };

  const handleCreateNewCharacterSheet = () => {
    const draft = createDraftCard(ownerId, 'character');
    draft.title = 'Untitled Character';
    onAddCard(draft);
    setSheetCardId(draft.id);
  };

  const handleSaveEditor = () => {
    if (!editingCard) return;
    const finalized: StoryCard = {
      ...editingCard,
      title: editingCard.title.trim() || 'Untitled Card',
      updatedAt: Date.now(),
    };
    if (isCreatingNew) {
      onAddCard(finalized);
    } else {
      onUpdateCard(finalized);
    }
    setEditingCard(null);
    setIsCreatingNew(false);
  };

  if (activeSheetCard) {
    return (
      <CharacterSheetBuilder
        card={activeSheetCard}
        allCharacterCards={characterCards}
        allWorldCards={cards}
        onSelectCard={(id) => setSheetCardId(id)}
        onCreateNewCharacter={handleCreateNewCharacterSheet}
        onUpdateCard={onUpdateCard}
        onDuplicateCard={handleDuplicate}
        onDeleteCard={onDeleteCard}
        onClose={() => setSheetCardId(null)}
      />
    );
  }

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-6 md:py-8 space-y-6">
        {/* Header & Actions */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div className="space-y-1">
            <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight">
              Story Wiki &amp; Cards
            </h1>
            <p className="text-xs md:text-sm text-[var(--text-muted)]">
              Build flippable world cards, custom artwork, and modular character sheets for your story.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateNewCharacterSheet}
              className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium hover:border-[var(--accent-primary)] inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>New Character Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenNewCard(filter === 'all' ? 'character' : filter)}
              className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Story Card</span>
            </button>
          </div>
        </div>

        {/* Filters + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FILTER_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cards, traits, lore..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        {/* Cards Grid */}
        {filteredCards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 py-14 px-6 text-center space-y-3">
            <Sparkles className="w-6 h-6 text-[var(--accent-primary)] mx-auto opacity-80" />
            <div className="space-y-1">
              <h2 className="font-editorial text-lg font-medium">No matching story cards yet</h2>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Create a flippable world card for characters, locations, relics, or lore—or launch a full 3-column Character Sheet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenNewCard('character')}
              className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
            >
              Create First Card
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredCards.map((card, index) => {
              const isCharacter =
                card.cardType === 'character' || card.wikiCategory === 'character';
              return (
                <div key={card.id} className="flex flex-col gap-2.5">
                  <StoryCardRenderer
                    card={card}
                    cardNo={String(index + 1).padStart(2, '0')}
                    totalNo={String(filteredCards.length).padStart(2, '0')}
                    flipped={Boolean(flippedIds[card.id])}
                    onToggleFlip={() =>
                      setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                    }
                    interactive
                    onEditClick={() => {
                      setEditingCard({ ...card });
                      setIsCreatingNew(false);
                      setEditorTab('identity');
                      setPreviewFlipped(false);
                    }}
                    onDuplicateClick={() => handleDuplicate(card)}
                    onDeleteClick={() => onDeleteCard(card.id)}
                  />
                  {isCharacter && (
                    <button
                      type="button"
                      onClick={() => setSheetCardId(card.id)}
                      className="w-full py-2 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>Open Modular Character Sheet</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full Story Card Editor Modal */}
      {editingCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isCreatingNew ? 'Create Story Card' : 'Edit Story Card'}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-lg font-medium">
                  {isCreatingNew ? 'Create Story Card' : `Edit: ${editingCard.title || 'Story Card'}`}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Customize identity, template frame, paper tone, artwork, and flip-side notes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingCard(null);
                  setIsCreatingNew(false);
                }}
                aria-label="Close card editor"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body: Left Controls + Right Live Preview */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] overflow-hidden">
              {/* Left Editor Controls */}
              <div className="flex flex-col min-h-0 border-r border-[var(--border-hairline)]">
                <div className="px-4 pt-2 border-b border-[var(--border-hairline)] flex items-center gap-1 overflow-x-auto shrink-0">
                  {(
                    [
                      { id: 'identity', label: 'Identity' },
                      { id: 'style', label: 'Card Style' },
                      { id: 'artwork', label: 'Artwork & Sketch' },
                      { id: 'details', label: 'Traits & Stats' },
                      { id: 'back', label: 'Flip Side' },
                    ] as { id: EditorTab; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEditorTab(t.id)}
                      className={`px-3 py-2 text-xs whitespace-nowrap border-b-2 transition-colors ${
                        editorTab === t.id
                          ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {editorTab === 'identity' && (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Title</span>
                          <input
                            type="text"
                            value={editingCard.title}
                            onChange={(e) =>
                              setEditingCard({ ...editingCard, title: e.target.value })
                            }
                            placeholder="e.g. Elias Vance"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          />
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Card Type</span>
                          <select
                            value={editingCard.cardType}
                            onChange={(e) => {
                              const nextType = e.target.value as StoryCard['cardType'];
                              setEditingCard({
                                ...editingCard,
                                cardType: nextType,
                                wikiCategory: defaultWikiCategory(nextType),
                              });
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            <option value="character">Character</option>
                            <option value="scene">Location / Scene</option>
                            <option value="item">Relic / Object</option>
                            <option value="lore">World Lore</option>
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Subtitle / Role</span>
                          <input
                            type="text"
                            value={editingCard.subtitle}
                            onChange={(e) =>
                              setEditingCard({ ...editingCard, subtitle: e.target.value })
                            }
                            placeholder="Archivist · Beacon Point"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          />
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Card Code</span>
                          <input
                            type="text"
                            value={editingCard.cardCode || ''}
                            onChange={(e) =>
                              setEditingCard({ ...editingCard, cardCode: e.target.value })
                            }
                            placeholder="ARC-01"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1 text-xs">
                        <span className="text-[var(--text-muted)]">Summary Notes</span>
                        <textarea
                          rows={4}
                          value={editingCard.notes}
                          onChange={(e) =>
                            setEditingCard({ ...editingCard, notes: e.target.value })
                          }
                          placeholder="Key description, voice, atmosphere, or significance..."
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs resize-y"
                        />
                      </label>

                      <div className="space-y-1.5">
                        <span className="text-xs text-[var(--text-muted)]">Accent Ink</span>
                        <div className="flex items-center gap-2">
                          {ACCENT_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setEditingCard({ ...editingCard, accentHex: hex })}
                              style={{ backgroundColor: hex }}
                              className={`w-6 h-6 rounded-full border ${
                                editingCard.accentHex === hex
                                  ? 'ring-2 ring-offset-2 ring-[var(--text-primary)]'
                                  : 'border-white/30'
                              }`}
                            />
                          ))}
                          <input
                            type="color"
                            value={editingCard.accentHex || '#C25224'}
                            onChange={(e) =>
                              setEditingCard({ ...editingCard, accentHex: e.target.value })
                            }
                            className="w-7 h-7 rounded cursor-pointer border border-[var(--border-hairline)]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {editorTab === 'style' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Card Template</span>
                          <select
                            value={editingCard.templateStyle || 'trading'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                templateStyle: e.target.value as CardTemplateStyle,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {TEMPLATE_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Frame Style</span>
                          <select
                            value={editingCard.frameStyle || 'archival'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                frameStyle: e.target.value as CardFrameStyle,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {FRAME_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Paper Tone</span>
                          <select
                            value={editingCard.paperTone || 'aged-cream'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                paperTone: e.target.value as CardPaperTone,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {PAPER_TONE_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Typography</span>
                          <select
                            value={editingCard.cardFont || 'editorial'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                cardFont: e.target.value as CardFontStyle,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {FONT_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      {editingCard.paperTone === 'custom' && (
                        <div className="grid grid-cols-2 gap-3">
                          <label className="space-y-1 text-xs">
                            <span className="text-[var(--text-muted)]">Custom Paper Hex</span>
                            <input
                              type="color"
                              value={editingCard.paperHex || '#F4EDE0'}
                              onChange={(e) =>
                                setEditingCard({ ...editingCard, paperHex: e.target.value })
                              }
                              className="w-full h-9 rounded border border-[var(--border-hairline)]"
                            />
                          </label>
                          <label className="space-y-1 text-xs">
                            <span className="text-[var(--text-muted)]">Custom Ink Hex</span>
                            <input
                              type="color"
                              value={editingCard.inkHex || '#1E1A16'}
                              onChange={(e) =>
                                setEditingCard({ ...editingCard, inkHex: e.target.value })
                              }
                              className="w-full h-9 rounded border border-[var(--border-hairline)]"
                            />
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Surface Texture</span>
                          <select
                            value={editingCard.cardTexture || 'none'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                cardTexture: e.target.value as CardTexture,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {TEXTURE_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Corner Radius</span>
                          <select
                            value={editingCard.cornerRadius || 'soft'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                cornerRadius: e.target.value as CardCornerRadius,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {CORNER_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Art Layout</span>
                          <select
                            value={editingCard.artLayout || 'framed'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                artLayout: e.target.value as CardArtLayout,
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {ART_LAYOUT_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Art Shape</span>
                          <select
                            value={editingCard.artShape || 'rounded'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                artShape: e.target.value as CardArtShape,
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {ART_SHAPE_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-[var(--text-muted)]">Art Height</span>
                          <select
                            value={editingCard.artHeight || 'standard'}
                            onChange={(e) =>
                              setEditingCard({
                                ...editingCard,
                                artHeight: e.target.value as CardArtHeight,
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          >
                            {ART_HEIGHT_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  )}

                  {editorTab === 'artwork' && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCard({ ...editingCard, artMode: 'image' })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border ${
                            (editingCard.artMode || 'image') === 'image'
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                          }`}
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          Photo / Upload
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCard({ ...editingCard, artMode: 'drawing' })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border ${
                            editingCard.artMode === 'drawing'
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                          }`}
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          Hand Sketch
                        </button>
                      </div>

                      {(editingCard.artMode || 'image') === 'image' ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => uploadInputRef.current?.click()}
                              className="px-3.5 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1.5"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              Upload Image
                            </button>
                            {editingCard.imageUrl && (
                              <button
                                type="button"
                                onClick={() => setEditingCard({ ...editingCard, imageUrl: '' })}
                                className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]"
                              >
                                Remove Image
                              </button>
                            )}
                            <input
                              ref={uploadInputRef}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const dataUrl = await readImageFile(f);
                                setEditingCard((prev) =>
                                  prev ? { ...prev, imageUrl: dataUrl, artMode: 'image' } : prev
                                );
                                e.target.value = '';
                              }}
                            />
                          </div>
                          <label className="block space-y-1 text-xs">
                            <span className="text-[var(--text-muted)]">Or Paste Image URL</span>
                            <input
                              type="url"
                              value={
                                editingCard.imageUrl?.startsWith('data:')
                                  ? ''
                                  : editingCard.imageUrl || ''
                              }
                              onChange={(e) =>
                                setEditingCard({ ...editingCard, imageUrl: e.target.value })
                              }
                              placeholder="https://..."
                              className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                            />
                          </label>
                        </div>
                      ) : (
                        <CardSketchCanvas
                          value={editingCard.drawingDataUrl}
                          backdropImageUrl={editingCard.imageUrl}
                          accentHex={editingCard.accentHex || '#C25224'}
                          onChange={(dataUrl) =>
                            setEditingCard({
                              ...editingCard,
                              drawingDataUrl: dataUrl,
                              artMode: 'drawing',
                            })
                          }
                        />
                      )}
                    </div>
                  )}

                  {editorTab === 'details' && (
                    <div className="space-y-4">
                      {/* Traits */}
                      <div className="space-y-2">
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                          Traits &amp; Keywords
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(editingCard.traits || []).map((t, idx) => (
                            <span
                              key={`${t}-${idx}`}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                            >
                              {t}
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingCard({
                                    ...editingCard,
                                    traits: editingCard.traits.filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={traitDraft}
                            onChange={(e) => setTraitDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = traitDraft.trim();
                                if (!val) return;
                                setEditingCard({
                                  ...editingCard,
                                  traits: [...editingCard.traits, val],
                                });
                                setTraitDraft('');
                              }
                            }}
                            placeholder="Add trait + Enter..."
                            className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                          />
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[var(--text-muted)]">
                            Stats &amp; Meters
                          </span>
                          <label className="inline-flex items-center gap-1.5 text-xs">
                            <input
                              type="checkbox"
                              checked={Boolean(editingCard.showRadarChart)}
                              onChange={(e) =>
                                setEditingCard({
                                  ...editingCard,
                                  showRadarChart: e.target.checked,
                                })
                              }
                            />
                            <span>Radar chart</span>
                          </label>
                        </div>
                        {(editingCard.stats || []).map((st, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={st.label}
                              onChange={(e) =>
                                setEditingCard({
                                  ...editingCard,
                                  stats: editingCard.stats.map((s, i) =>
                                    i === idx ? { ...s, label: e.target.value } : s
                                  ),
                                })
                              }
                              className="w-28 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                            />
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={st.value}
                              onChange={(e) =>
                                setEditingCard({
                                  ...editingCard,
                                  stats: editingCard.stats.map((s, i) =>
                                    i === idx ? { ...s, value: Number(e.target.value) } : s
                                  ),
                                })
                              }
                              className="flex-1"
                            />
                            <span className="text-xs font-mono-nums w-7 text-right">
                              {st.value}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCard({
                                  ...editingCard,
                                  stats: editingCard.stats.filter((_, i) => i !== idx),
                                })
                              }
                            >
                              <X className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingCard({
                              ...editingCard,
                              stats: [...editingCard.stats, { label: 'Stat', value: 70 }],
                            })
                          }
                          className="text-xs font-medium text-[var(--accent-primary)] inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Stat
                        </button>
                      </div>
                    </div>
                  )}

                  {editorTab === 'back' && (
                    <div className="space-y-3.5">
                      <label className="block space-y-1 text-xs">
                        <span className="text-[var(--text-muted)]">Back Side Heading</span>
                        <input
                          type="text"
                          value={editingCard.backTitle || ''}
                          onChange={(e) =>
                            setEditingCard({ ...editingCard, backTitle: e.target.value })
                          }
                          placeholder="Secrets, Backstory & Continuity"
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                        />
                      </label>
                      <label className="block space-y-1 text-xs">
                        <span className="text-[var(--text-muted)]">Back Side Notes</span>
                        <textarea
                          rows={6}
                          value={editingCard.backNotes || ''}
                          onChange={(e) =>
                            setEditingCard({ ...editingCard, backNotes: e.target.value })
                          }
                          placeholder="Hidden motives, plot secrets, or archival details..."
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs resize-y"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Live Preview */}
              <div className="bg-[var(--bg-canvas)] p-5 overflow-y-auto flex flex-col items-center justify-start gap-3">
                <div className="w-full flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5" />
                    Live Card Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewFlipped((v) => !v)}
                    className="text-[var(--accent-primary)] font-medium hover:underline"
                  >
                    {previewFlipped ? 'Show Front' : 'Flip to Back'}
                  </button>
                </div>
                <div className="w-full max-w-sm">
                  <StoryCardRenderer
                    card={{
                      ...editingCard,
                      title: editingCard.title || 'Untitled Card',
                    }}
                    cardNo="01"
                    totalNo={String(Math.max(1, cards.length)).padStart(2, '0')}
                    flipped={previewFlipped}
                    onToggleFlip={() => setPreviewFlipped((v) => !v)}
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingCard(null);
                  setIsCreatingNew(false);
                }}
                className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEditor}
                className="px-5 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
              >
                {isCreatingNew ? 'Create Card' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
