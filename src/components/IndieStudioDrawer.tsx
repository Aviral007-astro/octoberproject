import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  Layout,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  CanvasLayoutMode,
  CornerStyle,
  MeasureWidth,
  NotebookCustomization,
  NotebookTypography,
  SidebarPosition,
  SurfaceChromeStyle,
  SurfacePattern,
  ToolbarDockPosition,
} from '../types';
import {
  DEFAULT_CUSTOMIZATION,
  INDIE_STARTER_SKINS,
  exportSkinCode,
  importSkinCode,
  sanitizeAndScopeCss,
} from '../utils/notebookCustomizer';

interface IndieStudioDrawerProps {
  isOpen: boolean;
  customization: NotebookCustomization;
  onChange: (next: NotebookCustomization) => void;
  onReset: () => void;
  onPublishToShowcase?: () => void;
  onClose: () => void;
}

type StudioTab = 'layout' | 'css' | 'skins';

const CSS_SNIPPETS: { label: string; code: string }[] = [
  {
    label: 'Drop Caps',
    code: `.october-editor p:first-of-type::first-letter {\n  font-family: 'Fraunces', serif;\n  font-size: 2.35em;\n  float: left;\n  line-height: 0.9;\n  padding-right: 0.14em;\n  color: var(--ink-warm);\n}`,
  },
  {
    label: 'Pull-Quote Bar',
    code: `.october-editor blockquote {\n  border-color: var(--ink-warm);\n  background: transparent;\n  font-size: 1.05em;\n}`,
  },
  {
    label: 'Dotted Links',
    code: `.october-editor a {\n  text-decoration-style: wavy;\n  text-underline-offset: 4px;\n}`,
  },
];

