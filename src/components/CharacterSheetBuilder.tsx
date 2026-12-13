import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Gauge,
  Image as ImageIcon,
  LayoutTemplate,
  ListChecks,
  Palette,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CharacterAttributeField,
  CharacterPanelKind,
  CharacterSheetBackdrop,
  CharacterSheetData,
  CharacterSheetPanel,
  CharacterSheetTheme,
  StoryCard,
} from '../types';
import {
  buildDefaultCharacterSheet,
  CHARACTER_BACKDROPS,
  CHARACTER_SHEET_TEMPLATES,
  CHARACTER_SHEET_THEMES,
  createPanelByKind,
  exportCharacterSheetMarkdown,
} from '../utils/characterSheetTemplates';
import { compressDataUrlForCloud } from './CardsView';

export interface CharacterSheetBuilderProps {
  card: StoryCard;
  allCharacterCards: StoryCard[];
  allWorldCards?: StoryCard[];
  onSelectCard: (cardId: string) => void;
  onCreateNewCharacter?: () => void;
  onUpdateCard: (updated: StoryCard) => void;
  onDuplicateCard: (card: StoryCard) => void;
  onDeleteCard: (cardId: string) => void;
  onClose: () => void;
}

const PANEL_KINDS: {
  kind: CharacterPanelKind;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { kind: 'attributes', label: 'Basic Info', desc: 'Key-value facts & tag rows', icon: FileText },
  { kind: 'image', label: 'Image / Portrait', desc: 'Portrait or atmosphere artwork', icon: ImageIcon },
  { kind: 'lists', label: 'Trait Lists', desc: 'Grouped strengths, flaws & habits', icon: ListChecks },
  { kind: 'sections', label: 'Text Sections', desc: 'Titled prose paragraphs & notes', icon: LayoutTemplate },
  { kind: 'relationships', label: 'Relationships', desc: 'Linked characters & ties', icon: Users },
  { kind: 'meters', label: 'Skill Meters', desc: '0–100 attribute sliders', icon: Gauge },
];

