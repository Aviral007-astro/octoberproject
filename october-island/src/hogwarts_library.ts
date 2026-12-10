import type { VoxelBlueprint } from "./types";
import { normalizeAndGroundBlueprint } from "./voxel_dsl";

/**
 * Handcrafted micro-voxel Hogwarts-inspired Central Library for the heart of October Island.
 *
 * Built at `scaleClass: "large"` (0.285m/voxel) so Gothic masonry, pointed lancet windows,
 * stained-glass rose window mullions, crenellated battlements, flying buttresses, four
 * corner turrets, twin outer towers, and the soaring central Astronomy/Library spire
 * read crisply from both isometric overview and first-person street level.
 *
 * World dimensions: ~13.7m wide (48 vox) × 8.6m deep (30 vox) × 17.4m tall (61 vox).
 * Entrance faces `+Z` (south courtyard toward the central plaza and default camera).
 */
export function buildHogwartsLibraryBlueprint(): VoxelBlueprint {
  return normalizeAndGroundBlueprint({
    name: "Grand October Library",
    description:
      "Hogwarts-inspired Gothic castle library at the heart of October Island, crowned with dark slate spires, stained glass, and floating candles.",
    category: "building",
    scaleClass: "large",
    palette: {
      stone: "#a69a86",
      stoneLight: "#cdc3ae",
      stoneDark: "#746c61",
      stoneBase: "#615b52",
      slate: "#2a3444",
      slateLight: "#3c4a5e",
      slateDark: "#1d2430",
      oak: "#5c3922",
      oakDark: "#3d2415",
      gold: "#ebb946",
      brass: "#cfa038",
      candleGlow: "#ffe28a",
      roseAmber: "#ffb23d",
      roseCrimson: "#c9382e",
      roseSapphire: "#3c6eb8",
      ivy: "#4c6c38",
      maple: "#c94c28",
      wax: "#faf2df",
    },
    ops: [
      // ── 1. Great Hall Core (x: -11..11, z: -8..8, y: 0..20) ────────────────
      { op: "hollowBox", x0: -11, y0: 0, z0: -8, x1: 11, y1: 20, z1: 8, wall: 1, color: "stone", trim: "stoneLight" },
      // Ground-level ashlar masonry foundation course & mid-wall stringcourse
      { op: "box", x0: -12, y0: 0, z0: -9, x1: 12, y1: 2, z1: 9, color: "stoneBase" },
      { op: "box", x0: -12, y0: 10, z0: -9, x1: 12, y1: 11, z1: 9, color: "stoneLight" },
      // Steep pitched Hogwarts dark-slate gable roof over the Great Hall (ridge y=30)
      { op: "roofGable", x0: -12, yBase: 20, z0: -9, x1: 12, z1: 9, rise: 10, axis: "x", color: "slate", trim: "stoneLight" },
      // Gilded roof ridge cresting
      { op: "box", x0: -11, y0: 30, z0: -1, x1: 11, y1: 31, z1: 1, color: "slateLight" },

      // ── 2. Flanking Cloister Reading Wings (mirrorX: x: ±11..±21, z: -6..5) ─
      { op: "hollowBox", x0: 10, y0: 0, z0: -6, x1: 21, y1: 14, z1: 6, wall: 1, color: "stone", trim: "stoneLight" },
      { op: "hollowBox", x0: -21, y0: 0, z0: -6, x1: -10, y1: 14, z1: 6, wall: 1, color: "stone", trim: "stoneLight" },
      // Wing masonry base & cornice band
      { op: "box", x0: 10, y0: 0, z0: -7, x1: 21, y1: 2, z1: 7, color: "stoneBase", mirrorX: true },
      { op: "box", x0: 10, y0: 13, z0: -7, x1: 21, y1: 14, z1: 7, color: "stoneLight", mirrorX: true },
      // Steep dark-slate roofs on both reading wings (rise: 6 -> ridge y=20)
      { op: "roofGable", x0: 10, yBase: 14, z0: -7, x1: 22, z1: 7, rise: 7, axis: "x", color: "slate", trim: "stoneLight" },
      { op: "roofGable", x0: -22, yBase: 14, z0: -7, x1: -10, z1: 7, rise: 7, axis: "x", color: "slate", trim: "stoneLight" },

      // ── 3. Four Iconic Hogwarts Corner Turrets around the Great Hall ───────
      // Front-east & front-west turrets at (±11, 8)
      { op: "cylinder", axis: "y", cx: 11, y0: 0, y1: 26, cz: 8, radius: 3.1, color: "stone", mirrorX: true },
      { op: "ring", axis: "y", cx: 11, y0: 0, y1: 3, cz: 8, outerR: 3.6, innerR: 2.6, color: "stoneDark", mirrorX: true },
      { op: "ring", axis: "y", cx: 11, y0: 14, y1: 15, cz: 8, outerR: 3.5, innerR: 2.6, color: "stoneLight", mirrorX: true },
      { op: "ring", axis: "y", cx: 11, y0: 24, y1: 26, cz: 8, outerR: 3.8, innerR: 2.6, color: "stoneLight", mirrorX: true },
      { op: "cone", cx: 11, y0: 26, y1: 40, cz: 8, rBottom: 4.1, rTop: 0.45, color: "slate", mirrorX: true },
      { op: "box", x0: 11, y0: 40, z0: 8, x1: 12, y1: 42, z1: 9, color: "gold", mirrorX: true },

      // Rear-east & rear-west turrets at (±11, -8) — slightly taller for asymmetrical castle drama
      { op: "cylinder", axis: "y", cx: 11, y0: 0, y1: 29, cz: -8, radius: 3.2, color: "stone", mirrorX: true },
      { op: "ring", axis: "y", cx: 11, y0: 0, y1: 3, cz: -8, outerR: 3.7, innerR: 2.6, color: "stoneDark", mirrorX: true },
      { op: "ring", axis: "y", cx: 11, y0: 27, y1: 29, cz: -8, outerR: 3.9, innerR: 2.6, color: "stoneLight", mirrorX: true },
      { op: "cone", cx: 11, y0: 29, y1: 44, cz: -8, rBottom: 4.2, rTop: 0.45, color: "slate", mirrorX: true },
      { op: "box", x0: 11, y0: 44, z0: -8, x1: 12, y1: 46, z1: -7, color: "gold", mirrorX: true },

      // ── 4. Twin Outer Owlery & Ravenclaw-style Wing Towers at (±21, 0) ─────
      { op: "cylinder", axis: "y", cx: 21, y0: 0, y1: 23, cz: 0, radius: 3.6, color: "stone", mirrorX: true },
      { op: "ring", axis: "y", cx: 21, y0: 0, y1: 3, cz: 0, outerR: 4.2, innerR: 3.0, color: "stoneDark", mirrorX: true },
      { op: "ring", axis: "y", cx: 21, y0: 11, y1: 12, cz: 0, outerR: 4.0, innerR: 3.0, color: "stoneLight", mirrorX: true },
      { op: "ring", axis: "y", cx: 21, y0: 21, y1: 23, cz: 0, outerR: 4.3, innerR: 3.0, color: "stoneLight", mirrorX: true },
      { op: "cone", cx: 21, y0: 23, y1: 37, cz: 0, rBottom: 4.6, rTop: 0.45, color: "slate", mirrorX: true },
      { op: "box", x0: 21, y0: 37, z0: 0, x1: 22, y1: 39, z1: 1, color: "gold", mirrorX: true },

      // ── 5. Crowning Central Hogwarts Grand Spire / Astronomy Tower ─────────
      { op: "cylinder", axis: "y", cx: 0, y0: 20, y1: 41, cz: -2, radius: 5.2, color: "stone" },
      { op: "ring", axis: "y", cx: 0, y0: 29, y1: 31, cz: -2, outerR: 5.7, innerR: 4.4, color: "stoneLight" },
      { op: "ring", axis: "y", cx: 0, y0: 39, y1: 42, cz: -2, outerR: 6.1, innerR: 4.4, color: "stoneLight" },
      // Battlement merlons crowning the Grand Spire gallery
      { op: "box", x0: -5, y0: 42, z0: 2, x1: -3, y1: 44, z1: 4, color: "stoneLight", mirrorX: true },
      { op: "box", x0: -5, y0: 42, z0: -8, x1: -3, y1: 44, z1: -6, color: "stoneLight", mirrorX: true },
      { op: "box", x0: -1, y0: 42, z0: 3, x1: 1, y1: 44, z1: 4, color: "stoneLight" },
      { op: "box", x0: -1, y0: 42, z0: -8, x1: 1, y1: 44, z1: -7, color: "stoneLight" },
      // High-altitude glowing astronomy observatory lancet windows on all 4 sides
      { op: "box", x0: -1, y0: 32, z0: 2, x1: 1, y1: 38, z1: 4, color: "candleGlow", emit: 1.4 },
      { op: "box", x0: -1, y0: 32, z0: -8, x1: 1, y1: 38, z1: -6, color: "candleGlow", emit: 1.4 },
      { op: "box", x0: 4, y0: 32, z0: -3, x1: 6, y1: 38, z1: -1, color: "candleGlow", emit: 1.4, mirrorX: true },
      // Soaring Hogwarts steep dark-slate central spire cone (y: 42..57) + golden finial cap
      { op: "cone", cx: 0, y0: 42, y1: 57, cz: -2, rBottom: 5.6, rTop: 0.5, color: "slate" },
      { op: "ring", axis: "y", cx: 0, y0: 47, y1: 48, cz: -2, outerR: 4.2, innerR: 3.1, color: "gold" },
      // Mini spirelet pinnacles flanking the central tower
      { op: "cylinder", axis: "y", cx: 5, y0: 28, y1: 37, cz: 2, radius: 1.4, color: "stoneLight", mirrorX: true },
      { op: "cone", cx: 5, y0: 37, y1: 44, cz: 2, rBottom: 1.9, rTop: 0.4, color: "slate", mirrorX: true },

      // ── 6. Grand South Gothic Entrance Gatehouse (+Z facade) ───────────────
      { op: "box", x0: -6, y0: 0, z0: 7, x1: 6, y1: 12, z1: 11, color: "stone" },
      { op: "box", x0: -6, y0: 0, z0: 10, x1: -5, y1: 14, z1: 12, color: "stoneLight", mirrorX: true },
      { op: "roofGable", x0: -6, yBase: 12, z0: 7, x1: 6, z1: 12, rise: 5, axis: "z", color: "slate", trim: "stoneLight" },
      // Pointed Gothic entrance archway + heavy carved oak double doors
      { op: "arch", cx: 0, y0: 0, cz: 10, halfSpan: 3, height: 8, depth: 3, axis: "z", color: "stoneLight" },
      { op: "box", x0: -2, y0: 0, z0: 9, x1: 2, y1: 7, z1: 11, color: "oak" },
      { op: "box", x0: 0, y0: 0, z0: 10, x1: 1, y1: 7, z1: 11, color: "oakDark" },
      { op: "box", x0: -2, y0: 3, z0: 10, x1: 2, y1: 4, z1: 11, color: "gold" },
      // Grand stone entrance steps leading down to the central courtyard (+Z)
      { op: "stairs", x0: -4, y0: 0, z0: 11, steps: 2, width: 8, dir: "+z", color: "stoneLight" },
      // Warm glowing castle entrance braziers flanking the archway
      { op: "box", x0: 4, y0: 0, z0: 11, x1: 6, y1: 4, z1: 13, color: "stoneDark", mirrorX: true },
      { op: "sphere", cx: 5, cy: 5.0, cz: 12, rx: 1.1, ry: 1.3, rz: 1.1, color: "roseAmber", emit: 1.65, mirrorX: true },
      // Royal crimson & sapphire Hogwarts-style hanging entrance banners
      { op: "box", x0: 5, y0: 5, z0: 11, x1: 6, y1: 11, z1: 12, color: "roseCrimson" },
      { op: "box", x0: -6, y0: 5, z0: 11, x1: -5, y1: 11, z1: 12, color: "roseSapphire" },

      // ── 7. Glowing Gothic Stained-Glass Rose Window above the Great Hall ───
      { op: "ring", axis: "z", cx: 0, cy: 19, z0: 7, z1: 10, outerR: 4.1, innerR: 2.9, color: "stoneLight" },
      { op: "cylinder", axis: "z", cx: 0, cy: 19, z0: 7, z1: 9, radius: 3.1, color: "roseSapphire", emit: 0.95 },
      { op: "ring", axis: "z", cx: 0, cy: 19, z0: 8, z1: 10, outerR: 2.5, innerR: 1.5, color: "roseCrimson", emit: 1.15 },
      { op: "sphere", cx: 0, cy: 19, cz: 8.6, rx: 1.4, ry: 1.4, rz: 0.9, color: "roseAmber", emit: 1.65 },
      // Matching rear stained-glass rose window on the -Z facade
      { op: "ring", axis: "z", cx: 0, cy: 16, z0: -10, z1: -7, outerR: 3.8, innerR: 2.7, color: "stoneLight" },
      { op: "cylinder", axis: "z", cx: 0, cy: 16, z0: -9, z1: -7, radius: 2.9, color: "roseAmber", emit: 1.35 },

      // ── 8. Tall Candlelit Gothic Lancet Windows on Wings, Hall & Towers ────
      // Front (+Z) reading wing tall arched lancet windows (mirrorX)
      { op: "box", x0: 14, y0: 4, z0: 5, x1: 17, y1: 12, z1: 7, color: "candleGlow", emit: 1.35, mirrorX: true },
      { op: "box", x0: 15, y0: 4, z0: 6, x1: 16, y1: 12, z1: 7, color: "stoneDark", mirrorX: true },
      // Rear (-Z) reading wing lancet windows (mirrorX)
      { op: "box", x0: 14, y0: 4, z0: -7, x1: 17, y1: 12, z1: -5, color: "candleGlow", emit: 1.3, mirrorX: true },
      // Rear Great Hall tall lancet windows flanking the rear rose window
      { op: "box", x0: 5, y0: 4, z0: -9, x1: 8, y1: 14, z1: -7, color: "candleGlow", emit: 1.3, mirrorX: true },
      // Front Great Hall upper clerestory windows flanking the rose window
      { op: "box", x0: 6, y0: 12, z0: 7, x1: 8, y1: 18, z1: 9, color: "candleGlow", emit: 1.3, mirrorX: true },
      // Glowing slit windows on all 4 corner turrets & twin outer towers
      { op: "box", x0: 10, y0: 17, z0: 10, x1: 12, y1: 22, z1: 12, color: "candleGlow", emit: 1.35, mirrorX: true },
      { op: "box", x0: 10, y0: 19, z0: -12, x1: 12, y1: 24, z1: -10, color: "candleGlow", emit: 1.3, mirrorX: true },
      { op: "box", x0: 20, y0: 13, z0: 2, x1: 22, y1: 18, z1: 4, color: "candleGlow", emit: 1.35, mirrorX: true },
      { op: "box", x0: 23, y0: 13, z0: -1, x1: 25, y1: 18, z1: 1, color: "candleGlow", emit: 1.35, mirrorX: true },

      // ── 9. Gothic Buttresses, Dormers & Autumn Ivy Climbing the Stone ──────
      // Stepped stone flying buttresses on front & rear cloister wings (mirrorX)
      { op: "box", x0: 18, y0: 0, z0: 6, x1: 20, y1: 9, z1: 8, color: "stoneDark", mirrorX: true },
      { op: "box", x0: 18, y0: 0, z0: -8, x1: 20, y1: 9, z1: -6, color: "stoneDark", mirrorX: true },
      // Roof dormer spires peeking out of the Great Hall slate roof
      { op: "box", x0: 5, y0: 21, z0: 5, x1: 8, y1: 25, z1: 8, color: "stone", mirrorX: true },
      { op: "box", x0: 6, y0: 22, z0: 7, x1: 7, y1: 24, z1: 8, color: "candleGlow", emit: 1.25, mirrorX: true },
      { op: "roofPyramid", x0: 5, yBase: 25, z0: 5, x1: 8, z1: 8, color: "slateLight" },
      { op: "roofPyramid", x0: -8, yBase: 25, z0: 5, x1: -5, z1: 8, color: "slateLight" },
      // Autumn maple creepers & moss ivy hugging the castle base
      { op: "sphere", cx: 14, cy: 2.2, cz: 6.8, rx: 2.2, ry: 2.0, rz: 1.4, color: "ivy", mirrorX: true },
      { op: "sphere", cx: 22.5, cy: 3.0, cz: 3.0, rx: 1.8, ry: 2.6, rz: 1.8, color: "maple", mirrorX: true },
      { op: "sphere", cx: 16.5, cy: 1.8, cz: -6.8, rx: 2.0, ry: 1.6, rz: 1.4, color: "maple", mirrorX: true },
    ],
    parts: [
      {
        // Spinning golden astronomical astrolabe / weathervane crowning the 17m central spire
        name: "library-astrolabe-vane",
        kind: "spinY",
        speed: 0.55,
        pivot: [0, 58, -2],
        ops: [
          { op: "box", x0: 0, y0: 0, z0: 0, x1: 1, y1: 4, z1: 1, color: "gold" },
          { op: "ring", axis: "z", cx: 0.5, cy: 2.5, z0: 0, z1: 1, outerR: 2.2, innerR: 1.2, color: "gold", emit: 0.7 },
          { op: "sphere", cx: 0.5, cy: 2.5, cz: 0.5, rx: 0.8, ry: 0.8, rz: 0.8, color: "candleGlow", emit: 1.5 },
        ],
      },
      {
        // Enchanted Hogwarts floating candles bobbing gently over the east courtyard
        name: "floating-candles-east",
        kind: "bob",
        speed: 1.35,
        amp: 0.55,
        phase: 0,
        pivot: [16, 17, 10],
        ops: [
          { op: "box", x0: 0, y0: 0, z0: 0, x1: 1, y1: 3, z1: 1, color: "wax" },
          { op: "box", x0: 0, y0: 3, z0: 0, x1: 1, y1: 4, z1: 1, color: "candleGlow", emit: 1.8 },
          { op: "box", x0: -3, y0: 2, z0: -1, x1: -2, y1: 4, z1: 0, color: "wax" },
          { op: "box", x0: -3, y0: 4, z0: -1, x1: -2, y1: 5, z1: 0, color: "roseAmber", emit: 1.8 },
        ],
      },
      {
        // Enchanted Hogwarts floating candles bobbing gently over the west courtyard
        name: "floating-candles-west",
        kind: "bob",
        speed: 1.4,
        amp: 0.55,
        phase: 2.4,
        pivot: [-16, 17, 10],
        ops: [
          { op: "box", x0: 0, y0: 0, z0: 0, x1: 1, y1: 3, z1: 1, color: "wax" },
          { op: "box", x0: 0, y0: 3, z0: 0, x1: 1, y1: 4, z1: 1, color: "candleGlow", emit: 1.8 },
          { op: "box", x0: 2, y0: 2, z0: -1, x1: 3, y1: 4, z1: 0, color: "wax" },
          { op: "box", x0: 2, y0: 4, z0: -1, x1: 3, y1: 5, z1: 0, color: "roseAmber", emit: 1.8 },
        ],
      },
      {
        // Enchanted floating candle trio hovering near the Grand Gatehouse arch
        name: "gatehouse-candles",
        kind: "bob",
        speed: 1.65,
        amp: 0.42,
        phase: 1.2,
        pivot: [0, 14, 14],
        ops: [
          { op: "box", x0: 0, y0: 0, z0: 0, x1: 1, y1: 2, z1: 1, color: "wax" },
          { op: "box", x0: 0, y0: 2, z0: 0, x1: 1, y1: 3, z1: 1, color: "candleGlow", emit: 1.85 },
          { op: "box", x0: 3, y0: -1, z0: 0, x1: 4, y1: 1, z1: 1, color: "wax", mirrorX: true },
          { op: "box", x0: 3, y0: 1, z0: 0, x1: 4, y1: 2, z1: 1, color: "roseAmber", emit: 1.8, mirrorX: true },
        ],
      },
    ],
  });
}
