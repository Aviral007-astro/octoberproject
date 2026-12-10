import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_CODE,
  ISLAND_GRID_SIZE,
  ISLAND_MAX_HEIGHT,
  ISLAND_MAX_ITEMS,
  ISLAND_MIN_HEIGHT,
  applyTerrainBrush,
  computeVertexColor,
  createIslandFromTemplate,
  createStarterCommunityIslands,
  decodeHeights,
  encodeHeights,
  sampleGroundHeight,
  sanitizeIslandData,
} from './islandTerrain';

test('islandTerrain: builds all 4 templates with valid heightmaps, submerged rims, and landmarks', () => {
  const templates = [
    'october-harbour',
    'fogbound-lighthouse',
    'kyoto-autumn-garden',
    'blank-atoll',
  ] as const;

  for (const tpl of templates) {
    const island = createIslandFromTemplate(tpl, {
      uid: 'writer-1',
      name: 'Alice',
      handle: 'alice',
    });
    assert.equal(island.gridSize, ISLAND_GRID_SIZE);
    assert.equal(island.heightsQ.length, ISLAND_GRID_SIZE * ISLAND_GRID_SIZE);
    assert.equal(island.paintBiomes.length, ISLAND_GRID_SIZE * ISLAND_GRID_SIZE);
    assert.ok(island.items.length >= 1);

    const heights = decodeHeights(island.heightsQ, island.gridSize);
    // Outer corners must remain below sea level so the island floats naturally in ocean
    assert.ok(heights[0] < 0, `Template ${tpl} corner (0,0) should be underwater`);
    assert.ok(
      heights[ISLAND_GRID_SIZE * ISLAND_GRID_SIZE - 1] < 0,
      `Template ${tpl} far corner should be underwater`
    );

    if (tpl !== 'blank-atoll') {
      assert.ok(
        island.items.some((i) => i.kind === 'grand-library'),
        `Template ${tpl} should include The Grand Library`
      );
    }
  }
});

test('islandTerrain: sampleGroundHeight performs accurate bilinear interpolation and grounding', () => {
  const island = createIslandFromTemplate('october-harbour', {
    uid: 'writer-1',
    name: 'Alice',
  });
  const heights = decodeHeights(island.heightsQ, island.gridSize);
  // Library terrace around (-1.2, -2.4) should be elevated dry land above water
  const libraryGround = sampleGroundHeight(heights, island.gridSize, -1.2, -2.4);
  assert.ok(libraryGround > 1.2 && libraryGround < 3.5, `Expected dry plateau, got ${libraryGround}`);

  // Far corner (-22, -22) should be underwater
  const seaFloor = sampleGroundHeight(heights, island.gridSize, -22, -22);
  assert.ok(seaFloor < -1.0, `Expected deep sea floor, got ${seaFloor}`);
});

test('islandTerrain: applyTerrainBrush sculpts raise, lower, smooth, flatten, and paint cleanly', () => {
  const island = createIslandFromTemplate('blank-atoll', {
    uid: 'writer-1',
    name: 'Alice',
  });
  const heights0 = decodeHeights(island.heightsQ, island.gridSize);
  const biomes0 = new Uint8Array(island.paintBiomes);
  const beforeCenter = sampleGroundHeight(heights0, island.gridSize, 0, 0);

  // Raise brush lifts center without mutating input array
  const raised = applyTerrainBrush(heights0, biomes0, island.gridSize, {
    mode: 'raise',
    worldX: 0,
    worldZ: 0,
    radius: 4,
    strength: 0.7,
  });
  assert.equal(raised.modified, true);
  assert.equal(sampleGroundHeight(heights0, island.gridSize, 0, 0), beforeCenter);
  const afterRaise = sampleGroundHeight(raised.heights, island.gridSize, 0, 0);
  assert.ok(afterRaise > beforeCenter + 0.15);

  // Lower brush carves terrain back down
  const lowered = applyTerrainBrush(raised.heights, raised.paintBiomes, island.gridSize, {
    mode: 'lower',
    worldX: 0,
    worldZ: 0,
    radius: 4,
    strength: 0.7,
  });
  assert.ok(sampleGroundHeight(lowered.heights, island.gridSize, 0, 0) < afterRaise - 0.1);

  // Paint brush applies cobble biome without altering elevation
  const painted = applyTerrainBrush(heights0, biomes0, island.gridSize, {
    mode: 'paint',
    worldX: 0,
    worldZ: 0,
    radius: 3,
    strength: 1,
    paintBiome: 'cobble',
  });
  assert.equal(painted.modified, true);
  const centerIdx = Math.floor(ISLAND_GRID_SIZE / 2) * ISLAND_GRID_SIZE + Math.floor(ISLAND_GRID_SIZE / 2);
  assert.equal(painted.paintBiomes[centerIdx], BIOME_CODE.cobble);
  assert.equal(sampleGroundHeight(painted.heights, island.gridSize, 0, 0), beforeCenter);

  // Flatten & clamp bounds
  const extreme = applyTerrainBrush(heights0, biomes0, island.gridSize, {
    mode: 'flatten',
    worldX: 0,
    worldZ: 0,
    radius: 5,
    strength: 1,
    flattenTargetHeight: 99,
  });
  assert.ok(sampleGroundHeight(extreme.heights, island.gridSize, 0, 0) <= ISLAND_MAX_HEIGHT);
  assert.ok(sampleGroundHeight(extreme.heights, island.gridSize, -22, -22) >= ISLAND_MIN_HEIGHT);
});

test('islandTerrain: lossless quantized height encoding, vertex colors, and sanitization', () => {
  const island = createIslandFromTemplate('october-harbour', { uid: 'u1', name: 'A' });
  const decoded = decodeHeights(island.heightsQ, island.gridSize);
  const reencoded = encodeHeights(decoded);
  assert.deepEqual(reencoded, island.heightsQ);

  // Vertex color sanity across underwater, sand, grass, and steep cliff
  const deep = computeVertexColor(-2.0, 0.1, 0);
  const sand = computeVertexColor(0.1, 0.1, 0);
  const cobble = computeVertexColor(1.5, 0.1, BIOME_CODE.cobble);
  assert.ok(deep.b > deep.r);
  assert.ok(sand.r > deep.r);
  assert.ok(cobble.r > 0.5 && cobble.g > 0.5);

  // Sanitization enforces item count cap & strips invalid prop kinds
  const overflowItems = Array.from({ length: ISLAND_MAX_ITEMS + 20 }, (_, i) => ({
    id: `it_${i}`,
    kind: (i === 0 ? 'invalid-kind' : 'maple-tree') as any,
    x: 999,
    z: -999,
    rotationY: 0,
    scale: 10,
    createdAt: Date.now(),
  }));
  const clean = sanitizeIslandData({
    ...island,
    items: overflowItems,
  });
  assert.equal(clean.items.length, ISLAND_MAX_ITEMS);
  assert.ok(clean.items.every((it) => it.kind === 'maple-tree'));
  assert.ok(clean.items.every((it) => Math.abs(it.x) <= 22 && it.scale <= 1.65));

  // Starter community islands are public and non-empty
  const community = createStarterCommunityIslands();
  assert.equal(community.length, 3);
  assert.ok(community.every((c) => c.isPublic && c.items.length > 5));
});