async function readCompressedImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size < 180_000) {
        resolve(raw);
        return;
      }
      void compressDataUrlForCloud(raw, 860).then(resolve);
    };
    reader.readAsDataURL(file);
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const CharacterSheetBuilder: React.FC<CharacterSheetBuilderProps> = ({
  card,
  allCharacterCards,
  allWorldCards = [],
  onSelectCard,
  onCreateNewCharacter,
  onUpdateCard,
  onDuplicateCard,
  onDeleteCard,
  onClose,
}) => {
  const [sheet, setSheet] = useState<CharacterSheetData>(() => buildDefaultCharacterSheet(card));
  const [showAddPanelMenu, setShowAddPanelMenu] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [listItemDrafts, setListItemDrafts] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const saveNoticeTimer = useRef<number | null>(null);
  const imageInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const backdropInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSheet(buildDefaultCharacterSheet(card));
  }, [card.id]);

  useEffect(() => {
    return () => {
      if (saveNoticeTimer.current) window.clearTimeout(saveNoticeTimer.current);
    };
  }, []);

  const palette = CHARACTER_SHEET_THEMES[sheet.theme] || CHARACTER_SHEET_THEMES.parchment;
  const backdropPreset =
    CHARACTER_BACKDROPS.find((b) => b.id === sheet.backdrop) || CHARACTER_BACKDROPS[0];

  const backdropStyle: React.CSSProperties =
    sheet.backdrop === 'custom' && sheet.customBackdropUrl
      ? {
          backgroundImage: `linear-gradient(rgba(12,12,14,0.45), rgba(12,12,14,0.58)), url(${sheet.customBackdropUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : { background: backdropPreset.cssBackground };

  const persistSheet = (nextSheet: CharacterSheetData, cardOverrides?: Partial<StoryCard>) => {
    setSheet(nextSheet);
    const portraitPanel = nextSheet.panels.find((p) => p.kind === 'image' && p.imageUrl);
    onUpdateCard({
      ...card,
      ...cardOverrides,
      imageUrl:
        cardOverrides?.imageUrl !== undefined
          ? cardOverrides.imageUrl
          : portraitPanel?.imageUrl || card.imageUrl,
      characterSheet: nextSheet,
      updatedAt: Date.now(),
    });
    setSavedNotice(true);
    if (saveNoticeTimer.current) window.clearTimeout(saveNoticeTimer.current);
    saveNoticeTimer.current = window.setTimeout(() => setSavedNotice(false), 1400);
  };

  const updatePanel = (panelId: string, updater: (panel: CharacterSheetPanel) => CharacterSheetPanel) => {
    const nextPanels = sheet.panels.map((p) => (p.id === panelId ? updater(p) : p));
    persistSheet({ ...sheet, panels: nextPanels });
  };

  const deletePanel = (panelId: string) => {
    persistSheet({ ...sheet, panels: sheet.panels.filter((p) => p.id !== panelId) });
  };

  const movePanelColumn = (panelId: string, delta: -1 | 1) => {
    const nextPanels = sheet.panels.map((p) => {
      if (p.id !== panelId) return p;
      const nextCol = Math.max(0, Math.min(2, p.column + delta)) as 0 | 1 | 2;
      return { ...p, column: nextCol };
    });
    persistSheet({ ...sheet, panels: nextPanels });
  };

  const movePanelWithinColumn = (panelId: string, direction: -1 | 1) => {
    const target = sheet.panels.find((p) => p.id === panelId);
    if (!target) return;
    const sameColIds = sheet.panels.filter((p) => p.column === target.column).map((p) => p.id);
    const idx = sameColIds.indexOf(panelId);
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= sameColIds.length) return;
    const swapId = sameColIds[swapIdx];
    const nextPanels = [...sheet.panels];
    const fullIdxA = nextPanels.findIndex((p) => p.id === panelId);
    const fullIdxB = nextPanels.findIndex((p) => p.id === swapId);
    [nextPanels[fullIdxA], nextPanels[fullIdxB]] = [nextPanels[fullIdxB], nextPanels[fullIdxA]];
    persistSheet({ ...sheet, panels: nextPanels });
  };

  const addPanel = (kind: CharacterPanelKind) => {
    const colCounts = [0, 1, 2].map((col) => sheet.panels.filter((p) => p.column === col).length);
    const lightestCol = colCounts.indexOf(Math.min(...colCounts)) as 0 | 1 | 2;
    const created = createPanelByKind(kind, lightestCol);
    persistSheet({ ...sheet, panels: [...sheet.panels, created] });
    setShowAddPanelMenu(false);
  };

  const applyTemplate = (templateId: string) => {
    const preset = CHARACTER_SHEET_TEMPLATES.find((t) => t.id === templateId);
    if (!preset) return;
    persistSheet(preset.build(card));
    setShowTemplateMenu(false);
  };

  const handleExportMarkdown = () => {
    const md = exportCharacterSheetMarkdown(card, sheet);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${(card.title || 'character-sheet').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBackdropUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = await readCompressedImageFile(file);
    persistSheet({ ...sheet, backdrop: 'custom', customBackdropUrl: url });
  };

  const handlePanelImageUpload = async (panelId: string, file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = await readCompressedImageFile(file);
    updatePanel(panelId, (p) => ({ ...p, imageUrl: url }));
  };

  const columns: CharacterSheetPanel[][] = useMemo(
    () => [
      sheet.panels.filter((p) => p.column === 0),
      sheet.panels.filter((p) => p.column === 1),
      sheet.panels.filter((p) => p.column === 2),
    ],
    [sheet.panels]
  );

  const linkableWorldCards = useMemo(
    () => (allWorldCards.length > 0 ? allWorldCards : allCharacterCards).filter((c) => c.id !== card.id),
    [allWorldCards, allCharacterCards, card.id]
  );

  return (
    <div className="flex-1 h-full flex overflow-hidden" style={backdropStyle}>
      {/* Left Sidebar: Character Roster & Sheet Outline */}
      <aside
        className="w-60 shrink-0 hidden lg:flex flex-col border-r overflow-hidden"
        style={{
          backgroundColor: palette.sidebarBg,
          borderColor: palette.sidebarBorder,
          color: palette.bodyInk,
        }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-2"
          style={{
            backgroundColor: palette.sidebarHeaderBg,
            borderColor: palette.sidebarBorder,
          }}
        >
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: palette.headingInk }}
          >
            Characters ({allCharacterCards.length})
          </span>
          {onCreateNewCharacter && (
            <button
              type="button"
              onClick={onCreateNewCharacter}
              aria-label="New character"
              className="p-1 rounded hover:opacity-80"
              style={{ color: palette.accent }}
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
          <div className="space-y-1">
            {allCharacterCards.map((char) => {
              const active = char.id === card.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => onSelectCard(char.id)}
                  className="w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2.5 transition-colors"
                  style={{
                    backgroundColor: active ? palette.inputBg : 'transparent',
                    color: active ? palette.headingInk : palette.bodyInk,
                  }}
                >
                  {char.imageUrl ? (
                    <img
                      src={char.imageUrl}
                      alt={char.title}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                      style={{ backgroundColor: palette.chipBg, color: palette.chipInk }}
                    >
                      {(char.title || '?').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-medium truncate">{char.title}</span>
                    {char.subtitle && (
                      <span
                        className="block text-[10px] truncate"
                        style={{ color: palette.mutedInk }}
                      >
                        {char.subtitle}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t space-y-1.5" style={{ borderColor: palette.divider }}>
            <div
              className="px-2 text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: palette.mutedInk }}
            >
              Sheet Panels ({sheet.panels.length})
            </div>
            {sheet.panels.map((p) => (
              <div
                key={p.id}
                className="px-2 py-1 text-xs flex items-center justify-between gap-2"
                style={{ color: palette.bodyInk }}
              >
                <span className="truncate">{p.title}</span>
                <span className="text-[10px] opacity-60">Col {p.column + 1}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Sheet Workspace */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Top Toolbar */}
        <header
          className="shrink-0 px-4 md:px-6 py-3 border-b flex flex-wrap items-center justify-between gap-3 backdrop-blur-md"
          style={{
            backgroundColor: `${palette.sidebarHeaderBg}E8`,
            borderColor: palette.sidebarBorder,
            color: palette.headingInk,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border hover:opacity-85"
              style={{ borderColor: palette.sidebarBorder, color: palette.headingInk }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Story Wiki</span>
            </button>

            <div className="min-w-0">
              <input
                type="text"
                aria-label="Character name"
                value={card.title}
                onChange={(e) => persistSheet(sheet, { title: e.target.value })}
                className="bg-transparent font-editorial text-lg md:text-xl font-semibold focus:outline-none truncate max-w-[260px]"
                style={{ color: palette.headingInk }}
              />
              <input
                type="text"
                aria-label="Character subtitle"
                value={card.subtitle || ''}
                onChange={(e) => persistSheet(sheet, { subtitle: e.target.value })}
                placeholder="Role, title, or epithet..."
                className="block bg-transparent text-xs focus:outline-none truncate max-w-[260px]"
                style={{ color: palette.mutedInk }}
              />
            </div>

            {savedNotice && (
              <span className="text-[11px] font-medium" style={{ color: palette.accent }}>
                Saved
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Add Panel Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowAddPanelMenu((v) => !v);
                  setShowStyleMenu(false);
                  setShowTemplateMenu(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
                style={{ backgroundColor: palette.chipBg, color: palette.chipInk }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Panel</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showAddPanelMenu && (
                <div
                  className="absolute right-0 mt-1.5 w-64 rounded-xl border shadow-xl p-1.5 z-30 space-y-0.5"
                  style={{
                    backgroundColor: palette.panelBg,
                    borderColor: palette.panelBorder,
                    color: palette.headingInk,
                  }}
                >
                  {PANEL_KINDS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => addPanel(item.kind)}
                        className="w-full px-2.5 py-2 rounded-lg text-left flex items-start gap-2.5 hover:opacity-80"
                        style={{ backgroundColor: 'transparent' }}
                      >
                        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          <span className="block text-xs font-semibold">{item.label}</span>
                          <span className="block text-[11px]" style={{ color: palette.mutedInk }}>
                            {item.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Theme & Backdrop Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowStyleMenu((v) => !v);
                  setShowAddPanelMenu(false);
                  setShowTemplateMenu(false);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border"
                style={{ borderColor: palette.sidebarBorder, color: palette.headingInk }}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Theme</span>
              </button>
              {showStyleMenu && (
                <div
                  className="absolute right-0 mt-1.5 w-64 rounded-xl border shadow-xl p-3 z-30 space-y-3"
                  style={{
                    backgroundColor: palette.panelBg,
                    borderColor: palette.panelBorder,
                    color: palette.headingInk,
                  }}
                >
                  <div className="space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: palette.mutedInk }}>
                      Paper Palette
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {(Object.keys(CHARACTER_SHEET_THEMES) as CharacterSheetTheme[]).map((themeId) => {
                        const t = CHARACTER_SHEET_THEMES[themeId];
                        const active = sheet.theme === themeId;
                        return (
                          <button
                            key={themeId}
                            type="button"
                            onClick={() => persistSheet({ ...sheet, theme: themeId })}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between border"
                            style={{
                              borderColor: active ? palette.accent : palette.divider,
                              backgroundColor: active ? palette.inputBg : 'transparent',
                            }}
                          >
                            <span>{t.label}</span>
                            <span
                              className="w-4 h-4 rounded-full border"
                              style={{ backgroundColor: t.panelBg, borderColor: t.accent }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: palette.divider }}>
                    <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: palette.mutedInk }}>
                      Canvas Backdrop
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {CHARACTER_BACKDROPS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => persistSheet({ ...sheet, backdrop: b.id as CharacterSheetBackdrop })}
                          className="px-2 py-1.5 rounded-lg text-[11px] border text-left truncate"
                          style={{
                            borderColor: sheet.backdrop === b.id ? palette.accent : palette.divider,
                          }}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => backdropInputRef.current?.click()}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs border inline-flex items-center justify-center gap-1.5"
                      style={{ borderColor: palette.divider }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Custom Backdrop</span>
                    </button>
                    <input
                      ref={backdropInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleBackdropUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Templates Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowTemplateMenu((v) => !v);
                  setShowAddPanelMenu(false);
                  setShowStyleMenu(false);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border"
                style={{ borderColor: palette.sidebarBorder, color: palette.headingInk }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Templates</span>
              </button>
              {showTemplateMenu && (
                <div
                  className="absolute right-0 mt-1.5 w-72 rounded-xl border shadow-xl p-2 z-30 space-y-1"
                  style={{
                    backgroundColor: palette.panelBg,
                    borderColor: palette.panelBorder,
                    color: palette.headingInk,
                  }}
                >
                  {CHARACTER_SHEET_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl.id)}
                      className="w-full p-2 rounded-lg text-left hover:opacity-80 border"
                      style={{ borderColor: palette.divider }}
                    >
                      <div className="text-xs font-semibold">{tpl.name}</div>
                      <div className="text-[11px]" style={{ color: palette.mutedInk }}>
                        {tpl.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => persistSheet({ ...sheet, pinned: !sheet.pinned })}
              title={sheet.pinned ? 'Unpin sheet' : 'Pin sheet'}
              className="p-1.5 rounded-lg border"
              style={{
                borderColor: sheet.pinned ? palette.accent : palette.sidebarBorder,
                color: sheet.pinned ? palette.accent : palette.headingInk,
              }}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              title="Export Markdown"
              className="p-1.5 rounded-lg border"
              style={{ borderColor: palette.sidebarBorder, color: palette.headingInk }}
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDuplicateCard(card)}
              title="Duplicate Character"
              className="p-1.5 rounded-lg border"
              style={{ borderColor: palette.sidebarBorder, color: palette.headingInk }}
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                onDeleteCard(card.id);
                onClose();
              }}
              title="Delete Character"
              className="p-1.5 rounded-lg border text-[#C24135]"
              style={{ borderColor: palette.sidebarBorder }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* 3-Column Modular Canvas */}
        <div className="flex-1 overflow-y-auto p-5 md:p-7">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            {columns.map((colPanels, colIdx) => (
              <div key={colIdx} className="space-y-5 min-w-0">
                {colPanels.map((panel, pIdx) => (
                  <section
                    key={panel.id}
                    className="rounded-xl border overflow-hidden"
                    style={{
                      backgroundColor: palette.panelBg,
                      borderColor: palette.panelBorder,
                      boxShadow: palette.panelShadow,
                      color: palette.bodyInk,
                    }}
                  >
                    {/* Panel Header */}
                    <div
                      className="px-4 py-2.5 border-b flex items-center justify-between gap-2"
                      style={{ borderColor: palette.divider }}
                    >
                      <input
                        type="text"
                        value={panel.title}
                        onChange={(e) =>
                          updatePanel(panel.id, (p) => ({ ...p, title: e.target.value }))
                        }
                        className="bg-transparent font-editorial text-sm font-semibold focus:outline-none flex-1 min-w-0"
                        style={{ color: palette.headingInk }}
                      />
                      <div className="flex items-center gap-0.5 shrink-0 opacity-75 hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => movePanelColumn(panel.id, -1)}
                          disabled={panel.column === 0}
                          title="Move left column"
                          className="p-1 rounded disabled:opacity-25"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePanelColumn(panel.id, 1)}
                          disabled={panel.column === 2}
                          title="Move right column"
                          className="p-1 rounded disabled:opacity-25"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePanelWithinColumn(panel.id, -1)}
                          disabled={pIdx === 0}
                          title="Move up"
                          className="p-1 rounded disabled:opacity-25"
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePanelWithinColumn(panel.id, 1)}
                          disabled={pIdx === colPanels.length - 1}
                          title="Move down"
                          className="p-1 rounded disabled:opacity-25"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePanel(panel.id)}
                          title="Remove panel"
                          className="p-1 rounded text-[#B9382C]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Panel Body */}
                    <div className="p-4 space-y-3">
                      {panel.kind === 'attributes' && (
                        <div className="space-y-2.5">
                          {(panel.attributes || []).map((attr) => (
                            <div key={attr.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <input
                                  type="text"
                                  value={attr.label}
                                  onChange={(e) =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      attributes: (p.attributes || []).map((a) =>
                                        a.id === attr.id ? { ...a, label: e.target.value } : a
                                      ),
                                    }))
                                  }
                                  className="bg-transparent text-[11px] font-semibold uppercase tracking-wide focus:outline-none flex-1"
                                  style={{ color: palette.mutedInk }}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      attributes: (p.attributes || []).filter((a) => a.id !== attr.id),
                                    }))
                                  }
                                  className="opacity-45 hover:opacity-100"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>

                              {attr.fieldType === 'tags' ? (
                                <div className="space-y-1.5">
                                  <div className="flex flex-wrap gap-1">
                                    {(attr.tags || []).map((tag, ti) => (
                                      <span
                                        key={`${tag}-${ti}`}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                                        style={{
                                          backgroundColor: palette.chipBg,
                                          color: palette.chipInk,
                                        }}
                                      >
                                        {tag}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updatePanel(panel.id, (p) => ({
                                              ...p,
                                              attributes: (p.attributes || []).map((a) =>
                                                a.id === attr.id
                                                  ? {
                                                      ...a,
                                                      tags: (a.tags || []).filter((_, i) => i !== ti),
                                                    }
                                                  : a
                                              ),
                                            }))
                                          }
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                  <input
                                    type="text"
                                    value={tagDrafts[attr.id] || ''}
                                    onChange={(e) =>
                                      setTagDrafts((prev) => ({ ...prev, [attr.id]: e.target.value }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const val = (tagDrafts[attr.id] || '').trim();
                                        if (!val) return;
                                        updatePanel(panel.id, (p) => ({
                                          ...p,
                                          attributes: (p.attributes || []).map((a) =>
                                            a.id === attr.id
                                              ? { ...a, tags: [...(a.tags || []), val] }
                                              : a
                                          ),
                                        }));
                                        setTagDrafts((prev) => ({ ...prev, [attr.id]: '' }));
                                      }
                                    }}
                                    placeholder="Add tag + Enter..."
                                    className="w-full px-2.5 py-1 rounded-md text-xs focus:outline-none"
                                    style={{
                                      backgroundColor: palette.inputBg,
                                      color: palette.headingInk,
                                    }}
                                  />
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  value={attr.value}
                                  onChange={(e) =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      attributes: (p.attributes || []).map((a) =>
                                        a.id === attr.id ? { ...a, value: e.target.value } : a
                                      ),
                                    }))
                                  }
                                  placeholder="—"
                                  className="w-full px-2.5 py-1.5 rounded-md text-xs focus:outline-none"
                                  style={{
                                    backgroundColor: palette.inputBg,
                                    color: palette.headingInk,
                                  }}
                                />
                              )}
                            </div>
                          ))}

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const nextAttr: CharacterAttributeField = {
                                  id: makeId('attr'),
                                  label: 'Custom Field',
                                  fieldType: 'text',
                                  value: '',
                                };
                                updatePanel(panel.id, (p) => ({
                                  ...p,
                                  attributes: [...(p.attributes || []), nextAttr],
                                }));
                              }}
                              className="text-[11px] font-medium inline-flex items-center gap-1"
                              style={{ color: palette.accent }}
                            >
                              <Plus className="w-3 h-3" />
                              Add Text Field
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextAttr: CharacterAttributeField = {
                                  id: makeId('attr'),
                                  label: 'Tags',
                                  fieldType: 'tags',
                                  value: '',
                                  tags: [],
                                };
                                updatePanel(panel.id, (p) => ({
                                  ...p,
                                  attributes: [...(p.attributes || []), nextAttr],
                                }));
                              }}
                              className="text-[11px] font-medium inline-flex items-center gap-1"
                              style={{ color: palette.mutedInk }}
                            >
                              <Plus className="w-3 h-3" />
                              Add Tag Row
                            </button>
                          </div>
                        </div>
                      )}

                      {panel.kind === 'image' && (
                        <div className="space-y-2.5">
                          <div
                            className={`relative rounded-lg overflow-hidden border flex items-center justify-center ${
                              panel.height === 'compact'
                                ? 'h-40'
                                : panel.height === 'tall'
                                ? 'h-80'
                                : 'h-60'
                            }`}
                            style={{
                              borderColor: palette.divider,
                              backgroundColor: palette.inputBg,
                            }}
                          >
                            {panel.imageUrl ? (
                              <img
                                src={panel.imageUrl}
                                alt={panel.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="text-center p-4 space-y-1.5" style={{ color: palette.mutedInk }}>
                                <ImageIcon className="w-6 h-6 mx-auto opacity-60" />
                                <p className="text-xs">Upload portrait or mood artwork</p>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => imageInputRefs.current[panel.id]?.click()}
                              className="px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5"
                              style={{ backgroundColor: palette.chipBg, color: palette.chipInk }}
                            >
                              <Upload className="w-3 h-3" />
                              <span>{panel.imageUrl ? 'Replace' : 'Upload'}</span>
                            </button>
                            <div className="flex items-center gap-1 text-[10px]">
                              {(['compact', 'standard', 'tall'] as const).map((h) => (
                                <button
                                  key={h}
                                  type="button"
                                  onClick={() => updatePanel(panel.id, (p) => ({ ...p, height: h }))}
                                  className="px-2 py-0.5 rounded capitalize"
                                  style={{
                                    backgroundColor:
                                      (panel.height || 'standard') === h
                                        ? palette.inputBg
                                        : 'transparent',
                                    color:
                                      (panel.height || 'standard') === h
                                        ? palette.headingInk
                                        : palette.mutedInk,
                                  }}
                                >
                                  {h}
                                </button>
                              ))}
                            </div>
                            <input
                              ref={(el) => {
                                imageInputRefs.current[panel.id] = el;
                              }}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handlePanelImageUpload(panel.id, f);
                                e.target.value = '';
                              }}
                            />
                          </div>

                          <input
                            type="text"
                            value={panel.imageCaption || ''}
                            onChange={(e) =>
                              updatePanel(panel.id, (p) => ({ ...p, imageCaption: e.target.value }))
                            }
                            placeholder="Caption or artist note..."
                            className="w-full px-2.5 py-1 rounded-md text-xs focus:outline-none"
                            style={{ backgroundColor: palette.inputBg, color: palette.bodyInk }}
                          />
                        </div>
                      )}

                      {panel.kind === 'lists' && (
                        <div className="space-y-4">
                          {(panel.listGroups || []).map((grp) => (
                            <div key={grp.id} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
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
                                  className="bg-transparent text-xs font-semibold focus:outline-none flex-1"
                                  style={{ color: palette.headingInk }}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      listGroups: (p.listGroups || []).filter((g) => g.id !== grp.id),
                                    }))
                                  }
                                  className="opacity-45 hover:opacity-100"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {grp.items.map((item, idx) => (
                                  <span
                                    key={`${item}-${idx}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs"
                                    style={{
                                      backgroundColor: palette.inputBg,
                                      color: palette.headingInk,
                                    }}
                                  >
                                    {item}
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
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                              <input
                                type="text"
                                value={listItemDrafts[grp.id] || ''}
                                onChange={(e) =>
                                  setListItemDrafts((prev) => ({
                                    ...prev,
                                    [grp.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    const val = (listItemDrafts[grp.id] || '').trim();
                                    if (!val) return;
                                    updatePanel(panel.id, (p) => ({
                                      ...p,
                                      listGroups: (p.listGroups || []).map((g) =>
                                        g.id === grp.id
                                          ? { ...g, items: [...g.items, val] }
                                          : g
                                      ),
                                    }));
                                    setListItemDrafts((prev) => ({ ...prev, [grp.id]: '' }));
                                  }
                                }}
                                placeholder={`Add to ${grp.heading} + Enter...`}
                                className="w-full px-2.5 py-1 rounded-md text-xs focus:outline-none"
                                style={{ backgroundColor: palette.inputBg, color: palette.bodyInk }}
                              />
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() =>
                              updatePanel(panel.id, (p) => ({
                                ...p,
                                listGroups: [
                                  ...(p.listGroups || []),
                                  { id: makeId('grp'), heading: 'New Group', items: [] },
                                ],
                              }))
                            }
                            className="text-[11px] font-medium inline-flex items-center gap-1"
                            style={{ color: palette.accent }}
                          >
                            <Plus className="w-3 h-3" />
                            Add Trait Group
                          </button>
                        </div>
                      )}

                      {panel.kind === 'sections' && (
                        <div className="space-y-3.5">
                          {(panel.textSections || []).map((sec) => (
                            <div key={sec.id} className="space-y-1">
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
                                  className="bg-transparent text-xs font-semibold focus:outline-none flex-1"
                                  style={{ color: palette.headingInk }}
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
                                  className="opacity-45 hover:opacity-100"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <textarea
                                rows={3}
                                value={sec.body}
                                onChange={(e) =>
                                  updatePanel(panel.id, (p) => ({
                                    ...p,
                                    textSections: (p.textSections || []).map((s) =>
                                      s.id === sec.id ? { ...s, body: e.target.value } : s
                                    ),
                                  }))
                                }
                                placeholder="Write details..."
                                className="w-full px-2.5 py-2 rounded-md text-xs leading-relaxed focus:outline-none resize-y"
                                style={{
                                  backgroundColor: palette.inputBg,
                                  color: palette.bodyInk,
                                }}
                              />
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() =>
                              updatePanel(panel.id, (p) => ({
                                ...p,
                                textSections: [
                                  ...(p.textSections || []),
                                  { id: makeId('sec'), heading: 'Notes', body: '' },
                                ],
                              }))
                            }
                            className="text-[11px] font-medium inline-flex items-center gap-1"
                            style={{ color: palette.accent }}
                          >
                            <Plus className="w-3 h-3" />
                            Add Section
                          </button>
                        </div>
                      )}

                      {panel.kind === 'relationships' && (
                        <div className="space-y-2.5">
                          {(panel.relationships || []).map((rel) => (
                            <div
                              key={rel.id}
                              className="p-2.5 rounded-lg border space-y-1.5"
                              style={{
                                borderColor: palette.divider,
                                backgroundColor: palette.inputBg,
                              }}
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
                                  placeholder="Character or place..."
                                  className="bg-transparent text-xs font-semibold flex-1 focus:outline-none"
                                  style={{ color: palette.headingInk }}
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
                                  placeholder="Relation"
                                  className="bg-transparent text-[11px] w-24 text-right focus:outline-none"
                                  style={{ color: palette.accent }}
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
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <input
                                type="text"
                                value={rel.note}
                                onChange={(e) =>
                                  updatePanel(panel.id, (p) => ({
                                    ...p,
                                    relationships: (p.relationships || []).map((r) =>
                                      r.id === rel.id ? { ...r, note: e.target.value } : r
                                    ),
                                  }))
                                }
                                placeholder="Shared history or tension..."
                                className="w-full bg-transparent text-[11px] focus:outline-none"
                                style={{ color: palette.mutedInk }}
                              />
                              {rel.linkedCardId &&
                                allCharacterCards.some((c) => c.id === rel.linkedCardId) && (
                                  <button
                                    type="button"
                                    onClick={() => onSelectCard(rel.linkedCardId!)}
                                    className="text-[11px] font-medium hover:underline"
                                    style={{ color: palette.accent }}
                                  >
                                    Open {rel.name}&apos;s sheet →
                                  </button>
                                )}
                            </div>
                          ))}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                updatePanel(panel.id, (p) => ({
                                  ...p,
                                  relationships: [
                                    ...(p.relationships || []),
                                    { id: makeId('rel'), name: '', relation: 'Ally', note: '' },
                                  ],
                                }))
                              }
                              className="text-[11px] font-medium inline-flex items-center gap-1"
                              style={{ color: palette.accent }}
                            >
                              <Plus className="w-3 h-3" />
                              Add Connection
                            </button>
                            {linkableWorldCards.length > 0 && (
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  const picked = linkableWorldCards.find(
                                    (c) => c.id === e.target.value
                                  );
                                  if (!picked) return;
                                  updatePanel(panel.id, (p) => ({
                                    ...p,
                                    relationships: [
                                      ...(p.relationships || []),
                                      {
                                        id: makeId('rel'),
                                        name: picked.title,
                                        relation: 'Connected',
                                        note: picked.subtitle || '',
                                        linkedCardId: picked.id,
                                      },
                                    ],
                                  }));
                                  e.target.value = '';
                                }}
                                className="text-[11px] px-2 py-0.5 rounded border bg-transparent"
                                style={{ borderColor: palette.divider, color: palette.mutedInk }}
                              >
                                <option value="">Link existing card...</option>
                                {linkableWorldCards.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.title}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      )}

                      {panel.kind === 'meters' && (
                        <div className="space-y-3">
                          {(panel.meters || []).map((m) => (
                            <div key={m.id} className="space-y-1">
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
                                  className="bg-transparent font-medium focus:outline-none flex-1"
                                  style={{ color: palette.headingInk }}
                                />
                                <span className="font-mono-nums text-[11px]" style={{ color: palette.accent }}>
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
                                >
                                  <X className="w-3 h-3 opacity-50" />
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
                                className="w-full accent-current"
                                style={{ color: palette.accent }}
                              />
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() =>
                              updatePanel(panel.id, (p) => ({
                                ...p,
                                meters: [
                                  ...(p.meters || []),
                                  { id: makeId('m'), label: 'New Skill', value: 65 },
                                ],
                              }))
                            }
                            className="text-[11px] font-medium inline-flex items-center gap-1"
                            style={{ color: palette.accent }}
                          >
                            <Plus className="w-3 h-3" />
                            Add Skill Meter
                          </button>
                        </div>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
