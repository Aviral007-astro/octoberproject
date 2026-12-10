import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedAppletOrigin,
  verifyMutationSecurity,
  verifyWebSocketOrigin,
} from '../../october-island/src/security';
import { buildOctoberSeedWorld } from '../../october-island/src/october_world_seed';
import { buildHogwartsLibraryBlueprint } from '../../october-island/src/hogwarts_library';
import { auditBlueprintOverlaps } from '../../october-island/src/voxel_audit';
import { CITY_SIGN_POS } from '../../october-island/src/neon_director';
import { getCreationFootprintRadius } from '../../october-island/src/voxel_dsl';
import { WorldStore } from '../../october-island/src/world_store';

test('october-island security allows same-origin, localhost, and AI Studio origins while blocking untrusted cross-site origins', () => {
  const localReq = new Request('http://localhost:3000/api/build', {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:3000',
      'Content-Type': 'application/json',
      'X-Meadow-Client': '1',
    },
  });
  assert.equal(verifyMutationSecurity(localReq), null);

  const evilReq = new Request('https://october.example/api/build', {
    method: 'POST',
    headers: {
      Origin: 'https://evil.example',
      'Content-Type': 'application/json',
      'X-Meadow-Client': '1',
    },
  });
  assert.equal(verifyMutationSecurity(evilReq), 'Invalid request origin.');

  const missingHeaderReq = new Request('http://localhost:3000/api/build', {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:3000',
      'Content-Type': 'application/json',
    },
  });
  assert.equal(verifyMutationSecurity(missingHeaderReq), 'Missing required client security header.');

  const wsLocalReq = new Request('http://localhost:3000/ws', {
    headers: { Origin: 'http://localhost:3000' },
  });
  assert.equal(verifyWebSocketOrigin(wsLocalReq), null);

  const wsEvilReq = new Request('https://october.example/ws', {
    headers: { Origin: 'https://attacker.example' },
  });
  assert.equal(verifyWebSocketOrigin(wsEvilReq), 'Disallowed WebSocket Origin.');

  assert.equal(isAllowedAppletOrigin('https://abc.usercontent.goog'), true);
  assert.equal(isAllowedAppletOrigin('null'), false);
});

test('october-island seed world builds autumn creations, paths, terrain zones, and villagers', () => {
  const seed = buildOctoberSeedWorld();
  assert.ok(seed.creations.length > 10, 'expected rich seeded landmarks');
  assert.ok(seed.paths.length > 0, 'expected seeded paths');
  assert.ok(seed.terrainZones.length > 0, 'expected seeded terrain zones');
  assert.ok(seed.villagers.length > 0, 'expected seeded villagers');
});

test('Grand October Library (Hogwarts-style central library) passes voxel overlap audit and sits cleanly at island center', () => {
  const bp = buildHogwartsLibraryBlueprint();
  assert.equal(bp.category, 'building');
  assert.equal(bp.scaleClass, 'large');
  assert.ok((bp.stats?.maxY ?? 0) >= 55, `expected soaring central spire >= 55 voxels, got ${bp.stats?.maxY}`);
  assert.ok((bp.stats?.voxels ?? 0) >= 8000, `expected richly detailed castle geometry, got ${bp.stats?.voxels}`);
  assert.equal(bp.parts.length, 4, 'expected spinning astrolabe and floating courtyard candles');

  const audit = auditBlueprintOverlaps(bp);
  assert.equal(
    audit.clean,
    true,
    `expected zero animated-part overlap conflicts, got ${JSON.stringify(audit)}`,
  );

  const seed = buildOctoberSeedWorld();
  const library = seed.creations.find((c) => c.id === 'oct-hogwarts-library');
  assert.ok(library, 'expected oct-hogwarts-library in seeded world');
  assert.equal(library.x, 0);
  assert.equal(library.z, -1.5);

  const libR = getCreationFootprintRadius(
    library.scaleClass,
    library.blueprint.stats?.footprintX,
    library.blueprint.stats?.footprintZ,
  );
  // Clear of OCTOBERPROJECT signboard
  const signDist = Math.hypot(library.x - CITY_SIGN_POS[0], library.z - CITY_SIGN_POS[1]);
  assert.ok(signDist > libR + 2.2, `library too close to signboard: dist=${signDist}, libR=${libR}`);

  // Clear of Amber Reflection Pond (Hogwarts Black Lake neighbor)
  const pond = seed.props.find((p) => p.id === 'prop-central-pond');
  assert.ok(pond, 'expected Amber Reflection Pond prop');
  const pondDist = Math.hypot(library.x - pond.x, library.z - pond.z);
  assert.ok(
    pondDist > libR + (pond.radius ?? 5.4) + 1.5,
    `library too close to pond: dist=${pondDist}, libR=${libR}, pondR=${pond.radius}`,
  );
});

test('WorldStore upgrades older persisted v10 world cache to include the Hogwarts central library while preserving user creations', () => {
  const tmpFile = path.join(os.tmpdir(), `oct-island-upgrade-test-${Date.now()}.json`);
  try {
    fs.writeFileSync(
      tmpFile,
      JSON.stringify({
        version: 10,
        creations: [
          {
            id: 'oct-bonfire-ring',
            name: 'Old Bonfire',
            x: 10,
            z: 7,
            yaw: 0,
            category: 'prop',
            scaleClass: 'medium',
            blueprint: { version: 1, name: 'Old Bonfire', description: '', category: 'prop', scaleClass: 'medium', palette: {}, ops: [], parts: [] },
            behavior: { type: 'landmark', facingYaw: 0 },
            createdAt: 1,
            isSeed: false,
          },
          {
            id: 'c-user-custom-1',
            name: 'Custom Maple Arch',
            description: 'A visitor creation',
            x: 55,
            z: 55,
            yaw: 0,
            category: 'prop',
            scaleClass: 'small',
            blueprint: {
              version: 1,
              name: 'Custom Maple Arch',
              description: 'A visitor creation',
              category: 'prop',
              scaleClass: 'small',
              palette: { oak: '#7d4f2a' },
              ops: [{ op: 'box', x0: -2, y0: 0, z0: -2, x1: 2, y1: 4, z1: 2, color: 'oak' }],
              parts: [],
              stats: { voxels: 64, footprintX: 4, footprintZ: 4, maxY: 4 },
            },
            behavior: { type: 'landmark', facingYaw: 0 },
            createdAt: 999,
            isSeed: false,
          },
        ],
        paths: [],
        props: [],
      }),
      'utf8',
    );

    const store = new WorldStore({
      getEnv: () => ({}),
      onBroadcast: () => {},
      persistPath: tmpFile,
    });
    const snap = store.getWorldSnapshot('', '');
    assert.ok(
      snap.creations.some((c) => c.id === 'oct-hogwarts-library'),
      'expected upgraded world to include oct-hogwarts-library',
    );
    assert.ok(
      snap.creations.some((c) => c.id === 'c-user-custom-1'),
      'expected upgraded world to preserve user creation',
    );
    const bonfire = snap.creations.find((c) => c.id === 'oct-bonfire-ring');
    assert.equal(bonfire?.x, 13.2, 'expected old seed bonfire to relocate to harmonized v11 coordinates');
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      // ignore
    }
  }
});

