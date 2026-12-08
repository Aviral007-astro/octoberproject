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

const STORAGE_KEY = 'october_indie_customization_v1';

export const DEFAULT_CUSTOMIZATION: NotebookCustomization = {
  skinName: 'Ellipsus Seamless',
  author: 'October',
  layoutMode: 'stream',
  surfaceChrome: 'borderless',
  sidebarPosition: 'left',
  toolbarDock: 'bottom',
  typography: 'editorial',
  measureWidth: 'balanced',
  surfacePattern: 'none',
  cornerStyle: 'soft',
  customColors: {
    enabled: false,
    canvasHex: '#1C1C1E',
    surfaceHex: '#141416',
    textHex: '#F2F0EB',
    accentHex: '#D4A359',
  },
  customCss: '',
};

export const INDIE_STARTER_SKINS: NotebookCustomization[] = [
  DEFAULT_CUSTOMIZATION,
  {
    skinName: '2AM Zine Desk',
    author: 'Indie Zine Circle',
    layoutMode: 'sheet',
    surfaceChrome: 'hairline',
    sidebarPosition: 'left',
    toolbarDock: 'bottom',
    typography: 'typewriter',
    measureWidth: 'narrow',
    surfacePattern: 'dots',
    cornerStyle: 'sharp',
    customColors: {
      enabled: true,
      canvasHex: '#181512',
      surfaceHex: '#201B16',
      textHex: '#F3EAD8',
      accentHex: '#E09F3E',
    },
    customCss: `.october-editor blockquote {\n  font-style: normal;\n  border-left: 2px solid var(--ink-warm);\n}\n.october-editor h1 {\n  letter-spacing: -0.03em;\n}`,
  },
  {
    skinName: 'Daylight Linen Letterpress',
    author: 'Indie Press',
    layoutMode: 'folio',
    surfaceChrome: 'borderless',
    sidebarPosition: 'left',
    toolbarDock: 'top',
    typography: 'editorial',
    measureWidth: 'balanced',
    surfacePattern: 'grain',
    cornerStyle: 'soft',
    customColors: {
      enabled: true,
      canvasHex: '#F6F1E7',
      surfaceHex: '#FFFDF8',
      textHex: '#1F1B16',
      accentHex: '#9E3B24',
    },
    customCss: `.october-editor p:first-of-type::first-letter {\n  font-family: 'Fraunces', serif;\n  font-size: 2.4em;\n  float: left;\n  line-height: 0.9;\n  padding-right: 0.14em;\n  color: var(--ink-warm);\n}`,
  },
  {
    skinName: 'Minimal Monochrome Stream',
    author: 'Ellipsus Mood',
    layoutMode: 'stream',
    surfaceChrome: 'borderless',
    sidebarPosition: 'right',
    toolbarDock: 'minimal',
    typography: 'sans',
    measureWidth: 'wide',
    surfacePattern: 'ruled',
    cornerStyle: 'pill',
    customColors: {
      enabled: false,
      canvasHex: '#1C1C1E',
      surfaceHex: '#141416',
      textHex: '#F2F0EB',
      accentHex: '#8FB996',
    },
    customCss: `.october-editor a {\n  text-decoration-style: dotted;\n}`,
  },
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function isHexColor(val: unknown): val is string {
  return typeof val === 'string' && HEX_RE.test(val.trim());
}

export function getReadableContrastHex(hex: string): string {
  if (!HEX_RE.test(hex)) return '#141416';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55 ? '#141416' : '#F8F6F1';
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
} {
  const warnings: string[] = [];
  if (!rawCss || typeof rawCss !== 'string') {
    return { scopedCss: '', warnings };
  }

  let cleaned = rawCss.slice(0, 12_000);
  // Strip comments first so dangerous constructs cannot hide across comment boundaries
  cleaned = cleaned.replace(/\/\*[\s\S]*?\*\//g, '');

  // Strip @-rules cleanly (e.g., @import, @media, @keyframes) to prevent nested escapes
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
        // Only permit safe CSS selector characters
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
  };
}

export function validateCustomizationInput(raw: unknown): {
  ok: true;
  config: NotebookCustomization;
  warnings: string[];
} | {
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
  const widths: MeasureWidth[] = ['narrow', 'balanced', 'wide'];
  const patterns: SurfacePattern[] = ['none', 'dots', 'grain', 'ruled'];
  const corners: CornerStyle[] = ['sharp', 'soft', 'pill'];

  const rawColors =
    obj.customColors && typeof obj.customColors === 'object' && !Array.isArray(obj.customColors)
      ? (obj.customColors as Record<string, unknown>)
      : {};

  const rawCss = typeof obj.customCss === 'string' ? obj.customCss.slice(0, 12_000) : '';
  const { warnings } = sanitizeAndScopeCss(rawCss);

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
    measureWidth: widths.includes(obj.measureWidth as MeasureWidth)
      ? (obj.measureWidth as MeasureWidth)
      : DEFAULT_CUSTOMIZATION.measureWidth,
    surfacePattern: patterns.includes(obj.surfacePattern as SurfacePattern)
      ? (obj.surfacePattern as SurfacePattern)
      : DEFAULT_CUSTOMIZATION.surfacePattern,
    cornerStyle: corners.includes(obj.cornerStyle as CornerStyle)
      ? (obj.cornerStyle as CornerStyle)
      : DEFAULT_CUSTOMIZATION.cornerStyle,
    customColors: {
      enabled: Boolean(rawColors.enabled),
      canvasHex: isHexColor(rawColors.canvasHex)
        ? rawColors.canvasHex.trim()
        : DEFAULT_CUSTOMIZATION.customColors.canvasHex,
      surfaceHex: isHexColor(rawColors.surfaceHex)
        ? rawColors.surfaceHex.trim()
        : DEFAULT_CUSTOMIZATION.customColors.surfaceHex,
      textHex: isHexColor(rawColors.textHex)
        ? rawColors.textHex.trim()
        : DEFAULT_CUSTOMIZATION.customColors.textHex,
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
      schema: 'october-indie-skin-v1',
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

export const SEED_PUBLISHED_SKINS = [
  {
    id: 'skin-showcase-2am-zine',
    authorId: 'community-zine-circle',
    authorName: 'Mina Takahashi',
    authorHandle: 'minazine',
    title: '2AM Zine Desk',
    description:
      'Typewriter measure, warm amber ink, dot-grid surface, and crisp editorial blockquotes built for late-night zine drafts.',
    tags: ['Typewriter', 'Dots', 'Late Night'],
    likes: 42,
    clones: 19,
    customization: INDIE_STARTER_SKINS[1],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 72,
    updatedAt: Date.now() - 1000 * 60 * 60 * 72,
  },
  {
    id: 'skin-showcase-daylight-press',
    authorId: 'community-indie-press',
    authorName: 'Julian Mercer',
    authorHandle: 'letterpress_j',
    title: 'Daylight Linen Letterpress',
    description:
      'Sunlit cream linen paper with cinnabar ink drop-caps, grain texture, and top-docked chapter tools.',
    tags: ['Light Mode', 'Drop Caps', 'Novel'],
    likes: 64,
    clones: 31,
    customization: INDIE_STARTER_SKINS[2],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 48,
    updatedAt: Date.now() - 1000 * 60 * 60 * 48,
  },
  {
    id: 'skin-showcase-monochrome-stream',
    authorId: 'community-ellipsus-mood',
    authorName: 'Sora Lindqvist',
    authorHandle: 'soradrafts',
    title: 'Minimal Monochrome Stream',
    description:
      'Right-handed sidebar, wide uninterrupted measure, quiet ruled lines, and wavy dotted hyperlinks.',
    tags: ['Right Rail', 'Wide', 'Minimal'],
    likes: 28,
    clones: 14,
    customization: INDIE_STARTER_SKINS[3],
    isBuiltinShowcase: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 24,
    updatedAt: Date.now() - 1000 * 60 * 60 * 24,
  },
];
