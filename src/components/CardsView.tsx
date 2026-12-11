import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ImagePlus,
  Layers,
  Loader2,
  PenTool,
  Plus,
  RotateCw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { DEFAULT_COVERS } from '../data/seedData';
import {
  CardArtHeight,
  CardArtLayout,
  CardArtShape,
  CardCornerRadius,
  CardCustomField,
  CardFontStyle,
  CardFrameStyle,
  CardFreeformBlock,
  CardPaperTone,
  CardSensoryItem,
  CardTemplateStyle,
  CardTexture,
  StoryCard,
  WikiCategory,
} from '../types';
import { buildDefaultCharacterSheet } from '../utils/characterSheetTemplates';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';
import { CardSketchCanvas } from './CardSketchCanvas';
import { SketchOpenNotebook } from './HandIllustrations';
import { StoryCardRenderer } from './StoryCardRenderer';
import { resolveWikiCategory } from './WikiReferencePane';

const CharacterSheetBuilder = React.lazy(() =>
  import('./CharacterSheetBuilder').then((m) => ({ default: m.CharacterSheetBuilder }))
);

interface CardsViewProps {
  cards: StoryCard[];
  ownerId: string;
  initialFocusedCardId?: string | null;
  onConsumeFocusedCardId?: () => void;
  onAddCard: (card: StoryCard) => void;
  onUpdateCard: (card: StoryCard) => void;
  onDeleteCard: (cardId: string) => void;
}

type StudioTab = 'front' | 'art' | 'stats' | 'back';

const ACCENTS = ['#D4A359', '#E5D3A3', '#60A5FA', '#8FB996', '#C85A32', '#9A4632', '#C084FC'];

const TEMPLATE_OPTIONS: { id: CardTemplateStyle; label: string; hint: string }[] = [
  { id: 'trading', label: 'Trading', hint: 'Vintage collectible' },
  { id: 'rpg', label: 'RPG Sheet', hint: 'Stats & radar' },
  { id: 'profile', label: 'Profile Sheet', hint: 'Portrait & bio' },
  { id: 'scene', label: 'Sensory Scene', hint: '5 senses grid' },
  { id: 'freeform', label: 'Unbound Canvas', hint: 'Custom blocks' },
];

const FRAME_OPTIONS: { id: CardFrameStyle; label: string }[] = [
  { id: 'woodcut', label: 'Woodcut Tarot' },
  { id: 'celestial', label: 'Celestial Gold' },
  { id: 'archival', label: 'Archival Stamp' },
  { id: 'parchment', label: 'Parchment Bevel' },
  { id: 'minimal', label: 'Minimal Edge' },
];

const PAPER_TONE_OPTIONS: { id: CardPaperTone; label: string; swatch: string }[] = [
  { id: 'aged-cream', label: 'Aged Cream', swatch: '#F4EDE0' },
  { id: 'midnight-ink', label: 'Midnight Ink', swatch: '#162238' },
  { id: 'sage-folio', label: 'Sage Folio', swatch: '#68867E' },
  { id: 'charcoal-press', label: 'Charcoal', swatch: '#18171A' },
  { id: 'theme', label: 'Theme Default', swatch: '#2B2B2F' },
  { id: 'custom', label: 'Custom Hex', swatch: '#D4A359' },
];

const ART_LAYOUT_OPTIONS: { id: CardArtLayout; label: string }[] = [
  { id: 'framed', label: 'Framed' },
  { id: 'full-bleed', label: 'Full-Bleed' },
  { id: 'top-banner', label: 'Banner' },
  { id: 'none', label: 'Text Only' },
];

const FONT_OPTIONS: { id: CardFontStyle; label: string }[] = [
  { id: 'editorial', label: 'Editorial' },
  { id: 'engraved', label: 'Engraved' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'sans', label: 'Modern Sans' },
];

const TEXTURE_OPTIONS: { id: CardTexture; label: string }[] = [
  { id: 'none', label: 'Smooth' },
  { id: 'dots', label: 'Dotted' },
  { id: 'grain', label: 'Paper Grain' },
  { id: 'ruled', label: 'Ruled' },
  { id: 'grid', label: 'Graph Grid' },
];

const CORNER_OPTIONS: { id: CardCornerRadius; label: string }[] = [
  { id: 'sharp', label: 'Sharp' },
  { id: 'soft', label: 'Soft' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'pill', label: 'Arch Pill' },
];

const BORDER_OPTIONS: { id: NonNullable<StoryCard['borderStyle']>; label: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'double', label: 'Double' },
  { id: 'dashed', label: 'Dashed' },
  { id: 'none', label: 'None' },
];

const ART_SHAPE_OPTIONS: { id: CardArtShape; label: string }[] = [
  { id: 'rounded', label: 'Frame' },
  { id: 'arch', label: 'Arch' },
  { id: 'circle', label: 'Medallion' },
  { id: 'polaroid', label: 'Polaroid' },
];

const ART_HEIGHT_OPTIONS: { id: CardArtHeight; label: string }[] = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'tall', label: 'Tall' },
];

const AI_STYLE_OPTIONS = [
  { id: 'woodcut-tarot', label: 'Woodcut Tarot' },
  { id: 'celestial-portrait', label: 'Celestial Portrait' },
  { id: 'minimal-editorial', label: 'Editorial Gouache' },
  { id: 'natural', label: 'Natural Press' },
];

const DEFAULT_SENSES: CardSensoryItem[] = [
  { sense: 'See', detail: '' },
  { sense: 'Hear', detail: '' },
  { sense: 'Feel', detail: '' },
  { sense: 'Smell', detail: '' },
  { sense: 'Taste', detail: '' },
];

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

async function compressUploadedImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size < 180_000) {
        resolve(raw);
        return;
      }
      void compressDataUrlForCloud(raw, 720).then(resolve);
    };
    reader.readAsDataURL(file);
  });
}