export const IndieStudioDrawer: React.FC<IndieStudioDrawerProps> = ({
  isOpen,
  customization,
  onChange,
  onReset,
  onPublishToShowcase,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('layout');
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const cssAnalysis = useMemo(
    () => sanitizeAndScopeCss(customization.customCss),
    [customization.customCss]
  );

  const exportedJson = useMemo(() => exportSkinCode(customization), [customization]);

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
    onChange(res.config);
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
      const content = String(reader.result || '');
      setImportText(content);
      const res = importSkinCode(content);
      if (!res.ok) {
        setImportFeedback({ kind: 'error', message: res.error });
      } else {
        onChange(res.config);
        setImportFeedback({
          kind: 'ok',
          message: `Imported "${res.config.skinName}" from file.`,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          data-protected-shell="true"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 360, damping: 34 }}
          className="fixed inset-y-0 right-0 z-50 w-full max-w-[430px] bg-[#131417] text-[#f2f0eb] border-l border-white/15 shadow-[0_0_60px_rgba(0,0,0,0.65)] flex flex-col font-ui"
        >
          {/* Protected Header */}
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-[#d4a359] shrink-0" />
              <div className="min-w-0">
                <h2 className="font-editorial text-lg font-medium truncate">
                  Indie-Web Studio
                </h2>
                <p className="text-[11px] text-white/55 truncate">
                  Shape your notebook freely · core controls stay locked & safe
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Indie-Web Studio"
              className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Studio Tabs */}
          <div className="px-5 pt-3 pb-2 border-b border-white/10 shrink-0">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
              {(
                [
                  { id: 'layout', label: 'Layout & Type', icon: Layout },
                  { id: 'css', label: 'Custom CSS', icon: Code2 },
                  { id: 'skins', label: 'JSON Skins', icon: Share2 },
                ] as const
              ).map((t) => {
                const TabIcon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      tab === t.id
                        ? 'bg-[#f2f0eb] text-[#131417]'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Studio Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
            {tab === 'layout' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-white/70">Skin Title</label>
                  <input
                    type="text"
                    value={customization.skinName}
                    onChange={(e) =>
                      onChange({ ...customization, skinName: e.target.value.slice(0, 48) })
                    }
                    placeholder="My Notebook Layout"
                    className="w-full px-3 py-2 rounded-lg border border-white/15 bg-black/35 text-xs text-white focus:outline-none focus:border-[#d4a359]"
                  />
                </div>

                {/* Canvas Flow */}
                <div className="space-y-2">
                  <span className="text-[11px] font-medium text-white/70 block">
                    Writing Canvas Flow
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'stream', label: 'Borderless' },
                        { id: 'sheet', label: 'Soft Sheet' },
                        { id: 'folio', label: 'Folio Page' },
                      ] as { id: CanvasLayoutMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ ...customization, layoutMode: opt.id })}
                        className={`py-2 px-2 rounded-lg border text-center font-medium transition-colors ${
                          customization.layoutMode === opt.id
                            ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                            : 'border-white/10 text-white/65 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Surface Borders */}
                <div className="space-y-2">
                  <span className="text-[11px] font-medium text-white/70 block">
                    Surface Separation
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'borderless', label: 'Seamless' },
                        { id: 'hairline', label: 'Hairline' },
                        { id: 'classic', label: 'Boxed' },
                      ] as { id: SurfaceChromeStyle; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ ...customization, surfaceChrome: opt.id })}
                        className={`py-2 px-2 rounded-lg border text-center font-medium transition-colors ${
                          customization.surfaceChrome === opt.id
                            ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                            : 'border-white/10 text-white/65 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Placement Controls */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-white/70 block">
                      Sidebar Side
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {(['left', 'right'] as SidebarPosition[]).map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() => onChange({ ...customization, sidebarPosition: side })}
                          className={`py-1.5 rounded-lg border capitalize font-medium ${
                            customization.sidebarPosition === side
                              ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                              : 'border-white/10 text-white/65 hover:text-white'
                          }`}
                        >
                          {side}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-white/70 block">
                      Editor Toolbar
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['bottom', 'top', 'minimal'] as ToolbarDockPosition[]).map((dock) => (
                        <button
                          key={dock}
                          type="button"
                          onClick={() => onChange({ ...customization, toolbarDock: dock })}
                          className={`py-1.5 rounded-lg border capitalize text-[11px] font-medium ${
                            customization.toolbarDock === dock
                              ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                              : 'border-white/10 text-white/65 hover:text-white'
                          }`}
                        >
                          {dock}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Typography & Width */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-white/70 block">
                      Writing Font
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'editorial', label: 'Serif' },
                          { id: 'sans', label: 'Sans' },
                          { id: 'typewriter', label: 'Mono' },
                        ] as { id: NotebookTypography; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChange({ ...customization, typography: opt.id })}
                          className={`py-1.5 rounded-lg border text-[11px] font-medium ${
                            customization.typography === opt.id
                              ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                              : 'border-white/10 text-white/65 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-white/70 block">
                      Page Measure
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['narrow', 'balanced', 'wide'] as MeasureWidth[]).map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => onChange({ ...customization, measureWidth: w })}
                          className={`py-1.5 rounded-lg border capitalize text-[11px] font-medium ${
                            customization.measureWidth === w
                              ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                              : 'border-white/10 text-white/65 hover:text-white'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Surface Texture & Corner Style */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-white/70 block">
                      Canvas Texture
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {(['none', 'dots', 'grain', 'ruled'] as SurfacePattern[]).map((pat) => (
                        <button
                          key={pat}
                          type="button"
                          onClick={() => onChange({ ...customization, surfacePattern: pat })}
                          className={`py-1.5 rounded-lg border capitalize text-[11px] font-medium ${
                            customization.surfacePattern === pat
                              ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                              : 'border-white/10 text-white/65 hover:text-white'
                          }`}
                        >
                          {pat === 'none' ? 'Clean' : pat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-medium text-white/70 block">
                      Corner Geometry
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['sharp', 'soft', 'pill'] as CornerStyle[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onChange({ ...customization, cornerStyle: c })}
                          className={`py-1.5 rounded-lg border capitalize text-[11px] font-medium ${
                            customization.cornerStyle === c
                              ? 'border-[#d4a359] bg-[#d4a359]/15 text-white'
                              : 'border-white/10 text-white/65 hover:text-white'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Custom Palette Override */}
                <div className="p-3.5 rounded-xl border border-white/10 bg-black/25 space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-white">Custom Notebook Colors</span>
                    <input
                      type="checkbox"
                      checked={customization.customColors.enabled}
                      onChange={(e) =>
                        onChange({
                          ...customization,
                          customColors: {
                            ...customization.customColors,
                            enabled: e.target.checked,
                          },
                        })
                      }
                    />
                  </label>

                  {customization.customColors.enabled && (
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      {(
                        [
                          { key: 'canvasHex', label: 'Canvas' },
                          { key: 'surfaceHex', label: 'Surface' },
                          { key: 'textHex', label: 'Ink Text' },
                          { key: 'accentHex', label: 'Accent' },
                        ] as const
                      ).map((c) => (
                        <label
                          key={c.key}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5"
                        >
                          <span className="text-white/75">{c.label}</span>
                          <input
                            type="color"
                            value={customization.customColors[c.key]}
                            onChange={(e) =>
                              onChange({
                                ...customization,
                                customColors: {
                                  ...customization.customColors,
                                  [c.key]: e.target.value,
                                },
                              })
                            }
                            className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {tab === 'css' && (
              <div className="space-y-4">
                <div className="p-3 rounded-xl border border-white/10 bg-black/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[#8fb996] font-medium">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Scoped & Sanitized CSS Sandbox</span>
                  </div>
                  <p className="text-[11px] text-white/60 leading-relaxed">
                    Style <code className="text-white/85">.october-editor</code>,{' '}
                    <code className="text-white/85">.indie-surface</code>, headings, blockquotes,
                    or variables (<code className="text-white/85">--ink-warm</code>). External URLs,{' '}
                    <code className="text-white/85">@import</code>, and navigation overrides are
                    automatically blocked.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] text-white/55">Snippets:</span>
                  {CSS_SNIPPETS.map((snip) => (
                    <button
                      key={snip.label}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...customization,
                          customCss: customization.customCss
                            ? `${customization.customCss.trim()}\n\n${snip.code}`
                            : snip.code,
                        })
                      }
                      className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:border-[#d4a359] text-[11px] text-white/85"
                    >
                      + {snip.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium text-white/75">
                      Custom Notebook CSS
                    </label>
                    {customization.customCss && (
                      <button
                        type="button"
                        onClick={() => onChange({ ...customization, customCss: '' })}
                        className="text-[11px] text-white/55 hover:text-red-300"
                      >
                        Clear CSS
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={11}
                    value={customization.customCss}
                    onChange={(e) =>
                      onChange({
                        ...customization,
                        customCss: e.target.value.slice(0, 12_000),
                      })
                    }
                    spellCheck={false}
                    placeholder={`.october-editor h1 {\n  letter-spacing: -0.03em;\n}\n.october-editor blockquote {\n  border-color: var(--ink-warm);\n}`}
                    className="w-full p-3 rounded-xl border border-white/15 bg-black/50 font-mono-nums text-[11px] leading-relaxed text-[#eceae3] focus:outline-none focus:border-[#d4a359]"
                  />
                </div>

                {cssAnalysis.warnings.length > 0 && (
                  <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-300 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Safety Filter Applied</span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-100/80">
                      {cssAnalysis.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {tab === 'skins' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-white/70">
                    Indie-Web Starter Skins
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {INDIE_STARTER_SKINS.map((skin) => {
                      const active = customization.skinName === skin.skinName;
                      return (
                        <button
                          key={skin.skinName}
                          type="button"
                          onClick={() => onChange(skin)}
                          className={`p-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                            active
                              ? 'border-[#d4a359] bg-[#d4a359]/12'
                              : 'border-white/10 bg-black/25 hover:border-white/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-white truncate">{skin.skinName}</p>
                            <p className="text-[11px] text-white/55 capitalize truncate">
                              {skin.layoutMode} · {skin.surfaceChrome} · {skin.typography}
                            </p>
                          </div>
                          {active && <Check className="w-4 h-4 text-[#d4a359] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Export Current Skin JSON */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-white/75">
                      Share Your Layout JSON Code
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyJson}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#f2f0eb] text-[#131417] text-[11px] font-semibold hover:opacity-90"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedJson ? 'Copied!' : 'Copy JSON'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadJson}
                        title="Download .json file"
                        className="p-1.5 rounded-md border border-white/15 hover:bg-white/10 text-white/80"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <pre className="p-3 rounded-xl border border-white/10 bg-black/50 font-mono-nums text-[10px] text-white/70 max-h-36 overflow-auto select-all">
                    {exportedJson}
                  </pre>
                </div>

                {/* Import JSON Code */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-white/75">
                      Import Friend&apos;s Layout JSON
                    </span>
                    <label className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/15 hover:border-[#d4a359] text-[11px] text-white/80 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>Load .json</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleUploadJsonFile}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <textarea
                    rows={5}
                    value={importText}
                    onChange={(e) => {
                      setImportText(e.target.value);
                      setImportFeedback(null);
                    }}
                    placeholder='Paste an "october-indie-skin-v1" JSON block here...'
                    className="w-full p-2.5 rounded-xl border border-white/15 bg-black/45 font-mono-nums text-[11px] text-white focus:outline-none focus:border-[#d4a359]"
                  />

                  <button
                    type="button"
                    onClick={handleApplyImport}
                    className="w-full py-2 rounded-lg bg-[#d4a359] text-[#141416] font-semibold hover:opacity-90"
                  >
                    Validate & Apply JSON Skin
                  </button>

                  {importFeedback && (
                    <p
                      className={`text-[11px] px-3 py-2 rounded-lg border ${
                        importFeedback.kind === 'ok'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                          : 'border-red-500/40 bg-red-500/10 text-red-200'
                      }`}
                    >
                      {importFeedback.message}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Protected Immutable Safety Reset Footer */}
          <div className="px-5 py-3.5 border-t border-white/10 bg-black/45 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-white/50 truncate">
              {customization.skinName || DEFAULT_CUSTOMIZATION.skinName}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {onPublishToShowcase && (
                <button
                  type="button"
                  onClick={onPublishToShowcase}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a359] text-[#141416] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Publish
                </button>
              )}
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-xs text-white/85 hover:text-white hover:bg-white/10 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
