import {
  CanvasGlowStyle,
  CanvasLayoutMode,
  CornerStyle,
  HeadingFontStyle,
  MeasureWidth,
  NotebookCustomization,
  NotebookTypography,
  PaperElevationStyle,
  PublishedOctoberSkin,
  SidebarPosition,
  SurfaceChromeStyle,
  SurfacePattern,
  ToolbarDockPosition,
} from '../types';

const STORAGE_KEY = 'october_indie_customization_v1';
const SAVED_VAULT_KEY = 'october_indie_saved_skins_v1';

export interface CuratedPalette {
  id: string;
  name: string;
  mood: 'dark' | 'light';
  canvasHex: string;
  surfaceHex: string;
  paperHex: string;
  textHex: string;
  mutedHex: string;
  accentHex: string;
}

export const CURATED_PALETTES: CuratedPalette[] = [
  {
    id: 'obsidian-amber',
    name: 'Obsidian Amber',
    mood: 'dark',
    canvasHex: '#1C1C1E',
    surfaceHex: '#141416',
    paperHex: '#1F1F22',
    textHex: '#F2F0EB',
    mutedHex: '#928F88',
    accentHex: '#D4A359',
  },
  {
    id: 'linen-cinnabar',
    name: 'Linen & Cinnabar',
    mood: 'light',
    canvasHex: '#F6F1E7',
    surfaceHex: '#EFE8DB',
    paperHex: '#FFFDF8',
    textHex: '#1F1B16',
    mutedHex: '#6E655A',
    accentHex: '#9E3B24',
  },
  {
    id: 'kyoto-matcha',
    name: 'Kyoto Matcha',
    mood: 'dark',
    canvasHex: '#141B16',
    surfaceHex: '#0F1511',
    paperHex: '#1A231D',
    textHex: '#ECF2EB',
    mutedHex: '#8AA08D',
    accentHex: '#8FB996',
  },
  {
    id: 'velvet-library',
    name: 'Velvet Library',
    mood: 'dark',
    canvasHex: '#191115',
    surfaceHex: '#120C0F',
    paperHex: '#22171D',
    textHex: '#F6EDF1',
    mutedHex: '#A68E9A',
    accentHex: '#DF9AA6',
  },
  {
    id: 'swiss-cobalt',
    name: 'Swiss Archival',
    mood: 'light',
    canvasHex: '#F3F5F8',
    surfaceHex: '#E8EDF3',
    paperHex: '#FFFFFF',
    textHex: '#151C24',
    mutedHex: '#5A6878',
    accentHex: '#1F5199',
  },
  {
    id: 'riso-studio',
    name: 'Riso Newsprint',
    mood: 'light',
    canvasHex: '#F4ECDD',
    surfaceHex: '#E9DEC8',
    paperHex: '#FCF8EE',
    textHex: '#1D2926',
    mutedHex: '#5C6862',
    accentHex: '#D14B3A',
  },
  {
    id: 'midnight-harbor',
    name: 'Midnight Harbor',
    mood: 'dark',
    canvasHex: '#121722',
    surfaceHex: '#0C1018',
    paperHex: '#181F2E',
    textHex: '#EDF1F8',
    mutedHex: '#8994AD',
    accentHex: '#E0A162',
  },
  {
    id: 'espresso-desk',
    name: 'Roast Espresso',
    mood: 'dark',
    canvasHex: '#1A1411',
    surfaceHex: '#120D0B',
    paperHex: '#231B17',
    textHex: '#F4EAE0',
    mutedHex: '#A89385',
    accentHex: '#DDA568',
  },
  {
    id: 'sage-parchment',
    name: 'Sage Herbarium',
    mood: 'light',
    canvasHex: '#EEF1EA',
    surfaceHex: '#E2E7DC',
    paperHex: '#FBFDF9',
    textHex: '#1C241E',
    mutedHex: '#5D6B60',
    accentHex: '#3D6B4F',
  },
  {
    id: 'noir-typewriter',
    name: 'Noir Typewriter',
    mood: 'dark',
    canvasHex: '#111112',
    surfaceHex: '#0A0A0B',
    paperHex: '#171719',
    textHex: '#F2F2F0',
    mutedHex: '#8E8E93',
    accentHex: '#E6E1D6',
  },
];

