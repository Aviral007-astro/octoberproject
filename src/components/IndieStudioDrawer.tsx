import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Layout,
  Loader2,
  Palette,
  Redo2,
  RotateCcw,
  Share2,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  CanvasGlowStyle,
  CanvasLayoutMode,
  CornerStyle,
  HeadingFontStyle,
  MeasureWidth,
  NotebookCustomization,
  NotebookTypography,
  PaperElevationStyle,
  SidebarPosition,
  SurfaceChromeStyle,
  SurfacePattern,
  ToolbarDockPosition,
} from '../types';
import {
  CURATED_PALETTES,
  CuratedPalette,
  INDIE_STARTER_SKINS,
  SavedLocalSkin,
  deleteCustomSkinFromVault,
  exportSkinCode,
  getContrastGrade,
  getContrastRatio,
  importSkinCode,
  loadSavedCustomSkins,
  sanitizeAndScopeCss,
  saveCustomSkinToVault,
  validateCustomizationInput,
} from '../utils/notebookCustomizer';
import { SkinMiniDeskPreview } from './SkinMiniDeskPreview';
import { auth } from '../firebase';

interface IndieStudioDrawerProps {
  isOpen: boolean;
  customization: NotebookCustomization;
  onChange: (next: NotebookCustomization) => void;
  onReset: () => void;
  onPublishToShowcase?: () => void;
  onClose: () => void;
}

type StudioTab = 'design' | 'typecolor' | 'css' | 'skins';

const CSS_RECIPES: { label: string; description: string; code: string }[] = [
  {
    label: 'Editorial Pull-Quote',
    description: 'Warm ink edge with spacious italic pull quote',
    code: `.october-editor blockquote {\n  border-color: var(--ink-warm);\n  background: transparent;\n  font-size: 1.06em;\n  letter-spacing: 0.01em;\n}`,
  },
  {
    label: 'Centered Chapter Titles',
    description: 'Classic print book chapter headings',
    code: `.october-editor h1 {\n  text-align: center;\n  letter-spacing: 0.03em;\n  margin-bottom: 1.8rem;\n}`,
  },
  {
    label: 'Small-Caps Subheads',
    description: 'Crisp tracked section markers',
    code: `.october-editor h2 {\n  font-variant: small-caps;\n  letter-spacing: 0.09em;\n  color: var(--ink-warm);\n}`,
  },
  {
    label: 'Wavy Ink Links',
    description: 'Playful zine-style underlines',
    code: `.october-editor a {\n  text-decoration-style: wavy;\n  text-underline-offset: 4px;\n}`,
  },
  {
    label: 'Dashed Scene Breaks',
    description: 'Hand-pressed horizontal dividers',
    code: `.october-editor hr {\n  border-top: 1px dashed var(--ink-warm);\n  width: 40%;\n  margin: 2.2rem auto;\n  opacity: 0.65;\n}`,
  },
  {
    label: 'Warm Selection Tint',
    description: 'Highlight selected text with accent ink',
    code: `.october-editor ::selection {\n  background: var(--ink-warm);\n  color: var(--accent-contrast);\n}`,
  },
  {
    label: 'Manuscript Double-Rule',
    description: 'Subtle double border on surface cards',
    code: `.indie-surface {\n  border-style: double;\n  border-width: 3px;\n}`,
  },
  {
    label: 'Poetic Stanza Spacing',
    description: 'Airy breathing room for verse and essays',
    code: `.october-editor p {\n  margin-bottom: 1.35rem;\n  letter-spacing: 0.012em;\n}`,
  },
];

const SELECTOR_CHIPS = [
  '.october-editor',
  '.october-editor h1',
  '.october-editor h2',
  '.october-editor p',
  '.october-editor blockquote',
  '.october-editor a',
  '.indie-surface',
];

