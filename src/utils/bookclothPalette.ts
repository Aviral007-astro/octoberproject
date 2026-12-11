import { BookCoverDesign } from '../types';

export interface BookclothSwatch {
  id: string;
  label: string;
  bgHex: string;
  textHex: string;
  accentHex: string;
  stripHex: string;
  isLight: boolean;
}

/**
 * Curated clothbound literary bookcloth palette (Fitzcarraldo / Penguin Classics / NYRB style).
 * Used as default typographic jackets so no AI-generated illustrations appear unless a user
 * explicitly uploads their own cover image.
 */
export const BOOKCLOTH_PALETTE: BookclothSwatch[] = [
  {
    id: 'cloth-warm-linen',
    label: 'Warm Linen',
    bgHex: '#EAE1D1',
    textHex: '#231914',
    accentHex: '#8C4A2B',
    stripHex: '#F7F1E6',
    isLight: true,
  },
  {
    id: 'cloth-oxblood',
    label: 'Oxblood',
    bgHex: '#6D2B26',
    textHex: '#FAF5EC',
    accentHex: '#D9B07E',
    stripHex: '#EFE6D8',
    isLight: false,
  },
  {
    id: 'cloth-forest-pine',
    label: 'Forest Pine',
    bgHex: '#294235',
    textHex: '#F6F1E7',
    accentHex: '#C9A86A',
    stripHex: '#EFE6D8',
    isLight: false,
  },
  {
    id: 'cloth-burnt-ochre',
    label: 'Burnt Ochre',
    bgHex: '#B3742A',
    textHex: '#FFFBF2',
    accentHex: '#F5E2BC',
    stripHex: '#F7F1E6',
    isLight: false,
  },
  {
    id: 'cloth-ink-slate',
    label: 'Ink Slate',
    bgHex: '#26303C',
    textHex: '#F5F1E9',
    accentHex: '#C8A878',
    stripHex: '#EFE6D8',
    isLight: false,
  },
  {
    id: 'cloth-plum-bark',
    label: 'Plum Bark',
    bgHex: '#4A2B36',
    textHex: '#FAF4EE',
    accentHex: '#D8B392',
    stripHex: '#EFE6D8',
    isLight: false,
  },
];

const LEGACY_AI_ASSET_PATTERNS = [
  /cover_midnight_letters_/i,
  /cover_paper_kingdom_/i,
  /cover_velvet_diary_/i,
  /cover_neon_rain_/i,
  /hero_october_desk_/i,
  /october_desk_hero_/i,
  /october_reading_salon_/i,
  /october_library_alcove_/i,
  /october_story_atelier_/i,
];

/**
 * Detects legacy bundled AI-generated cover/hero filenames so existing localStorage drafts
 * automatically upgrade to pure typographic clothbound jackets.
 */
export function isLegacyAiAssetUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return LEGACY_AI_ASSET_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Deterministic hash-based cloth swatch selector so any book title or ID
 * consistently receives one of the curated bookcloth bindings.
 */
export function pickBookclothForBook(seed?: string | null): BookclothSwatch {
  const input = (seed || 'october').trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = Math.abs(hash) % BOOKCLOTH_PALETTE.length;
  return BOOKCLOTH_PALETTE[index];
}

export function getBookclothById(id?: string | null): BookclothSwatch {
  if (!id) return BOOKCLOTH_PALETTE[0];
  return BOOKCLOTH_PALETTE.find((swatch) => swatch.id === id) || BOOKCLOTH_PALETTE[0];
}

export function buildClothCoverDesign(
  swatch: BookclothSwatch,
  overrides?: Partial<BookCoverDesign>
): BookCoverDesign {
  return {
    layout: 'classic-jacket',
    bgHex: swatch.bgHex,
    textHex: swatch.textHex,
    accentHex: swatch.accentHex,
    stripHex: swatch.stripHex,
    titleFont: 'editorial',
    titleAlign: 'left',
    showTitleOverlay: true,
    artPlacement: 'top',
    photoFilter: 'original',
    tornSplitPercent: 45,
    authorLine: '',
    ...overrides,
  };
}
