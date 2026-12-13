import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Eye,
  FileSpreadsheet,
  Image as ImageIcon,
  MoreHorizontal,
  PenTool,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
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

type CardTypeGroup = {
  id: StoryCard['cardType'];
  label: string;
  singular: string;
};

const GROUPS: CardTypeGroup[] = [
  { id: 'character', label: 'People', singular: 'Character' },
  { id: 'scene', label: 'Places', singular: 'Place' },
  { id: 'item', label: 'Objects', singular: 'Object' },
  { id: 'lore', label: 'Lore', singular: 'Lore' },
];

const TEMPLATE_OPTIONS: { id: CardTemplateStyle; label: string }[] = [
  { id: 'profile', label: 'Character Profile' },
  { id: 'trading', label: 'Trading Card' },
  { id: 'rpg', label: 'RPG Sheet' },
  { id: 'scene', label: 'Scene & Place' },
  { id: 'freeform', label: 'Freeform Folio' },
];

const FRAME_OPTIONS: { id: CardFrameStyle; label: string }[] = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'archival', label: 'Archival' },
  { id: 'woodcut', label: 'Woodcut' },
  { id: 'celestial', label: 'Celestial' },
  { id: 'parchment', label: 'Parchment' },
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
];

const ART_LAYOUT_OPTIONS: { id: CardArtLayout; label: string }[] = [
  { id: 'framed', label: 'Framed' },
  { id: 'top-banner', label: 'Top Banner' },
  { id: 'full-bleed', label: 'Full Bleed' },
  { id: 'none', label: 'Text Only' },
];

