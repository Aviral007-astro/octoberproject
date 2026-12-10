import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpDown,
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  Gauge,
  Image as ImageIcon,
  LayoutTemplate,
  Link2,
  List,
  ListChecks,
  Loader2,
  Menu,
  MoreVertical,
  Paintbrush,
  Pin,
  Plus,
  PlusSquare,
  Settings,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_COVERS } from '../data/seedData';
import {
  CharacterAttributeField,
  CharacterPanelKind,
  CharacterSheetData,
  CharacterSheetPanel,
  CharacterSheetTheme,
  StoryCard,
} from '../types';
import {
  CHARACTER_BACKDROPS,
  CHARACTER_SHEET_TEMPLATES,
  CHARACTER_SHEET_THEMES,
  buildDefaultCharacterSheet,
  createPanelByKind,
  exportCharacterSheetMarkdown,
} from '../utils/characterSheetTemplates';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';
import { compressDataUrlForCloud } from './CardsView';

interface CharacterSheetBuilderProps {
  card: StoryCard;
  allCharacterCards: StoryCard[];
  onUpdateCard: (updated: StoryCard) => void;
  onSelectCharacter: (cardId: string) => void;
  onCreateNewCharacter: () => void;
  onOpenCardStudio: (card: StoryCard) => void;
  onClose: () => void;
}

type UtilityDrawerMode = 'none' | 'settings' | 'theme' | 'templates' | 'list' | 'add-panel';

const PANEL_ADD_OPTIONS: {
  kind: CharacterPanelKind;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    kind: 'attributes',
    label: 'Basic Info & Fields',
    desc: 'Labeled facts, age, birthplace & tag selectors',
    icon: FileText,
  },
  {
    kind: 'image',
    label: 'Portrait / Mood Image',
    desc: 'Full-bleed portrait, castle, or setting art',
    icon: ImageIcon,
  },
  {
    kind: 'lists',
    label: 'Personality & Bullet Lists',
    desc: 'Strengths, weaknesses, quirks & goals',
    icon: ListChecks,
  },
  {
    kind: 'sections',
    label: 'Physical & Prose Notes',
    desc: 'Distinguishing features, clothing & voice',
    icon: FileText,
  },
  {
    kind: 'relationships',
    label: 'Relationships Web',
    desc: 'Allies, rivals, family & cast links',
    icon: Users,
  },
  {
    kind: 'meters',
    label: 'Core Traits & Meters',
    desc: 'Interactive 0–100 character balance bars',
    icon: Gauge,
  },
];

async function readImageFileCompact(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size < 180_000) {
        resolve(raw);
        return;
      }
      void compressDataUrlForCloud(raw, 820).then(resolve);
    };
    reader.readAsDataURL(file);
  });
}

function paperTextureStyle(enabled: boolean): React.CSSProperties {
  if (!enabled) return {};
  return {
    backgroundImage:
      'radial-gradient(rgba(110, 86, 54, 0.08) 1px, transparent 0), linear-gradient(125deg, rgba(255,255,255,0.22) 0%, transparent 42%, rgba(120,92,58,0.08) 100%)',
    backgroundSize: '18px 18px, 100% 100%',
  };
}

