import {
  IslandAtmosphere,
  IslandBiome,
  IslandPlacedItem,
  IslandPropKind,
  IslandTemplateId,
  OctoberIslandData,
} from '../types';

export const ISLAND_GRID_SIZE = 49; // 49 x 49 = 2401 vertices
export const ISLAND_WORLD_SIZE = 44; // -22m to +22m
export const ISLAND_HALF_SIZE = ISLAND_WORLD_SIZE / 2;
export const ISLAND_WATER_LEVEL = 0.0;
export const ISLAND_MIN_HEIGHT = -3.2;
export const ISLAND_MAX_HEIGHT = 7.2;
export const ISLAND_MAX_ITEMS = 120;

export const BIOME_CODE: Record<IslandBiome, number> = {
  auto: 0,
  sand: 1,
  meadow: 2,
  'autumn-leaves': 3,
  moss: 4,
  cobble: 5,
};

export interface IslandPropDefinition {
  kind: IslandPropKind;
  label: string;
  shortLabel: string;
  category: 'buildings' | 'literary' | 'nature';
  description: string;
  defaultLabel: string;
  defaultInscription: string;
  canLinkBook: boolean;
  allowInWater?: boolean;
  footprintRadius: number;
}

export const ISLAND_PROP_CATALOG: IslandPropDefinition[] = [
  {
    kind: 'grand-library',
    label: 'The Grand Library',
    shortLabel: 'Library',
    category: 'buildings',
    description: 'Timber-and-stone reading hall with arched windows. Click in Explore mode to browse October’s books.',
    defaultLabel: 'The October Grand Library',
    defaultInscription: 'A warm harbour hall where published chapters, chapbooks, and zines wait by the lamp.',
    canLinkBook: true,
    footprintRadius: 2.6,
  },
  {
    kind: 'writers-cottage',
    label: 'Writer’s Cottage',
    shortLabel: 'Cottage',
    category: 'buildings',
    description: 'Pitched-roof writing cabin with stone chimney and glowing study window. Link a manuscript to this desk.',
    defaultLabel: 'Autumn Desk Cottage',
    defaultInscription: 'Tea steaming on the sill, fountain pen ink still wet.',
    canLinkBook: true,
    footprintRadius: 1.8,
  },
  {
    kind: 'lighthouse',
    label: 'Harbour Lighthouse',
    shortLabel: 'Lighthouse',
    category: 'buildings',
    description: 'Striped coastal signal tower with a rotating amber beacon watching over the cove.',
    defaultLabel: 'Salt & Signal Lighthouse',
    defaultInscription: 'Keeping watch over fogbound drafts and late-night revisions.',
    canLinkBook: true,
    footprintRadius: 1.5,
  },
  {
    kind: 'bookshop-pavilion',
    label: 'Tea & Bookshop',
    shortLabel: 'Bookshop',
    category: 'buildings',
    description: 'Open-air timber kiosk with cloth awning, stacked folios, and brass hanging lanterns.',
    defaultLabel: 'Harbour Tea & Chapbooks',
    defaultInscription: 'Small-press zines, letterpress broadsides, and spiced chai.',
    canLinkBook: true,
    footprintRadius: 1.7,
  },
  {
    kind: 'story-signpost',
    label: 'Story Signpost',
    shortLabel: 'Signpost',
    category: 'literary',
    description: 'Carved wooden waypoint where you can leave a line of prose, a quote, or a link to a story.',
    defaultLabel: 'Harbour Trail Marker',
    defaultInscription: '“Every island begins as a quiet blank page.”',
    canLinkBook: true,
    footprintRadius: 0.7,
  },
  {
    kind: 'reading-bench',
    label: 'Lantern Bench',
    shortLabel: 'Bench',
    category: 'literary',
    description: 'Stone garden bench beside a wrought-iron lamp post and a stack of clothbound notebooks.',
    defaultLabel: 'Quiet Reading Bench',
    defaultInscription: 'Sit awhile and listen to the tide turn.',
    canLinkBook: true,
    footprintRadius: 1.0,
  },
  {
    kind: 'harbour-pier',
    label: 'Pier & Rowboat',
    shortLabel: 'Pier',
    category: 'buildings',
    description: 'Weathered timber jetty with a moored wooden rowboat that gently bobs on the waves.',
    defaultLabel: 'Cedar Landing Pier',
    defaultInscription: 'Boats depart at dawn for neighboring writers’ islands.',
    canLinkBook: false,
    allowInWater: true,
    footprintRadius: 1.9,
  },
  {
    kind: 'maple-tree',
    label: 'Autumn Maple',
    shortLabel: 'Maple',
    category: 'nature',
    description: 'Sculpted russet and amber maple tree that sways softly in the harbour breeze.',
    defaultLabel: 'Amber Maple',
    defaultInscription: 'Pressed leaves tucked between pages of Chapter Two.',
    canLinkBook: false,
    footprintRadius: 1.1,
  },
  {
    kind: 'pine-tree',
    label: 'Coastal Pine',
    shortLabel: 'Pine',
    category: 'nature',
    description: 'Tall layered northern evergreen suited for cliffs, ridges, and misty headlands.',
    defaultLabel: 'Sea-Wind Pine',
    defaultInscription: 'Scent of resin and cold sea spray.',
    canLinkBook: false,
    footprintRadius: 1.0,
  },
  {
    kind: 'stone-cairn',
    label: 'Mossy Cairn',
    shortLabel: 'Cairn',
    category: 'nature',
    description: 'Cluster of weathered granite boulders and stacked trail stones.',
    defaultLabel: 'Granite Cairn',
    defaultInscription: 'Stacked stones marking a favorite overlook.',
    canLinkBook: false,
    footprintRadius: 0.95,
  },
];