function defaultTemplateForType(t: StoryCard['cardType']): CardTemplateStyle {
  if (t === 'scene') return 'scene';
  if (t === 'lore') return 'freeform';
  if (t === 'character') return 'rpg';
  return 'trading';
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
  const [filterType, setFilterType] = useState<'all' | WikiCategory>('all');
  const [activeCharacterSheetId, setActiveCharacterSheetId] = useState<string | null>(null);
  const [showStudio, setShowStudio] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>('front');
  const [previewFlipped, setPreviewFlipped] = useState(false);

  const characterCards = useMemo(
    () => cards.filter((c) => c.cardType === 'character'),
    [cards]
  );

  const activeCharacterCard = useMemo(
    () => (activeCharacterSheetId ? cards.find((c) => c.id === activeCharacterSheetId) || null : null),
    [activeCharacterSheetId, cards]
  );

  const handleCreateAndOpenCharacterSheet = () => {
    const now = Date.now();
    const baseCard: StoryCard = {
      id: `card-char-${now}`,
      ownerId,
      cardType: 'character',
      templateStyle: 'profile',
      frameStyle: 'parchment',
      paperTone: 'aged-cream',
      cardFont: 'engraved',
      artLayout: 'framed',
      artMode: 'image',
      title: 'New Character',
      subtitle: 'Protagonist',
      notes: 'Write a short logline describing who this character is and where their story begins.',
      imageUrl: DEFAULT_COVERS[1].url,
      accentHex: '#D4A359',
      traits: ['Charming', 'Imaginative', 'Curious', 'Artistic'],
      stats: [
        { label: 'Resolve', value: 78 },
        { label: 'Intuition', value: 84 },
        { label: 'Presence', value: 72 },
        { label: 'Lore', value: 65 },
      ],
      showRadarChart: true,
      createdAt: now,
      updatedAt: now,
    };
    const fullCard: StoryCard = {
      ...baseCard,
      characterSheet: buildDefaultCharacterSheet(baseCard),
    };
    onAddCard(fullCard);
    setActiveCharacterSheetId(fullCard.id);
  };

  const handleOpenCharacterBuilder = () => {
    if (characterCards.length > 0) {
      setActiveCharacterSheetId(characterCards[0].id);
    } else {
      handleCreateAndOpenCharacterSheet();
    }
  };

  const [cardType, setCardType] = useState<StoryCard['cardType']>('character');
  const [wikiCategory, setWikiCategory] = useState<WikiCategory>('character');
  const [aliasesInput, setAliasesInput] = useState('');
  const [customTypeLabel, setCustomTypeLabel] = useState('');
  const [templateStyle, setTemplateStyle] = useState<CardTemplateStyle>('rpg');
  const [frameStyle, setFrameStyle] = useState<CardFrameStyle>('woodcut');
  const [paperTone, setPaperTone] = useState<CardPaperTone>('aged-cream');
  const [paperHex, setPaperHex] = useState('#F4EDE0');
  const [inkHex, setInkHex] = useState('#1E1A16');
  const [bgMode, setBgMode] = useState<'solid' | 'gradient'>('solid');
  const [gradientEndHex, setGradientEndHex] = useState('#E5D3A3');
  const [gradientAngle, setGradientAngle] = useState(145);
  const [cardTexture, setCardTexture] = useState<CardTexture>('none');
  const [cornerRadius, setCornerRadius] = useState<CardCornerRadius>('soft');
  const [borderStyle, setBorderStyle] = useState<NonNullable<StoryCard['borderStyle']>>('solid');
  const [textAlign, setTextAlign] = useState<NonNullable<StoryCard['textAlign']>>('left');
  const [outerRimEnabled, setOuterRimEnabled] = useState(true);
  const [cardFont, setCardFont] = useState<CardFontStyle>('engraved');
  const [artLayout, setArtLayout] = useState<CardArtLayout>('framed');
  const [artShape, setArtShape] = useState<CardArtShape>('rounded');
  const [artHeight, setArtHeight] = useState<CardArtHeight>('standard');
  const [cardCode, setCardCode] = useState('ARCANA I');
  const [showHeaderBadge, setShowHeaderBadge] = useState(true);
  const [showTraitsRow, setShowTraitsRow] = useState(true);
  const [showSummaryNotes, setShowSummaryNotes] = useState(true);

  const [artMode, setArtMode] = useState<'image' | 'drawing'>('image');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [drawingDataUrl, setDrawingDataUrl] = useState('');
  const [traitsInput, setTraitsInput] = useState('Observant, Guarded, Curious');
  const [accentHex, setAccentHex] = useState(ACCENTS[0]);

  const [stats, setStats] = useState<{ label: string; value: number }[]>([
    { label: 'Presence', value: 82 },
    { label: 'Conflict', value: 68 },
    { label: 'Lore', value: 75 },
    { label: 'Resolve', value: 79 },
  ]);
  const [showRadarChart, setShowRadarChart] = useState(true);
  const [customFields, setCustomFields] = useState<CardCustomField[]>([
    { id: 'cf-1', label: 'Role', value: '' },
    { id: 'cf-2', label: 'Likes', value: '' },
    { id: 'cf-3', label: 'Flaw', value: '' },
  ]);
  const [customBlocks, setCustomBlocks] = useState<CardFreeformBlock[]>([
    { id: 'cb-1', kind: 'quote', label: 'Epigraph', value: '' },
    { id: 'cb-2', kind: 'paragraph', label: 'Lore & Premise', value: '' },
  ]);
  const [sensoryPrompts, setSensoryPrompts] = useState<CardSensoryItem[]>(DEFAULT_SENSES);

  const [backTitle, setBackTitle] = useState('Backstory & Hidden Notes');
  const [backNotes, setBackNotes] = useState('');
  const [backFields, setBackFields] = useState<CardCustomField[]>([
    { id: 'bf-1', label: 'Inventory / Clues', value: '' },
    { id: 'bf-2', label: 'Connections', value: '' },
  ]);

  // October AI Card Image Generator state
  const [aiImagePrompt, setAiImagePrompt] = useState('');
  const [aiImageStyle, setAiImageStyle] = useState('woodcut-tarot');
  const [aiImageLoading, setAiImageLoading] = useState(false);
  const [aiImageError, setAiImageError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const traitsInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    return filterType === 'all'
      ? cards
      : cards.filter((c) => resolveWikiCategory(c) === filterType);
  }, [cards, filterType]);

  const parsedTraits = useMemo(
    () =>
      traitsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5),
    [traitsInput]
  );

  const openNewStudio = () => {
    const startWiki: WikiCategory = filterType === 'all' ? 'character' : filterType;
    const startType: StoryCard['cardType'] =
      startWiki === 'character'
        ? 'character'
        : startWiki === 'location'
        ? 'scene'
        : startWiki === 'object'
        ? 'item'
        : 'lore';
    setEditingCardId(null);
    setCardType(startType);
    setWikiCategory(startWiki);
    setAliasesInput('');
    setCustomTypeLabel(
      startWiki === 'language'
        ? 'LANGUAGE'
        : startWiki === 'event'
        ? 'HISTORICAL EVENT'
        : startWiki === 'location'
        ? 'LOCATION'
        : ''
    );
    setTemplateStyle(defaultTemplateForType(startType));
    setFrameStyle(startType === 'character' ? 'celestial' : 'woodcut');
    setPaperTone(startType === 'character' ? 'sage-folio' : 'aged-cream');
    setPaperHex('#F4EDE0');
    setInkHex('#1E1A16');
    setBgMode('solid');
    setGradientEndHex('#E5D3A3');
    setGradientAngle(145);
    setCardTexture('none');
    setCornerRadius('soft');
    setBorderStyle('solid');
    setTextAlign('left');
    setOuterRimEnabled(true);
    setCardFont('engraved');
    setArtLayout('framed');
    setArtShape('rounded');
    setArtHeight('standard');
    setCardCode(`FOLIO ${String(cards.length + 1).padStart(2, '0')}`);
    setShowHeaderBadge(true);
    setShowTraitsRow(true);
    setShowSummaryNotes(true);
    setArtMode('image');
    setTitle('');
    setSubtitle('');
    setNotes('');
    setImageUrl('');
    setDrawingDataUrl('');
    setTraitsInput('Observant, Guarded, Curious');
    setAccentHex(ACCENTS[0]);
    setStats([
      { label: 'Presence', value: 82 },
      { label: 'Conflict', value: 68 },
      { label: 'Mystery', value: 79 },
      { label: 'Resolve', value: 72 },
    ]);
    setShowRadarChart(true);
    setCustomFields([
      { id: `cf-${Date.now()}-1`, label: 'Class / Role', value: '' },
      { id: `cf-${Date.now()}-2`, label: 'Likes', value: '' },
      { id: `cf-${Date.now()}-3`, label: 'Personality', value: '' },
    ]);
    setCustomBlocks([]);
    setSensoryPrompts(DEFAULT_SENSES.map((s) => ({ ...s })));
    setBackTitle('Backstory & Hidden Notes');
    setBackNotes('');
    setBackFields([
      { id: `bf-${Date.now()}-1`, label: 'Inventory / Clues', value: '' },
      { id: `bf-${Date.now()}-2`, label: 'Allies & Tension', value: '' },
    ]);
    setAiImagePrompt('');
    setAiImageError('');
    setPreviewFlipped(false);
    setStudioTab('front');
    setShowStudio(true);
  };

  const openEditStudio = (card: StoryCard) => {
    setEditingCardId(card.id);
    setCardType(card.cardType);
    setWikiCategory(resolveWikiCategory(card));
    setAliasesInput((card.aliases || []).join(', '));
    setCustomTypeLabel(card.customTypeLabel || '');
    setTemplateStyle(card.templateStyle || defaultTemplateForType(card.cardType));
    setFrameStyle(card.frameStyle || 'woodcut');
    setPaperTone(card.paperTone || 'aged-cream');
    setPaperHex(card.paperHex || '#F4EDE0');
    setInkHex(card.inkHex || '#1E1A16');
    setBgMode(card.bgMode || 'solid');
    setGradientEndHex(card.gradientEndHex || '#E5D3A3');
    setGradientAngle(Number.isFinite(card.gradientAngle) ? Number(card.gradientAngle) : 145);
    setCardTexture(card.cardTexture || 'none');
    setCornerRadius(card.cornerRadius || 'soft');
    setBorderStyle(card.borderStyle || 'solid');
    setTextAlign(card.textAlign || 'left');
    setOuterRimEnabled(card.outerRimEnabled !== false);
    setCardFont(card.cardFont || 'engraved');
    setArtLayout(card.artLayout || 'framed');
    setArtShape(card.artShape || 'rounded');
    setArtHeight(card.artHeight || 'standard');
    setCardCode(card.cardCode || 'NO. 01');
    setShowHeaderBadge(card.showHeaderBadge !== false);
    setShowTraitsRow(card.showTraitsRow !== false);
    setShowSummaryNotes(card.showSummaryNotes !== false);
    setArtMode(card.artMode || (card.drawingDataUrl ? 'drawing' : 'image'));
    setTitle(card.title);
    setSubtitle(card.subtitle || '');
    setNotes(card.notes || '');
    setImageUrl(card.imageUrl || '');
    setDrawingDataUrl(card.drawingDataUrl || '');
    setTraitsInput((card.traits || []).join(', '));
    setAccentHex(card.accentHex || ACCENTS[0]);
    setStats(
      card.stats && card.stats.length > 0
        ? card.stats.map((s) => ({ ...s }))
        : [
            { label: 'Presence', value: 80 },
            { label: 'Conflict', value: 65 },
            { label: 'Lore', value: 74 },
          ]
    );
    setShowRadarChart(card.showRadarChart !== false);
    setCustomFields(
      card.customFields && card.customFields.length > 0
        ? card.customFields.map((f) => ({ ...f }))
        : [
            { id: `cf-${Date.now()}-1`, label: 'Origin', value: card.subtitle || '' },
            { id: `cf-${Date.now()}-2`, label: 'Personality', value: '' },
          ]
    );
    setCustomBlocks(
      card.customBlocks ? card.customBlocks.map((b) => ({ ...b })) : []
    );
    setSensoryPrompts(
      card.sensoryPrompts && card.sensoryPrompts.length > 0
        ? card.sensoryPrompts.map((s) => ({ ...s }))
        : DEFAULT_SENSES.map((s) => ({ ...s }))
    );
    setBackTitle(card.backTitle || 'Backstory & Hidden Notes');
    setBackNotes(card.backNotes || '');
    setBackFields(
      card.backFields && card.backFields.length > 0
        ? card.backFields.map((f) => ({ ...f }))
        : [{ id: `bf-${Date.now()}-1`, label: 'Inventory / Clues', value: '' }]
    );
    setAiImagePrompt('');
    setAiImageError('');
    setPreviewFlipped(false);
    setStudioTab('front');
    setShowStudio(true);
  };

  useEffect(() => {
    if (!initialFocusedCardId) return;
    const target = cards.find((c) => c.id === initialFocusedCardId);
    if (target) {
      if (target.cardType === 'character') {
        setActiveCharacterSheetId(target.id);
      } else {
        openEditStudio(target);
      }
    }
    onConsumeFocusedCardId?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFocusedCardId]);

  const handleDuplicateCard = (source: StoryCard) => {
    const now = Date.now();
    onAddCard({
      ...source,
      id: `card-${now}`,
      ownerId,
      title: `${source.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
    });
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await compressUploadedImage(file);
      setImageUrl(encoded);
      setArtMode('image');
    } finally {
      e.target.value = '';
    }
  };

  const handleGenerateAiCardArt = async () => {
    const basePrompt =
      aiImagePrompt.trim() ||
      [title, subtitle, notes].filter(Boolean).join(' — ').slice(0, 400);
    if (!basePrompt) {
      setAiImageError('Describe what artwork you want or fill in a card title first.');
      return;
    }
    setAiImageLoading(true);
    setAiImageError('');
    try {
      const res = await fetch('/api/october-ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: basePrompt,
          target: 'story-card',
          styleHint: aiImageStyle,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        imageDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.imageDataUrl) {
        setAiImageError(data.error || 'Could not generate artwork.');
        return;
      }
      const compressed = await compressDataUrlForCloud(data.imageDataUrl, 720);
      setImageUrl(compressed);
      setArtMode('image');
      if (artLayout === 'none') setArtLayout('framed');
    } catch {
      setAiImageError('Network error calling October AI Image Studio.');
    } finally {
      setAiImageLoading(false);
    }
  };

  const handleFocusSection = (section: 'identity' | 'image' | 'stats' | 'traits' | 'back') => {
    if (section === 'image') {
      setPreviewFlipped(false);
      setStudioTab('art');
      setTimeout(() => imageInputRef.current?.focus(), 40);
    } else if (section === 'stats') {
      setPreviewFlipped(false);
      setStudioTab('stats');
    } else if (section === 'back') {
      setPreviewFlipped(true);
      setStudioTab('back');
    } else if (section === 'traits') {
      setPreviewFlipped(false);
      setStudioTab('front');
      setTimeout(() => traitsInputRef.current?.focus(), 40);
    } else {
      setPreviewFlipped(false);
      setStudioTab('front');
      setTimeout(() => titleInputRef.current?.focus(), 40);
    }
  };

  const moveItem = <T,>(
    setter: React.Dispatch<React.SetStateAction<T[]>>,
    index: number,
    delta: -1 | 1
  ) => {
    setter((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const existing = editingCardId ? cards.find((c) => c.id === editingCardId) : undefined;
    const now = Date.now();
    const cleanedStats = stats
      .filter((s) => s.label.trim())
      .map((s) => ({
        label: s.label.trim().slice(0, 32),
        value: Number.isFinite(s.value) ? Math.max(0, Math.min(999, Math.round(s.value))) : 50,
      }))
      .slice(0, 8);

    const nextCard: StoryCard = {
      id: existing?.id || `card-${now}`,
      ownerId: existing?.ownerId || ownerId,
      cardType,
      wikiCategory,
      aliases: aliasesInput
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
        .slice(0, 8),
      customTypeLabel: customTypeLabel.trim() || undefined,
      templateStyle,
      frameStyle,
      paperTone,
      paperHex: paperTone === 'custom' ? paperHex : undefined,
      inkHex: paperTone === 'custom' ? inkHex : undefined,
      bgMode,
      gradientEndHex: bgMode === 'gradient' ? gradientEndHex : undefined,
      gradientAngle: bgMode === 'gradient' ? gradientAngle : undefined,
      cardTexture,
      cornerRadius,
      borderStyle,
      textAlign,
      outerRimEnabled,
      cardFont,
      artLayout,
      artShape,
      artHeight,
      cardCode: cardCode.trim() || undefined,
      showHeaderBadge,
      showTraitsRow,
      showSummaryNotes,
      artMode,
      title: title.trim(),
      subtitle:
        subtitle.trim() || `${cardType.charAt(0).toUpperCase() + cardType.slice(1)} Card`,
      notes: notes.trim(),
      imageUrl: sanitizeMediaUrl(imageUrl) || undefined,
      drawingDataUrl: sanitizeMediaUrl(drawingDataUrl) || undefined,
      accentHex,
      traits: parsedTraits,
      stats: cleanedStats.length > 0 ? cleanedStats : [{ label: 'Presence', value: 80 }],
      showRadarChart,
      customFields: customFields
        .filter((f) => f.label.trim() || f.value.trim())
        .slice(0, 12),
      customBlocks: customBlocks
        .filter((b) => b.kind === 'divider' || b.label.trim() || b.value.trim())
        .slice(0, 12),
      sensoryPrompts: sensoryPrompts
        .filter((s) => s.sense.trim() || s.detail.trim())
        .slice(0, 8),
      backTitle: backTitle.trim() || 'Backstory & Hidden Notes',
      backNotes: backNotes.trim(),
      backFields: backFields
        .filter((f) => f.label.trim() || f.value.trim())
        .slice(0, 12),
      characterSheet: existing?.characterSheet,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    if (existing) {
      onUpdateCard(nextCard);
    } else {
      onAddCard(nextCard);
    }
    setShowStudio(false);
    setEditingCardId(null);
  };

  const previewCard = useMemo(
    () => ({
      id: editingCardId || 'preview-card',
      cardType,
      customTypeLabel: customTypeLabel.trim() || undefined,
      templateStyle,
      frameStyle,
      paperTone,
      paperHex: paperTone === 'custom' ? paperHex : undefined,
      inkHex: paperTone === 'custom' ? inkHex : undefined,
      bgMode,
      gradientEndHex: bgMode === 'gradient' ? gradientEndHex : undefined,
      gradientAngle: bgMode === 'gradient' ? gradientAngle : undefined,
      cardTexture,
      cornerRadius,
      borderStyle,
      textAlign,
      outerRimEnabled,
      cardFont,
      artLayout,
      artShape,
      artHeight,
      cardCode,
      showHeaderBadge,
      showTraitsRow,
      showSummaryNotes,
      artMode,
      title: title || 'Untitled Card',
      subtitle: subtitle || `${cardType.charAt(0).toUpperCase() + cardType.slice(1)} Card`,
      notes,
      imageUrl: sanitizeMediaUrl(imageUrl) || undefined,
      drawingDataUrl: sanitizeMediaUrl(drawingDataUrl) || undefined,
      accentHex,
      traits: parsedTraits,
      stats,
      showRadarChart,
      customFields,
      customBlocks,
      sensoryPrompts,
      backTitle,
      backNotes,
      backFields,
    }),
    [
      editingCardId,
      cardType,
      customTypeLabel,
      templateStyle,
      frameStyle,
      paperTone,
      paperHex,
      inkHex,
      bgMode,
      gradientEndHex,
      gradientAngle,
      cardTexture,
      cornerRadius,
      borderStyle,
      textAlign,
      outerRimEnabled,
      cardFont,
      artLayout,
      artShape,
      artHeight,
      cardCode,
      showHeaderBadge,
      showTraitsRow,
      showSummaryNotes,
      artMode,
      title,
      subtitle,
      notes,
      imageUrl,
      drawingDataUrl,
      accentHex,
      parsedTraits,
      stats,
      showRadarChart,
      customFields,
      customBlocks,
      sensoryPrompts,
      backTitle,
      backNotes,
      backFields,
    ]
  );

  const previewIndex = editingCardId
    ? Math.max(0, filtered.findIndex((c) => c.id === editingCardId))
    : 0;
  const previewCardNo = String(previewIndex + 1).padStart(2, '0');
  const previewTotalNo = String(
    Math.max(1, filtered.length + (editingCardId ? 0 : 1))
  ).padStart(2, '0');

  if (activeCharacterCard && !showStudio) {
    return (
      <React.Suspense
        fallback={
          <div className="flex-1 h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
            Opening Character Sheet…
          </div>
        }
      >
        <CharacterSheetBuilder
          card={activeCharacterCard}
          allCharacterCards={characterCards}
          onUpdateCard={onUpdateCard}
          onSelectCharacter={(id) => setActiveCharacterSheetId(id)}
          onCreateNewCharacter={handleCreateAndOpenCharacterSheet}
          onOpenCardStudio={(c) => openEditStudio(c)}
          onClose={() => setActiveCharacterSheetId(null)}
        />
      </React.Suspense>
    );
  }

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-6xl mx-auto space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
              Story Wiki & Character Sheets
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Your personal encyclopedia of characters, locations, fictional languages, relics, and lore—auto-linked inside your manuscript.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex-wrap">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'character', label: 'Characters' },
                  { id: 'location', label: 'Locations' },
                  { id: 'language', label: 'Languages' },
                  { id: 'object', label: 'Objects' },
                  { id: 'event', label: 'Events' },
                  { id: 'lore', label: 'Lore' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterType(t.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filterType === t.id
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleOpenCharacterBuilder}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
            >
              <UserRound className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
              Character Builder
            </button>

            <button
              type="button"
              onClick={openNewStudio}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Card
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="indie-surface rounded-xl border border-[var(--border-hairline)] p-12 text-center space-y-3">
            <SketchOpenNotebook className="w-24 h-18 mx-auto text-[var(--text-muted)]" />
            <p className="font-editorial text-lg text-[var(--text-primary)]">No story cards yet</p>
            <p className="text-xs text-[var(--text-muted)]">
              Open the Character Builder to craft a modular parchment sheet, or create a custom story card.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {filtered.map((card, idx) => (
              <StoryCardRenderer
                key={card.id}
                card={card}
                cardNo={String(idx + 1).padStart(2, '0')}
                totalNo={String(filtered.length).padStart(2, '0')}
                onClickCard={() => {
                  if (card.cardType === 'character') {
                    setActiveCharacterSheetId(card.id);
                  } else {
                    openEditStudio(card);
                  }
                }}
                onEditClick={() => openEditStudio(card)}
                onDuplicateClick={() => handleDuplicateCard(card)}
                onDeleteClick={() => onDeleteCard(card.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Side-by-Side Live Unbound Card Studio Modal */}
      <AnimatePresence>
        {showStudio && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <motion.form
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onSubmit={handleSubmit}
              className="w-full max-w-6xl max-h-[94vh] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl flex flex-col md:flex-row overflow-hidden"
            >
              {/* Left Column: Flippable Tall Live Preview */}
              <div className="md:w-[375px] shrink-0 bg-[var(--bg-canvas)] border-b md:border-b-0 md:border-r border-[var(--border-hairline)] p-5 flex flex-col items-center justify-between gap-3 overflow-y-auto">
                <div className="w-full flex items-center justify-between">
                  <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <button
                      type="button"
                      onClick={() => setPreviewFlipped(false)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        !previewFlipped
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Front
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFlipped(true)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        previewFlipped
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Back
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewFlipped((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-warm)] hover:underline"
                  >
                    <RotateCw className="w-3 h-3" />
                    Flip card
                  </button>
                </div>

                <div className="w-full max-w-[330px] my-auto">
                  <StoryCardRenderer
                    card={previewCard}
                    cardNo={previewCardNo}
                    totalNo={previewTotalNo}
                    flipped={previewFlipped}
                    onToggleFlip={() => setPreviewFlipped((v) => !v)}
                    interactive={false}
                    onFocusSection={handleFocusSection}
                  />
                </div>

                <p className="text-[11px] text-[var(--text-muted)] text-center">
                  Click any region on the card to jump directly to its controls.
                </p>
              </div>

              {/* Right Column: Tabbed Freeform Studio */}
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)] shrink-0">
                  <div>
                    <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                      {editingCardId ? 'Edit Story Card' : 'Create Story Card'}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      No rigid rules—mix frames, paper stock, full-bleed art, sketches, and custom blocks freely.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowStudio(false);
                      setEditingCardId(null);
                    }}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    aria-label="Close card editor"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Studio Section Tabs */}
                <div className="px-6 pt-3 pb-2 border-b border-[var(--border-hairline)] flex items-center gap-1.5 overflow-x-auto shrink-0">
                  {(
                    [
                      { id: 'front', label: 'Design & Fields', icon: Layers },
                      { id: 'art', label: 'Draw / Art / AI', icon: PenTool },
                      { id: 'stats', label: 'Stats & Senses', icon: Sliders },
                      { id: 'back', label: 'Back Side', icon: RotateCw },
                    ] as const
                  ).map((t) => {
                    const TabIcon = t.icon;
                    const active = studioTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setStudioTab(t.id);
                          setPreviewFlipped(t.id === 'back');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          active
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
                  {studioTab === 'front' && (
                    <>
                      {/* Template Selector (5 styles including Unbound Freeform) */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Card Layout Template
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          {TEMPLATE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setTemplateStyle(opt.id)}
                              className={`p-2 rounded-xl border text-left transition-colors ${
                                templateStyle === opt.id
                                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 hover:border-[var(--text-muted)]'
                              }`}
                            >
                              <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {opt.label}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] truncate">
                                {opt.hint}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Old-School Frame Motif & Artwork Layout */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Old-School Frame Border
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {FRAME_OPTIONS.map((fr) => (
                              <button
                                key={fr.id}
                                type="button"
                                onClick={() => setFrameStyle(fr.id)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                                  frameStyle === fr.id
                                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {fr.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Artwork Placement & Font
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {ART_LAYOUT_OPTIONS.map((al) => (
                              <button
                                key={al.id}
                                type="button"
                                onClick={() => setArtLayout(al.id)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                                  artLayout === al.id
                                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {al.label}
                              </button>
                            ))}
                            <span className="w-px h-5 bg-[var(--border-hairline)] self-center mx-0.5" />
                            {FONT_OPTIONS.map((fo) => (
                              <button
                                key={fo.id}
                                type="button"
                                onClick={() => setCardFont(fo.id)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                                  cardFont === fo.id
                                    ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {fo.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Paper Surface Tone & Accent */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Card Paper Stock
                          </label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {PAPER_TONE_OPTIONS.map((pt) => (
                              <button
                                key={pt.id}
                                type="button"
                                onClick={() => setPaperTone(pt.id)}
                                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] transition-colors ${
                                  paperTone === pt.id
                                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                }`}
                              >
                                <span
                                  style={{ backgroundColor: pt.swatch }}
                                  className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                                />
                                <span className="truncate">{pt.label}</span>
                              </button>
                            ))}
                          </div>
                          {paperTone === 'custom' && (
                            <div className="flex items-center gap-3 pt-1 text-xs">
                              <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                                Paper
                                <input
                                  type="color"
                                  value={paperHex}
                                  onChange={(e) => setPaperHex(e.target.value)}
                                  className="w-6 h-6 rounded cursor-pointer bg-transparent"
                                />
                              </label>
                              <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                                Ink
                                <input
                                  type="color"
                                  value={inkHex}
                                  onChange={(e) => setInkHex(e.target.value)}
                                  className="w-6 h-6 rounded cursor-pointer bg-transparent"
                                />
                              </label>
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Ink & Filigree Accent
                            </label>
                            <div className="flex items-center gap-2 flex-wrap">
                              {ACCENTS.map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  onClick={() => setAccentHex(hex)}
                                  aria-label={`Select accent ${hex}`}
                                  className={`w-5 h-5 rounded-full border-2 transition-transform ${
                                    accentHex === hex ? 'border-white scale-115' : 'border-transparent'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                              <input
                                type="color"
                                aria-label="Custom accent color"
                                value={accentHex}
                                onChange={(e) => setAccentHex(e.target.value)}
                                className="w-6 h-6 rounded cursor-pointer bg-transparent"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[var(--text-secondary)]">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={showHeaderBadge}
                                onChange={(e) => setShowHeaderBadge(e.target.checked)}
                              />
                              Badge & Code
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={showTraitsRow}
                                onChange={(e) => setShowTraitsRow(e.target.checked)}
                              />
                              Traits Footer
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={showSummaryNotes}
                                onChange={(e) => setShowSummaryNotes(e.target.checked)}
                              />
                              Summary Notes
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={outerRimEnabled}
                                onChange={(e) => setOuterRimEnabled(e.target.checked)}
                              />
                              Metallic Rim
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Surface Fill, Texture, Geometry & Alignment */}
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 p-3.5 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Background Mode
                            </label>
                            <div className="flex items-center gap-2 flex-wrap">
                              {(['solid', 'gradient'] as const).map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => setBgMode(mode)}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] capitalize ${
                                    bgMode === mode
                                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {mode}
                                </button>
                              ))}
                              {bgMode === 'gradient' && (
                                <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                                  <input
                                    type="color"
                                    aria-label="Gradient second color"
                                    value={gradientEndHex}
                                    onChange={(e) => setGradientEndHex(e.target.value)}
                                    className="w-6 h-6 rounded cursor-pointer bg-transparent"
                                  />
                                  <input
                                    type="range"
                                    min={0}
                                    max={360}
                                    value={gradientAngle}
                                    onChange={(e) => setGradientAngle(Number(e.target.value))}
                                    className="w-20 accent-[var(--accent-primary)]"
                                  />
                                  <span className="font-mono-nums">{gradientAngle}°</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Paper Texture
                            </label>
                            <div className="flex flex-wrap gap-1">
                              {TEXTURE_OPTIONS.map((tx) => (
                                <button
                                  key={tx.id}
                                  type="button"
                                  onClick={() => setCardTexture(tx.id)}
                                  className={`px-2 py-1 rounded-lg border text-[11px] ${
                                    cardTexture === tx.id
                                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {tx.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Corners
                            </label>
                            <div className="flex flex-wrap gap-1">
                              {CORNER_OPTIONS.map((cr) => (
                                <button
                                  key={cr.id}
                                  type="button"
                                  onClick={() => setCornerRadius(cr.id)}
                                  className={`px-2 py-1 rounded-md border text-[10.5px] ${
                                    cornerRadius === cr.id
                                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {cr.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Border Line
                            </label>
                            <div className="flex flex-wrap gap-1">
                              {BORDER_OPTIONS.map((bd) => (
                                <button
                                  key={bd.id}
                                  type="button"
                                  onClick={() => setBorderStyle(bd.id)}
                                  className={`px-2 py-1 rounded-md border text-[10.5px] ${
                                    borderStyle === bd.id
                                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {bd.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Text Align
                            </label>
                            <div className="flex gap-1">
                              {(['left', 'center', 'right'] as const).map((al) => (
                                <button
                                  key={al}
                                  type="button"
                                  onClick={() => setTextAlign(al)}
                                  className={`px-2.5 py-1 rounded-md border text-[10.5px] capitalize ${
                                    textAlign === al
                                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {al}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Category, Custom Label, Card Code, Aliases */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Wiki Category
                          </label>
                          <select
                            value={wikiCategory}
                            onChange={(e) => {
                              const nextWiki = e.target.value as WikiCategory;
                              setWikiCategory(nextWiki);
                              setCardType(
                                nextWiki === 'character'
                                  ? 'character'
                                  : nextWiki === 'location'
                                  ? 'scene'
                                  : nextWiki === 'object'
                                  ? 'item'
                                  : 'lore'
                              );
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                          >
                            <option value="character">Character</option>
                            <option value="location">Location / Setting</option>
                            <option value="language">Fictional Language</option>
                            <option value="object">Object / Relic</option>
                            <option value="event">Important Event</option>
                            <option value="lore">Lore / World</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Custom Badge Label
                          </label>
                          <input
                            type="text"
                            value={customTypeLabel}
                            onChange={(e) => setCustomTypeLabel(e.target.value)}
                            placeholder="e.g., VILLAIN, FACTION, DIALECT"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Aliases (auto-linked in text)
                          </label>
                          <input
                            type="text"
                            value={aliasesInput}
                            onChange={(e) => setAliasesInput(e.target.value)}
                            placeholder="e.g., The Keeper, Vance"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Traits (comma separated)
                          </label>
                          <input
                            ref={traitsInputRef}
                            type="text"
                            value={traitsInput}
                            onChange={(e) => setTraitsInput(e.target.value)}
                            placeholder="Observant, Guarded"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Card Title
                          </label>
                          <input
                            ref={titleInputRef}
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g., Egad the Wandering Bard"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Subtitle / Role / Epigraph
                          </label>
                          <input
                            type="text"
                            value={subtitle}
                            onChange={(e) => setSubtitle(e.target.value)}
                            placeholder="e.g., Son of Quetzal · Chapter 1"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Summary Notes
                        </label>
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Key traits, atmosphere, rules, or story role..."
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                        />
                      </div>

                      {/* Universal Modular Blocks Builder (Works on every card template) */}
                      <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div>
                            <label className="text-xs font-medium text-[var(--text-primary)]">
                              Modular Card Blocks (Works on All Layouts)
                            </label>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Stack notes, quotes, stat bars, star ratings, checklists, tags, or dividers in any order.
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(
                              [
                                { kind: 'key-value', label: '+ Key/Value' },
                                { kind: 'paragraph', label: '+ Note' },
                                { kind: 'quote', label: '+ Quote' },
                                { kind: 'stat', label: '+ Stat Bar' },
                                { kind: 'rating', label: '+ Rating' },
                                { kind: 'checklist', label: '+ Checklist' },
                                { kind: 'tags', label: '+ Tags' },
                                { kind: 'divider', label: '+ Divider' },
                              ] as const
                            ).map((btn) => (
                              <button
                                key={btn.kind}
                                type="button"
                                onClick={() =>
                                  setCustomBlocks((prev) => [
                                    ...prev,
                                    {
                                      id: `cb-${Date.now()}-${prev.length}`,
                                      kind: btn.kind,
                                      label:
                                        btn.kind === 'quote'
                                          ? 'Source'
                                          : btn.kind === 'stat'
                                          ? 'Attribute'
                                          : btn.kind === 'rating'
                                          ? 'Intensity'
                                          : btn.kind === 'checklist'
                                          ? 'Goals'
                                          : btn.kind === 'tags'
                                          ? 'Motifs'
                                          : btn.kind === 'divider'
                                          ? 'Section'
                                          : 'Label',
                                      value:
                                        btn.kind === 'checklist'
                                          ? '[x] First beat, Second beat'
                                          : btn.kind === 'tags'
                                          ? 'velvet, rain, secret'
                                          : '',
                                      numValue:
                                        btn.kind === 'stat'
                                          ? 75
                                          : btn.kind === 'rating'
                                          ? 4
                                          : undefined,
                                    },
                                  ])
                                }
                                className="px-2 py-1 rounded-md border border-[var(--border-hairline)] text-[11px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          {customBlocks.map((blk, idx) => (
                            <div
                              key={blk.id}
                              className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                            >
                              <span className="text-[10px] font-mono-nums uppercase text-[var(--text-muted)] w-16 shrink-0">
                                {blk.kind}
                              </span>
                              <input
                                type="text"
                                value={blk.label}
                                onChange={(e) =>
                                  setCustomBlocks((prev) =>
                                    prev.map((b) =>
                                      b.id === blk.id ? { ...b, label: e.target.value } : b
                                    )
                                  )
                                }
                                placeholder="Label"
                                className="sm:w-28 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]"
                              />
                              {blk.kind === 'stat' || blk.kind === 'rating' ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={blk.kind === 'rating' ? 5 : 100}
                                  value={blk.numValue ?? (blk.kind === 'rating' ? 4 : 75)}
                                  onChange={(e) =>
                                    setCustomBlocks((prev) =>
                                      prev.map((b) =>
                                        b.id === blk.id
                                          ? { ...b, numValue: Number(e.target.value) }
                                          : b
                                      )
                                    )
                                  }
                                  className="w-20 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono-nums text-[var(--text-primary)]"
                                />
                              ) : blk.kind === 'divider' ? (
                                <span className="flex-1 text-[11px] text-[var(--text-muted)]">
                                  Horizontal rule with optional label
                                </span>
                              ) : (
                                <input
                                  type="text"
                                  value={blk.value}
                                  onChange={(e) =>
                                    setCustomBlocks((prev) =>
                                      prev.map((b) =>
                                        b.id === blk.id ? { ...b, value: e.target.value } : b
                                      )
                                    )
                                  }
                                  placeholder={
                                    blk.kind === 'checklist'
                                      ? 'Comma items ([x] Done, Next item)'
                                      : blk.kind === 'tags'
                                      ? 'Comma separated tags'
                                      : `Enter ${blk.kind} content...`
                                  }
                                  className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                                />
                              )}
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => moveItem(setCustomBlocks, idx, -1)}
                                  disabled={idx === 0}
                                  aria-label="Move block up"
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveItem(setCustomBlocks, idx, 1)}
                                  disabled={idx === customBlocks.length - 1}
                                  aria-label="Move block down"
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCustomBlocks((prev) => prev.filter((b) => b.id !== blk.id))
                                  }
                                  aria-label="Remove block"
                                  className="p-1 text-[var(--text-muted)] hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Custom Editable & Reorderable Fields */}
                      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                        <div className="flex items-center justify-between">
                          <div>
                            <label className="text-xs font-medium text-[var(--text-primary)]">
                              Custom Card Fields (RPG, Profile & Full-Bleed Specs)
                            </label>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Rename labels (Age, Pronouns, Weakness, Faction...) or reorder rows freely.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setCustomFields((prev) => [
                                ...prev,
                                { id: `cf-${Date.now()}`, label: 'Custom Field', value: '' },
                              ])
                            }
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            Add Field
                          </button>
                        </div>

                        <div className="space-y-2">
                          {customFields.map((field, idx) => (
                            <div
                              key={field.id}
                              className="flex items-center gap-2 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                            >
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) =>
                                  setCustomFields((prev) =>
                                    prev.map((f) =>
                                      f.id === field.id ? { ...f, label: e.target.value } : f
                                    )
                                  )
                                }
                                placeholder="Field Label"
                                className="w-32 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]"
                              />
                              <input
                                type="text"
                                value={field.value}
                                onChange={(e) =>
                                  setCustomFields((prev) =>
                                    prev.map((f) =>
                                      f.id === field.id ? { ...f, value: e.target.value } : f
                                    )
                                  )
                                }
                                placeholder="Field value..."
                                className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                              />
                              <button
                                type="button"
                                onClick={() => moveItem(setCustomFields, idx, -1)}
                                disabled={idx === 0}
                                aria-label="Move field up"
                                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveItem(setCustomFields, idx, 1)}
                                disabled={idx === customFields.length - 1}
                                aria-label="Move field down"
                                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomFields((prev) => prev.filter((f) => f.id !== field.id))
                                }
                                aria-label="Remove field"
                                className="p-1 text-[var(--text-muted)] hover:text-red-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {studioTab === 'art' && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 p-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Artwork Frame Shape
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {ART_SHAPE_OPTIONS.map((sh) => (
                              <button
                                key={sh.id}
                                type="button"
                                onClick={() => setArtShape(sh.id)}
                                className={`px-2.5 py-1 rounded-md border text-[11px] ${
                                  artShape === sh.id
                                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {sh.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Artwork Height
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {ART_HEIGHT_OPTIONS.map((ht) => (
                              <button
                                key={ht.id}
                                type="button"
                                onClick={() => setArtHeight(ht.id)}
                                className={`px-2.5 py-1 rounded-md border text-[11px] ${
                                  artHeight === ht.id
                                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {ht.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                          <button
                            type="button"
                            onClick={() => setArtMode('drawing')}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                              artMode === 'drawing'
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <PenTool className="w-3.5 h-3.5" />
                            Draw Inside Card
                          </button>
                          <button
                            type="button"
                            onClick={() => setArtMode('image')}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                              artMode === 'image'
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            Attach / Generate Art
                          </button>
                        </div>

                        <span className="text-[11px] text-[var(--text-muted)]">
                          Active display:{' '}
                          <strong className="text-[var(--text-primary)]">
                            {artMode === 'drawing' ? 'Hand Sketch' : 'Artwork Image'}
                          </strong>
                        </span>
                      </div>

                      {artMode === 'drawing' ? (
                        <CardSketchCanvas
                          value={drawingDataUrl}
                          backdropImageUrl={imageUrl}
                          accentHex={accentHex}
                          aspect="portrait"
                          onChange={(dataUrl) => setDrawingDataUrl(dataUrl)}
                        />
                      ) : (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2">
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleImageFileChange(e)}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors shrink-0"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              Upload Image
                            </button>

                            <input
                              ref={imageInputRef}
                              type="text"
                              value={imageUrl.startsWith('data:') ? '' : imageUrl}
                              onChange={(e) => setImageUrl(e.target.value)}
                              placeholder={
                                imageUrl.startsWith('data:')
                                  ? 'Custom image active (paste URL to replace)'
                                  : 'Or paste an image URL...'
                              }
                              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                            />

                            {imageUrl && (
                              <button
                                type="button"
                                onClick={() => setImageUrl('')}
                                className="px-2.5 py-2 rounded-lg text-xs text-[var(--text-muted)] hover:text-red-400"
                              >
                                Clear
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1">
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                              Presets:
                            </span>
                            {DEFAULT_COVERS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => setImageUrl(preset.url)}
                                title={preset.label}
                                className={`w-12 h-9 rounded-md overflow-hidden border transition-all shrink-0 ${
                                  imageUrl === preset.url
                                    ? 'border-[var(--accent-primary)] scale-105'
                                    : 'border-[var(--border-hairline)] opacity-75 hover:opacity-100'
                                }`}
                              >
                                <img
                                  src={preset.url}
                                  alt={preset.label}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>

                          {/* October AI Image Studio Integration */}
                          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <Sparkles className="w-4 h-4 text-[var(--ink-warm)]" />
                                <span className="text-xs font-semibold text-[var(--text-primary)]">
                                  Generate Card Illustration with October AI
                                </span>
                              </div>
                              <span className="text-[10px] font-mono-nums text-[var(--text-muted)]">
                                Uses your personal Gemini credits
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {AI_STYLE_OPTIONS.map((st) => (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => setAiImageStyle(st.id)}
                                  className={`px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
                                    aiImageStyle === st.id
                                      ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {st.label}
                                </button>
                              ))}
                            </div>

                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={aiImagePrompt}
                                onChange={(e) => setAiImagePrompt(e.target.value)}
                                placeholder={
                                  title
                                    ? `Describe artwork for "${title}" (or leave blank to use card details)...`
                                    : 'e.g., Tired elf bard with blue cloak and golden lute on ochre background...'
                                }
                                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                              />
                              <button
                                type="button"
                                disabled={aiImageLoading}
                                onClick={() => void handleGenerateAiCardArt()}
                                className="px-3.5 py-2 rounded-lg bg-[var(--ink-warm)] text-[#141416] text-xs font-semibold hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                              >
                                {aiImageLoading ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3.5 h-3.5" />
                                )}
                                {aiImageLoading ? 'Painting...' : 'Generate Art'}
                              </button>
                            </div>

                            {aiImageError && (
                              <p className="text-[11px] text-amber-300 leading-snug">
                                {aiImageError}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {studioTab === 'stats' && (
                    <div className="space-y-5">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div>
                            <label className="text-xs font-medium text-[var(--text-primary)]">
                              Card Stats & Abilities
                            </label>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Powers Trading HP/Moves and the RPG & Full-Bleed Radar Chart.
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={showRadarChart}
                                onChange={(e) => setShowRadarChart(e.target.checked)}
                              />
                              Radar Chart
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setStats((prev) =>
                                  prev.length < 8 ? [...prev, { label: 'New Stat', value: 70 }] : prev
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              Add Stat
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {stats.map((st, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                            >
                              <input
                                type="text"
                                value={st.label}
                                onChange={(e) =>
                                  setStats((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, label: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder={`Stat ${idx + 1}`}
                                className="flex-1 min-w-0 bg-transparent text-xs text-[var(--text-primary)] focus:outline-none"
                              />
                              <input
                                type="number"
                                min={0}
                                max={999}
                                value={st.value}
                                onChange={(e) =>
                                  setStats((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, value: Number(e.target.value) } : item
                                    )
                                  )
                                }
                                className="w-16 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono-nums text-right text-[var(--text-primary)]"
                              />
                              {stats.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStats((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  aria-label="Remove stat"
                                  className="p-1 text-[var(--text-muted)] hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Sensory Prompts */}
                      <div className="space-y-2.5 pt-3 border-t border-[var(--border-hairline)]">
                        <div className="flex items-center justify-between">
                          <div>
                            <label className="text-xs font-medium text-[var(--text-primary)]">
                              Sensory & Atmosphere Prompts
                            </label>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Used by Sensory Scene layout—rename any sense row freely.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSensoryPrompts((prev) =>
                                prev.length < 8
                                  ? [...prev, { sense: 'Atmosphere', detail: '' }]
                                  : prev
                              )
                            }
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            Add Cue
                          </button>
                        </div>

                        <div className="space-y-2">
                          {sensoryPrompts.map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                            >
                              <input
                                type="text"
                                value={item.sense}
                                onChange={(e) =>
                                  setSensoryPrompts((prev) =>
                                    prev.map((s, i) =>
                                      i === idx ? { ...s, sense: e.target.value } : s
                                    )
                                  )
                                }
                                className="w-24 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]"
                              />
                              <input
                                type="text"
                                value={item.detail}
                                onChange={(e) =>
                                  setSensoryPrompts((prev) =>
                                    prev.map((s, i) =>
                                      i === idx ? { ...s, detail: e.target.value } : s
                                    )
                                  )
                                }
                                placeholder={`What can you ${item.sense.toLowerCase()}...`}
                                className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setSensoryPrompts((prev) => prev.filter((_, i) => i !== idx))
                                }
                                aria-label="Remove sensory cue"
                                className="p-1 text-[var(--text-muted)] hover:text-red-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {studioTab === 'back' && (
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Reverse Side Header
                        </label>
                        <input
                          type="text"
                          value={backTitle}
                          onChange={(e) => setBackTitle(e.target.value)}
                          placeholder="e.g., Inventory, Backstory & Secrets"
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-[var(--text-primary)]">
                            Back Side Fields (Inventory, Allies, Timeline, Secrets)
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setBackFields((prev) => [
                                ...prev,
                                { id: `bf-${Date.now()}`, label: 'Detail', value: '' },
                              ])
                            }
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            Add Back Field
                          </button>
                        </div>

                        <div className="space-y-2">
                          {backFields.map((field, idx) => (
                            <div
                              key={field.id}
                              className="flex items-center gap-2 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                            >
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) =>
                                  setBackFields((prev) =>
                                    prev.map((f) =>
                                      f.id === field.id ? { ...f, label: e.target.value } : f
                                    )
                                  )
                                }
                                className="w-32 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]"
                              />
                              <input
                                type="text"
                                value={field.value}
                                onChange={(e) =>
                                  setBackFields((prev) =>
                                    prev.map((f) =>
                                      f.id === field.id ? { ...f, value: e.target.value } : f
                                    )
                                  )
                                }
                                placeholder="Details..."
                                className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                              />
                              <button
                                type="button"
                                onClick={() => moveItem(setBackFields, idx, -1)}
                                disabled={idx === 0}
                                aria-label="Move back field up"
                                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveItem(setBackFields, idx, 1)}
                                disabled={idx === backFields.length - 1}
                                aria-label="Move back field down"
                                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setBackFields((prev) => prev.filter((f) => f.id !== field.id))
                                }
                                aria-label="Remove back field"
                                className="p-1 text-[var(--text-muted)] hover:text-red-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Full Backstory / Archive Notes
                        </label>
                        <textarea
                          rows={5}
                          value={backNotes}
                          onChange={(e) => setBackNotes(e.target.value)}
                          placeholder="Write extended character backstory, hidden scene beats, or item provenance..."
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="px-6 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0">
                  {editingCardId ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCard(editingCardId);
                          setShowStudio(false);
                          setEditingCardId(null);
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = cards.find((c) => c.id === editingCardId);
                          if (target) handleDuplicateCard(target);
                          setShowStudio(false);
                          setEditingCardId(null);
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Duplicate
                      </button>
                    </div>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowStudio(false);
                        setEditingCardId(null);
                      }}
                      className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                    >
                      {editingCardId ? 'Save Changes' : 'Add to Deck'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