export const CharacterSheetBuilder: React.FC<CharacterSheetBuilderProps> = ({
  card,
  allCharacterCards,
  onUpdateCard,
  onSelectCharacter,
  onCreateNewCharacter,
  onOpenCardStudio,
  onClose,
}) => {
  const sheet = useMemo(() => buildDefaultCharacterSheet(card), [card]);
  const palette = CHARACTER_SHEET_THEMES[sheet.theme] || CHARACTER_SHEET_THEMES.parchment;

  const [utilityMode, setUtilityMode] = useState<UtilityDrawerMode>('none');
  const [addPanelTargetCol, setAddPanelTargetCol] = useState<'auto' | 0 | 1 | 2>('auto');
  const [addPanelPlacement, setAddPanelPlacement] = useState<'top' | 'bottom'>('top');
  const [addPanelCustomTitle, setAddPanelCustomTitle] = useState('');
  const [recentlyAddedPanelId, setRecentlyAddedPanelId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [openPanelMenuId, setOpenPanelMenuId] = useState<string | null>(null);
  const [openImageEditorId, setOpenImageEditorId] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Tag input drafts per attribute field
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});

  // Image editor popover states
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [aiArtPrompt, setAiArtPrompt] = useState('');
  const [aiArtLoading, setAiArtLoading] = useState(false);
  const [aiArtError, setAiArtError] = useState('');

  // Refs
  const portraitFileRef = useRef<HTMLInputElement | null>(null);
  const backdropFileRef = useRef<HTMLInputElement | null>(null);
  const panelRefs = useRef<Record<string, HTMLElement | null>>({});
  const toastTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  };

  // Close menus on character change
  useEffect(() => {
    setOpenPanelMenuId(null);
    setOpenImageEditorId(null);
    setAiArtError('');
  }, [card.id]);

  // Close modal/drawer on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUtilityMode('none');
        setOpenPanelMenuId(null);
        setOpenImageEditorId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const commitSheet = (nextSheet: CharacterSheetData, extraCardPatch?: Partial<StoryCard>) => {
    onUpdateCard({
      ...card,
      ...extraCardPatch,
      characterSheet: nextSheet,
      updatedAt: Date.now(),
    });
  };

  const updatePanel = (panelId: string, updater: (p: CharacterSheetPanel) => CharacterSheetPanel) => {
    const nextPanels = sheet.panels.map((p) => (p.id === panelId ? updater(p) : p));
    commitSheet({ ...sheet, panels: nextPanels });
  };

  const deletePanel = (panelId: string) => {
    commitSheet({
      ...sheet,
      panels: sheet.panels.filter((p) => p.id !== panelId),
    });
    setOpenPanelMenuId(null);
    setOpenImageEditorId(null);
    showToast('Panel removed');
  };

  const duplicatePanel = (panel: CharacterSheetPanel) => {
    const clone: CharacterSheetPanel = {
      ...JSON.parse(JSON.stringify(panel)),
      id: `panel-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${panel.title} Copy`,
    };
    commitSheet({
      ...sheet,
      panels: [...sheet.panels, clone],
    });
    setOpenPanelMenuId(null);
    setRecentlyAddedPanelId(clone.id);
    showToast(`Duplicated "${panel.title}"`);
    window.setTimeout(() => {
      panelRefs.current[clone.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const movePanelColumn = (panelId: string, delta: -1 | 1) => {
    updatePanel(panelId, (p) => {
      const nextCol = Math.max(0, Math.min(2, p.column + delta)) as 0 | 1 | 2;
      return { ...p, column: nextCol };
    });
    setOpenPanelMenuId(null);
  };

  const movePanelOrderInColumn = (panelId: string, delta: -1 | 1) => {
    const target = sheet.panels.find((p) => p.id === panelId);
    if (!target) return;
    const sameColIndices = sheet.panels
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => p.column === target.column);
    const pos = sameColIndices.findIndex(({ p }) => p.id === panelId);
    const swapPos = pos + delta;
    if (pos < 0 || swapPos < 0 || swapPos >= sameColIndices.length) return;
    const nextPanels = [...sheet.panels];
    const idxA = sameColIndices[pos].idx;
    const idxB = sameColIndices[swapPos].idx;
    [nextPanels[idxA], nextPanels[idxB]] = [nextPanels[idxB], nextPanels[idxA]];
    commitSheet({ ...sheet, panels: nextPanels });
    setOpenPanelMenuId(null);
  };

  const cyclePanelHeight = (panelId: string) => {
    updatePanel(panelId, (p) => {
      const next =
        p.height === 'compact' ? 'standard' : p.height === 'tall' ? 'compact' : 'tall';
      return { ...p, height: next };
    });
  };

  const openAddPanelModal = (preferredCol: 'auto' | 0 | 1 | 2 = 'auto') => {
    setAddPanelTargetCol(preferredCol);
    setAddPanelCustomTitle('');
    setOpenPanelMenuId(null);
    setOpenImageEditorId(null);
    setUtilityMode('add-panel');
  };

  const handleAddPanel = (kind: CharacterPanelKind) => {
    let targetCol: 0 | 1 | 2;
    if (addPanelTargetCol === 'auto') {
      // Pick the column with the lightest visual height weight
      const colWeights = [0, 1, 2].map((col) =>
        sheet.panels
          .filter((p) => p.column === col)
          .reduce((sum, p) => {
            if (p.kind === 'attributes') return sum + Math.max(2, (p.attributes?.length || 4) * 0.45);
            if (p.kind === 'image') return sum + 2.2;
            return sum + 1.8;
          }, 0)
      );
      const minWeight = Math.min(...colWeights);
      targetCol = colWeights.indexOf(minWeight) as 0 | 1 | 2;
    } else {
      targetCol = addPanelTargetCol;
    }

    const newPanel = createPanelByKind(kind, targetCol, card.imageUrl, addPanelCustomTitle);
    const nextPanels =
      addPanelPlacement === 'top' ? [newPanel, ...sheet.panels] : [...sheet.panels, newPanel];

    commitSheet({
      ...sheet,
      panels: nextPanels,
    });

    setUtilityMode('none');
    setAddPanelCustomTitle('');
    setRecentlyAddedPanelId(newPanel.id);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => setRecentlyAddedPanelId(null), 2400);
    showToast(`Added "${newPanel.title}" to Column ${targetCol + 1}`);

    window.setTimeout(() => {
      panelRefs.current[newPanel.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 90);
  };

  const handleCopyMarkdown = async () => {
    const md = exportCharacterSheetMarkdown(card, sheet);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadMarkdown = () => {
    const md = exportCharacterSheetMarkdown(card, sheet);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${(card.title || 'character').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-sheet.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePortraitUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileCompact(file);
      const safe = sanitizeMediaUrl(dataUrl);
      if (!safe) return;
      // Also update the first portrait image panel if it matched the old portrait
      const updatedPanels = sheet.panels.map((p, idx) =>
        p.kind === 'image' && idx <= 2 && (!p.imageUrl || p.imageUrl === card.imageUrl)
          ? { ...p, imageUrl: safe }
          : p
      );
      commitSheet({ ...sheet, panels: updatedPanels }, { imageUrl: safe });
    } catch {
      // ignore read failure
    } finally {
      e.target.value = '';
    }
  };

  const handlePanelImageUpload = async (
    panelId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileCompact(file);
      const safe = sanitizeMediaUrl(dataUrl);
      if (safe) {
        updatePanel(panelId, (p) => ({ ...p, imageUrl: safe }));
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleBackdropUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileCompact(file);
      const safe = sanitizeMediaUrl(dataUrl);
      if (safe) {
        commitSheet({ ...sheet, backdrop: 'custom', customBackdropUrl: safe });
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleGeneratePanelArt = async (panelId: string) => {
    const trimmed = aiArtPrompt.trim();
    if (!trimmed || aiArtLoading) return;
    setAiArtLoading(true);
    setAiArtError('');
    try {
      const res = await fetch('/api/october-ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          target: 'story-card',
          styleHint: 'celestial-portrait',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        imageDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.imageDataUrl) {
        setAiArtError(data.error || 'Could not generate image right now.');
      } else {
        const compact = await compressDataUrlForCloud(data.imageDataUrl, 760);
        updatePanel(panelId, (p) => ({ ...p, imageUrl: compact }));
        setOpenImageEditorId(null);
        setAiArtPrompt('');
      }
    } catch {
      setAiArtError('Could not reach October AI image studio.');
    } finally {
      setAiArtLoading(false);
    }
  };

  const backdropStyle = useMemo<React.CSSProperties>(() => {
    if (sheet.backdrop === 'custom' && sheet.customBackdropUrl) {
      return {
        backgroundImage: `linear-gradient(rgba(15, 18, 24, 0.45), rgba(15, 18, 24, 0.55)), url("${sheet.customBackdropUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }
    const found =
      CHARACTER_BACKDROPS.find((b) => b.id === sheet.backdrop) || CHARACTER_BACKDROPS[0];
    return {
      background: found.cssBackground,
    };
  }, [sheet.backdrop, sheet.customBackdropUrl]);

  const columns: CharacterSheetPanel[][] = useMemo(() => {
    return [0, 1, 2].map((col) => sheet.panels.filter((p) => p.column === col));
  }, [sheet.panels]);

  const toggleUtility = (mode: UtilityDrawerMode) => {
    setUtilityMode((prev) => (prev === mode ? 'none' : mode));
  };

  return (
    <div className="flex-1 h-full w-full flex flex-col md:flex-row overflow-hidden relative">
      {/* LEFT CHARACTER PROFILE SIDEBAR (Campfire-style parchment rail) */}
      <aside
        style={{
          backgroundColor: palette.sidebarBg,
          borderColor: palette.sidebarBorder,
          color: palette.bodyInk,
          ...paperTextureStyle(palette.paperGrain),
        }}
        className="w-full md:w-[252px] xl:w-[272px] shrink-0 max-h-[42vh] md:max-h-none md:h-full border-b md:border-b-0 md:border-r flex flex-col justify-between z-20"
      >
        {/* Top Identity Header */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div
            style={{
              backgroundColor: palette.sidebarHeaderBg,
              borderColor: palette.divider,
            }}
            className="px-4 pt-3.5 pb-3 border-b text-center space-y-1.5"
          >
            {/* Top Back + Card Studio Row */}
            <div className="flex items-center justify-between text-[11px] pb-1">
              <button
                type="button"
                onClick={onClose}
                style={{ color: palette.mutedInk }}
                className="inline-flex items-center gap-1 hover:opacity-100 opacity-85 font-medium"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => onOpenCardStudio(card)}
                style={{ color: palette.mutedInk }}
                className="inline-flex items-center gap-1 hover:opacity-100 opacity-85 font-medium"
                title="Customize Collectible Card View"
              >
                <Paintbrush className="w-3 h-3" />
                Card View
              </button>
            </div>

            <input
              type="text"
              value={card.title}
              onChange={(e) => commitSheet(sheet, { title: e.target.value })}
              placeholder="Character Name"
              style={{ color: palette.headingInk }}
              className="w-full bg-transparent text-center font-engraved text-lg font-semibold tracking-wide focus:outline-none"
            />
            <input
              type="text"
              value={card.subtitle}
              onChange={(e) => commitSheet(sheet, { subtitle: e.target.value })}
              placeholder="subtitle"
              style={{ color: palette.mutedInk }}
              className="w-full bg-transparent text-center text-xs focus:outline-none"
            />

            {/* 3 Quick Action Icons under subtitle (Pin, Add Panel, Copy Dossier) */}
            <div className="flex items-center justify-center gap-4 pt-1.5">
              <button
                type="button"
                onClick={() => commitSheet({ ...sheet, pinned: !sheet.pinned })}
                title={sheet.pinned ? 'Unpin character' : 'Pin character'}
                style={{ color: sheet.pinned ? palette.accent : palette.headingInk }}
                className="p-1.5 rounded hover:bg-black/10 transition-colors"
              >
                <Pin className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openAddPanelModal('auto');
                }}
                title="Add a new module panel to sheet"
                style={{ color: utilityMode === 'add-panel' ? palette.accent : palette.headingInk }}
                className="p-1.5 rounded hover:bg-black/10 transition-colors"
              >
                <PlusSquare className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleCopyMarkdown()}
                title="Copy character sheet Markdown"
                style={{ color: copiedNotice ? palette.accent : palette.headingInk }}
                className="p-1.5 rounded hover:bg-black/10 transition-colors"
              >
                {copiedNotice ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Portrait + Short Bio */}
          <div className="p-4 space-y-3.5 flex-1">
            <div className="relative group mx-auto max-w-[184px] aspect-[4/5] rounded-sm overflow-hidden shadow-md bg-black/10">
              {card.imageUrl ? (
                <img
                  src={card.imageUrl}
                  alt={card.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  style={{ color: palette.mutedInk }}
                  className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-xs"
                >
                  <Camera className="w-6 h-6 opacity-60" />
                  <span>Add Portrait</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => portraitFileRef.current?.click()}
                className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white text-[11px] font-medium"
              >
                <Upload className="w-4 h-4" />
                Change Portrait
              </button>
              <input
                ref={portraitFileRef}
                type="file"
                accept="image/*"
                onChange={handlePortraitUpload}
                className="hidden"
              />
            </div>

            <textarea
              rows={5}
              value={card.notes}
              onChange={(e) => commitSheet(sheet, { notes: e.target.value })}
              placeholder="Write a concise character logline or summary..."
              style={{ color: palette.bodyInk }}
              className="w-full bg-transparent text-xs leading-relaxed resize-none focus:outline-none placeholder:opacity-50"
            />
          </div>
        </div>

        {/* Bottom 2-Row Utility Dock (Settings / Theme / Templates + List / Details / Share) */}
        <div
          style={{
            backgroundColor: palette.sidebarHeaderBg,
            borderColor: palette.divider,
          }}
          className="border-t px-2 py-2 space-y-1.5 shrink-0"
        >
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'settings', label: 'Settings', icon: Settings },
                { id: 'theme', label: 'Theme', icon: Paintbrush },
                { id: 'templates', label: 'Templates', icon: LayoutTemplate },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              const active = utilityMode === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => toggleUtility(btn.id)}
                  style={{
                    color: active ? palette.headingInk : palette.mutedInk,
                    backgroundColor: active ? 'rgba(0,0,0,0.08)' : 'transparent',
                  }}
                  className="py-1.5 px-1 rounded flex flex-col items-center gap-0.5 text-[10px] font-medium hover:bg-black/5 transition-colors"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>

          <div
            style={{ borderColor: palette.divider }}
            className="grid grid-cols-3 gap-1 pt-1 border-t"
          >
            <button
              type="button"
              onClick={() => toggleUtility('list')}
              style={{
                color: utilityMode === 'list' ? palette.headingInk : palette.mutedInk,
                backgroundColor: utilityMode === 'list' ? 'rgba(0,0,0,0.08)' : 'transparent',
              }}
              className="py-1.5 px-1 rounded flex flex-col items-center gap-0.5 text-[10px] font-medium hover:bg-black/5 transition-colors"
            >
              <List className="w-3.5 h-3.5" />
              <span>Cast ({allCharacterCards.length})</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openAddPanelModal('auto');
              }}
              style={{
                color: utilityMode === 'add-panel' ? palette.headingInk : palette.mutedInk,
                backgroundColor: utilityMode === 'add-panel' ? 'rgba(0,0,0,0.08)' : 'transparent',
              }}
              className="py-1.5 px-1 rounded flex flex-col items-center gap-0.5 text-[10px] font-medium hover:bg-black/5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Panel</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              style={{ color: palette.mutedInk }}
              className="py-1.5 px-1 rounded flex flex-col items-center gap-0.5 text-[10px] font-medium hover:bg-black/5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>
      </aside>

      {/* FLOATING UTILITY DRAWER (Settings / Theme / Templates / Cast List) */}
      <AnimatePresence>
        {utilityMode !== 'none' && utilityMode !== 'add-panel' && (
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.16 }}
            style={{
              backgroundColor: palette.panelBg,
              borderColor: palette.panelBorder,
              color: palette.bodyInk,
              boxShadow: palette.panelShadow,
              ...paperTextureStyle(palette.paperGrain),
            }}
            className="absolute left-3 md:left-[264px] xl:left-[284px] top-3 bottom-3 w-[290px] max-w-[calc(100%-24px)] z-40 rounded-lg border flex flex-col overflow-hidden"
          >
            <div
              style={{ borderColor: palette.divider }}
              className="px-4 py-3 border-b flex items-center justify-between"
            >
              <h3
                style={{ color: palette.headingInk }}
                className="font-engraved text-sm font-semibold uppercase tracking-wider"
              >
                {utilityMode === 'settings' && 'Canvas Backdrop'}
                {utilityMode === 'theme' && 'Sheet Theme'}
                {utilityMode === 'templates' && 'Sheet Templates'}
                {utilityMode === 'list' && 'Character Cast'}
              </h3>
              <button
                type="button"
                onClick={() => setUtilityMode('none')}
                style={{ color: palette.mutedInk }}
                className="p-1 rounded hover:bg-black/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">

              {/* THEME PICKER */}
              {utilityMode === 'theme' && (
                <div className="space-y-2">
                  {(Object.values(CHARACTER_SHEET_THEMES) as typeof palette[]).map((th) => {
                    const active = sheet.theme === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => commitSheet({ ...sheet, theme: th.id as CharacterSheetTheme })}
                        style={{
                          borderColor: active ? palette.accent : palette.divider,
                        }}
                        className="w-full p-2.5 rounded-md border flex items-center justify-between gap-2 hover:bg-black/5"
                      >
                        <span
                          style={{ color: palette.headingInk }}
                          className="text-xs font-medium"
                        >
                          {th.label}
                        </span>
                        <div className="flex items-center -space-x-1">
                          {[th.sidebarBg, th.panelBg, th.chipBg, th.accent].map((hex, i) => (
                            <span
                              key={i}
                              style={{ backgroundColor: hex }}
                              className="w-4 h-4 rounded-full border border-black/25"
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* BACKDROP SETTINGS */}
              {utilityMode === 'settings' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span
                      style={{ color: palette.mutedInk }}
                      className="text-[10px] font-semibold uppercase tracking-wider"
                    >
                      Atmospheric Backdrop
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {CHARACTER_BACKDROPS.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => commitSheet({ ...sheet, backdrop: bg.id })}
                          style={{
                            borderColor:
                              sheet.backdrop === bg.id ? palette.accent : palette.divider,
                          }}
                          className="rounded-md border overflow-hidden text-left"
                        >
                          <div style={{ background: bg.cssBackground }} className="h-12 w-full" />
                          <div
                            style={{ color: palette.headingInk }}
                            className="px-2 py-1 text-[11px] font-medium"
                          >
                            {bg.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    style={{ borderColor: palette.divider }}
                    className="pt-2 border-t space-y-2"
                  >
                    <span
                      style={{ color: palette.mutedInk }}
                      className="text-[10px] font-semibold uppercase tracking-wider"
                    >
                      Custom Background Image
                    </span>
                    <button
                      type="button"
                      onClick={() => backdropFileRef.current?.click()}
                      style={{
                        backgroundColor: palette.chipBg,
                        color: palette.chipInk,
                      }}
                      className="w-full py-2 px-3 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 hover:opacity-90"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload Backdrop Image
                    </button>
                    <input
                      ref={backdropFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleBackdropUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              )}

              {/* TEMPLATES */}
              {utilityMode === 'templates' && (
                <div className="space-y-2">
                  <p style={{ color: palette.mutedInk }} className="text-[11px] leading-relaxed">
                    Apply a ready-made modular character board layout. Your portrait and bio stay intact.
                  </p>
                  {CHARACTER_SHEET_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        commitSheet(tpl.build(card));
                        setUtilityMode('none');
                      }}
                      style={{ borderColor: palette.divider }}
                      className="w-full p-3 rounded-md border text-left hover:bg-black/5 space-y-1"
                    >
                      <div
                        style={{ color: palette.headingInk }}
                        className="text-xs font-semibold"
                      >
                        {tpl.name}
                      </div>
                      <div style={{ color: palette.mutedInk }} className="text-[11px] leading-snug">
                        {tpl.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* CHARACTER CAST LIST */}
              {utilityMode === 'list' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      onCreateNewCharacter();
                      setUtilityMode('none');
                    }}
                    style={{
                      backgroundColor: palette.chipBg,
                      color: palette.chipInk,
                    }}
                    className="w-full py-2 px-3 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 hover:opacity-90"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    New Character Sheet
                  </button>

                  <div className="space-y-1.5 pt-1">
                    {allCharacterCards.map((c) => {
                      const active = c.id === card.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            onSelectCharacter(c.id);
                            setUtilityMode('none');
                          }}
                          style={{
                            borderColor: active ? palette.accent : palette.divider,
                            backgroundColor: active ? 'rgba(0,0,0,0.06)' : 'transparent',
                          }}
                          className="w-full p-2 rounded-md border flex items-center gap-2.5 text-left hover:bg-black/5"
                        >
                          <div className="w-9 h-10 rounded-sm overflow-hidden bg-black/15 shrink-0">
                            {c.imageUrl ? (
                              <img
                                src={c.imageUrl}
                                alt={c.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] opacity-60">
                                {c.title.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              style={{ color: palette.headingInk }}
                              className="text-xs font-semibold truncate"
                            >
                              {c.title}
                            </div>
                            <div
                              style={{ color: palette.mutedInk }}
                              className="text-[10px] truncate"
                            >
                              {c.subtitle || 'Character'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CENTERED ADD MODULE PANEL MODAL */}
      <AnimatePresence>
        {utilityMode === 'add-panel' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setUtilityMode('none')}
            className="absolute inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: palette.panelBg,
                borderColor: palette.panelBorder,
                color: palette.bodyInk,
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
                ...paperTextureStyle(palette.paperGrain),
              }}
              className="w-full max-w-xl max-h-[88%] rounded-xl border flex flex-col overflow-hidden"
            >
              <div
                style={{ borderColor: palette.divider }}
                className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
              >
                <div>
                  <h3
                    style={{ color: palette.headingInk }}
                    className="font-engraved text-base font-semibold tracking-wide"
                  >
                    Add Module Panel
                  </h3>
                  <p style={{ color: palette.mutedInk }} className="text-xs mt-0.5">
                    Choose a module type to drop onto {card.title || 'this character'}&apos;s board.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUtilityMode('none')}
                  style={{ color: palette.mutedInk }}
                  aria-label="Close Add Panel modal"
                  className="p-1.5 rounded-md hover:bg-black/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                {/* Target Column + Position + Optional Custom Title */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span
                      style={{ color: palette.mutedInk }}
                      className="text-[10px] font-semibold uppercase tracking-wider block"
                    >
                      Target Column
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'auto', label: 'Auto' },
                          { id: 0, label: 'Col 1' },
                          { id: 1, label: 'Col 2' },
                          { id: 2, label: 'Col 3' },
                        ] as const
                      ).map((opt) => {
                        const active = addPanelTargetCol === opt.id;
                        return (
                          <button
                            key={String(opt.id)}
                            type="button"
                            onClick={() => setAddPanelTargetCol(opt.id)}
                            style={{
                              backgroundColor: active ? palette.chipBg : palette.inputBg,
                              color: active ? palette.chipInk : palette.bodyInk,
                              borderColor: active ? palette.chipBg : palette.divider,
                            }}
                            className="py-1.5 px-2 rounded border text-[11px] font-medium transition-colors"
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span
                      style={{ color: palette.mutedInk }}
                      className="text-[10px] font-semibold uppercase tracking-wider block"
                    >
                      Placement
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'top', label: 'Top of Column' },
                          { id: 'bottom', label: 'Bottom of Column' },
                        ] as const
                      ).map((opt) => {
                        const active = addPanelPlacement === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAddPanelPlacement(opt.id)}
                            style={{
                              backgroundColor: active ? palette.chipBg : palette.inputBg,
                              color: active ? palette.chipInk : palette.bodyInk,
                              borderColor: active ? palette.chipBg : palette.divider,
                            }}
                            className="py-1.5 px-2 rounded border text-[11px] font-medium transition-colors"
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="add-panel-custom-title"
                    style={{ color: palette.mutedInk }}
                    className="text-[10px] font-semibold uppercase tracking-wider block"
                  >
                    Custom Panel Heading (Optional)
                  </label>
                  <input
                    id="add-panel-custom-title"
                    type="text"
                    value={addPanelCustomTitle}
                    onChange={(e) => setAddPanelCustomTitle(e.target.value)}
                    placeholder="Leave blank for default (e.g., Backstory, Magic & Gear, Dialogue Voice...)"
                    style={{
                      backgroundColor: palette.inputBg,
                      borderColor: palette.divider,
                      color: palette.bodyInk,
                    }}
                    className="w-full px-3 py-2 rounded-md border text-xs focus:outline-none"
                  />
                </div>

                {/* 6 Module Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PANEL_ADD_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.kind}
                        type="button"
                        onClick={() => handleAddPanel(opt.kind)}
                        style={{
                          borderColor: palette.divider,
                          backgroundColor: palette.inputBg,
                        }}
                        className="p-3 rounded-lg border text-left hover:brightness-95 transition-all flex items-start gap-3 group"
                      >
                        <div
                          style={{
                            backgroundColor: palette.chipBg,
                            color: palette.chipInk,
                          }}
                          className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 mt-0.5"
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            style={{ color: palette.headingInk }}
                            className="text-xs font-semibold flex items-center justify-between gap-1"
                          >
                            <span>{opt.label}</span>
                            <Plus className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" />
                          </div>
                          <div
                            style={{ color: palette.mutedInk }}
                            className="text-[11px] leading-snug mt-0.5"
                          >
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN 3-COLUMN MODULAR CHARACTER BOARD */}
      <div
        style={backdropStyle}
        className="flex-1 h-full overflow-y-auto p-3.5 sm:p-5 relative"
        onClick={() => {
          if (openPanelMenuId) setOpenPanelMenuId(null);
        }}
      >
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start pb-20">
          {columns.map((colPanels, colIdx) => (
            <div key={colIdx} className="space-y-4 min-w-0">
              {colPanels.map((panel) => {
                const isJustAdded = recentlyAddedPanelId === panel.id;
                // IMAGE PANEL (Full-bleed borderless portrait or atmospheric scene card like the screenshot!)
                if (panel.kind === 'image') {
                  const heightClass =
                    panel.height === 'compact'
                      ? 'h-[260px]'
                      : panel.height === 'tall'
                      ? 'h-[470px]'
                      : 'h-[360px]';
                  const isEditorOpen = openImageEditorId === panel.id;

                  return (
                    <section
                      key={panel.id}
                      ref={(el) => {
                        panelRefs.current[panel.id] = el;
                      }}
                      style={{
                        boxShadow: isJustAdded
                          ? `0 0 0 3px ${palette.accent}, ${palette.panelShadow}`
                          : palette.panelShadow,
                      }}
                      className={`relative rounded-lg overflow-hidden bg-black/25 group transition-shadow duration-300 ${heightClass}`}
                    >
                      {panel.imageUrl ? (
                        <img
                          src={panel.imageUrl}
                          alt={panel.title || card.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/75 text-xs">
                          <ImageIcon className="w-7 h-7 opacity-70" />
                          <span>Click menu to attach image</span>
                        </div>
                      )}

                      {panel.imageCaption && (
                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 py-3 pr-14 text-xs text-white/95">
                          {panel.imageCaption}
                        </div>
                      )}

                      {/* Signature circular dark bottom-right menu button (matches screenshot) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenImageEditorId(isEditorOpen ? null : panel.id);
                          setImageUrlDraft(panel.imageUrl || '');
                          setAiArtError('');
                        }}
                        aria-label={`Edit ${panel.title} image panel`}
                        className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-black/85 text-white flex items-center justify-center shadow-lg hover:bg-black transition-colors"
                      >
                        <Menu className="w-4 h-4" />
                      </button>

                      {/* Inline Image Panel Popover */}
                      {isEditorOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            backgroundColor: palette.panelBg,
                            borderColor: palette.panelBorder,
                            color: palette.bodyInk,
                          }}
                          className="absolute inset-3 rounded-lg border shadow-2xl p-3.5 overflow-y-auto space-y-3 z-20"
                        >
                          <div className="flex items-center justify-between">
                            <span
                              style={{ color: palette.headingInk }}
                              className="font-engraved text-xs font-semibold uppercase tracking-wider"
                            >
                              Image Panel
                            </span>
                            <button
                              type="button"
                              onClick={() => setOpenImageEditorId(null)}
                              className="p-1 rounded hover:bg-black/10"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <label
                              style={{ backgroundColor: palette.chipBg, color: palette.chipInk }}
                              className="flex-1 py-1.5 px-2.5 rounded text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer hover:opacity-90"
                            >
                              <Upload className="w-3 h-3" />
                              <span>Upload</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handlePanelImageUpload(panel.id, e)}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => cyclePanelHeight(panel.id)}
                              style={{ borderColor: palette.divider }}
                              className="py-1.5 px-2.5 rounded border text-[11px] font-medium"
                            >
                              Size: {panel.height || 'standard'}
                            </button>
                          </div>

                          {/* URL Paste */}
                          <div className="flex items-center gap-1.5">
                            <input
                              type="url"
                              value={imageUrlDraft}
                              onChange={(e) => setImageUrlDraft(e.target.value)}
                              placeholder="Paste image URL..."
                              style={{ backgroundColor: palette.inputBg, color: palette.bodyInk }}
                              className="flex-1 px-2.5 py-1.5 rounded text-[11px] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const safe = sanitizeMediaUrl(imageUrlDraft);
                                if (safe) {
                                  updatePanel(panel.id, (p) => ({ ...p, imageUrl: safe }));
                                  setOpenImageEditorId(null);
                                }
                              }}
                              style={{ backgroundColor: palette.chipBg, color: palette.chipInk }}
                              className="px-2.5 py-1.5 rounded text-[11px] font-medium"
                            >
                              Apply
                            </button>
                          </div>

                          {/* Optional Caption */}
                          <input
                            type="text"
                            value={panel.imageCaption || ''}
                            onChange={(e) =>
                              updatePanel(panel.id, (p) => ({ ...p, imageCaption: e.target.value }))
                            }
                            placeholder="Optional caption (e.g., Kilcairn Keep at dawn)"
                            style={{ backgroundColor: palette.inputBg, color: palette.bodyInk }}
                            className="w-full px-2.5 py-1.5 rounded text-[11px] focus:outline-none"
                          />

                          {/* Quick October Gallery */}
                          <div className="space-y-1">
                            <span
                              style={{ color: palette.mutedInk }}
                              className="text-[10px] font-semibold uppercase tracking-wider"
                            >
                              Quick Presets
                            </span>
                            <div className="grid grid-cols-4 gap-1.5">
                              {DEFAULT_COVERS.slice(0, 4).map((cov) => (
                                <button
                                  key={cov.id}
                                  type="button"
                                  onClick={() => {
                                    updatePanel(panel.id, (p) => ({ ...p, imageUrl: cov.url }));
                                    setOpenImageEditorId(null);
                                  }}
                                  className="h-12 rounded overflow-hidden border border-black/15 hover:opacity-90"
                                >
                                  <img
                                    src={cov.url}
                                    alt={cov.label}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Generate with October AI */}
                          <div
                            style={{ borderColor: palette.divider }}
                            className="pt-2 border-t space-y-1.5"
                          >
                            <span
                              style={{ color: palette.mutedInk }}
                              className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
                            >
                              <Sparkles className="w-3 h-3" />
                              Generate with October AI
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={aiArtPrompt}
                                onChange={(e) => setAiArtPrompt(e.target.value)}
                                placeholder="e.g., Red-haired noblewoman in mist..."
                                style={{ backgroundColor: palette.inputBg, color: palette.bodyInk }}
                                className="flex-1 px-2.5 py-1.5 rounded text-[11px] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={aiArtLoading || !aiArtPrompt.trim()}
                                onClick={() => void handleGeneratePanelArt(panel.id)}
                                style={{ backgroundColor: palette.chipBg, color: palette.chipInk }}
                                className="px-2.5 py-1.5 rounded text-[11px] font-medium disabled:opacity-50"
                              >
                                {aiArtLoading ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  'Paint'
                                )}
                              </button>
                            </div>
                            {aiArtError && (
                              <p className="text-[10px] text-red-600">{aiArtError}</p>
                            )}
                          </div>

                          {/* Move / Delete Row */}
                          <div
                            style={{ borderColor: palette.divider }}
                            className="pt-2 border-t flex items-center justify-between text-[11px]"
                          >
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => movePanelColumn(panel.id, -1)}
                                disabled={panel.column === 0}
                                className="px-2 py-1 rounded hover:bg-black/10 disabled:opacity-35"
                              >
                                ← Col
                              </button>
                              <button
                                type="button"
                                onClick={() => movePanelColumn(panel.id, 1)}
                                disabled={panel.column === 2}
                                className="px-2 py-1 rounded hover:bg-black/10 disabled:opacity-35"
                              >
                                Col →
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => deletePanel(panel.id)}
                              className="px-2 py-1 rounded text-red-600 hover:bg-red-500/10 flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove
                            </button>
                          </div>
                        </div>
                      )}
                    </section>
                  );
                }

                // STANDARD PARCHMENT / EDITORIAL MODULE PANELS
                const minHeightClass =
                  panel.height === 'tall'
                    ? 'min-h-[420px]'
                    : panel.height === 'compact'
                    ? 'min-h-[180px]'
                    : '';

                return (
                  <section
                    key={panel.id}
                    ref={(el) => {
                      panelRefs.current[panel.id] = el;
                    }}
                    style={{
                      backgroundColor: palette.panelBg,
                      borderColor: isJustAdded ? palette.accent : palette.panelBorder,
                      color: palette.bodyInk,
                      boxShadow: isJustAdded
                        ? `0 0 0 3px ${palette.accent}, ${palette.panelShadow}`
                        : palette.panelShadow,
                      ...paperTextureStyle(palette.paperGrain),
                    }}
                    className={`rounded-lg border flex flex-col justify-between relative transition-shadow duration-300 ${minHeightClass}`}
                  >
                    {/* Panel Header */}
                    <div
                      style={{ borderColor: palette.divider }}
                      className="px-4 pt-3.5 pb-2.5 border-b flex items-center justify-between gap-2"
                    >
                      <input
                        type="text"
                        value={panel.title}
                        onChange={(e) =>
                          updatePanel(panel.id, (p) => ({ ...p, title: e.target.value }))
                        }
                        style={{ color: palette.headingInk }}
                        className="flex-1 min-w-0 bg-transparent font-engraved text-base font-semibold tracking-wide focus:outline-none"
                      />

                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenPanelMenuId(openPanelMenuId === panel.id ? null : panel.id);
                          }}
                          style={{ color: palette.headingInk }}
                          aria-label={`Panel options for ${panel.title}`}
                          className="p-1 rounded hover:bg-black/10 transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {openPanelMenuId === panel.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              backgroundColor: palette.panelBg,
                              borderColor: palette.panelBorder,
                              color: palette.bodyInk,
                            }}
                            className="absolute right-0 top-7 w-44 rounded-lg border shadow-xl py-1 z-30 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => movePanelColumn(panel.id, -1)}
                              disabled={panel.column === 0}
                              className="w-full px-3 py-1.5 text-left hover:bg-black/10 disabled:opacity-35 flex items-center gap-2"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              Move Left Column
                            </button>
                            <button
                              type="button"
                              onClick={() => movePanelColumn(panel.id, 1)}
                              disabled={panel.column === 2}
                              className="w-full px-3 py-1.5 text-left hover:bg-black/10 disabled:opacity-35 flex items-center gap-2"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              Move Right Column
                            </button>
                            <button
                              type="button"
                              onClick={() => movePanelOrderInColumn(panel.id, -1)}
                              className="w-full px-3 py-1.5 text-left hover:bg-black/10 flex items-center gap-2"
                            >
                              <ArrowUpDown className="w-3.5 h-3.5" />
                              Move Up
                            </button>
                            <button
                              type="button"
                              onClick={() => movePanelOrderInColumn(panel.id, 1)}
                              className="w-full px-3 py-1.5 text-left hover:bg-black/10 flex items-center gap-2"
                            >
                              <ArrowUpDown className="w-3.5 h-3.5" />
                              Move Down
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicatePanel(panel)}
                              className="w-full px-3 py-1.5 text-left hover:bg-black/10 flex items-center gap-2"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Duplicate Panel
                            </button>
                            <div
                              style={{ borderColor: palette.divider }}
                              className="my-1 border-t"
                            />
                            <button
                              type="button"
                              onClick={() => deletePanel(panel.id)}
                              className="w-full px-3 py-1.5 text-left text-red-600 hover:bg-red-500/10 flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete Panel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* PANEL BODY */}
                    <div className="p-4 space-y-3.5 flex-1">
                      {/* 1. ATTRIBUTES (BASIC INFO) PANEL */}
                      {panel.kind === 'attributes' && (
                        <div className="divide-y" style={{ borderColor: palette.divider }}>
                          {(panel.attributes || []).map((attr) => {
                            const draft = tagDrafts[attr.id] || '';
                            const updateAttr = (patch: Partial<CharacterAttributeField>) => {
                              updatePanel(panel.id, (p) => ({
                                ...p,
                                attributes: (p.attributes || []).map((a) =>
                                  a.id === attr.id ? { ...a, ...patch } : a
                                ),
                              }));
                            };
                            const removeAttr = () => {
                              updatePanel(panel.id, (p) => ({
                                ...p,
                                attributes: (p.attributes || []).filter((a) => a.id !== attr.id),
                              }));
                            };

                            return (
                              <div
                                key={attr.id}
                                style={{ borderColor: palette.divider }}
                                className="py-2.5 first:pt-0 last:pb-0 group space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <input
                                    type="text"
                                    value={attr.label}
                                    onChange={(e) => updateAttr({ label: e.target.value })}
                                    style={{ color: palette.headingInk }}
                                    className="flex-1 min-w-0 bg-transparent text-xs font-semibold focus:outline-none"
                                  />
                                  <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[10px]">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateAttr({
                                          fieldType: attr.fieldType === 'tags' ? 'text' : 'tags',
                                          tags:
                                            attr.fieldType === 'text' && attr.value.trim()
                                              ? [attr.value.trim()]
                                              : attr.tags || [],
                                        })
                                      }
                                      style={{ color: palette.mutedInk }}
                                      className="px-1.5 py-0.5 rounded hover:bg-black/10"
                                      title="Switch between text line and tag selector"
                                    >
                                      {attr.fieldType === 'tags' ? 'Text' : 'Tags'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={removeAttr}
                                      style={{ color: palette.mutedInk }}
                                      className="p-0.5 rounded hover:text-red-600"
                                      aria-label={`Remove ${attr.label}`}
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>

                                {attr.fieldType === 'tags' ? (
                                  <div
                                    style={{
                                      backgroundColor: palette.inputBg,
                                      borderColor: palette.divider,
                                    }}
                                    className="rounded border px-2 py-1.5 flex flex-wrap items-center gap-1.5"
                                  >
                                    {(attr.tags || []).map((tag, idx) => (
                                      <span
                                        key={`${tag}-${idx}`}
                                        style={{
                                          backgroundColor: palette.chipBg,
                                          color: palette.chipInk,
                                        }}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-medium"
                                      >
                                        <span>{tag}</span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateAttr({
                                              tags: (attr.tags || []).filter((_, i) => i !== idx),
                                            })
                                          }
                                          className="hover:opacity-75"
                                          aria-label={`Remove ${tag}`}
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </span>
                                    ))}
                                    <input
                                      type="text"
                                      value={draft}
                                      onChange={(e) =>
                                        setTagDrafts((prev) => ({
                                          ...prev,
                                          [attr.id]: e.target.value,
                                        }))
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' && draft.trim()) {
                                          e.preventDefault();
                                          updateAttr({
                                            tags: [...(attr.tags || []), draft.trim()],
                                          });
                                          setTagDrafts((prev) => ({ ...prev, [attr.id]: '' }));
                                        }
                                      }}
                                      placeholder="Add tag & press Enter..."
                                      style={{ color: palette.bodyInk }}
                                      className="flex-1 min-w-[90px] bg-transparent text-xs focus:outline-none placeholder:opacity-55"
                                    />
                                  </div>
                                ) : (
                                  <input
                                    type="text"
                                    value={attr.value}
                                    onChange={(e) => updateAttr({ value: e.target.value })}
                                    placeholder="—"
                                    style={{
                                      color: palette.bodyInk,
                                      borderColor: palette.divider,
                                    }}
                                    className="w-full bg-transparent text-xs py-1 px-1 border-b border-transparent focus:border-current focus:outline-none placeholder:opacity-40"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* 2. PERSONALITY TRAITS / BULLETED LISTS PANEL */}
                      {panel.kind === 'lists' && (
                        <div className="divide-y" style={{ borderColor: palette.divider }}>
                          {(panel.listGroups || []).map((grp) => (
                            <div
                              key={grp.id}
                              style={{ borderColor: palette.divider }}
                              className="py-3 first:pt-0 last:pb-0 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2 group">
                                <input
                                  type="text"
                                  value={grp.heading}
                                  onChange={(e) =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      listGroups: (p.listGroups || []).map((g) =>
                                        g.id === grp.id ? { ...g, heading: e.target.value } : g
                                      ),
                                    }))
                                  }
                                  style={{ color: palette.headingInk }}
                                  className="flex-1 bg-transparent text-xs font-semibold focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      listGroups: (p.listGroups || []).filter(
                                        (g) => g.id !== grp.id
                                      ),
                                    }))
                                  }
                                  style={{ color: palette.mutedInk }}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-600"
                                  aria-label={`Remove ${grp.heading}`}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <ul className="space-y-1 pl-2">
                                {grp.items.map((item, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-center gap-2 group/item"
                                  >
                                    <span
                                      style={{ color: palette.headingInk }}
                                      className="text-xs select-none"
                                    >
                                      •
                                    </span>
                                    <input
                                      type="text"
                                      value={item}
                                      onChange={(e) =>
                                        updatePanel(panel.id, (p) => ({
                                          ...p,
                                          listGroups: (p.listGroups || []).map((g) =>
                                            g.id === grp.id
                                              ? {
                                                  ...g,
                                                  items: g.items.map((it, i) =>
                                                    i === idx ? e.target.value : it
                                                  ),
                                                }
                                              : g
                                          ),
                                        }))
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          updatePanel(panel.id, (p) => ({
                                            ...p,
                                            listGroups: (p.listGroups || []).map((g) =>
                                              g.id === grp.id
                                                ? { ...g, items: [...g.items, ''] }
                                                : g
                                            ),
                                          }));
                                        }
                                      }}
                                      placeholder="Add trait..."
                                      style={{ color: palette.bodyInk }}
                                      className="flex-1 bg-transparent text-xs py-0.5 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updatePanel(panel.id, (p) => ({
                                          ...p,
                                          listGroups: (p.listGroups || []).map((g) =>
                                            g.id === grp.id
                                              ? {
                                                  ...g,
                                                  items: g.items.filter((_, i) => i !== idx),
                                                }
                                              : g
                                          ),
                                        }))
                                      }
                                      style={{ color: palette.mutedInk }}
                                      className="opacity-0 group-hover/item:opacity-100 p-0.5 hover:text-red-600"
                                      aria-label="Delete bullet"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </li>
                                ))}
                              </ul>

                              <button
                                type="button"
                                onClick={() =>
                                  updatePanel(panel.id, (p) => ({
                                    ...p,
                                    listGroups: (p.listGroups || []).map((g) =>
                                      g.id === grp.id ? { ...g, items: [...g.items, ''] } : g
                                    ),
                                  }))
                                }
                                style={{ color: palette.mutedInk }}
                                className="pl-2 text-[11px] hover:opacity-100 opacity-75 inline-flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                Add bullet
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 3. PHYSICAL ATTRIBUTES / PROSE SECTIONS PANEL */}
                      {panel.kind === 'sections' && (
                        <div className="divide-y" style={{ borderColor: palette.divider }}>
                          {(panel.textSections || []).map((sec) => (
                            <div
                              key={sec.id}
                              style={{ borderColor: palette.divider }}
                              className="py-3 first:pt-0 last:pb-0 space-y-1.5 group"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <input
                                  type="text"
                                  value={sec.heading}
                                  onChange={(e) =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      textSections: (p.textSections || []).map((s) =>
                                        s.id === sec.id ? { ...s, heading: e.target.value } : s
                                      ),
                                    }))
                                  }
                                  style={{ color: palette.headingInk }}
                                  className="flex-1 bg-transparent text-xs font-semibold focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      textSections: (p.textSections || []).filter(
                                        (s) => s.id !== sec.id
                                      ),
                                    }))
                                  }
                                  style={{ color: palette.mutedInk }}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-600"
                                  aria-label={`Remove ${sec.heading}`}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <textarea
                                rows={4}
                                value={sec.body}
                                onChange={(e) =>
                                  updatePanel(panel.id, (p) => ({
                                    ...p,
                                    textSections: (p.textSections || []).map((s) =>
                                      s.id === sec.id ? { ...s, body: e.target.value } : s
                                    ),
                                  }))
                                }
                                placeholder="Describe details, textures, scars, habits, or attire..."
                                style={{ color: palette.bodyInk }}
                                className="w-full bg-transparent text-xs leading-relaxed resize-y focus:outline-none placeholder:opacity-45"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 4. RELATIONSHIPS PANEL */}
                      {panel.kind === 'relationships' && (
                        <div className="divide-y" style={{ borderColor: palette.divider }}>
                          {(panel.relationships || []).map((rel) => (
                            <div
                              key={rel.id}
                              style={{ borderColor: palette.divider }}
                              className="py-2.5 first:pt-0 last:pb-0 space-y-1.5 group"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={rel.name}
                                  onChange={(e) =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      relationships: (p.relationships || []).map((r) =>
                                        r.id === rel.id ? { ...r, name: e.target.value } : r
                                      ),
                                    }))
                                  }
                                  placeholder="Character name"
                                  style={{ color: palette.headingInk }}
                                  className="flex-1 bg-transparent text-xs font-semibold focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={rel.relation}
                                  onChange={(e) =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      relationships: (p.relationships || []).map((r) =>
                                        r.id === rel.id ? { ...r, relation: e.target.value } : r
                                      ),
                                    }))
                                  }
                                  placeholder="Bond"
                                  style={{
                                    backgroundColor: palette.chipBg,
                                    color: palette.chipInk,
                                  }}
                                  className="w-24 px-2 py-0.5 rounded-sm text-[10px] font-medium text-center focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      relationships: (p.relationships || []).filter(
                                        (r) => r.id !== rel.id
                                      ),
                                    }))
                                  }
                                  style={{ color: palette.mutedInk }}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-600"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                value={rel.note}
                                onChange={(e) =>
                                  updatePanel(panel.id, (p) => ({
                                    ...p,
                                    relationships: (p.relationships || []).map((r) =>
                                      r.id === rel.id ? { ...r, note: e.target.value } : r
                                    ),
                                  }))
                                }
                                placeholder="Dynamic, tension, or shared history..."
                                style={{ color: palette.bodyInk }}
                                className="w-full bg-transparent text-xs leading-relaxed resize-none focus:outline-none placeholder:opacity-45"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 5. METERS PANEL */}
                      {panel.kind === 'meters' && (
                        <div className="space-y-3">
                          {(panel.meters || []).map((m) => (
                            <div key={m.id} className="space-y-1 group">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <input
                                  type="text"
                                  value={m.label}
                                  onChange={(e) =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      meters: (p.meters || []).map((x) =>
                                        x.id === m.id ? { ...x, label: e.target.value } : x
                                      ),
                                    }))
                                  }
                                  style={{ color: palette.headingInk }}
                                  className="flex-1 bg-transparent font-semibold focus:outline-none"
                                />
                                <span
                                  style={{ color: palette.mutedInk }}
                                  className="font-mono-nums text-[11px]"
                                >
                                  {m.value}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      meters: (p.meters || []).filter((x) => x.id !== m.id),
                                    }))
                                  }
                                  style={{ color: palette.mutedInk }}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={m.value}
                                onChange={(e) =>
                                  updatePanel(panel.id, (p) => ({
                                    ...p,
                                    meters: (p.meters || []).map((x) =>
                                      x.id === m.id ? { ...x, value: Number(e.target.value) } : x
                                    ),
                                  }))
                                }
                                style={{ accentColor: palette.accent }}
                                className="w-full cursor-pointer"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Panel Footer: Bottom-Left + Add Row & Bottom-Right // Resize Grip */}
                    <div className="px-3.5 pb-2.5 pt-1 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          if (panel.kind === 'attributes') {
                            updatePanel(panel.id, (p) => ({
                              ...p,
                              attributes: [
                                ...(p.attributes || []),
                                {
                                  id: `attr-${Date.now()}`,
                                  label: 'New Attribute',
                                  fieldType: 'text',
                                  value: '',
                                },
                              ],
                            }));
                          } else if (panel.kind === 'lists') {
                            updatePanel(panel.id, (p) => ({
                              ...p,
                              listGroups: [
                                ...(p.listGroups || []),
                                { id: `grp-${Date.now()}`, heading: 'New Trait Group', items: [''] },
                              ],
                            }));
                          } else if (panel.kind === 'sections') {
                            updatePanel(panel.id, (p) => ({
                              ...p,
                              textSections: [
                                ...(p.textSections || []),
                                { id: `sec-${Date.now()}`, heading: 'New Section', body: '' },
                              ],
                            }));
                          } else if (panel.kind === 'relationships') {
                            updatePanel(panel.id, (p) => ({
                              ...p,
                              relationships: [
                                ...(p.relationships || []),
                                { id: `rel-${Date.now()}`, name: '', relation: 'Ally', note: '' },
                              ],
                            }));
                          } else if (panel.kind === 'meters') {
                            updatePanel(panel.id, (p) => ({
                              ...p,
                              meters: [
                                ...(p.meters || []),
                                { id: `m-${Date.now()}`, label: 'New Metric', value: 50 },
                              ],
                            }));
                          }
                        }}
                        style={{ color: palette.headingInk }}
                        title="Add field or section to this panel"
                        className="px-1.5 py-1 rounded hover:bg-black/10 transition-colors inline-flex items-center gap-1 text-[11px] font-medium opacity-80 hover:opacity-100"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {panel.kind === 'attributes' && 'Add Field'}
                          {panel.kind === 'lists' && 'Add Group'}
                          {panel.kind === 'sections' && 'Add Section'}
                          {panel.kind === 'relationships' && 'Add Bond'}
                          {panel.kind === 'meters' && 'Add Meter'}
                        </span>
                      </button>

                      {/* Diagonal resize grip (matches screenshot bottom-right // icon) */}
                      <button
                        type="button"
                        onClick={() => cyclePanelHeight(panel.id)}
                        title={`Toggle panel height (${panel.height || 'standard'})`}
                        style={{ color: palette.mutedInk }}
                        className="p-1 rounded hover:bg-black/10 transition-colors"
                      >
                        <svg
                          viewBox="0 0 12 12"
                          className="w-3 h-3"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        >
                          <path d="M10 3L3 10" />
                          <path d="M10 7.5L7.5 10" />
                        </svg>
                      </button>
                    </div>
                  </section>
                );
              })}

              {/* Per-column quick Add Panel button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openAddPanelModal(colIdx as 0 | 1 | 2);
                }}
                className={`w-full rounded-lg border border-dashed border-white/20 text-white/65 hover:text-white hover:border-white/50 hover:bg-white/5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  colPanels.length === 0 ? 'py-10 flex-col' : 'py-2.5'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {colPanels.length === 0
                    ? `Add Panel to Column ${colIdx + 1}`
                    : `Add Panel to Column ${colIdx + 1}`}
                </span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmation Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            style={{
              backgroundColor: palette.chipBg,
              color: palette.chipInk,
            }}
            className="absolute bottom-16 right-5 z-40 px-3.5 py-2 rounded-lg shadow-xl text-xs font-medium flex items-center gap-2 pointer-events-none"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Quick Export & Add Panel Bar at bottom-right of Character Builder */}
      <div className="absolute bottom-4 right-5 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={handleDownloadMarkdown}
          style={{
            backgroundColor: palette.panelBg,
            color: palette.headingInk,
            borderColor: palette.panelBorder,
          }}
          className="px-3 py-2 rounded-full border shadow-lg text-xs font-medium flex items-center gap-1.5 hover:opacity-95"
        >
          <Download className="w-3.5 h-3.5" />
          Export .md
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openAddPanelModal('auto');
          }}
          style={{
            backgroundColor: palette.chipBg,
            color: palette.chipInk,
          }}
          className="px-3.5 py-2 rounded-full shadow-lg text-xs font-medium flex items-center gap-1.5 hover:opacity-95"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Panel
        </button>
      </div>
    </div>
  );
};