export const ISLAND_PROP_MAP: Record<IslandPropKind, IslandPropDefinition> =
  ISLAND_PROP_CATALOG.reduce((acc, item) => {
    acc[item.kind] = item;
    return acc;
  }, {} as Record<IslandPropKind, IslandPropDefinition>);

export function clampHeight(h: number): number {
  if (!Number.isFinite(h)) return 0;
  return Math.max(ISLAND_MIN_HEIGHT, Math.min(ISLAND_MAX_HEIGHT, h));
}

export function encodeHeights(heights: Float32Array | number[]): number[] {
  const out = new Array<number>(heights.length);
  for (let i = 0; i < heights.length; i += 1) {
    const q = Math.round(clampHeight(heights[i]) * 100);
    out[i] = q === 0 ? 0 : q;
  }
  return out;
}

export function decodeHeights(heightsQ: number[], gridSize = ISLAND_GRID_SIZE): Float32Array {
  const expected = gridSize * gridSize;
  const out = new Float32Array(expected);
  const len = Math.min(expected, heightsQ.length);
  for (let i = 0; i < len; i += 1) {
    out[i] = clampHeight((Number(heightsQ[i]) || 0) / 100);
  }
  return out;
}

/** Deterministic 2D smooth value noise for natural island coastlines & ridges */
function hash2d(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise2d(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2d(ix, iz, seed);
  const b = hash2d(ix + 1, iz, seed);
  const c = hash2d(ix, iz + 1, seed);
  const d = hash2d(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2d(x: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    value += smoothNoise2d(x * freq, z * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return value / norm;
}

export function gridIndexToWorld(
  gx: number,
  gz: number,
  gridSize = ISLAND_GRID_SIZE
): { x: number; z: number } {
  const step = ISLAND_WORLD_SIZE / (gridSize - 1);
  return {
    x: -ISLAND_HALF_SIZE + gx * step,
    z: -ISLAND_HALF_SIZE + gz * step,
  };
}

export function worldToGridCoords(
  worldX: number,
  worldZ: number,
  gridSize = ISLAND_GRID_SIZE
): { gx: number; gz: number } {
  const u = (worldX + ISLAND_HALF_SIZE) / ISLAND_WORLD_SIZE;
  const v = (worldZ + ISLAND_HALF_SIZE) / ISLAND_WORLD_SIZE;
  return {
    gx: Math.max(0, Math.min(gridSize - 1, u * (gridSize - 1))),
    gz: Math.max(0, Math.min(gridSize - 1, v * (gridSize - 1))),
  };
}

/**
 * Exact bilinear height interpolation so every building, tree, and bench
 * sits flush on sloped terrain (`groundHeightAt(x, z)`).
 */
export function sampleGroundHeight(
  heights: Float32Array | number[],
  gridSize: number,
  worldX: number,
  worldZ: number
): number {
  const { gx, gz } = worldToGridCoords(worldX, worldZ, gridSize);
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const x1 = Math.min(gridSize - 1, x0 + 1);
  const z1 = Math.min(gridSize - 1, z0 + 1);
  const tx = gx - x0;
  const tz = gz - z0;

  const h00 = heights[z0 * gridSize + x0] ?? 0;
  const h10 = heights[z0 * gridSize + x1] ?? 0;
  const h01 = heights[z1 * gridSize + x0] ?? 0;
  const h11 = heights[z1 * gridSize + x1] ?? 0;

  const hx0 = h00 + (h10 - h00) * tx;
  const hx1 = h01 + (h11 - h01) * tx;
  return hx0 + (hx1 - hx0) * tz;
}

export function estimateTerrainSlope(
  heights: Float32Array | number[],
  gridSize: number,
  gx: number,
  gz: number
): number {
  const step = ISLAND_WORLD_SIZE / (gridSize - 1);
  const xm = Math.max(0, gx - 1);
  const xp = Math.min(gridSize - 1, gx + 1);
  const zm = Math.max(0, gz - 1);
  const zp = Math.min(gridSize - 1, gz + 1);

  const dhx = ((heights[gz * gridSize + xp] ?? 0) - (heights[gz * gridSize + xm] ?? 0)) / (2 * step);
  const dhz = ((heights[zp * gridSize + gx] ?? 0) - (heights[zm * gridSize + gx] ?? 0)) / (2 * step);
  return Math.hypot(dhx, dhz);
}

export interface RGBTriple {
  r: number;
  g: number;
  b: number;
}

function lerpColor(a: RGBTriple, b: RGBTriple, t: number): RGBTriple {
  const c = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * c,
    g: a.g + (b.g - a.g) * c,
    b: a.b + (b.b - a.b) * c,
  };
}

const C_DEEP_BED: RGBTriple = { r: 0.11, g: 0.19, b: 0.23 };
const C_SHALLOW_SHOAL: RGBTriple = { r: 0.42, g: 0.46, b: 0.39 };
const C_WARM_SAND: RGBTriple = { r: 0.80, g: 0.72, b: 0.56 };
const C_AUTUMN_MEADOW: RGBTriple = { r: 0.44, g: 0.52, b: 0.31 };
const C_RUSSET_LEAVES: RGBTriple = { r: 0.69, g: 0.36, b: 0.19 };
const C_DEEP_MOSS: RGBTriple = { r: 0.25, g: 0.37, b: 0.24 };
const C_CLIFF_SLATE: RGBTriple = { r: 0.42, g: 0.39, b: 0.36 };
const C_COBBLE_PLAZA: RGBTriple = { r: 0.64, g: 0.59, b: 0.52 };
const C_HIGHLAND_OCHRE: RGBTriple = { r: 0.62, g: 0.49, b: 0.29 };

/**
 * Computes stylized October autumnal vertex colors from elevation, slope, and user-painted biome.
 */
export function computeVertexColor(height: number, slope: number, paintCode: number): RGBTriple {
  if (height < -0.55) {
    return lerpColor(C_DEEP_BED, C_SHALLOW_SHOAL, (height + 2.6) / 2.05);
  }
  if (height < 0.08) {
    return lerpColor(C_SHALLOW_SHOAL, C_WARM_SAND, (height + 0.55) / 0.63);
  }

  // Painted biome overrides above shoreline (blended with steep rock slopes)
  let base: RGBTriple;
  if (paintCode === BIOME_CODE.sand) {
    base = C_WARM_SAND;
  } else if (paintCode === BIOME_CODE.meadow) {
    base = C_AUTUMN_MEADOW;
  } else if (paintCode === BIOME_CODE['autumn-leaves']) {
    base = C_RUSSET_LEAVES;
  } else if (paintCode === BIOME_CODE.moss) {
    base = C_DEEP_MOSS;
  } else if (paintCode === BIOME_CODE.cobble) {
    base = C_COBBLE_PLAZA;
  } else {
    // Natural elevation-driven October palette
    if (height < 0.48) {
      base = lerpColor(C_WARM_SAND, C_AUTUMN_MEADOW, (height - 0.08) / 0.4);
    } else if (height < 2.2) {
      base = lerpColor(C_AUTUMN_MEADOW, C_HIGHLAND_OCHRE, (height - 0.48) / 1.72);
    } else if (height < 4.2) {
      base = lerpColor(C_HIGHLAND_OCHRE, C_RUSSET_LEAVES, (height - 2.2) / 2.0);
    } else {
      base = lerpColor(C_RUSSET_LEAVES, C_CLIFF_SLATE, (height - 4.2) / 2.2);
    }
  }

  // Steep slopes always reveal sculpted stone cliff faces
  if (slope > 0.52 && paintCode !== BIOME_CODE.cobble) {
    const rockFactor = Math.min(1, (slope - 0.52) / 0.65);
    return lerpColor(base, C_CLIFF_SLATE, rockFactor * 0.85);
  }
  return base;
}

export type TerrainBrushMode = 'raise' | 'lower' | 'smooth' | 'flatten' | 'paint';

export interface TerrainBrushParams {
  mode: TerrainBrushMode;
  worldX: number;
  worldZ: number;
  radius: number; // world meters (1.5 - 8.0)
  strength: number; // 0.05 - 0.8
  paintBiome?: IslandBiome;
  flattenTargetHeight?: number;
}

/**
 * Pure, immutable terrain brush operation returning updated height & paint arrays.
 */
export function applyTerrainBrush(
  heights: Float32Array,
  paintBiomes: Uint8Array,
  gridSize: number,
  params: TerrainBrushParams
): { heights: Float32Array; paintBiomes: Uint8Array; modified: boolean } {
  const nextHeights = new Float32Array(heights);
  const nextBiomes = new Uint8Array(paintBiomes);
  const r = Math.max(1.0, Math.min(9.0, params.radius));
  const rSq = r * r;
  const strength = Math.max(0.02, Math.min(1.0, params.strength));
  const targetH =
    params.flattenTargetHeight ?? sampleGroundHeight(heights, gridSize, params.worldX, params.worldZ);
  const biomeCode = params.paintBiome ? BIOME_CODE[params.paintBiome] : 0;

  let modified = false;

  for (let gz = 0; gz < gridSize; gz += 1) {
    for (let gx = 0; gx < gridSize; gx += 1) {
      // Keep outer perimeter submerged so the island always sits cleanly inside open ocean
      if (gx === 0 || gz === 0 || gx === gridSize - 1 || gz === gridSize - 1) {
        continue;
      }
      const { x, z } = gridIndexToWorld(gx, gz, gridSize);
      const dx = x - params.worldX;
      const dz = z - params.worldZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > rSq) continue;

      const distNorm = Math.sqrt(dSq) / r;
      // Smooth cosine falloff for organic Gemini-Island-like sculpting
      const falloff = 0.5 * (1 + Math.cos(Math.PI * distNorm));
      const idx = gz * gridSize + gx;

      if (params.mode === 'paint') {
        if (distNorm < 0.82 && nextBiomes[idx] !== biomeCode) {
          nextBiomes[idx] = biomeCode;
          modified = true;
        }
        continue;
      }

      const current = heights[idx];
      let next = current;

      if (params.mode === 'raise') {
        next = clampHeight(current + falloff * strength * 0.55);
      } else if (params.mode === 'lower') {
        next = clampHeight(current - falloff * strength * 0.55);
      } else if (params.mode === 'flatten') {
        next = clampHeight(current + (targetH - current) * falloff * Math.min(1, strength * 0.9));
      } else if (params.mode === 'smooth') {
        let sum = current;
        let count = 1;
        const neighbors = [
          [gx - 1, gz],
          [gx + 1, gz],
          [gx, gz - 1],
          [gx, gz + 1],
        ];
        for (const [nx, nz] of neighbors) {
          if (nx >= 0 && nx < gridSize && nz >= 0 && nz < gridSize) {
            sum += heights[nz * gridSize + nx];
            count += 1;
          }
        }
        const avg = sum / count;
        next = clampHeight(current + (avg - current) * falloff * Math.min(1, strength * 1.1));
      }

      if (Math.abs(next - current) > 1e-4) {
        nextHeights[idx] = next;
        modified = true;
      }
    }
  }

  return { heights: nextHeights, paintBiomes: nextBiomes, modified };
}

function buildHeightsForTemplate(templateId: IslandTemplateId): {
  heights: Float32Array;
  paintBiomes: Uint8Array;
} {
  const n = ISLAND_GRID_SIZE;
  const heights = new Float32Array(n * n);
  const paintBiomes = new Uint8Array(n * n);

  const seed =
    templateId === 'october-harbour'
      ? 1031
      : templateId === 'fogbound-lighthouse'
      ? 2047
      : templateId === 'kyoto-autumn-garden'
      ? 3109
      : 4219;

  for (let gz = 0; gz < n; gz += 1) {
    for (let gx = 0; gx < n; gx += 1) {
      const { x, z } = gridIndexToWorld(gx, gz, n);
      const dist = Math.hypot(x, z);
      const normDist = dist / (ISLAND_HALF_SIZE * 0.88);
      const idx = gz * n + gx;

      if (gx === 0 || gz === 0 || gx === n - 1 || gz === n - 1) {
        heights[idx] = -2.4;
        continue;
      }

      const noise = fbm2d((x + 25) * 0.12, (z + 25) * 0.12, seed, 4);
      const detail = fbm2d((x + 60) * 0.28, (z + 60) * 0.28, seed + 17, 2) - 0.5;

      let h = -2.2;

      if (templateId === 'october-harbour') {
        // Crescent autumn harbour island with elevated Library plateau & Lighthouse headland
        const baseRadius = 15.8 + (noise - 0.5) * 4.5;
        const radial = Math.max(0, 1 - dist / baseRadius);
        h = -2.1 + Math.pow(radial, 1.25) * 4.4 + detail * 0.45;

        // Carve a warm south-east harbour cove for the pier & rowboat
        const coveDist = Math.hypot(x - 7.8, z - 8.2);
        if (coveDist < 7.2) {
          const carve = Math.cos((coveDist / 7.2) * (Math.PI / 2));
          h -= carve * carve * 3.1;
        }

        // Gentle level terrace near center-north (-1.5, -2.5) for The Grand Library
        const libDist = Math.hypot(x + 1.2, z + 2.4);
        if (libDist < 5.6) {
          const blend = Math.max(0, 1 - libDist / 5.6);
          const smooth = blend * blend * (3 - 2 * blend);
          h = h + (2.15 - h) * smooth * 0.82;
          if (libDist < 3.4) {
            paintBiomes[idx] = BIOME_CODE.cobble;
          }
        }

        // Scenic western headland promontory for the Lighthouse
        const headDist = Math.hypot(x + 10.2, z - 4.2);
        if (headDist < 4.8) {
          const lift = Math.cos((headDist / 4.8) * (Math.PI / 2));
          h += lift * lift * 1.9;
        }

        // Autumn maple hill on the northeast ridge
        const ridgeDist = Math.hypot(x - 6.8, z + 6.4);
        if (ridgeDist < 6.4) {
          const lift = Math.cos((ridgeDist / 6.4) * (Math.PI / 2));
          h += lift * lift * 1.85;
          if (ridgeDist < 4.5 && h > 1.2) {
            paintBiomes[idx] = BIOME_CODE['autumn-leaves'];
          }
        }
      } else if (templateId === 'fogbound-lighthouse') {
        // Dramatic twin-ridge northern archipelago island
        const peak1 = Math.max(0, 1 - Math.hypot(x + 5.5, z + 3.5) / 11.5);
        const peak2 = Math.max(0, 1 - Math.hypot(x - 6.5, z - 2.5) / 10.5);
        const bridge = Math.max(0, 1 - Math.hypot(x, z) / 8.5) * 0.55;
        const shape = Math.max(peak1, peak2, bridge);
        h = -2.2 + Math.pow(shape, 1.35) * 6.2 + (noise - 0.5) * 1.6;
        if (h > 1.4 && h < 3.2) paintBiomes[idx] = BIOME_CODE.moss;
      } else if (templateId === 'kyoto-autumn-garden') {
        // Serene ringed garden island with a shallow reflecting pond in the center
        const outer = Math.max(0, 1 - normDist * 1.05);
        h = -2.0 + Math.pow(outer, 1.15) * 4.1 + (noise - 0.5) * 1.1;
        const pondDist = Math.hypot(x - 0.5, z - 1.5);
        if (pondDist < 5.2) {
          const dip = Math.cos((pondDist / 5.2) * (Math.PI / 2));
          h -= dip * dip * 2.55;
        }
        if (h > 0.65 && noise > 0.52) {
          paintBiomes[idx] = BIOME_CODE['autumn-leaves'];
        }
      } else {
        // Clean blank sandy-meadow atoll ready for freeform sculpting
        const radial = Math.max(0, 1 - dist / 14.5);
        h = -2.1 + Math.pow(radial, 1.15) * 3.1 + (noise - 0.5) * 0.55;
      }

      // Guarantee edge taper into ocean
      if (normDist > 0.85) {
        const edgeFade = Math.min(1, (normDist - 0.85) / 0.25);
        h = h + (-2.3 - h) * edgeFade;
      }

      heights[idx] = clampHeight(h);
    }
  }

  return { heights, paintBiomes };
}

export interface IslandTemplateMeta {
  id: IslandTemplateId;
  title: string;
  description: string;
  atmosphere: IslandAtmosphere;
}

export const ISLAND_TEMPLATES: IslandTemplateMeta[] = [
  {
    id: 'october-harbour',
    title: 'October Harbour',
    description: 'Warm crescent cove with The Grand Library, a headland lighthouse, cozy cottages, and maple groves.',
    atmosphere: 'golden-hour',
  },
  {
    id: 'fogbound-lighthouse',
    title: 'Fogbound Signal Isle',
    description: 'Twin sea-cliff ridges inspired by The Salt & Signal Keeper, shrouded in cool morning mist.',
    atmosphere: 'morning-mist',
  },
  {
    id: 'kyoto-autumn-garden',
    title: 'Maple Pond Sanctuary',
    description: 'Crimson autumn hills circling a quiet reflecting lagoon, tea bookshop, and lantern walks.',
    atmosphere: 'autumn-dusk',
  },
  {
    id: 'blank-atoll',
    title: 'Quiet Blank Atoll',
    description: 'A gentle sandy-meadow isle waiting for your own terrain sculpting, library, and stories.',
    atmosphere: 'golden-hour',
  },
];

export function createIslandFromTemplate(
  templateId: IslandTemplateId,
  owner: { uid: string; name: string; handle?: string },
  overrides?: { id?: string; title?: string; description?: string }
): OctoberIslandData {
  const now = Date.now();
  const { heights, paintBiomes } = buildHeightsForTemplate(templateId);
  const meta = ISLAND_TEMPLATES.find((t) => t.id === templateId) || ISLAND_TEMPLATES[0];

  const rawItems: Omit<IslandPlacedItem, 'id' | 'createdAt'>[] =
    templateId === 'october-harbour'
      ? [
          {
            kind: 'grand-library',
            x: -1.2,
            z: -2.4,
            rotationY: 0.25,
            scale: 1.05,
            label: 'The October Grand Library',
            inscription: 'Step inside to browse published manuscripts, poetry chapbooks, and shared notebooks.',
          },
          {
            kind: 'lighthouse',
            x: -10.2,
            z: 4.1,
            rotationY: 0.6,
            scale: 1.0,
            label: 'Salt & Signal Lighthouse',
            inscription: 'Built on the western promontory to guide fogbound stories home.',
            linkedDocId: 'sample-salt-signal-keeper',
          },
          {
            kind: 'writers-cottage',
            x: 4.8,
            z: -1.2,
            rotationY: -0.75,
            scale: 1.0,
            label: 'Chamomile Study Cottage',
            inscription: 'Warm desk lamp burning past midnight with rain on the windowpane.',
            linkedDocId: 'sample-sunday-tape',
          },
          {
            kind: 'bookshop-pavilion',
            x: 1.6,
            z: 3.1,
            rotationY: 0.35,
            scale: 1.0,
            label: 'Harbour Tea & Zine Kiosk',
            inscription: 'Hand-sewn chapbooks, Kyoto postcards, and warm oolong tea.',
            linkedDocId: 'sample-kyoto-letters',
          },
          {
            kind: 'harbour-pier',
            x: 6.2,
            z: 6.8,
            rotationY: 0.72,
            scale: 1.0,
            label: 'Cedar Landing Pier',
            inscription: 'A wooden rowboat waiting for readers visiting from across October.',
          },
          {
            kind: 'reading-bench',
            x: -3.9,
            z: 1.8,
            rotationY: 0.4,
            scale: 1.0,
            label: 'Overlook Reading Bench',
            inscription: 'Best spot on the island to watch golden hour hit the harbour.',
          },
          {
            kind: 'story-signpost',
            x: 1.2,
            z: 0.2,
            rotationY: 0.2,
            scale: 1.0,
            label: 'Welcome to October Island',
            inscription: 'Sculpt the coast, plant autumn maples, build bookshops, and click the Grand Library to read.',
            linkedDocId: 'sample-welcome-october',
          },
          { kind: 'maple-tree', x: 6.4, z: -5.8, rotationY: 0.2, scale: 1.15 },
          { kind: 'maple-tree', x: 8.6, z: -4.2, rotationY: 1.4, scale: 0.95 },
          { kind: 'maple-tree', x: 4.1, z: -6.8, rotationY: 2.3, scale: 1.05 },
          { kind: 'maple-tree', x: -6.6, z: -4.4, rotationY: 0.9, scale: 1.08 },
          { kind: 'maple-tree', x: -4.8, z: 5.8, rotationY: 1.9, scale: 0.92 },
          { kind: 'pine-tree', x: -8.6, z: -1.8, rotationY: 0.4, scale: 1.12 },
          { kind: 'pine-tree', x: -9.8, z: 0.6, rotationY: 2.1, scale: 0.98 },
          { kind: 'pine-tree', x: 9.8, z: -1.4, rotationY: 1.1, scale: 1.04 },
          { kind: 'stone-cairn', x: -8.0, z: 5.5, rotationY: 0.5, scale: 1.0 },
          { kind: 'stone-cairn', x: 3.1, z: -8.5, rotationY: 1.7, scale: 0.9 },
        ]
      : templateId === 'fogbound-lighthouse'
      ? [
          {
            kind: 'lighthouse',
            x: -5.4,
            z: -3.4,
            rotationY: 0.3,
            scale: 1.1,
            label: 'Archivist’s Signal Tower',
            inscription: 'Radio transcripts recorded before this archipelago was ever charted.',
            linkedDocId: 'sample-salt-signal-keeper',
          },
          {
            kind: 'grand-library',
            x: 6.2,
            z: 2.2,
            rotationY: -0.65,
            scale: 1.0,
            label: 'Cliffside Archive Library',
            inscription: 'Dry stone vaults keeping sea-stained notebooks safe from the tide.',
          },
          {
            kind: 'writers-cottage',
            x: 0.4,
            z: -0.3,
            rotationY: 0.45,
            scale: 0.95,
            label: 'Saddle Ridge Cabin',
            inscription: 'Where the wind hums through cedar shutters.',
          },
          {
            kind: 'harbour-pier',
            x: -1.2,
            z: 7.4,
            rotationY: 1.45,
            scale: 1.0,
            label: 'North Ferry Dock',
            inscription: 'Supply boats call once a fortnight.',
          },
          { kind: 'pine-tree', x: -7.6, z: -1.2, rotationY: 0.6, scale: 1.15 },
          { kind: 'pine-tree', x: -3.2, z: -6.1, rotationY: 1.8, scale: 1.05 },
          { kind: 'pine-tree', x: 8.6, z: 0.2, rotationY: 2.4, scale: 1.1 },
          { kind: 'stone-cairn', x: -3.1, z: 2.1, rotationY: 0.2, scale: 1.15 },
          { kind: 'stone-cairn', x: 3.8, z: 5.1, rotationY: 1.2, scale: 0.95 },
        ]
      : templateId === 'kyoto-autumn-garden'
      ? [
          {
            kind: 'grand-library',
            x: -5.2,
            z: -4.6,
            rotationY: 0.55,
            scale: 1.0,
            label: 'Maple Hill Pavilion Library',
            inscription: 'Quiet sliding screens overlooking the lantern pond.',
          },
          {
            kind: 'bookshop-pavilion',
            x: 5.8,
            z: -2.4,
            rotationY: -0.7,
            scale: 1.0,
            label: 'Rainy Evening Tea House',
            inscription: 'Warm vending-machine coffee and unsent Kyoto letters.',
            linkedDocId: 'sample-kyoto-letters',
          },
          {
            kind: 'reading-bench',
            x: -3.8,
            z: 5.4,
            rotationY: -0.35,
            scale: 1.0,
            label: 'Pondside Lantern Bench',
            inscription: 'Reflections of red maples drifting across dark water.',
          },
          {
            kind: 'story-signpost',
            x: 3.6,
            z: 5.6,
            rotationY: -0.6,
            scale: 1.0,
            label: 'Autumn Walk Note',
            inscription: '“Missed trains sometimes carry you to the right page.”',
          },
          { kind: 'maple-tree', x: -8.2, z: -1.2, rotationY: 0.3, scale: 1.18 },
          { kind: 'maple-tree', x: -7.1, z: 2.8, rotationY: 1.5, scale: 1.05 },
          { kind: 'maple-tree', x: 7.4, z: 2.2, rotationY: 2.1, scale: 1.12 },
          { kind: 'maple-tree', x: 1.2, z: -7.8, rotationY: 0.9, scale: 1.2 },
          { kind: 'maple-tree', x: -2.4, z: -8.1, rotationY: 2.8, scale: 1.0 },
          { kind: 'stone-cairn', x: 0.2, z: 6.8, rotationY: 0.7, scale: 0.95 },
        ]
      : [
          {
            kind: 'story-signpost',
            x: 0,
            z: 0,
            rotationY: 0.2,
            scale: 1.0,
            label: 'New Blank Atoll',
            inscription: 'Use Sculpt, Paint, and Make below to shape your own October world.',
          },
        ];

  const items: IslandPlacedItem[] = rawItems.map((item, idx) => ({
    ...item,
    id: `isl_item_${templateId}_${idx + 1}`,
    createdAt: now + idx,
  }));

  const safeUid = typeof owner?.uid === 'string' && owner.uid.trim() ? owner.uid.trim() : 'local-writer';
  return {
    id: overrides?.id || `island_${templateId}_${safeUid.slice(0, 8)}`,
    ownerId: safeUid,
    ownerName: owner?.name || 'Writer',
    ownerHandle: owner?.handle || 'writer',
    title: overrides?.title || meta.title,
    description: overrides?.description || meta.description,
    atmosphere: meta.atmosphere,
    gridSize: ISLAND_GRID_SIZE,
    heightsQ: encodeHeights(heights),
    paintBiomes: Array.from(paintBiomes),
    items,
    isPublic: false,
    likes: 0,
    remixes: 0,
    templateId,
    createdAt: now,
    updatedAt: now,
  };
}

export function createStarterCommunityIslands(): OctoberIslandData[] {
  const specs: Array<{
    id: string;
    templateId: IslandTemplateId;
    title: string;
    description: string;
    ownerId: string;
    ownerName: string;
    ownerHandle: string;
    likes: number;
    remixes: number;
  }> = [
    {
      id: 'sample-island-harbour',
      templateId: 'october-harbour',
      title: 'October Harbour & Grand Library',
      description: 'An autumn bay overlooking the Grand Library, a striped lighthouse, and a moored rowboat.',
      ownerId: 'october-curators',
      ownerName: 'Clara Sato',
      ownerHandle: 'clarasato',
      likes: 28,
      remixes: 9,
    },
    {
      id: 'sample-island-signal',
      templateId: 'fogbound-lighthouse',
      title: 'Salt & Signal Archipelago',
      description: 'Misty twin sea cliffs built for mystery writers and late-night radio transcripts.',
      ownerId: 'october-curators',
      ownerName: 'Arjun Mehta',
      ownerHandle: 'arjunwrites',
      likes: 19,
      remixes: 6,
    },
    {
      id: 'sample-island-kyoto',
      templateId: 'kyoto-autumn-garden',
      title: 'Kyoto Maple Sanctuary',
      description: 'Dusk-lit crimson maple hills wrapping a quiet reflecting pond and tea bookshop.',
      ownerId: 'october-curators',
      ownerName: 'Mina Hayashi',
      ownerHandle: 'minahayashi',
      likes: 34,
      remixes: 12,
    },
  ];

  return specs.map((s) => {
    const island = createIslandFromTemplate(
      s.templateId,
      { uid: s.ownerId, name: s.ownerName, handle: s.ownerHandle },
      { id: s.id, title: s.title, description: s.description }
    );
    return {
      ...island,
      isPublic: true,
      likes: s.likes,
      remixes: s.remixes,
      isDemoSample: true,
    };
  });
}

export function sanitizeIslandData(raw: Partial<OctoberIslandData>): OctoberIslandData {
  const fallback = createIslandFromTemplate('october-harbour', {
    uid: raw.ownerId || 'local-writer',
    name: raw.ownerName || 'Writer',
    handle: raw.ownerHandle || 'writer',
  });

  const gridSize = ISLAND_GRID_SIZE;
  const expectedLen = gridSize * gridSize;
  const heightsQ =
    Array.isArray(raw.heightsQ) && raw.heightsQ.length === expectedLen
      ? raw.heightsQ.map((v) => Math.round(clampHeight((Number(v) || 0) / 100) * 100))
      : fallback.heightsQ;

  const paintBiomes =
    Array.isArray(raw.paintBiomes) && raw.paintBiomes.length === expectedLen
      ? raw.paintBiomes.map((v) => {
          const n = Math.floor(Number(v) || 0);
          return n >= 0 && n <= 5 ? n : 0;
        })
      : fallback.paintBiomes;

  const validKinds = new Set<string>(ISLAND_PROP_CATALOG.map((p) => p.kind));
  const items: IslandPlacedItem[] = Array.isArray(raw.items)
    ? raw.items
        .filter((it) => it && typeof it === 'object' && validKinds.has(String(it.kind)))
        .slice(0, ISLAND_MAX_ITEMS)
        .map((it, idx) => ({
          id: typeof it.id === 'string' && it.id.trim() ? it.id.slice(0, 80) : `item_${idx}`,
          kind: it.kind as IslandPropKind,
          x: Math.max(-ISLAND_HALF_SIZE + 1, Math.min(ISLAND_HALF_SIZE - 1, Number(it.x) || 0)),
          z: Math.max(-ISLAND_HALF_SIZE + 1, Math.min(ISLAND_HALF_SIZE - 1, Number(it.z) || 0)),
          rotationY: Number.isFinite(Number(it.rotationY)) ? Number(it.rotationY) : 0,
          scale: Math.max(0.55, Math.min(1.65, Number(it.scale) || 1)),
          label: typeof it.label === 'string' ? it.label.slice(0, 90) : undefined,
          inscription: typeof it.inscription === 'string' ? it.inscription.slice(0, 280) : undefined,
          linkedDocId: typeof it.linkedDocId === 'string' ? it.linkedDocId.slice(0, 120) : undefined,
          createdAt: typeof it.createdAt === 'number' ? it.createdAt : Date.now(),
        }))
    : fallback.items;

  const validAtmospheres: IslandAtmosphere[] = [
    'golden-hour',
    'morning-mist',
    'autumn-dusk',
    'starlit-night',
  ];

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.slice(0, 100) : fallback.id,
    ownerId: typeof raw.ownerId === 'string' && raw.ownerId.trim() ? raw.ownerId : fallback.ownerId,
    ownerName: (typeof raw.ownerName === 'string' ? raw.ownerName.trim() : 'Writer').slice(0, 80) || 'Writer',
    ownerHandle: typeof raw.ownerHandle === 'string' ? raw.ownerHandle.slice(0, 40) : 'writer',
    title: (typeof raw.title === 'string' ? raw.title.trim() : fallback.title).slice(0, 80) || 'October Island',
    description: (typeof raw.description === 'string' ? raw.description.trim() : fallback.description).slice(0, 320),
    atmosphere: validAtmospheres.includes(raw.atmosphere as IslandAtmosphere)
      ? (raw.atmosphere as IslandAtmosphere)
      : 'golden-hour',
    gridSize,
    heightsQ,
    paintBiomes,
    items,
    isPublic: Boolean(raw.isPublic),
    likes: Math.max(0, Math.floor(Number(raw.likes) || 0)),
    remixes: Math.max(0, Math.floor(Number(raw.remixes) || 0)),
    templateId: raw.templateId || fallback.templateId,
    isDemoSample: Boolean(raw.isDemoSample),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : fallback.createdAt,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}