export const DEFAULT_CUSTOMIZATION: NotebookCustomization = {
  skinName: 'Ellipsus Seamless',
  author: 'October',
  layoutMode: 'stream',
  surfaceChrome: 'borderless',
  sidebarPosition: 'left',
  toolbarDock: 'bottom',
  typography: 'editorial',
  headingFont: 'editorial',
  fontSizePx: 16,
  lineHeight: 1.78,
  paragraphIndent: false,
  dropCaps: false,
  measureWidth: 'balanced',
  surfacePattern: 'none',
  backgroundGlow: 'none',
  paperElevation: 'soft',
  cornerStyle: 'soft',
  customColors: {
    enabled: false,
    canvasHex: '#1C1C1E',
    surfaceHex: '#141416',
    paperHex: '#1C1C1E',
    textHex: '#F2F0EB',
    mutedHex: '#8E8B84',
    accentHex: '#D4A359',
  },
  customCss: '',
};

export const INDIE_STARTER_SKINS: NotebookCustomization[] = [
  DEFAULT_CUSTOMIZATION,
  {
    skinName: '2AM Zine Desk',
    author: 'Mina Takahashi',
    layoutMode: 'sheet',
    surfaceChrome: 'hairline',
    sidebarPosition: 'left',
    toolbarDock: 'bottom',
    typography: 'typewriter',
    headingFont: 'editorial',
    fontSizePx: 15,
    lineHeight: 1.72,
    paragraphIndent: false,
    dropCaps: false,
    measureWidth: 'narrow',
    surfacePattern: 'dots',
    backgroundGlow: 'warm-lamp',
    paperElevation: 'soft',
    cornerStyle: 'sharp',
    customColors: {
      enabled: true,
      canvasHex: '#181512',
      surfaceHex: '#201B16',
      paperHex: '#221D17',
      textHex: '#F3EAD8',
      mutedHex: '#A1937F',
      accentHex: '#E09F3E',
    },
    customCss: `.october-editor blockquote {\n  font-style: normal;\n  border-color: var(--ink-warm);\n}\n.october-editor h1 {\n  letter-spacing: -0.03em;\n}`,
  },
  {
    skinName: 'Daylight Linen Letterpress',
    author: 'Julian Mercer',
    layoutMode: 'folio',
    surfaceChrome: 'borderless',
    sidebarPosition: 'left',
    toolbarDock: 'top',
    typography: 'editorial',
    headingFont: 'editorial',
    fontSizePx: 17,
    lineHeight: 1.82,
    paragraphIndent: true,
    dropCaps: true,
    measureWidth: 'balanced',
    surfacePattern: 'grain',
    backgroundGlow: 'none',
    paperElevation: 'lifted',
    cornerStyle: 'soft',
    customColors: {
      enabled: true,
      canvasHex: '#F6F1E7',
      surfaceHex: '#EFE8DB',
      paperHex: '#FFFDF8',
      textHex: '#1F1B16',
      mutedHex: '#6F665B',
      accentHex: '#9E3B24',
    },
    customCss: `.october-editor hr {\n  border-top-style: dashed;\n  opacity: 0.6;\n}`,
  },
  {
    skinName: 'Minimal Monochrome Stream',
    author: 'Sora Lindqvist',
    layoutMode: 'stream',
    surfaceChrome: 'borderless',
    sidebarPosition: 'right',
    toolbarDock: 'minimal',
    typography: 'sans',
    headingFont: 'sans',
    fontSizePx: 16,
    lineHeight: 1.74,
    paragraphIndent: false,
    dropCaps: false,
    measureWidth: 'wide',
    surfacePattern: 'ruled',
    backgroundGlow: 'none',
    paperElevation: 'flat',
    cornerStyle: 'pill',
    customColors: {
      enabled: false,
      canvasHex: '#1C1C1E',
      surfaceHex: '#141416',
      paperHex: '#1C1C1E',
      textHex: '#F2F0EB',
      mutedHex: '#85837E',
      accentHex: '#8FB996',
    },
    customCss: `.october-editor a {\n  text-decoration-style: dotted;\n}`,
  },
  {
    skinName: 'Kyoto Matcha Study',
    author: 'Haruto Sato',
    layoutMode: 'sheet',
    surfaceChrome: 'hairline',
    sidebarPosition: 'left',
    toolbarDock: 'bottom',
    typography: 'editorial',
    headingFont: 'typewriter',
    fontSizePx: 16,
    lineHeight: 1.84,
    paragraphIndent: false,
    dropCaps: false,
    measureWidth: 'balanced',
    surfacePattern: 'grid',
    backgroundGlow: 'sage-mist',
    paperElevation: 'soft',
    cornerStyle: 'soft',
    customColors: {
      enabled: true,
      canvasHex: '#141B16',
      surfaceHex: '#0F1511',
      paperHex: '#19221C',
      textHex: '#ECF2EB',
      mutedHex: '#8AA08D',
      accentHex: '#8FB996',
    },
    customCss: `.october-editor h2 {\n  text-transform: uppercase;\n  letter-spacing: 0.08em;\n  font-size: 1.05rem;\n}`,
  },
  {
    skinName: 'Velvet Midnight Library',
    author: 'Clara Vane',
    layoutMode: 'folio',
    surfaceChrome: 'classic',
    sidebarPosition: 'left',
    toolbarDock: 'bottom',
    typography: 'editorial',
    headingFont: 'engraved',
    fontSizePx: 17,
    lineHeight: 1.85,
    paragraphIndent: true,
    dropCaps: true,
    measureWidth: 'narrow',
    surfacePattern: 'grain',
    backgroundGlow: 'rose-quartz',
    paperElevation: 'lifted',
    cornerStyle: 'soft',
    customColors: {
      enabled: true,
      canvasHex: '#191115',
      surfaceHex: '#120C0F',
      paperHex: '#22171D',
      textHex: '#F6EDF1',
      mutedHex: '#A68E9A',
      accentHex: '#DF9AA6',
    },
    customCss: `.october-editor h1 {\n  letter-spacing: 0.04em;\n}\n.october-editor blockquote {\n  font-style: italic;\n  border-color: var(--ink-warm);\n}`,
  },
  {
    skinName: 'Swiss Editorial Grid',
    author: 'Lukas Meyer',
    layoutMode: 'sheet',
    surfaceChrome: 'classic',
    sidebarPosition: 'left',
    toolbarDock: 'top',
    typography: 'sans',
    headingFont: 'sans',
    fontSizePx: 15,
    lineHeight: 1.68,
    paragraphIndent: false,
    dropCaps: false,
    measureWidth: 'wide',
    surfacePattern: 'grid',
    backgroundGlow: 'none',
    paperElevation: 'flat',
    cornerStyle: 'sharp',
    customColors: {
      enabled: true,
      canvasHex: '#F3F5F8',
      surfaceHex: '#E8EDF3',
      paperHex: '#FFFFFF',
      textHex: '#151C24',
      mutedHex: '#5A6878',
      accentHex: '#1F5199',
    },
    customCss: `.october-editor h1 {\n  font-weight: 700;\n  letter-spacing: -0.03em;\n}`,
  },
  {
    skinName: 'Riso Studio Press',
    author: 'Nadia Okafor',
    layoutMode: 'folio',
    surfaceChrome: 'hairline',
    sidebarPosition: 'right',
    toolbarDock: 'bottom',
    typography: 'editorial',
    headingFont: 'editorial',
    fontSizePx: 16,
    lineHeight: 1.8,
    paragraphIndent: true,
    dropCaps: true,
    measureWidth: 'balanced',
    surfacePattern: 'crosshatch',
    backgroundGlow: 'warm-lamp',
    paperElevation: 'lifted',
    cornerStyle: 'sharp',
    customColors: {
      enabled: true,
      canvasHex: '#F4ECDD',
      surfaceHex: '#E9DEC8',
      paperHex: '#FCF8EE',
      textHex: '#1D2926',
      mutedHex: '#5C6862',
      accentHex: '#D14B3A',
    },
    customCss: `.october-editor blockquote {\n  background: transparent;\n  border-style: dashed;\n  border-color: var(--ink-warm);\n}`,
  },
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function isHexColor(val: unknown): val is string {
  return typeof val === 'string' && HEX_RE.test(val.trim());
}

function parseHexRgb(hex: string): [number, number, number] {
  if (!HEX_RE.test(hex)) return [20, 20, 22];
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function getContrastGrade(ratio: number): {
  label: 'AAA' | 'AA' | 'Low';
  passes: boolean;
} {
  if (ratio >= 7) return { label: 'AAA', passes: true };
  if (ratio >= 4.5) return { label: 'AA', passes: true };
  return { label: 'Low', passes: false };
}

export function getReadableContrastHex(hex: string): string {
  if (!HEX_RE.test(hex)) return '#141416';
  const [r, g, b] = parseHexRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55 ? '#141416' : '#F8F6F1';
}

export function resolveHeadingFontFamily(style?: HeadingFontStyle): string {
  switch (style) {
    case 'engraved':
      return "'Cinzel', 'Fraunces', Georgia, serif";
    case 'sans':
      return "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    case 'typewriter':
      return "'JetBrains Mono', monospace";
    case 'editorial':
    default:
      return "'Fraunces', Georgia, serif";
  }
}

const BLOCKED_SELECTOR_TOKENS = [
  ':root',
  'html',
  'body',
  '#root',
  'data-protected',
  'script',
  'style',
  'meta',
  'link',
  '*',
];

const BLOCKED_CSS_VALUE_RE =
  /(@import|@charset|@namespace|@font-face|url\s*\(|expression\s*\(|-moz-binding|behavior\s*:|javascript\s*:|<\/?style)/i;

const BLOCKED_DECL_PROP_RE = /^(position|z-index|pointer-events|visibility|content)$/i;

/**
 * Sanitizes user CSS and scopes every selector strictly inside `[data-indie-canvas="true"]`
 * so protected navigation, auth, reset controls, and security boundaries remain immutable.
 */
export function sanitizeAndScopeCss(rawCss: string): {
  scopedCss: string;
  warnings: string[];
  ruleCount: number;
} {
  const warnings: string[] = [];
  if (!rawCss || typeof rawCss !== 'string') {
    return { scopedCss: '', warnings, ruleCount: 0 };
  }

  let cleaned = rawCss.slice(0, 12_000);
  cleaned = cleaned.replace(/\/\*[\s\S]*?\*\//g, '');

  if (/@[a-zA-Z-]+/.test(cleaned)) {
    warnings.push('At-rules (@import, @font-face, @media) were stripped for safety.');
    cleaned = cleaned.replace(/@[^{;]+(\{[^{}]*\}|;)/g, '');
  }

  const outputBlocks: string[] = [];
  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;

  while ((match = blockRe.exec(cleaned)) !== null) {
    const rawSelectors = match[1].trim();
    const rawBody = match[2].trim();
    if (!rawSelectors || !rawBody) continue;

    if (BLOCKED_CSS_VALUE_RE.test(rawSelectors) || BLOCKED_CSS_VALUE_RE.test(rawBody)) {
      warnings.push('Blocked external URL, @import, or script-like CSS construct.');
      continue;
    }

    const safeSelectors = rawSelectors
      .split(',')
      .map((sel) => sel.trim())
      .filter(Boolean)
      .filter((sel) => {
        const low = sel.toLowerCase();
        const forbidden = BLOCKED_SELECTOR_TOKENS.some((tok) =>
          tok === '*' ? low === '*' : low.includes(tok)
        );
        if (forbidden) {
          warnings.push(`Selector "${sel}" cannot override protected app shell elements.`);
          return false;
        }
        return /^[a-zA-Z0-9\s._#:\->+~[\]="'()]+$/.test(sel);
      })
      .map((sel) => {
        if (sel.startsWith('.october-user-canvas')) {
          return `[data-indie-canvas="true"]${sel}`;
        }
        return `[data-indie-canvas="true"] ${sel}`;
      });

    if (safeSelectors.length === 0) continue;

    const safeDecls = rawBody
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .filter((decl) => {
        const colonIdx = decl.indexOf(':');
        if (colonIdx <= 0) return false;
        const prop = decl.slice(0, colonIdx).trim();
        const val = decl.slice(colonIdx + 1).trim();
        if (!prop || !val) return false;
        if (BLOCKED_DECL_PROP_RE.test(prop)) {
          warnings.push(`Property "${prop}" is locked to protect layout navigation.`);
          return false;
        }
        if (prop.toLowerCase() === 'display' && val.toLowerCase().includes('none')) {
          warnings.push('display: none is blocked so workspace controls stay accessible.');
          return false;
        }
        if (BLOCKED_CSS_VALUE_RE.test(val)) {
          warnings.push(`Blocked unsafe value in "${prop}".`);
          return false;
        }
        return /^[a-zA-Z-]+$/.test(prop) && !/[<>]/.test(val);
      });

    if (safeDecls.length > 0) {
      outputBlocks.push(`${safeSelectors.join(', ')} {\n  ${safeDecls.join(';\n  ')};\n}`);
    }
  }

  return {
    scopedCss: outputBlocks.join('\n\n'),
    warnings: Array.from(new Set(warnings)),
    ruleCount: outputBlocks.length,
  };
}

export function validateCustomizationInput(raw: unknown):
  | {
      ok: true;
      config: NotebookCustomization;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
    } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Layout skin must be a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;

  const layoutModes: CanvasLayoutMode[] = ['stream', 'sheet', 'folio'];
  const chromes: SurfaceChromeStyle[] = ['borderless', 'hairline', 'classic'];
  const sidebars: SidebarPosition[] = ['left', 'right'];
  const docks: ToolbarDockPosition[] = ['bottom', 'top', 'minimal'];
  const typos: NotebookTypography[] = ['editorial', 'sans', 'typewriter'];
  const headings: HeadingFontStyle[] = ['editorial', 'engraved', 'sans', 'typewriter'];
  const widths: MeasureWidth[] = ['narrow', 'balanced', 'wide'];
  const patterns: SurfacePattern[] = ['none', 'dots', 'grain', 'ruled', 'grid', 'crosshatch'];
  const glows: CanvasGlowStyle[] = ['none', 'warm-lamp', 'cool-dusk', 'sage-mist', 'rose-quartz'];
  const elevations: PaperElevationStyle[] = ['flat', 'soft', 'lifted'];
  const corners: CornerStyle[] = ['sharp', 'soft', 'pill'];

  const rawColors =
    obj.customColors && typeof obj.customColors === 'object' && !Array.isArray(obj.customColors)
      ? (obj.customColors as Record<string, unknown>)
      : {};

  const rawCss = typeof obj.customCss === 'string' ? obj.customCss.slice(0, 12_000) : '';
  const { warnings } = sanitizeAndScopeCss(rawCss);

  const fontSizeRaw = typeof obj.fontSizePx === 'number' && Number.isFinite(obj.fontSizePx)
    ? Math.min(20, Math.max(14, Math.round(obj.fontSizePx)))
    : DEFAULT_CUSTOMIZATION.fontSizePx;

  const lineHeightRaw = typeof obj.lineHeight === 'number' && Number.isFinite(obj.lineHeight)
    ? Math.round(Math.min(2.05, Math.max(1.45, obj.lineHeight)) * 100) / 100
    : DEFAULT_CUSTOMIZATION.lineHeight;

  const surfaceHex = isHexColor(rawColors.surfaceHex)
    ? rawColors.surfaceHex.trim()
    : DEFAULT_CUSTOMIZATION.customColors.surfaceHex;

  const config: NotebookCustomization = {
    skinName:
      typeof obj.skinName === 'string' && obj.skinName.trim()
        ? obj.skinName.trim().slice(0, 48)
        : 'Imported Indie Skin',
    author:
      typeof obj.author === 'string' && obj.author.trim()
        ? obj.author.trim().slice(0, 40)
        : undefined,
    layoutMode: layoutModes.includes(obj.layoutMode as CanvasLayoutMode)
      ? (obj.layoutMode as CanvasLayoutMode)
      : DEFAULT_CUSTOMIZATION.layoutMode,
    surfaceChrome: chromes.includes(obj.surfaceChrome as SurfaceChromeStyle)
      ? (obj.surfaceChrome as SurfaceChromeStyle)
      : DEFAULT_CUSTOMIZATION.surfaceChrome,
    sidebarPosition: sidebars.includes(obj.sidebarPosition as SidebarPosition)
      ? (obj.sidebarPosition as SidebarPosition)
      : DEFAULT_CUSTOMIZATION.sidebarPosition,
    toolbarDock: docks.includes(obj.toolbarDock as ToolbarDockPosition)
      ? (obj.toolbarDock as ToolbarDockPosition)
      : DEFAULT_CUSTOMIZATION.toolbarDock,
    typography: typos.includes(obj.typography as NotebookTypography)
      ? (obj.typography as NotebookTypography)
      : DEFAULT_CUSTOMIZATION.typography,
    headingFont: headings.includes(obj.headingFont as HeadingFontStyle)
      ? (obj.headingFont as HeadingFontStyle)
      : DEFAULT_CUSTOMIZATION.headingFont,
    fontSizePx: fontSizeRaw,
    lineHeight: lineHeightRaw,
    paragraphIndent: Boolean(obj.paragraphIndent),
    dropCaps: Boolean(obj.dropCaps),
    measureWidth: widths.includes(obj.measureWidth as MeasureWidth)
      ? (obj.measureWidth as MeasureWidth)
      : DEFAULT_CUSTOMIZATION.measureWidth,
    surfacePattern: patterns.includes(obj.surfacePattern as SurfacePattern)
      ? (obj.surfacePattern as SurfacePattern)
      : DEFAULT_CUSTOMIZATION.surfacePattern,
    backgroundGlow: glows.includes(obj.backgroundGlow as CanvasGlowStyle)
      ? (obj.backgroundGlow as CanvasGlowStyle)
      : DEFAULT_CUSTOMIZATION.backgroundGlow,
    paperElevation: elevations.includes(obj.paperElevation as PaperElevationStyle)
      ? (obj.paperElevation as PaperElevationStyle)
      : DEFAULT_CUSTOMIZATION.paperElevation,
    cornerStyle: corners.includes(obj.cornerStyle as CornerStyle)
      ? (obj.cornerStyle as CornerStyle)
      : DEFAULT_CUSTOMIZATION.cornerStyle,
    customColors: {
      enabled: Boolean(rawColors.enabled),
      canvasHex: isHexColor(rawColors.canvasHex)
        ? rawColors.canvasHex.trim()
        : DEFAULT_CUSTOMIZATION.customColors.canvasHex,
      surfaceHex,
      paperHex: isHexColor(rawColors.paperHex) ? rawColors.paperHex.trim() : surfaceHex,
      textHex: isHexColor(rawColors.textHex)
        ? rawColors.textHex.trim()
        : DEFAULT_CUSTOMIZATION.customColors.textHex,
      mutedHex: isHexColor(rawColors.mutedHex)
        ? rawColors.mutedHex.trim()
        : DEFAULT_CUSTOMIZATION.customColors.mutedHex,
      accentHex: isHexColor(rawColors.accentHex)
        ? rawColors.accentHex.trim()
        : DEFAULT_CUSTOMIZATION.customColors.accentHex,
    },
    customCss: rawCss,
  };

  return { ok: true, config, warnings };
}

export function exportSkinCode(config: NotebookCustomization): string {
  return JSON.stringify(
    {
      schema: 'october-indie-skin-v2',
      ...config,
    },
    null,
    2
  );
}

export function importSkinCode(jsonStr: string): ReturnType<typeof validateCustomizationInput> {
  const trimmed = jsonStr.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a JSON skin code first.' };
  }
  if (trimmed.length > 24_000) {
    return { ok: false, error: 'Skin JSON code exceeds the 24 KB safety limit.' };
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return validateCustomizationInput(parsed);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Check brackets and quotes.' };
  }
}

export function loadNotebookCustomization(): NotebookCustomization {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOMIZATION;
    const parsed: unknown = JSON.parse(raw);
    const result = validateCustomizationInput(parsed);
    return result.ok ? result.config : DEFAULT_CUSTOMIZATION;
  } catch {
    return DEFAULT_CUSTOMIZATION;
  }
}

export function saveNotebookCustomization(config: NotebookCustomization): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota failures cleanly
  }
}

export interface SavedLocalSkin {
  id: string;
  savedAt: number;
  config: NotebookCustomization;
}

export function loadSavedCustomSkins(): SavedLocalSkin[] {
  try {
    const raw = localStorage.getItem(SAVED_VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const results: SavedLocalSkin[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      const valid = validateCustomizationInput(rec.config);
      if (valid.ok) {
        results.push({
          id: typeof rec.id === 'string' ? rec.id : `saved-${Date.now()}`,
          savedAt: typeof rec.savedAt === 'number' ? rec.savedAt : Date.now(),
          config: valid.config,
        });
      }
    }
    return results.slice(0, 24);
  } catch {
    return [];
  }
}

export function saveCustomSkinToVault(config: NotebookCustomization): SavedLocalSkin[] {
  const current = loadSavedCustomSkins();
  const nextItem: SavedLocalSkin = {
    id: `saved-${Date.now()}`,
    savedAt: Date.now(),
    config,
  };
  const filtered = current.filter(
    (s) => s.config.skinName.toLowerCase() !== config.skinName.toLowerCase()
  );
  const next = [nextItem, ...filtered].slice(0, 24);
  try {
    localStorage.setItem(SAVED_VAULT_KEY, JSON.stringify(next));
  } catch {
    // ignore quota error
  }
  return next;
}

export function deleteCustomSkinFromVault(id: string): SavedLocalSkin[] {
  const next = loadSavedCustomSkins().filter((s) => s.id !== id);
  try {
    localStorage.setItem(SAVED_VAULT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeMediaUrl(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/')) {
    return trimmed.slice(0, 500);
  }
  if (SAFE_IMAGE_DATA_URL_RE.test(trimmed)) {
    return trimmed.slice(0, 220_000);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 2000);
    }
  } catch {
    return '';
  }
  return '';
}

export const SEED_PUBLISHED_SKINS: PublishedOctoberSkin[] = [
  {
    id: 'skin-showcase-2am-zine',
    authorId: 'community-zine-circle',
    authorName: 'Mina Takahashi',
    authorHandle: 'minazine',
    title: '2AM Zine Desk',
    description:
      'Typewriter measure, warm amber desk lamp glow, dot-grid surface, and crisp editorial blockquotes built for late-night zine drafts.',
    tags: ['Typewriter', 'Dots', 'Late Night'],
    likes: 42,
    clones: 19,
    customization: INDIE_STARTER_SKINS[1],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 96,
    updatedAt: Date.now() - 1000 * 60 * 60 * 96,
  },
  {
    id: 'skin-showcase-daylight-press',
    authorId: 'community-indie-press',
    authorName: 'Julian Mercer',
    authorHandle: 'letterpress_j',
    title: 'Daylight Linen Letterpress',
    description:
      'Sunlit cream linen paper with cinnabar ink drop-caps, book paragraph indents, grain texture, and top-docked chapter tools.',
    tags: ['Light Mode', 'Drop Caps', 'Novel'],
    likes: 64,
    clones: 31,
    customization: INDIE_STARTER_SKINS[2],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 80,
    updatedAt: Date.now() - 1000 * 60 * 60 * 80,
  },
  {
    id: 'skin-showcase-kyoto-matcha',
    authorId: 'community-kyoto-desk',
    authorName: 'Haruto Sato',
    authorHandle: 'haruto_ink',
    title: 'Kyoto Matcha Study',
    description:
      'Deep tea-leaf dark canvas with an architectural graph grid, misty sage glow, and uppercase typewriter section headings.',
    tags: ['Dark Mode', 'Grid', 'Calm'],
    likes: 57,
    clones: 27,
    customization: INDIE_STARTER_SKINS[4],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 64,
    updatedAt: Date.now() - 1000 * 60 * 60 * 64,
  },
  {
    id: 'skin-showcase-velvet-library',
    authorId: 'community-velvet-press',
    authorName: 'Clara Vane',
    authorHandle: 'claravane',
    title: 'Velvet Midnight Library',
    description:
      'Engraved serif chapter titles over a lifted folio sheet, rose-quartz candlelight, classic book indents, and plush plum ink.',
    tags: ['Gothic', 'Drop Caps', 'Folio'],
    likes: 83,
    clones: 44,
    customization: INDIE_STARTER_SKINS[5],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 48,
    updatedAt: Date.now() - 1000 * 60 * 60 * 48,
  },
  {
    id: 'skin-showcase-swiss-grid',
    authorId: 'community-swiss-type',
    authorName: 'Lukas Meyer',
    authorHandle: 'lukas_grid',
    title: 'Swiss Editorial Grid',
    description:
      'Crisp gallery-white paper, architectural graph grid, sharp corners, and cobalt typographic hierarchy for essays and non-fiction.',
    tags: ['Light Mode', 'Grid', 'Minimal'],
    likes: 51,
    clones: 23,
    customization: INDIE_STARTER_SKINS[6],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 32,
    updatedAt: Date.now() - 1000 * 60 * 60 * 32,
  },
  {
    id: 'skin-showcase-riso-press',
    authorId: 'community-riso-club',
    authorName: 'Nadia Okafor',
    authorHandle: 'nadia_riso',
    title: 'Riso Studio Press',
    description:
      'Warm newsprint cream, risograph vermilion accent, crosshatch studio paper, right-side navigation rail, and dashed editorial quotes.',
    tags: ['Riso', 'Light Mode', 'Right Rail'],
    likes: 72,
    clones: 38,
    customization: INDIE_STARTER_SKINS[7],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 18,
    updatedAt: Date.now() - 1000 * 60 * 60 * 18,
  },
  {
    id: 'skin-showcase-monochrome-stream',
    authorId: 'community-ellipsus-mood',
    authorName: 'Sora Lindqvist',
    authorHandle: 'soradrafts',
    title: 'Minimal Monochrome Stream',
    description:
      'Right-handed sidebar, wide uninterrupted measure, quiet ruled lines, and wavy dotted hyperlinks for pure distraction-free drafting.',
    tags: ['Right Rail', 'Wide', 'Minimal'],
    likes: 34,
    clones: 16,
    customization: INDIE_STARTER_SKINS[3],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 10,
    updatedAt: Date.now() - 1000 * 60 * 60 * 10,
  },
];