export const IndieStudioDrawer: React.FC<IndieStudioDrawerProps> = ({
  isOpen,
  customization,
  onChange,
  onReset,
  onPublishToShowcase,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('design');
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [undoStack, setUndoStack] = useState<NotebookCustomization[]>([]);
  const [redoStack, setRedoStack] = useState<NotebookCustomization[]>([]);

  // Local Saved Skins Vault
  const [savedVault, setSavedVault] = useState<SavedLocalSkin[]>(() => loadSavedCustomSkins());
  const [vaultSavedNotice, setVaultSavedNotice] = useState(false);

  // AI Vibe-to-Skin state
  const [vibePrompt, setVibePrompt] = useState('');
  const [vibeLoading, setVibeLoading] = useState(false);
  const [vibeError, setVibeError] = useState('');
  const [vibeSuccess, setVibeSuccess] = useState('');

  // JSON Import / Export state
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const commitChange = (next: NotebookCustomization) => {
    setUndoStack((prev) => [...prev.slice(-19), customization]);
    setRedoStack([]);
    onChange(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, customization]);
    onChange(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, customization]);
    onChange(next);
  };

  const updateField = <K extends keyof NotebookCustomization>(
    key: K,
    value: NotebookCustomization[K]
  ) => {
    commitChange({ ...customization, [key]: value });
  };

  const updateColor = (
    key: keyof NotebookCustomization['customColors'],
    value: string | boolean
  ) => {
    commitChange({
      ...customization,
      customColors: {
        ...customization.customColors,
        [key]: value,
      },
    });
  };

  const applyCuratedPalette = (palette: CuratedPalette) => {
    commitChange({
      ...customization,
      customColors: {
        enabled: true,
        canvasHex: palette.canvasHex,
        surfaceHex: palette.surfaceHex,
        paperHex: palette.paperHex,
        textHex: palette.textHex,
        mutedHex: palette.mutedHex,
        accentHex: palette.accentHex,
      },
    });
  };

  const handleShuffleStudio = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const pal = pick(CURATED_PALETTES);
    const layouts: CanvasLayoutMode[] = ['stream', 'sheet', 'folio'];
    const patterns: SurfacePattern[] = ['none', 'dots', 'grain', 'ruled', 'grid', 'crosshatch'];
    const typos: NotebookTypography[] = ['editorial', 'sans', 'typewriter'];
    const headings: HeadingFontStyle[] = ['editorial', 'engraved', 'sans', 'typewriter'];
    const glows: CanvasGlowStyle[] =
      pal.mood === 'dark'
        ? ['none', 'warm-lamp', 'cool-dusk', 'sage-mist', 'rose-quartz']
        : ['none', 'warm-lamp'];
    const corners: CornerStyle[] = ['sharp', 'soft', 'pill'];

    commitChange({
      ...customization,
      skinName: `${pal.name} Remix`,
      layoutMode: pick(layouts),
      surfacePattern: pick(patterns),
      typography: pick(typos),
      headingFont: pick(headings),
      backgroundGlow: pick(glows),
      cornerStyle: pick(corners),
      customColors: {
        enabled: true,
        canvasHex: pal.canvasHex,
        surfaceHex: pal.surfaceHex,
        paperHex: pal.paperHex,
        textHex: pal.textHex,
        mutedHex: pal.mutedHex,
        accentHex: pal.accentHex,
      },
    });
  };

  const handleSaveToVault = () => {
    const next = saveCustomSkinToVault({
      ...customization,
      skinName: customization.skinName.trim() || 'Untitled Studio Skin',
    });
    setSavedVault(next);
    setVaultSavedNotice(true);
    setTimeout(() => setVaultSavedNotice(false), 1800);
  };

  const handleDeleteVaultSkin = (id: string) => {
    setSavedVault(deleteCustomSkinFromVault(id));
  };

  const handleGenerateAiSkin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = vibePrompt.trim();
    if (!trimmed) return;
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setVibeError('Sign in with a verified October account to craft a skin with October AI.');
      return;
    }
    setVibeLoading(true);
    setVibeError('');
    setVibeSuccess('');
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/october-ai/skin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        skin?: unknown;
        rationale?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.skin) {
        setVibeError(data.error || 'Could not craft a skin right now.');
      } else {
        const validated = validateCustomizationInput(data.skin);
        if (validated.ok) {
          commitChange(validated.config);
          setVibeSuccess(
            data.rationale || `Applied "${validated.config.skinName}" from your vibe prompt.`
          );
        } else {
          setVibeError(validated.error);
        }
      }
    } catch {
      setVibeError('Could not reach October AI skin designer.');
    } finally {
      setVibeLoading(false);
    }
  };

  const cssAnalysis = useMemo(
    () => sanitizeAndScopeCss(customization.customCss),
    [customization.customCss]
  );

  const exportedJson = useMemo(() => exportSkinCode(customization), [customization]);

  const contrastRatio = useMemo(() => {
    const bg =
      customization.layoutMode === 'stream'
        ? customization.customColors.canvasHex
        : customization.customColors.paperHex || customization.customColors.surfaceHex;
    return getContrastRatio(customization.customColors.textHex, bg);
  }, [customization.customColors, customization.layoutMode]);

  const contrastGrade = useMemo(() => getContrastGrade(contrastRatio), [contrastRatio]);

  const handleCopyJson = () => {
    void navigator.clipboard?.writeText(exportedJson);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${(customization.skinName || 'october-skin')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyImport = () => {
    const res = importSkinCode(importText);
    if (!res.ok) {
      setImportFeedback({ kind: 'error', message: res.error });
      return;
    }
    commitChange(res.config);
    setImportFeedback({
      kind: 'ok',
      message:
        res.warnings.length > 0
          ? `Applied "${res.config.skinName}" (${res.warnings.length} unsafe CSS rule skipped).`
          : `Applied "${res.config.skinName}" cleanly.`,
    });
  };

  const handleUploadJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
        const res = importSkinCode(reader.result);
        if (res.ok) {
          commitChange(res.config);
          setImportFeedback({
            kind: 'ok',
            message: `Loaded skin "${res.config.skinName}" from file.`,
          });
        } else {
          setImportFeedback({ kind: 'error', message: res.error });
        }
      }
    };
    reader.readAsText(file);
  };

  const appendCssSnippet = (code: string) => {
    const nextCss = customization.customCss.trim()
      ? `${customization.customCss.trim()}\n\n${code}`
      : code;
    updateField('customCss', nextCss);
  };

  const appendSelectorTemplate = (selector: string) => {
    const template = `${selector} {\n  \n}`;
    appendCssSnippet(template);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          data-protected-shell="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--ink-warm)] shrink-0" />
                  <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)] truncate">
                    Indie Design Corner
                  </h2>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Sculpt your own version of October — live preview, safe CSS, shareable skins.
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  title="Undo last change"
                  aria-label="Undo last skin change"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 transition-colors"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  title="Redo change"
                  aria-label="Redo skin change"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 transition-colors"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleShuffleStudio}
                  title="Shuffle harmonious desk vibe"
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-3 h-3 text-[var(--ink-warm)]" />
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Indie Design Corner"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Collapsible Live Mini Desk Preview */}
            <div className="px-5 pt-3 pb-2.5 border-b border-[var(--border-hairline)]/80 bg-[var(--bg-canvas)]/45 shrink-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowLivePreview((v) => !v)}
                  className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5"
                >
                  {showLivePreview ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>Live Desk Preview</span>
                  <span className="text-[var(--text-muted)] font-mono-nums">
                    · {customization.skinName || 'Custom'}
                  </span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSaveToVault}
                    className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1 whitespace-nowrap"
                  >
                    {vaultSavedNotice ? (
                      <>
                        <Check className="w-3 h-3 text-[var(--ink-warm)]" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3 h-3" />
                        Save Skin
                      </>
                    )}
                  </button>
                  {onPublishToShowcase && (
                    <button
                      type="button"
                      onClick={onPublishToShowcase}
                      className="px-2.5 py-1 rounded-md bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-[11px] font-medium hover:opacity-90 flex items-center gap-1 whitespace-nowrap"
                    >
                      <Share2 className="w-3 h-3" />
                      Publish
                    </button>
                  )}
                </div>
              </div>

              {showLivePreview && (
                <SkinMiniDeskPreview
                  customization={customization}
                  title={customization.skinName || 'Chapter One'}
                  compact
                  showTelemetry
                />
              )}
            </div>

            {/* 4-Tab Navigation */}
            <div className="px-5 pt-2.5 pb-2 border-b border-[var(--border-hairline)] flex items-center gap-1 shrink-0">
              {(
                [
                  { id: 'design', label: 'Design', icon: Layout },
                  { id: 'typecolor', label: 'Type & Color', icon: Palette },
                  { id: 'css', label: 'CSS Lab', icon: Code2 },
                  { id: 'skins', label: 'Skins & Vault', icon: Type },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* TAB 1: DESIGN & ATMOSPHERE */}
              {tab === 'design' && (
                <>
                  {/* Skin Name */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Skin Title
                    </label>
                    <input
                      type="text"
                      maxLength={48}
                      value={customization.skinName}
                      onChange={(e) => updateField('skinName', e.target.value)}
                      placeholder="e.g., Rainy Cedarwood Desk"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                    />
                  </div>

                  {/* AI Vibe-to-Skin Designer */}
                  <form
                    onSubmit={handleGenerateAiSkin}
                    className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        Craft Skin from a Vibe
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono-nums">
                        Uses your October AI
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={vibePrompt}
                        onChange={(e) => setVibePrompt(e.target.value)}
                        placeholder="e.g., Candlelit observatory library with brass ink..."
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                      />
                      <button
                        type="submit"
                        disabled={vibeLoading || !vibePrompt.trim()}
                        className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {vibeLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Craft
                      </button>
                    </div>
                    {vibeError && (
                      <p className="text-[11px] text-amber-300 leading-relaxed">{vibeError}</p>
                    )}
                    {vibeSuccess && (
                      <p className="text-[11px] text-[var(--ink-warm)] leading-relaxed">
                        {vibeSuccess}
                      </p>
                    )}
                  </form>

                  {/* Layout Mode */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Writing Canvas Layout
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'stream', label: 'Stream', desc: 'Open ink flow' },
                          { id: 'sheet', label: 'Sheet', desc: 'Framed paper' },
                          { id: 'folio', label: 'Folio', desc: 'Elevated book' },
                        ] as { id: CanvasLayoutMode; label: string; desc: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateField('layoutMode', opt.id)}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            customization.layoutMode === opt.id
                              ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/50'
                          }`}
                        >
                          <div className="text-xs font-medium text-[var(--text-primary)]">
                            {opt.label}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Surface Chrome & Paper Elevation */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Panel Chrome
                      </label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['borderless', 'hairline', 'classic'] as SurfaceChromeStyle[]).map(
                          (chrome) => (
                            <button
                              key={chrome}
                              type="button"
                              onClick={() => updateField('surfaceChrome', chrome)}
                              className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-medium capitalize transition-colors ${
                                customization.surfaceChrome === chrome
                                  ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                  : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {chrome === 'borderless' ? 'None' : chrome}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Paper Depth
                      </label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['flat', 'soft', 'lifted'] as PaperElevationStyle[]).map((elev) => (
                          <button
                            key={elev}
                            type="button"
                            onClick={() => updateField('paperElevation', elev)}
                            className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-medium capitalize transition-colors ${
                              (customization.paperElevation || 'soft') === elev
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {elev}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Canvas Pattern (6 options) */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Desk Texture & Pattern
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'none', label: 'Clean' },
                          { id: 'dots', label: 'Dot Grid' },
                          { id: 'grain', label: 'Paper Grain' },
                          { id: 'ruled', label: 'Ruled Lines' },
                          { id: 'grid', label: 'Graph Grid' },
                          { id: 'crosshatch', label: 'Crosshatch' },
                        ] as { id: SurfacePattern; label: string }[]
                      ).map((pat) => (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => updateField('surfacePattern', pat.id)}
                          className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors ${
                            customization.surfacePattern === pat.id
                              ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/40'
                          }`}
                        >
                          {pat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Atmospheric Desk Lamp Glow */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Atmospheric Desk Glow
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {(
                        [
                          { id: 'none', label: 'Off', swatch: 'transparent' },
                          { id: 'warm-lamp', label: 'Amber', swatch: '#E09F3E' },
                          { id: 'cool-dusk', label: 'Dusk', swatch: '#668AD4' },
                          { id: 'sage-mist', label: 'Sage', swatch: '#8FB996' },
                          { id: 'rose-quartz', label: 'Rose', swatch: '#DF9AA6' },
                        ] as { id: CanvasGlowStyle; label: string; swatch: string }[]
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => updateField('backgroundGlow', g.id)}
                          className={`py-2 px-1 rounded-lg border text-[11px] font-medium flex flex-col items-center gap-1 transition-colors ${
                            (customization.backgroundGlow || 'none') === g.id
                              ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <span
                            style={{
                              backgroundColor: g.swatch,
                            }}
                            className={`w-3.5 h-3.5 rounded-full border ${
                              g.id === 'none'
                                ? 'border-dashed border-[var(--text-muted)]'
                                : 'border-white/25'
                            }`}
                          />
                          <span>{g.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sidebar Side, Toolbar Dock, Corners */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Sidebar Rail
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['left', 'right'] as SidebarPosition[]).map((side) => (
                          <button
                            key={side}
                            type="button"
                            onClick={() => updateField('sidebarPosition', side)}
                            className={`py-1.5 px-2 rounded-lg border text-xs font-medium capitalize ${
                              customization.sidebarPosition === side
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {side}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Corner Radius
                      </label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['sharp', 'soft', 'pill'] as CornerStyle[]).map((corner) => (
                          <button
                            key={corner}
                            type="button"
                            onClick={() => updateField('cornerStyle', corner)}
                            className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-medium capitalize ${
                              customization.cornerStyle === corner
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {corner}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Editor Toolbar Dock
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['bottom', 'top', 'minimal'] as ToolbarDockPosition[]).map((dock) => (
                        <button
                          key={dock}
                          type="button"
                          onClick={() => updateField('toolbarDock', dock)}
                          className={`py-1.5 px-2 rounded-lg border text-xs font-medium capitalize ${
                            customization.toolbarDock === dock
                              ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {dock}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 2: TYPOGRAPHY & COLOR STUDIO */}
              {tab === 'typecolor' && (
                <>
                  {/* Heading Display Font */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Chapter & Title Font
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'editorial', label: 'Fraunces Editorial', sampleClass: 'font-editorial' },
                          { id: 'engraved', label: 'Cinzel Engraved', sampleClass: 'font-engraved' },
                          { id: 'sans', label: 'Jakarta Sans', sampleClass: 'font-ui font-semibold' },
                          { id: 'typewriter', label: 'JetBrains Mono', sampleClass: 'font-mono-nums' },
                        ] as { id: HeadingFontStyle; label: string; sampleClass: string }[]
                      ).map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => updateField('headingFont', h.id)}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            (customization.headingFont || 'editorial') === h.id
                              ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/40'
                          }`}
                        >
                          <div className={`text-sm text-[var(--text-primary)] ${h.sampleClass}`}>
                            Chapter I
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                            {h.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Body Prose Font & Measure */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Prose Body Font
                      </label>
                      <div className="space-y-1.5">
                        {(
                          [
                            { id: 'editorial', label: 'Editorial Serif' },
                            { id: 'sans', label: 'Clean Sans' },
                            { id: 'typewriter', label: 'Typewriter Mono' },
                          ] as { id: NotebookTypography; label: string }[]
                        ).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => updateField('typography', t.id)}
                            className={`w-full py-1.5 px-2.5 rounded-lg border text-xs font-medium text-left ${
                              customization.typography === t.id
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Reading Measure
                      </label>
                      <div className="space-y-1.5">
                        {(
                          [
                            { id: 'narrow', label: 'Narrow (58ch)' },
                            { id: 'balanced', label: 'Balanced (68ch)' },
                            { id: 'wide', label: 'Wide (82ch)' },
                          ] as { id: MeasureWidth; label: string }[]
                        ).map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => updateField('measureWidth', w.id)}
                            className={`w-full py-1.5 px-2.5 rounded-lg border text-xs font-medium text-left ${
                              customization.measureWidth === w.id
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {w.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Type Scale & Leading Sliders */}
                  <div className="grid grid-cols-2 gap-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 p-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)]">Font Size</span>
                        <span className="font-mono-nums text-[var(--text-primary)]">
                          {customization.fontSizePx || 16}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={14}
                        max={20}
                        step={1}
                        value={customization.fontSizePx || 16}
                        onChange={(e) => updateField('fontSizePx', Number(e.target.value))}
                        className="w-full accent-[var(--ink-warm)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)]">Line Rhythm</span>
                        <span className="font-mono-nums text-[var(--text-primary)]">
                          {(customization.lineHeight || 1.78).toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1.45}
                        max={2.05}
                        step={0.05}
                        value={customization.lineHeight || 1.78}
                        onChange={(e) => updateField('lineHeight', Number(e.target.value))}
                        className="w-full accent-[var(--ink-warm)]"
                      />
                    </div>
                  </div>

                  {/* Editorial Book Craft Toggles */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateField('dropCaps', !customization.dropCaps)}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        customization.dropCaps
                          ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        Opening Drop Cap
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {customization.dropCaps ? 'Enabled on first paragraph' : 'Off'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField('paragraphIndent', !customization.paragraphIndent)}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        customization.paragraphIndent
                          ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        Book Indents
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {customization.paragraphIndent ? 'Classic print indentation' : 'Modern blocks'}
                      </div>
                    </button>
                  </div>

                  {/* One-Click Curated Palettes */}
                  <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Curated Writer Palettes
                      </label>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        Click to apply instantly
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {CURATED_PALETTES.map((pal) => {
                        const selected =
                          customization.customColors.enabled &&
                          customization.customColors.canvasHex.toLowerCase() ===
                            pal.canvasHex.toLowerCase() &&
                          customization.customColors.accentHex.toLowerCase() ===
                            pal.accentHex.toLowerCase();
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() => applyCuratedPalette(pal)}
                            className={`p-2 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                                : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/40'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {pal.name}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] capitalize">
                                {pal.mood}
                              </div>
                            </div>
                            <div className="flex items-center -space-x-1 shrink-0">
                              {[pal.canvasHex, pal.paperHex, pal.textHex, pal.accentHex].map(
                                (hex, idx) => (
                                  <span
                                    key={idx}
                                    style={{ backgroundColor: hex }}
                                    className="w-3.5 h-3.5 rounded-full border border-black/30"
                                  />
                                )
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fine-Grain 6-Token Color Studio + Contrast Check */}
                  <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Custom Palette Tokens
                        </span>
                        {customization.customColors.enabled && (
                          <p className="text-[11px] font-mono-nums text-[var(--text-secondary)] mt-0.5">
                            Ink contrast {contrastRatio.toFixed(1)}:1 ·{' '}
                            <span
                              className={
                                contrastGrade.passes ? 'text-[var(--ink-warm)]' : 'text-red-400'
                              }
                            >
                              WCAG {contrastGrade.label}
                            </span>
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateColor('enabled', !customization.customColors.enabled)
                        }
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                          customization.customColors.enabled
                            ? 'bg-[var(--ink-warm)] text-[#141416]'
                            : 'border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {customization.customColors.enabled ? 'Active' : 'Use Base Theme'}
                      </button>
                    </div>

                    {customization.customColors.enabled && (
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { key: 'canvasHex', label: 'Desk Canvas' },
                            { key: 'surfaceHex', label: 'Chrome Surface' },
                            { key: 'paperHex', label: 'Writing Paper' },
                            { key: 'textHex', label: 'Primary Ink' },
                            { key: 'mutedHex', label: 'Muted Meta' },
                            { key: 'accentHex', label: 'Warm Accent' },
                          ] as const
                        ).map((c) => {
                          const val =
                            (customization.customColors[c.key] as string | undefined) ||
                            customization.customColors.surfaceHex;
                          return (
                            <label
                              key={c.key}
                              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                            >
                              <div className="min-w-0">
                                <div className="text-[var(--text-secondary)] truncate">
                                  {c.label}
                                </div>
                                <div className="text-[10px] font-mono-nums text-[var(--text-muted)]">
                                  {val.toUpperCase()}
                                </div>
                              </div>
                              <input
                                type="color"
                                value={val}
                                onChange={(e) => updateColor(c.key, e.target.value)}
                                className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                              />
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* TAB 3: SAFE CSS LAB */}
              {tab === 'css' && (
                <>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--ink-warm)] shrink-0 mt-0.5" />
                    <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      CSS is live-scoped strictly to your writing canvas. Navigation, auth, and
                      Reset controls stay protected so you can experiment freely.
                    </div>
                  </div>

                  {/* Quick Selector Insert */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Insert Target Selector
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {SELECTOR_CHIPS.map((sel) => (
                        <button
                          key={sel}
                          type="button"
                          onClick={() => appendSelectorTemplate(sel)}
                          className="px-2 py-1 rounded-md border border-[var(--border-hairline)] text-[10px] font-mono-nums text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                        >
                          {sel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* One-click Pro CSS Recipes */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      One-Click Style Recipes
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {CSS_RECIPES.map((snip) => (
                        <button
                          key={snip.label}
                          type="button"
                          onClick={() => appendCssSnippet(snip.code)}
                          className="p-2 rounded-lg border border-[var(--border-hairline)] text-left hover:border-[var(--ink-warm)] hover:bg-[var(--bg-elevated)]/50 transition-colors"
                        >
                          <div className="text-[11px] font-medium text-[var(--text-primary)]">
                            + {snip.label}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] line-clamp-1">
                            {snip.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Editor */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Custom Scoped CSS
                      </label>
                      <div className="flex items-center gap-3 text-[11px] font-mono-nums text-[var(--text-muted)]">
                        <span>{cssAnalysis.ruleCount} active rules</span>
                        {customization.customCss.trim() && (
                          <button
                            type="button"
                            onClick={() => updateField('customCss', '')}
                            className="text-red-400 hover:underline font-ui"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    <textarea
                      rows={11}
                      value={customization.customCss}
                      onChange={(e) => updateField('customCss', e.target.value)}
                      spellCheck={false}
                      placeholder={`.october-editor h1 {\n  letter-spacing: -0.02em;\n}\n\n.october-editor blockquote {\n  border-color: var(--ink-warm);\n}`}
                      className="w-full p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--ink-warm)]"
                    />
                  </div>

                  {cssAnalysis.warnings.length > 0 && (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Safety Guard Filtered {cssAnalysis.warnings.length} Notice(s)
                      </div>
                      <ul className="text-[11px] text-amber-200/85 space-y-0.5 list-disc pl-4">
                        {cssAnalysis.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}

              {/* TAB 4: SKINS, PERSONAL VAULT & JSON */}
              {tab === 'skins' && (
                <>
                  {/* Saved Local Vault */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        My Saved Skins ({savedVault.length})
                      </label>
                      <button
                        type="button"
                        onClick={handleSaveToVault}
                        className="text-[11px] text-[var(--ink-warm)] hover:underline font-medium"
                      >
                        + Snapshot Current
                      </button>
                    </div>

                    {savedVault.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[var(--border-hairline)] p-3 text-xs text-[var(--text-muted)]">
                        Click &ldquo;Save Skin&rdquo; above to keep multiple custom desks here for
                        one-click switching.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {savedVault.map((entry) => (
                          <div
                            key={entry.id}
                            className="p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => commitChange(entry.config)}
                              className="flex-1 min-w-0 text-left flex items-center gap-2.5"
                            >
                              <div className="flex items-center -space-x-1 shrink-0">
                                {[
                                  entry.config.customColors.canvasHex,
                                  entry.config.customColors.paperHex ||
                                    entry.config.customColors.surfaceHex,
                                  entry.config.customColors.accentHex,
                                ].map((hex, idx) => (
                                  <span
                                    key={idx}
                                    style={{ backgroundColor: hex }}
                                    className="w-3.5 h-3.5 rounded-full border border-black/30"
                                  />
                                ))}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                                  {entry.config.skinName}
                                </div>
                                <div className="text-[10px] text-[var(--text-muted)] capitalize">
                                  {entry.config.layoutMode} · {entry.config.typography} ·{' '}
                                  {entry.config.surfacePattern}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteVaultSkin(entry.id)}
                              aria-label={`Delete saved skin ${entry.config.skinName}`}
                              className="p-1.5 text-[var(--text-muted)] hover:text-red-400 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 8 Curated Studio Presets */}
                  <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Curated Studio Skins ({INDIE_STARTER_SKINS.length})
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {INDIE_STARTER_SKINS.map((skin) => {
                        const isActive = customization.skinName === skin.skinName;
                        return (
                          <button
                            key={skin.skinName}
                            type="button"
                            onClick={() => commitChange(skin)}
                            className={`p-3 rounded-lg border text-left transition-colors flex items-center justify-between gap-3 ${
                              isActive
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                                : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/45'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {skin.skinName}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5 capitalize truncate">
                                {skin.layoutMode} · {skin.typography} ·{' '}
                                {skin.surfacePattern === 'none'
                                  ? skin.surfaceChrome
                                  : skin.surfacePattern}
                                {skin.dropCaps ? ' · drop caps' : ''}
                              </div>
                            </div>
                            <div className="flex items-center -space-x-1 shrink-0">
                              {[
                                skin.customColors.canvasHex,
                                skin.customColors.paperHex || skin.customColors.surfaceHex,
                                skin.customColors.textHex,
                                skin.customColors.accentHex,
                              ].map((hex, i) => (
                                <span
                                  key={i}
                                  style={{ backgroundColor: hex }}
                                  className="w-4 h-4 rounded-full border border-black/30"
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Export / Import JSON */}
                  <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Export / Import JSON Code
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCopyJson}
                          className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                        >
                          {copiedJson ? (
                            <Check className="w-3 h-3 text-[var(--ink-warm)]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedJson ? 'Copied' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadJson}
                          className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          .json
                        </button>
                        <label className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer">
                          <Upload className="w-3 h-3" />
                          Load
                          <input
                            type="file"
                            accept=".json,application/json"
                            onChange={handleUploadJsonFile}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <textarea
                      rows={5}
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      spellCheck={false}
                      placeholder='Paste any October skin JSON here ({ "schema": "october-indie-skin-v2", ... })'
                      className="w-full p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyImport}
                      className="w-full py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
                    >
                      Validate & Apply Skin JSON
                    </button>

                    {importFeedback && (
                      <div
                        className={`rounded-lg px-3 py-2 text-xs border ${
                          importFeedback.kind === 'ok'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-red-500/40 bg-red-500/10 text-red-300'
                        }`}
                      >
                        {importFeedback.message}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Protected Reset Footer */}
            <div className="px-5 py-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0 bg-[var(--bg-surface)]">
              <button
                type="button"
                onClick={() => {
                  setUndoStack((prev) => [...prev.slice(-19), customization]);
                  setRedoStack([]);
                  onReset();
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Default
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
              >
                Done
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