const ART_SHAPE_OPTIONS: { id: CardArtShape; label: string }[] = [
  { id: 'rounded', label: 'Rectangle' },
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

function createNewEntry(ownerId: string, cardType: StoryCard['cardType'] = 'character'): StoryCard {
  const now = Date.now();
  const defaultTitle =
    cardType === 'character'
      ? 'Untitled character'
      : cardType === 'scene'
      ? 'Untitled place'
      : cardType === 'item'
      ? 'Untitled object'
      : 'Untitled note';

  return {
    id: `card-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    ownerId,
    cardType,
    wikiCategory: defaultWikiCategory(cardType),
    templateStyle: cardType === 'character' ? 'profile' : cardType === 'scene' ? 'scene' : 'trading',
    frameStyle: 'minimal',
    paperTone: 'aged-cream',
    cardFont: 'editorial',
    cardTexture: 'none',
    cornerRadius: 'sharp',
    artLayout: 'framed',
    artShape: 'rounded',
    artHeight: 'standard',
    artMode: 'image',
    showTraitsRow: true,
    showHeaderBadge: true,
    showSummaryNotes: true,
    title: defaultTitle,
    subtitle: '',
    notes: '',
    accentHex: '#C25224',
    traits: [],
    stats:
      cardType === 'character'
        ? [
            { label: 'Resolve', value: 75 },
            { label: 'Intuition', value: 80 },
          ]
        : [],
    customFields: [],
    backTitle: 'Private Notes & Secrets',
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
  const [search, setSearch] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(() => cards[0]?.id ?? null);
  const [sheetCardId, setSheetCardId] = useState<string | null>(null);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showCardPreviewModal, setShowCardPreviewModal] = useState(false);
  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [showArtworkControls, setShowArtworkControls] = useState(false);
  const [artworkMode, setArtworkMode] = useState<'image' | 'sketch'>('image');
  const [traitDraft, setTraitDraft] = useState('');
  const [mobileShowIndex, setMobileShowIndex] = useState(false);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!initialFocusedCardId) return;
    const match = cards.find((c) => c.id === initialFocusedCardId);
    if (match) {
      setSelectedCardId(match.id);
      if (match.cardType === 'character' || match.wikiCategory === 'character') {
        setSheetCardId(match.id);
      }
    }
    onConsumeFocusedCardId?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFocusedCardId]);

  // Keep selection valid when cards are added or removed
  useEffect(() => {
    if (selectedCardId && cards.some((c) => c.id === selectedCardId)) return;
    setSelectedCardId(cards[0]?.id ?? null);
  }, [cards, selectedCardId]);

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
    if (!q) return cards;
    return cards.filter(
      (card) =>
        card.title.toLowerCase().includes(q) ||
        (card.subtitle || '').toLowerCase().includes(q) ||
        (card.notes || '').toLowerCase().includes(q) ||
        (card.traits || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [cards, search]);

  const groupedCards = useMemo(() => {
    return GROUPS.map((group) => ({
      ...group,
      items: filteredCards.filter((c) => c.cardType === group.id),
    }));
  }, [filteredCards]);

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) || filteredCards[0] || null,
    [cards, filteredCards, selectedCardId]
  );

  const updateSelected = (patch: Partial<StoryCard>) => {
    if (!selectedCard) return;
    onUpdateCard({
      ...selectedCard,
      ...patch,
      updatedAt: Date.now(),
    });
  };

  const handleCreateEntry = (cardType: StoryCard['cardType'], openSheet = false) => {
    const entry = createNewEntry(ownerId, cardType);
    onAddCard(entry);
    setSelectedCardId(entry.id);
    setShowNewMenu(false);
    setMobileShowIndex(false);
    if (openSheet) {
      setSheetCardId(entry.id);
    }
  };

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
    setSelectedCardId(copy.id);
    setShowMoreMenu(false);
  };

  const handleDeleteSelected = (cardId: string) => {
    const remaining = cards.filter((c) => c.id !== cardId);
    setSelectedCardId(remaining[0]?.id ?? null);
    onDeleteCard(cardId);
    setShowMoreMenu(false);
  };

  if (activeSheetCard) {
    return (
      <CharacterSheetBuilder
        card={activeSheetCard}
        allCharacterCards={characterCards}
        allWorldCards={cards}
        onSelectCard={(id) => {
          setSheetCardId(id);
          setSelectedCardId(id);
        }}
        onCreateNewCharacter={() => handleCreateEntry('character', true)}
        onUpdateCard={onUpdateCard}
        onDuplicateCard={handleDuplicate}
        onDeleteCard={(id) => {
          onDeleteCard(id);
          setSheetCardId(null);
        }}
        onClose={() => setSheetCardId(null)}
      />
    );
  }

  const activeMediaUrl =
    selectedCard?.artMode === 'drawing' && selectedCard?.drawingDataUrl
      ? selectedCard.drawingDataUrl
      : selectedCard?.imageUrl || selectedCard?.drawingDataUrl || '';

  const isSelectedCharacter = Boolean(
    selectedCard && (selectedCard.cardType === 'character' || selectedCard.wikiCategory === 'character')
  );

  return (
    <div className="flex-1 h-full min-h-0 flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Tinted Index Rail (Bear / Notion pattern) */}
      <aside
        aria-label="World wiki index"
        className={`${
          mobileShowIndex ? 'flex absolute inset-y-0 left-0 z-30 w-72 shadow-lg' : 'hidden md:flex'
        } md:static md:w-64 lg:w-72 shrink-0 flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-hairline)] overflow-hidden`}
      >
        {/* Rail Header: Search + New */}
        <div className="px-3.5 py-3 border-b border-[var(--border-hairline)] flex items-center gap-2 shrink-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter entries..."
              aria-label="Filter world entries"
              className="w-full pl-7 pr-2 py-1 rounded-[4px] bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/75 focus:outline-none focus:bg-[var(--bg-canvas)]/70"
            />
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowNewMenu((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            {showNewMenu && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setShowNewMenu(false)} />
                <div className="absolute right-0 mt-1.5 w-48 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg py-1 z-30">
                  {GROUPS.map((group) => (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => handleCreateEntry(group.id)}
                      className="w-full px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center justify-between"
                    >
                      <span>New {group.singular}</span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-[var(--border-hairline)]" />
                  <button
                    type="button"
                    onClick={() => handleCreateEntry('character', true)}
                    className="w-full px-3 py-1.5 text-left text-xs text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] font-medium"
                  >
                    New Character Sheet
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Grouped Plain-Text Index */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
          {cards.length === 0 ? (
            <div className="px-2 py-8 text-xs text-[var(--text-muted)] leading-relaxed">
              No entries yet. Use <span className="text-[var(--text-primary)] font-medium">New</span> above to add a character, place, object, or lore note.
            </div>
          ) : filteredCards.length === 0 ? (
            <div className="px-2 py-6 text-xs text-[var(--text-muted)]">
              No entries match &ldquo;{search}&rdquo;.
            </div>
          ) : (
            groupedCards.map((group) => {
              if (group.items.length === 0) return null;
              return (
                <div key={group.id} className="space-y-0.5">
                  <div className="px-2 pb-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    <span>{group.label}</span>
                    <span className="font-mono-nums opacity-70">{group.items.length}</span>
                  </div>
                  {group.items.map((entry) => {
                    const active = selectedCard?.id === entry.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setSelectedCardId(entry.id);
                          setShowArtworkControls(false);
                          setMobileShowIndex(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-[4px] text-left transition-colors block ${
                          active
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/50'
                        }`}
                      >
                        <div className="text-xs truncate">{entry.title || 'Untitled'}</div>
                        {entry.subtitle && (
                          <div className="text-[11px] opacity-70 truncate mt-0.5">
                            {entry.subtitle}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Open Editorial Page */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto bg-[var(--bg-canvas)]">
        {/* Mobile index toggle bar */}
        <div className="md:hidden px-5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileShowIndex((v) => !v)}
            className="text-xs font-medium text-[var(--text-primary)]"
          >
            {mobileShowIndex ? 'Close Index' : `Index (${cards.length})`}
          </button>
          <button
            type="button"
            onClick={() => handleCreateEntry('character')}
            className="text-xs font-medium text-[var(--accent-primary)]"
          >
            + New Entry
          </button>
        </div>

        {!selectedCard ? (
          <div className="max-w-[64ch] mx-auto px-6 md:px-10 py-20 space-y-5">
            <h1 className="font-editorial text-3xl font-medium tracking-tight">Story Wiki</h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Keep characters, places, objects, and world notes together in one quiet index.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleCreateEntry('character')}
                className="px-3.5 py-2 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
              >
                New Character
              </button>
              <button
                type="button"
                onClick={() => handleCreateEntry('scene')}
                className="px-3.5 py-2 rounded-[4px] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                New Place
              </button>
              <button
                type="button"
                onClick={() => handleCreateEntry('lore')}
                className="px-3.5 py-2 rounded-[4px] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                New Lore Note
              </button>
            </div>
          </div>
        ) : (
          <article className="max-w-[68ch] mx-auto px-6 md:px-10 py-8 md:py-10 space-y-8">
            {/* Quiet Top Utility Line (max 4 controls) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                <select
                  aria-label="Entry type"
                  value={selectedCard.cardType}
                  onChange={(e) => {
                    const nextType = e.target.value as StoryCard['cardType'];
                    updateSelected({
                      cardType: nextType,
                      wikiCategory: defaultWikiCategory(nextType),
                    });
                  }}
                  className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
                >
                  <option value="character">Person / Character</option>
                  <option value="scene">Place / Location</option>
                  <option value="item">Object / Relic</option>
                  <option value="lore">Lore / Note</option>
                </select>
                <span aria-hidden="true">·</span>
                <input
                  type="text"
                  value={selectedCard.cardCode || ''}
                  onChange={(e) => updateSelected({ cardCode: e.target.value })}
                  placeholder="Ref code"
                  aria-label="Reference code"
                  className="w-20 bg-transparent font-mono-nums text-[11px] text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/55 focus:outline-none focus:text-[var(--text-primary)]"
                />
              </div>

              <div className="flex items-center gap-2">
                {isSelectedCharacter && (
                  <button
                    type="button"
                    onClick={() => setSheetCardId(selectedCard.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Character Sheet</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setPreviewFlipped(false);
                    setShowCardPreviewModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Card</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowMoreMenu((v) => !v)}
                    aria-label="Entry actions"
                    className="p-1.5 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {showMoreMenu && (
                    <>
                      <div className="fixed inset-0 z-20" onClick={() => setShowMoreMenu(false)} />
                      <div className="absolute right-0 mt-1.5 w-44 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg py-1 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            setPreviewFlipped(false);
                            setShowCardPreviewModal(true);
                          }}
                          className="w-full px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-2"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>Card style &amp; flip</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(selectedCard)}
                          className="w-full px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-2"
                        >
                          <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>Duplicate</span>
                        </button>
                        <div className="my-1 border-t border-[var(--border-hairline)]" />
                        <button
                          type="button"
                          onClick={() => handleDeleteSelected(selectedCard.id)}
                          className="w-full px-3 py-1.5 text-left text-xs text-[#B9382C] hover:bg-[var(--bg-elevated)] flex items-center gap-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete entry</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Editorial Title + Subtitle + Optional Portrait */}
            <header className="space-y-5">
              {activeMediaUrl && (
                <div className="group relative">
                  <img
                    src={activeMediaUrl}
                    alt={selectedCard.title || 'Entry artwork'}
                    className="w-full max-h-[340px] object-cover rounded-[2px] border border-[var(--border-hairline)]"
                  />
                  <div className="mt-2 flex items-center gap-3 text-xs text-[var(--text-muted)]">
                    <button
                      type="button"
                      onClick={() => {
                        setArtworkMode('image');
                        setShowArtworkControls((v) => !v);
                      }}
                      className="hover:text-[var(--text-primary)]"
                    >
                      Replace image
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setArtworkMode('sketch');
                        setShowArtworkControls(true);
                      }}
                      className="hover:text-[var(--text-primary)]"
                    >
                      Sketch
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelected({ imageUrl: '', drawingDataUrl: '', artMode: 'image' })
                      }
                      className="hover:text-[#B9382C]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <input
                  type="text"
                  value={selectedCard.title}
                  onChange={(e) => updateSelected({ title: e.target.value })}
                  placeholder="Untitled entry"
                  aria-label="Entry title"
                  className="w-full bg-transparent font-editorial text-3xl md:text-4xl font-medium tracking-tight text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/45 focus:outline-none"
                />
                <input
                  type="text"
                  value={selectedCard.subtitle || ''}
                  onChange={(e) => updateSelected({ subtitle: e.target.value })}
                  placeholder="Role, place, or short epithet..."
                  aria-label="Entry subtitle"
                  className="w-full bg-transparent text-sm text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/55 focus:outline-none"
                />
              </div>

              {!activeMediaUrl && !showArtworkControls && (
                <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Add image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setArtworkMode('sketch');
                      setShowArtworkControls(true);
                    }}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>Draw sketch</span>
                  </button>
                </div>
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
                  updateSelected({ imageUrl: dataUrl, artMode: 'image' });
                  setShowArtworkControls(false);
                  e.target.value = '';
                }}
              />

              {showArtworkControls && (
                <div className="pt-3 pb-4 border-y border-[var(--border-hairline)] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() => setArtworkMode('image')}
                        className={
                          artworkMode === 'image'
                            ? 'font-medium text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }
                      >
                        Upload or URL
                      </button>
                      <button
                        type="button"
                        onClick={() => setArtworkMode('sketch')}
                        className={
                          artworkMode === 'sketch'
                            ? 'font-medium text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }
                      >
                        Hand Sketch
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowArtworkControls(false)}
                      aria-label="Close artwork controls"
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Done
                    </button>
                  </div>

                  {artworkMode === 'image' ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => uploadInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Choose file</span>
                      </button>
                      <input
                        type="url"
                        value={selectedCard.imageUrl?.startsWith('data:') ? '' : selectedCard.imageUrl || ''}
                        onChange={(e) =>
                          updateSelected({ imageUrl: e.target.value, artMode: 'image' })
                        }
                        placeholder="Or paste image URL (https://...)"
                        className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>
                  ) : (
                    <CardSketchCanvas
                      value={selectedCard.drawingDataUrl}
                      backdropImageUrl={selectedCard.imageUrl}
                      accentHex={selectedCard.accentHex || '#C25224'}
                      onChange={(dataUrl) =>
                        updateSelected({ drawingDataUrl: dataUrl, artMode: 'drawing' })
                      }
                    />
                  )}
                </div>
              )}
            </header>

            {/* Overview / Prose Notes — Completely Borderless */}
            <section className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
              <h2 className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] pt-4">
                Notes
              </h2>
              <textarea
                rows={6}
                value={selectedCard.notes || ''}
                onChange={(e) => updateSelected({ notes: e.target.value })}
                placeholder="Write background, voice, physical details, or role in the story..."
                className="w-full bg-transparent font-editorial text-[16px] leading-[1.75] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/50 focus:outline-none resize-none"
              />
            </section>

            {/* Traits — Unboxed Inline List (Zero Pills) */}
            <section className="pt-6 border-t border-[var(--border-hairline)] space-y-3">
              <h2 className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Traits &amp; Keywords
              </h2>
              {(selectedCard.traits || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-[var(--text-primary)]">
                  {(selectedCard.traits || []).map((trait, idx) => (
                    <React.Fragment key={`${trait}-${idx}`}>
                      <span className="group inline-flex items-center gap-1">
                        <span>{trait}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelected({
                              traits: selectedCard.traits.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label={`Remove trait ${trait}`}
                          className="opacity-35 group-hover:opacity-100 hover:text-[#B9382C]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                      {idx < selectedCard.traits.length - 1 && (
                        <span className="text-[var(--text-muted)]/60" aria-hidden="true">
                          ·
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
              <input
                type="text"
                value={traitDraft}
                onChange={(e) => setTraitDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const val = traitDraft.trim();
                    if (!val) return;
                    updateSelected({ traits: [...(selectedCard.traits || []), val] });
                    setTraitDraft('');
                  }
                }}
                placeholder="Add a trait and press Enter..."
                className="w-full bg-transparent py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 border-b border-transparent focus:border-[var(--border-hairline)] focus:outline-none"
              />
            </section>

            {/* Attributes & Meters — Clean Hairline Rows */}
            <section className="pt-6 border-t border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Attributes
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    updateSelected({
                      stats: [...(selectedCard.stats || []), { label: 'Attribute', value: 50 }],
                    })
                  }
                  className="text-xs text-[var(--accent-primary)] hover:underline"
                >
                  + Add attribute
                </button>
              </div>

              {(selectedCard.stats || []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No attributes added.</p>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]/60">
                  {(selectedCard.stats || []).map((st, idx) => (
                    <div
                      key={`${st.label}-${idx}`}
                      className="group py-2.5 flex items-center gap-4"
                    >
                      <input
                        type="text"
                        value={st.label}
                        onChange={(e) => {
                          const next = [...(selectedCard.stats || [])];
                          next[idx] = { ...st, label: e.target.value };
                          updateSelected({ stats: next });
                        }}
                        className="w-32 sm:w-40 bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                      />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={st.value}
                        onChange={(e) => {
                          const next = [...(selectedCard.stats || [])];
                          next[idx] = { ...st, value: Number(e.target.value) };
                          updateSelected({ stats: next });
                        }}
                        className="flex-1 accent-[var(--accent-primary)]"
                      />
                      <span className="w-8 text-right font-mono-nums text-xs text-[var(--text-muted)]">
                        {st.value}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelected({
                            stats: (selectedCard.stats || []).filter((_, i) => i !== idx),
                          })
                        }
                        aria-label={`Remove ${st.label}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[var(--text-muted)] hover:text-[#B9382C] transition-opacity"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Private / Flip-Side Notes */}
            <section className="pt-6 border-t border-[var(--border-hairline)] space-y-2 pb-8">
              <input
                type="text"
                value={selectedCard.backTitle || 'Private Notes & Secrets'}
                onChange={(e) => updateSelected({ backTitle: e.target.value })}
                aria-label="Private notes section title"
                className="w-full bg-transparent text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] focus:outline-none focus:text-[var(--text-primary)]"
              />
              <textarea
                rows={4}
                value={selectedCard.backNotes || ''}
                onChange={(e) => updateSelected({ backNotes: e.target.value })}
                placeholder="Hidden motives, spoilers, or back-of-card lore..."
                className="w-full bg-transparent font-editorial text-[15px] leading-[1.7] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/50 focus:outline-none resize-none"
              />
            </section>
          </article>
        )}
      </main>

      {/* Optional Flippable Story Card Preview & Style Modal */}
      {showCardPreviewModal && selectedCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Story Card Preview and Style"
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-4xl max-h-[88vh] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-lg font-medium">
                  {selectedCard.title || 'Story Card'}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Preview and adjust the flippable card layout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCardPreviewModal(false)}
                aria-label="Close card preview"
                className="p-1.5 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_1fr] overflow-hidden">
              <div className="overflow-y-auto p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)]">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-[var(--text-muted)]">Template</span>
                    <select
                      value={selectedCard.templateStyle || 'profile'}
                      onChange={(e) =>
                        updateSelected({ templateStyle: e.target.value as CardTemplateStyle })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                    >
                      {TEMPLATE_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-[var(--text-muted)]">Frame</span>
                    <select
                      value={selectedCard.frameStyle || 'minimal'}
                      onChange={(e) =>
                        updateSelected({ frameStyle: e.target.value as CardFrameStyle })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                    >
                      {FRAME_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-[var(--text-muted)]">Paper Tone</span>
                    <select
                      value={selectedCard.paperTone || 'aged-cream'}
                      onChange={(e) =>
                        updateSelected({ paperTone: e.target.value as CardPaperTone })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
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
                      value={selectedCard.cardFont || 'editorial'}
                      onChange={(e) =>
                        updateSelected({ cardFont: e.target.value as CardFontStyle })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                    >
                      {FONT_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-[var(--text-muted)]">Surface Texture</span>
                    <select
                      value={selectedCard.cardTexture || 'none'}
                      onChange={(e) =>
                        updateSelected({ cardTexture: e.target.value as CardTexture })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                    >
                      {TEXTURE_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-[var(--text-muted)]">Corners</span>
                    <select
                      value={selectedCard.cornerRadius || 'sharp'}
                      onChange={(e) =>
                        updateSelected({ cornerRadius: e.target.value as CardCornerRadius })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                    >
                      {CORNER_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="space-y-1 text-xs">
                    <span className="text-[var(--text-muted)]">Art Layout</span>
                    <select
                      value={selectedCard.artLayout || 'framed'}
                      onChange={(e) =>
                        updateSelected({ artLayout: e.target.value as CardArtLayout })
                      }
                      className="w-full px-2 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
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
                      value={selectedCard.artShape || 'rounded'}
                      onChange={(e) =>
                        updateSelected({ artShape: e.target.value as CardArtShape })
                      }
                      className="w-full px-2 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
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
                      value={selectedCard.artHeight || 'standard'}
                      onChange={(e) =>
                        updateSelected({ artHeight: e.target.value as CardArtHeight })
                      }
                      className="w-full px-2 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                    >
                      {ART_HEIGHT_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5 pt-1">
                  <span className="text-xs text-[var(--text-muted)]">Accent Ink</span>
                  <div className="flex items-center gap-2">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateSelected({ accentHex: hex })}
                        style={{ backgroundColor: hex }}
                        aria-label={`Select accent color ${hex}`}
                        className={`w-5 h-5 rounded-[2px] border ${
                          selectedCard.accentHex === hex
                            ? 'ring-2 ring-offset-2 ring-[var(--text-primary)]'
                            : 'border-black/15'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={selectedCard.accentHex || '#C25224'}
                      onChange={(e) => updateSelected({ accentHex: e.target.value })}
                      className="w-6 h-6 rounded-[2px] cursor-pointer border border-[var(--border-hairline)]"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedCard.showRadarChart)}
                    onChange={(e) => updateSelected({ showRadarChart: e.target.checked })}
                  />
                  <span>Show radar chart for attributes</span>
                </label>
              </div>

              <div className="overflow-y-auto p-6 bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-3">
                <div className="w-full max-w-[330px]">
                  <StoryCardRenderer
                    card={selectedCard}
                    cardNo="01"
                    totalNo={String(cards.length).padStart(2, '0')}
                    flipped={previewFlipped}
                    onToggleFlip={() => setPreviewFlipped((v) => !v)}
                    interactive={false}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewFlipped((v) => !v)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-4"
                >
                  {previewFlipped ? 'Show front' : 'Flip to back'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
