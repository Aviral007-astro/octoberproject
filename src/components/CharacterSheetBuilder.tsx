import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
  MoreHorizontal,
  Pin,
  Plus,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CharacterAttributeField,
  CharacterPanelKind,
  CharacterSheetData,
  CharacterSheetPanel,
  StoryCard,
} from '../types';
import {
  buildDefaultCharacterSheet,
  CHARACTER_SHEET_TEMPLATES,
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

const SECTION_KINDS: {
  kind: CharacterPanelKind;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { kind: 'attributes', label: 'Basic Info', desc: 'Key-value facts and tags', icon: FileText },
  { kind: 'image', label: 'Portrait / Image', desc: 'Character portrait or reference', icon: ImageIcon },
  { kind: 'lists', label: 'Trait Lists', desc: 'Strengths, flaws, habits', icon: ListChecks },
  { kind: 'sections', label: 'Prose Notes', desc: 'Titled paragraphs and backstory', icon: LayoutTemplate },
  { kind: 'relationships', label: 'Relationships', desc: 'Linked cast and connections', icon: Users },
  { kind: 'meters', label: 'Attributes & Meters', desc: '0–100 rating scales', icon: Gauge },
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
  const [showAddSectionMenu, setShowAddSectionMenu] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [listItemDrafts, setListItemDrafts] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const saveNoticeTimer = useRef<number | null>(null);
  const imageInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setSheet(buildDefaultCharacterSheet(card));
  }, [card.id]);

  useEffect(() => {
    return () => {
      if (saveNoticeTimer.current) window.clearTimeout(saveNoticeTimer.current);
    };
  }, []);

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

  const updatePanel = (
    panelId: string,
    updater: (panel: CharacterSheetPanel) => CharacterSheetPanel
  ) => {
    const nextPanels = sheet.panels.map((p) => (p.id === panelId ? updater(p) : p));
    persistSheet({ ...sheet, panels: nextPanels });
  };

  const deletePanel = (panelId: string) => {
    persistSheet({ ...sheet, panels: sheet.panels.filter((p) => p.id !== panelId) });
  };

  const movePanelOrder = (panelId: string, direction: -1 | 1) => {
    const idx = sheet.panels.findIndex((p) => p.id === panelId);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= sheet.panels.length) return;
    const nextPanels = [...sheet.panels];
    [nextPanels[idx], nextPanels[nextIdx]] = [nextPanels[nextIdx], nextPanels[idx]];
    persistSheet({ ...sheet, panels: nextPanels });
  };

  const addPanel = (kind: CharacterPanelKind) => {
    const created = createPanelByKind(kind, 0);
    persistSheet({ ...sheet, panels: [...sheet.panels, created] });
    setShowAddSectionMenu(false);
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
    a.download = `${(card.title || 'character-sheet')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePanelImageUpload = async (panelId: string, file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = await readCompressedImageFile(file);
    updatePanel(panelId, (p) => ({ ...p, imageUrl: url }));
  };

  const linkableWorldCards = useMemo(
    () =>
      (allWorldCards.length > 0 ? allWorldCards : allCharacterCards).filter(
        (c) => c.id !== card.id
      ),
    [allWorldCards, allCharacterCards, card.id]
  );

  const closeMenus = () => {
    setShowAddSectionMenu(false);
    setShowTemplateMenu(false);
    setShowMoreMenu(false);
  };

  return (
    <div className="flex-1 h-full min-h-0 flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Tinted Rail: Cast Roster & Section Outline */}
      <aside className="w-64 shrink-0 hidden lg:flex flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-hairline)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Story Wiki</span>
          </button>
          {onCreateNewCharacter && (
            <button
              type="button"
              onClick={onCreateNewCharacter}
              aria-label="New character"
              className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-6">
          <div className="space-y-0.5">
            <div className="px-2 pb-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              <span>Cast</span>
              <span className="font-mono-nums opacity-70">{allCharacterCards.length}</span>
            </div>
            {allCharacterCards.map((char) => {
              const active = char.id === card.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => onSelectCard(char.id)}
                  className={`w-full px-2.5 py-1.5 rounded-[4px] text-left flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/50'
                  }`}
                >
                  {char.imageUrl ? (
                    <img
                      src={char.imageUrl}
                      alt={char.title}
                      className="w-6 h-6 rounded-[2px] object-cover shrink-0 border border-[var(--border-hairline)]"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-center text-[11px] font-medium text-[var(--text-muted)] shrink-0">
                      {(char.title || '?').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs truncate">{char.title || 'Untitled'}</span>
                    {char.subtitle && (
                      <span className="block text-[10px] opacity-65 truncate">{char.subtitle}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-0.5">
            <div className="px-2 pb-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              <span>Sections</span>
              <span className="font-mono-nums opacity-70">{sheet.panels.length}</span>
            </div>
            {sheet.panels.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const el = document.getElementById(`dossier-section-${p.id}`);
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="w-full px-2.5 py-1 rounded-[4px] text-left text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/50 truncate"
              >
                {p.title || 'Section'}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Borderless Editorial Dossier */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
        {/* Quiet Top Bar */}
        <header className="shrink-0 h-12 px-5 md:px-8 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Story Wiki</span>
            </button>
            <span className="text-xs text-[var(--text-muted)] truncate">
              Character Dossier{savedNotice ? ' · Saved' : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Add Section */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showAddSectionMenu;
                  closeMenus();
                  setShowAddSectionMenu(next);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Section</span>
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>

              {showAddSectionMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={closeMenus} />
                  <div className="absolute right-0 mt-1.5 w-60 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg p-1 z-30">
                    {SECTION_KINDS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.kind}
                          type="button"
                          onClick={() => addPanel(item.kind)}
                          className="w-full px-2.5 py-2 rounded-[4px] text-left flex items-start gap-2.5 hover:bg-[var(--bg-elevated)]"
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--text-muted)]" />
                          <span>
                            <span className="block text-xs font-medium text-[var(--text-primary)]">
                              {item.label}
                            </span>
                            <span className="block text-[11px] text-[var(--text-muted)]">
                              {item.desc}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Templates */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showTemplateMenu;
                  closeMenus();
                  setShowTemplateMenu(next);
                }}
                className="px-2.5 py-1 rounded-[4px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                Templates
              </button>
              {showTemplateMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={closeMenus} />
                  <div className="absolute right-0 mt-1.5 w-64 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg p-1.5 z-30 space-y-0.5">
                    {CHARACTER_SHEET_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl.id)}
                        className="w-full px-2.5 py-2 rounded-[4px] text-left hover:bg-[var(--bg-elevated)]"
                      >
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          {tpl.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {tpl.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="px-2.5 py-1 rounded-[4px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showMoreMenu;
                  closeMenus();
                  setShowMoreMenu(next);
                }}
                aria-label="Character actions"
                className="p-1.5 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {showMoreMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={closeMenus} />
                  <div className="absolute right-0 mt-1.5 w-44 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg py-1 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        persistSheet({ ...sheet, pinned: !sheet.pinned });
                        setShowMoreMenu(false);
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-2"
                    >
                      <Pin className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span>{sheet.pinned ? 'Unpin character' : 'Pin character'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDuplicateCard(card);
                        setShowMoreMenu(false);
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-2"
                    >
                      <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span>Duplicate</span>
                    </button>
                    <div className="my-1 border-t border-[var(--border-hairline)]" />
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteCard(card.id);
                        onClose();
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs text-[#B9382C] hover:bg-[var(--bg-elevated)] flex items-center gap-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete character</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Borderless Dossier Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-[70ch] mx-auto px-6 md:px-10 py-8 md:py-10 space-y-10 pb-20">
            {/* Editorial Character Header */}
            <div className="pb-6 border-b border-[var(--border-hairline)] flex items-start gap-5">
              {card.imageUrl && (
                <img
                  src={card.imageUrl}
                  alt={card.title}
                  className="w-20 h-20 rounded-[2px] object-cover shrink-0 border border-[var(--border-hairline)]"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <input
                  type="text"
                  aria-label="Character name"
                  value={card.title}
                  onChange={(e) => persistSheet(sheet, { title: e.target.value })}
                  placeholder="Untitled character"
                  className="w-full bg-transparent font-editorial text-3xl md:text-4xl font-medium tracking-tight text-[var(--text-primary)] focus:outline-none"
                />
                <input
                  type="text"
                  aria-label="Character subtitle"
                  value={card.subtitle || ''}
                  onChange={(e) => persistSheet(sheet, { subtitle: e.target.value })}
                  placeholder="Role, title, or epithet..."
                  className="w-full bg-transparent text-sm text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/55 focus:outline-none"
                />
              </div>
            </div>

            {/* Borderless Vertical Editorial Sections */}
            {sheet.panels.map((panel, pIdx) => (
              <section
                key={panel.id}
                id={`dossier-section-${panel.id}`}
                className="space-y-4 pb-8 border-b border-[var(--border-hairline)] last:border-b-0"
              >
                {/* Section Header */}
                <div className="group flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={panel.title}
                    onChange={(e) =>
                      updatePanel(panel.id, (p) => ({ ...p, title: e.target.value }))
                    }
                    className="bg-transparent font-editorial text-xl font-medium text-[var(--text-primary)] focus:outline-none flex-1 min-w-0"
                  />
                  <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => movePanelOrder(panel.id, -1)}
                      disabled={pIdx === 0}
                      title="Move section up"
                      className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePanelOrder(panel.id, 1)}
                      disabled={pIdx === sheet.panels.length - 1}
                      title="Move section down"
                      className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePanel(panel.id)}
                      title="Remove section"
                      className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[#B9382C]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Attributes */}
                {panel.kind === 'attributes' && (
                  <div className="space-y-2">
                    <div className="divide-y divide-[var(--border-hairline)]/60">
                      {(panel.attributes || []).map((attr) => (
                        <div
                          key={attr.id}
                          className="group py-2.5 grid grid-cols-1 sm:grid-cols-[150px_1fr_auto] items-start gap-2 sm:gap-4"
                        >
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
                            className="bg-transparent text-xs font-medium text-[var(--text-muted)] focus:outline-none focus:text-[var(--text-primary)] pt-0.5"
                          />

                          {attr.fieldType === 'tags' ? (
                            <div className="space-y-1.5">
                              {(attr.tags || []).length > 0 && (
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-primary)]">
                                  {(attr.tags || []).map((tag, ti) => (
                                    <React.Fragment key={`${tag}-${ti}`}>
                                      <span className="inline-flex items-center gap-1">
                                        <span>{tag}</span>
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
                                          className="opacity-35 hover:opacity-100 hover:text-[#B9382C]"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                      {ti < (attr.tags || []).length - 1 && (
                                        <span className="text-[var(--text-muted)]/60">·</span>
                                      )}
                                    </React.Fragment>
                                  ))}
                                </div>
                              )}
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
                                placeholder="Add item + Enter..."
                                className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55 focus:outline-none"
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
                              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/45 focus:outline-none"
                            />
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              updatePanel(panel.id, (p) => ({
                                ...p,
                                attributes: (p.attributes || []).filter((a) => a.id !== attr.id),
                              }))
                            }
                            aria-label={`Remove ${attr.label}`}
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[var(--text-muted)] hover:text-[#B9382C] pt-0.5 transition-opacity"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-4 pt-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          const nextAttr: CharacterAttributeField = {
                            id: makeId('attr'),
                            label: 'Field',
                            fieldType: 'text',
                            value: '',
                          };
                          updatePanel(panel.id, (p) => ({
                            ...p,
                            attributes: [...(p.attributes || []), nextAttr],
                          }));
                        }}
                        className="text-[var(--accent-primary)] hover:underline"
                      >
                        + Add field
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextAttr: CharacterAttributeField = {
                            id: makeId('attr'),
                            label: 'Keywords',
                            fieldType: 'tags',
                            value: '',
                            tags: [],
                          };
                          updatePanel(panel.id, (p) => ({
                            ...p,
                            attributes: [...(p.attributes || []), nextAttr],
                          }));
                        }}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        + Add list row
                      </button>
                    </div>
                  </div>
                )}

                {/* Portrait / Image */}
                {panel.kind === 'image' && (
                  <div className="space-y-2.5">
                    {panel.imageUrl ? (
                      <img
                        src={panel.imageUrl}
                        alt={panel.title}
                        className={`w-full object-cover rounded-[2px] border border-[var(--border-hairline)] ${
                          panel.height === 'compact'
                            ? 'h-48'
                            : panel.height === 'tall'
                            ? 'h-96'
                            : 'h-72'
                        }`}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => imageInputRefs.current[panel.id]?.click()}
                        className="w-full py-10 border border-dashed border-[var(--border-hairline)] rounded-[2px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] flex flex-col items-center gap-1.5"
                      >
                        <Upload className="w-4 h-4 opacity-70" />
                        <span>Upload portrait or reference image</span>
                      </button>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <button
                        type="button"
                        onClick={() => imageInputRefs.current[panel.id]?.click()}
                        className="hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{panel.imageUrl ? 'Replace image' : 'Upload image'}</span>
                      </button>
                      <div className="flex items-center gap-3">
                        {(['compact', 'standard', 'tall'] as const).map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => updatePanel(panel.id, (p) => ({ ...p, height: h }))}
                            className={`capitalize ${
                              (panel.height || 'standard') === h
                                ? 'text-[var(--text-primary)] font-medium underline underline-offset-4'
                                : 'hover:text-[var(--text-primary)]'
                            }`}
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
                      placeholder="Caption or reference note..."
                      className="w-full bg-transparent text-xs italic text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/50 focus:outline-none"
                    />
                  </div>
                )}

                {/* Trait Lists */}
                {panel.kind === 'lists' && (
                  <div className="space-y-5">
                    {(panel.listGroups || []).map((grp) => (
                      <div key={grp.id} className="space-y-1.5">
                        <div className="group flex items-center justify-between gap-2">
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
                            className="bg-transparent text-xs font-medium uppercase tracking-wider text-[var(--text-muted)] focus:outline-none focus:text-[var(--text-primary)] flex-1"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updatePanel(panel.id, (p) => ({
                                ...p,
                                listGroups: (p.listGroups || []).filter((g) => g.id !== grp.id),
                              }))
                            }
                            className="opacity-25 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[#B9382C]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {grp.items.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--text-primary)]">
                            {grp.items.map((item, idx) => (
                              <React.Fragment key={`${item}-${idx}`}>
                                <span className="inline-flex items-center gap-1">
                                  <span>{item}</span>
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
                                    className="opacity-35 hover:opacity-100 hover:text-[#B9382C]"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                                {idx < grp.items.length - 1 && (
                                  <span className="text-[var(--text-muted)]/60">·</span>
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        )}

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
                                  g.id === grp.id ? { ...g, items: [...g.items, val] } : g
                                ),
                              }));
                              setListItemDrafts((prev) => ({ ...prev, [grp.id]: '' }));
                            }
                          }}
                          placeholder={`Add to ${grp.heading} + Enter...`}
                          className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55 py-1 border-b border-transparent focus:border-[var(--border-hairline)] focus:outline-none"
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
                      className="text-xs text-[var(--accent-primary)] hover:underline"
                    >
                      + Add trait group
                    </button>
                  </div>
                )}

                {/* Prose Sections */}
                {panel.kind === 'sections' && (
                  <div className="space-y-6">
                    {(panel.textSections || []).map((sec) => (
                      <div key={sec.id} className="space-y-1.5">
                        <div className="group flex items-center justify-between gap-2">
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
                            className="bg-transparent text-xs font-medium uppercase tracking-wider text-[var(--text-muted)] focus:outline-none focus:text-[var(--text-primary)] flex-1"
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
                            className="opacity-25 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[#B9382C]"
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
                          placeholder="Write notes..."
                          className="w-full bg-transparent font-editorial text-[16px] leading-[1.75] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/50 focus:outline-none resize-none"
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
                      className="text-xs text-[var(--accent-primary)] hover:underline"
                    >
                      + Add prose block
                    </button>
                  </div>
                )}

                {/* Relationships */}
                {panel.kind === 'relationships' && (
                  <div className="space-y-3">
                    <div className="divide-y divide-[var(--border-hairline)]/60">
                      {(panel.relationships || []).map((rel) => (
                        <div key={rel.id} className="group py-3 space-y-1">
                          <div className="flex items-center gap-3">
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
                              className="bg-transparent text-sm font-medium text-[var(--text-primary)] flex-1 focus:outline-none"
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
                              className="bg-transparent text-xs text-[var(--accent-primary)] w-28 text-right focus:outline-none"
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
                              className="opacity-25 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[#B9382C]"
                            >
                              <X className="w-3.5 h-3.5" />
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
                            className="w-full bg-transparent text-xs text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/50 focus:outline-none"
                          />
                          {rel.linkedCardId &&
                            allCharacterCards.some((c) => c.id === rel.linkedCardId) && (
                              <button
                                type="button"
                                onClick={() => onSelectCard(rel.linkedCardId!)}
                                className="text-xs text-[var(--accent-primary)] hover:underline pt-0.5"
                              >
                                Open {rel.name}&apos;s dossier →
                              </button>
                            )}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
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
                        className="text-[var(--accent-primary)] hover:underline"
                      >
                        + Add connection
                      </button>
                      {linkableWorldCards.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const picked = linkableWorldCards.find((c) => c.id === e.target.value);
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
                          className="text-xs px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-[var(--text-muted)] focus:outline-none"
                        >
                          <option value="">Link existing entry...</option>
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

                {/* Meters */}
                {panel.kind === 'meters' && (
                  <div className="space-y-2">
                    <div className="divide-y divide-[var(--border-hairline)]/60">
                      {(panel.meters || []).map((m) => (
                        <div key={m.id} className="group py-2.5 flex items-center gap-4">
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
                            className="w-36 bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                          />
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
                            className="flex-1 accent-[var(--accent-primary)]"
                          />
                          <span className="w-8 text-right font-mono-nums text-xs text-[var(--text-muted)]">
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
                            className="opacity-25 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[#B9382C]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        updatePanel(panel.id, (p) => ({
                          ...p,
                          meters: [
                            ...(p.meters || []),
                            { id: makeId('m'), label: 'Skill', value: 65 },
                          ],
                        }))
                      }
                      className="text-xs text-[var(--accent-primary)] hover:underline pt-1"
                    >
                      + Add meter
                    </button>
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
