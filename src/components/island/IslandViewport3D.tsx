import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  IslandAtmosphere,
  IslandBiome,
  IslandPlacedItem,
  IslandPropKind,
} from '../../types';
import {
  ISLAND_GRID_SIZE,
  ISLAND_HALF_SIZE,
  ISLAND_WATER_LEVEL,
  ISLAND_WORLD_SIZE,
  TerrainBrushMode,
  computeVertexColor,
  estimateTerrainSlope,
  gridIndexToWorld,
  sampleGroundHeight,
} from '../../utils/islandTerrain';
import {
  IslandMaterialLibrary,
  applyAtmosphereToMaterials,
  buildIslandPropMesh,
  createIslandMaterialLibrary,
  createTerrainMicroReliefTexture,
} from './islandMeshes';

export type IslandEditorMode = 'explore' | 'sculpt' | 'paint' | 'make' | 'erase';
export type IslandCameraPreset = 'overview' | 'library' | 'harbour' | 'village';

export interface IslandViewport3DProps {
  heights: Float32Array;
  paintBiomes: Uint8Array;
  terrainVersion: number;
  items: IslandPlacedItem[];
  atmosphere: IslandAtmosphere;
  mode: IslandEditorMode;
  sculptMode: Exclude<TerrainBrushMode, 'paint'>;
  paintBiome: IslandBiome;
  brushRadius: number;
  selectedPropKind: IslandPropKind;
  placementRotation: number;
  selectedItemId: string | null;
  cameraPresetRequest: { preset: IslandCameraPreset; nonce: number } | null;
  onBrushStroke: (worldX: number, worldZ: number, isStrokeStart: boolean) => void;
  onBrushStrokeEnd: () => void;
  onPlaceItem: (worldX: number, worldZ: number) => void;
  onSelectItem: (itemId: string | null) => void;
  onEraseItem: (itemId: string) => void;
}

interface AtmosphereRig {
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  waterHex: number;
  particleHex: number;
}

const ATMOSPHERE_RIGS: Record<IslandAtmosphere, AtmosphereRig> = {
  'golden-hour': {
    skyHex: 0x2c2522,
    fogHex: 0x382e28,
    fogDensity: 0.0145,
    sunHex: 0xffd394,
    sunIntensity: 2.25,
    sunPos: [28, 22, 18],
    hemiSkyHex: 0x9ec0d8,
    hemiGroundHex: 0x5c3e2a,
    hemiIntensity: 0.85,
    waterHex: 0x225a6a,
    particleHex: 0xf2b45a,
  },
  'morning-mist': {
    skyHex: 0x2d3b44,
    fogHex: 0x3b4c56,
    fogDensity: 0.0175,
    sunHex: 0xfff0d8,
    sunIntensity: 1.75,
    sunPos: [-24, 28, 16],
    hemiSkyHex: 0xc2d8e8,
    hemiGroundHex: 0x455046,
    hemiIntensity: 1.0,
    waterHex: 0x285a68,
    particleHex: 0xe6eff4,
  },
  'autumn-dusk': {
    skyHex: 0x211920,
    fogHex: 0x2d2027,
    fogDensity: 0.0155,
    sunHex: 0xff8b5c,
    sunIntensity: 1.65,
    sunPos: [-30, 11, -18],
    hemiSkyHex: 0x806a8a,
    hemiGroundHex: 0x47281e,
    hemiIntensity: 0.78,
    waterHex: 0x203b4a,
    particleHex: 0xffc86b,
  },
  'starlit-night': {
    skyHex: 0x111520,
    fogHex: 0x141a28,
    fogDensity: 0.0145,
    sunHex: 0x9ab7e8,
    sunIntensity: 0.95,
    sunPos: [18, 30, -22],
    hemiSkyHex: 0x4a5e85,
    hemiGroundHex: 0x1e2026,
    hemiIntensity: 0.58,
    waterHex: 0x142738,
    particleHex: 0xffdc82,
  },
};

// Module-scoped scratch helpers (zero GC inside animation loop)
const _mouseNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _tmpSky = new THREE.Color();
const _tmpFog = new THREE.Color();
const _tmpSun = new THREE.Color();
const _tmpHemiSky = new THREE.Color();
const _tmpHemiGround = new THREE.Color();
const _tmpWater = new THREE.Color();

function detectSoftwareWebGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const IslandViewport3D: React.FC<IslandViewport3DProps> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Store latest props in refs so React UI state updates NEVER recreate the WebGL context
  const propsRef = useRef(props);
  propsRef.current = props;

  // Imperative scene bridges populated once on mount
  const sceneBridgeRef = useRef<{
    syncTerrain: () => void;
    syncItems: () => void;
    syncGhost: () => void;
    syncAtmosphere: () => void;
    flyToPreset: (preset: IslandCameraPreset) => void;
  } | null>(null);

  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context. Your island data is still saved.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialW = Math.max(320, mountEl.clientWidth || 960);
    const initialH = Math.max(240, mountEl.clientHeight || 640);
    renderer.setSize(initialW, initialH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialRig = ATMOSPHERE_RIGS[propsRef.current.atmosphere];
    scene.background = new THREE.Color(initialRig.skyHex);
    scene.fog = new THREE.FogExp2(initialRig.fogHex, initialRig.fogDensity);

    // Mandatory procedural studio environment map on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.3, 280);
    camera.position.set(22, 18.5, 25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.1, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.22;
    controls.minDistance = 9;
    controls.maxDistance = 60;
    controls.enablePan = true;
    controls.update();

    // Warm/cool 3-point outdoor lighting rig
    const hemiLight = new THREE.HemisphereLight(
      initialRig.hemiSkyHex,
      initialRig.hemiGroundHex,
      initialRig.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initialRig.sunHex, initialRig.sunIntensity);
    sunLight.position.set(...initialRig.sunPos);
    sunLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 4;
      sunLight.shadow.camera.far = 95;
      const d = 24;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x88a8c8, 0.45);
    rimLight.position.set(-22, 14, -24);
    scene.add(rimLight);

    const mats: IslandMaterialLibrary = createIslandMaterialLibrary();
    applyAtmosphereToMaterials(mats, propsRef.current.atmosphere);

    // 1. Sculptable heightmap terrain mesh
    const gridN = ISLAND_GRID_SIZE;
    const terrainGeo = new THREE.PlaneGeometry(
      ISLAND_WORLD_SIZE,
      ISLAND_WORLD_SIZE,
      gridN - 1,
      gridN - 1
    );
    terrainGeo.rotateX(-Math.PI / 2);
    const vertexCount = terrainGeo.attributes.position.count;
    const colorAttr = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
    terrainGeo.setAttribute('color', colorAttr);

    const bumpTex = createTerrainMicroReliefTexture(renderer.capabilities.getMaxAnisotropy());
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.3,
      bumpMap: bumpTex,
      bumpScale: 0.08,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = !isSoftwareGl;
    terrainMesh.name = 'october-terrain';
    scene.add(terrainMesh);

    // 2. Surrounding ocean water with gentle PBR shader waves via onBeforeCompile
    const waterUniforms = { uTime: { value: 0 } };
    const waterGeo = new THREE.PlaneGeometry(380, 380, 72, 72);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: initialRig.waterHex,
      roughness: 0.34,
      metalness: 0.08,
      envMapIntensity: 0.35,
      transparent: true,
      opacity: 0.86,
    });
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float waveA = sin(position.x * 0.28 + uTime * 1.15) * 0.09;
          float waveB = cos(position.z * 0.34 - uTime * 0.92) * 0.08;
          float waveC = sin((position.x + position.z) * 0.19 + uTime * 0.65) * 0.05;
          transformed.y += waveA + waveB + waveC;`
        );
    };
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = ISLAND_WATER_LEVEL;
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // Deep seabed plane so looking through translucent coastal water feels rich
    const seabedGeo = new THREE.PlaneGeometry(380, 380);
    seabedGeo.rotateX(-Math.PI / 2);
    const seabedMat = new THREE.MeshStandardMaterial({
      color: 0x0e1d24,
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.2,
    });
    const seabedMesh = new THREE.Mesh(seabedGeo, seabedMat);
    seabedMesh.position.y = -3.6;
    scene.add(seabedMesh);

    // 3. Ambient floating autumn leaves / evening fireflies (soft circular sprite)
    const particleCanvas = document.createElement('canvas');
    particleCanvas.width = 64;
    particleCanvas.height = 64;
    const pCtx = particleCanvas.getContext('2d');
    if (pCtx) {
      const grad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.75)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, 64, 64);
    }
    const particleTex = new THREE.CanvasTexture(particleCanvas);
    particleTex.colorSpace = THREE.SRGBColorSpace;

    const particleCount = 85;
    const particlePos = new Float32Array(particleCount * 3);
    const particleSeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i += 1) {
      particlePos[i * 3] = (Math.random() - 0.5) * 34;
      particlePos[i * 3 + 1] = 1.5 + Math.random() * 9.5;
      particlePos[i * 3 + 2] = (Math.random() - 0.5) * 34;
      particleSeeds[i] = Math.random() * Math.PI * 2;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    const particleMat = new THREE.PointsMaterial({
      color: initialRig.particleHex,
      map: particleTex,
      size: 0.44,
      transparent: true,
      opacity: 0.8,
      alphaTest: 0.02,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 4. Placed structures & nature group + selection highlight ring
    const itemsGroup = new THREE.Group();
    itemsGroup.name = 'island-items';
    scene.add(itemsGroup);

    const selectionRingGeo = new THREE.RingGeometry(1.5, 1.82, 32);
    selectionRingGeo.rotateX(-Math.PI / 2);
    const selectionRingMat = new THREE.MeshBasicMaterial({
      color: 0xf0be6c,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const selectionRing = new THREE.Mesh(selectionRingGeo, selectionRingMat);
    selectionRing.visible = false;
    scene.add(selectionRing);

    // 5. Interactive Terrain Brush Ring + Make Placement Ghost
    const brushRingGeo = new THREE.RingGeometry(0.92, 1.0, 36);
    brushRingGeo.rotateX(-Math.PI / 2);
    const brushRingMat = new THREE.MeshBasicMaterial({
      color: 0xf4c474,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const brushRing = new THREE.Mesh(brushRingGeo, brushRingMat);
    brushRing.visible = false;
    scene.add(brushRing);

    const ghostContainer = new THREE.Group();
    ghostContainer.visible = false;
    scene.add(ghostContainer);
    let ghostKindLoaded: IslandPropKind | null = null;

    const itemMeshes = new Map<string, THREE.Group>();
    const animatedBeacons: THREE.Object3D[] = [];
    const animatedBoats: THREE.Object3D[] = [];
    const animatedCanopies: THREE.Object3D[] = [];

    const _vertexColorTmp = new THREE.Color();
    const syncTerrain = () => {
      const { heights, paintBiomes } = propsRef.current;
      const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = terrainGeo.attributes.color as THREE.BufferAttribute;

      for (let gz = 0; gz < gridN; gz += 1) {
        for (let gx = 0; gx < gridN; gx += 1) {
          const idx = gz * gridN + gx;
          const h = heights[idx] ?? 0;
          posAttr.setY(idx, h);
          const slope = estimateTerrainSlope(heights, gridN, gx, gz);
          const rgb = computeVertexColor(h, slope, paintBiomes[idx] ?? 0);
          // Convert sRGB palette colors to linear RGB for Three.js ColorManagement
          _vertexColorTmp.setRGB(rgb.r, rgb.g, rgb.b, THREE.SRGBColorSpace);
          colAttr.setXYZ(idx, _vertexColorTmp.r, _vertexColorTmp.g, _vertexColorTmp.b);
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      terrainGeo.computeVertexNormals();
      terrainGeo.computeBoundingSphere();

      // Re-ground all placed structures onto the updated terrain immediately
      for (const item of propsRef.current.items) {
        const mesh = itemMeshes.get(item.id);
        if (mesh) {
          const gY =
            item.kind === 'harbour-pier'
              ? Math.max(ISLAND_WATER_LEVEL - 0.12, sampleGroundHeight(heights, gridN, item.x, item.z))
              : sampleGroundHeight(heights, gridN, item.x, item.z);
          mesh.position.set(item.x, gY, item.z);
        }
      }
    };

    const rebuildAnimLists = () => {
      animatedBeacons.length = 0;
      animatedBoats.length = 0;
      animatedCanopies.length = 0;
      itemsGroup.traverse((child) => {
        if (child.userData.isBeaconPivot) animatedBeacons.push(child);
        if (child.userData.isBobbingBoat) animatedBoats.push(child);
        if (child.userData.isSwayingCanopy) animatedCanopies.push(child);
      });
    };

    const syncItems = () => {
      const { items, heights, selectedItemId } = propsRef.current;
      const activeIds = new Set(items.map((it) => it.id));

      // Remove deleted items
      for (const [id, group] of itemMeshes.entries()) {
        if (!activeIds.has(id)) {
          itemsGroup.remove(group);
          group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry.dispose();
            }
          });
          itemMeshes.delete(id);
        }
      }

      // Add or update items
      for (const item of items) {
        let group = itemMeshes.get(item.id);
        if (!group || group.userData.propKind !== item.kind) {
          if (group) {
            itemsGroup.remove(group);
          }
          group = buildIslandPropMesh(item.kind, mats, !isSoftwareGl);
          group.userData.itemId = item.id;
          group.traverse((child) => {
            child.userData.itemId = item.id;
          });
          itemsGroup.add(group);
          itemMeshes.set(item.id, group);
        }
        const gY =
          item.kind === 'harbour-pier'
            ? Math.max(ISLAND_WATER_LEVEL - 0.12, sampleGroundHeight(heights, gridN, item.x, item.z))
            : sampleGroundHeight(heights, gridN, item.x, item.z);
        group.position.set(item.x, gY, item.z);
        group.rotation.y = item.rotationY;
        group.scale.setScalar(item.scale);
      }

      // Update selection ring
      const sel = items.find((i) => i.id === selectedItemId);
      if (sel) {
        const gY = sampleGroundHeight(heights, gridN, sel.x, sel.z);
        selectionRing.position.set(sel.x, Math.max(0.08, gY + 0.14), sel.z);
        const rScale = sel.kind === 'grand-library' ? 1.75 : sel.kind === 'lighthouse' ? 1.25 : 1.05;
        selectionRing.scale.setScalar(rScale);
        selectionRing.visible = true;
      } else {
        selectionRing.visible = false;
      }

      rebuildAnimLists();
    };

    const syncGhost = () => {
      const { selectedPropKind, placementRotation, mode } = propsRef.current;
      if (mode !== 'sculpt' && mode !== 'paint') {
        brushRing.visible = false;
      }
      if (mode !== 'make') {
        ghostContainer.visible = false;
        return;
      }
      if (ghostKindLoaded !== selectedPropKind) {
        while (ghostContainer.children.length > 0) {
          const child = ghostContainer.children[0];
          ghostContainer.remove(child);
          child.traverse((o) => {
            if (o instanceof THREE.Mesh) o.geometry.dispose();
          });
        }
        const ghost = buildIslandPropMesh(selectedPropKind, mats, false);
        ghost.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.material = mats.ghostValid;
            o.castShadow = false;
            o.receiveShadow = false;
          }
        });
        ghostContainer.add(ghost);
        ghostKindLoaded = selectedPropKind;
      }
      ghostContainer.rotation.y = placementRotation;
    };

    // Smooth atmosphere transition state
    let targetRig = ATMOSPHERE_RIGS[propsRef.current.atmosphere];
    const syncAtmosphere = () => {
      targetRig = ATMOSPHERE_RIGS[propsRef.current.atmosphere];
      applyAtmosphereToMaterials(mats, propsRef.current.atmosphere);
      particleMat.color.setHex(targetRig.particleHex);
    };

    // Smooth camera preset transitions (cancelled on user OrbitControls 'start')
    let camTransitionActive = false;
    const flyToPreset = (preset: IslandCameraPreset) => {
      const items = propsRef.current.items;
      const heights = propsRef.current.heights;
      if (preset === 'overview') {
        _targetCamPos.set(22, 18.5, 25);
        _targetLookAt.set(0, 1.1, 0);
      } else if (preset === 'library') {
        const lib = items.find((i) => i.kind === 'grand-library');
        const lx = lib ? lib.x : -1.2;
        const lz = lib ? lib.z : -2.4;
        const ly = sampleGroundHeight(heights, gridN, lx, lz);
        _targetCamPos.set(lx + 7.5, ly + 6.5, lz + 9.5);
        _targetLookAt.set(lx, ly + 1.6, lz);
      } else if (preset === 'harbour') {
        const pier = items.find((i) => i.kind === 'harbour-pier');
        const px = pier ? pier.x : 6.2;
        const pz = pier ? pier.z : 6.8;
        _targetCamPos.set(px + 9.5, 6.2, pz + 9.5);
        _targetLookAt.set(px, 0.8, pz);
      } else {
        const cot = items.find((i) => i.kind === 'writers-cottage' || i.kind === 'bookshop-pavilion');
        const cx = cot ? cot.x : 3.5;
        const cz = cot ? cot.z : 1.0;
        const cy = sampleGroundHeight(heights, gridN, cx, cz);
        _targetCamPos.set(cx + 8.0, cy + 6.8, cz + 8.5);
        _targetLookAt.set(cx, cy + 1.2, cz);
      }
      camTransitionActive = true;
    };

    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });

    sceneBridgeRef.current = {
      syncTerrain,
      syncItems,
      syncGhost,
      syncAtmosphere,
      flyToPreset,
    };

    syncTerrain();
    syncItems();
    syncGhost();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer interaction handling (sculpt drag, paint drag, make click, explore pick, erase pick)
    let isBrushing = false;
    let lastStrokeTime = 0;
    let lastHoverTime = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updateMouseFromEvent = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastTerrain = (): THREE.Vector3 | null => {
      _raycaster.setFromCamera(_mouseNdc, camera);
      const hits = _raycaster.intersectObject(terrainMesh, false);
      if (hits.length > 0) return hits[0].point;
      return null;
    };

    const raycastItems = (): string | null => {
      _raycaster.setFromCamera(_mouseNdc, camera);
      const hits = _raycaster.intersectObjects(itemsGroup.children, true);
      for (const hit of hits) {
        const id = hit.object.userData?.itemId;
        if (typeof id === 'string') return id;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      updateMouseFromEvent(e);
      const mode = propsRef.current.mode;

      if (mode === 'sculpt' || mode === 'paint') {
        const pt = raycastTerrain();
        if (pt) {
          isBrushing = true;
          controls.enabled = false;
          lastStrokeTime = performance.now();
          propsRef.current.onBrushStroke(pt.x, pt.z, true);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      updateMouseFromEvent(e);
      const { mode, brushRadius, placementRotation } = propsRef.current;

      if (isBrushing && (mode === 'sculpt' || mode === 'paint')) {
        if (now - lastStrokeTime >= 42) {
          const pt = raycastTerrain();
          if (pt) {
            lastStrokeTime = now;
            brushRing.position.set(pt.x, pt.y + 0.14, pt.z);
            brushRing.scale.setScalar(brushRadius);
            brushRing.visible = true;
            propsRef.current.onBrushStroke(pt.x, pt.z, false);
          }
        }
        return;
      }

      if (now - lastHoverTime < 40) return;
      lastHoverTime = now;

      if (mode === 'sculpt' || mode === 'paint') {
        ghostContainer.visible = false;
        const pt = raycastTerrain();
        if (pt) {
          brushRing.position.set(pt.x, pt.y + 0.14, pt.z);
          brushRing.scale.setScalar(brushRadius);
          brushRing.visible = true;
          renderer.domElement.style.cursor = 'crosshair';
        } else {
          brushRing.visible = false;
          renderer.domElement.style.cursor = 'grab';
        }
      } else if (mode === 'make') {
        brushRing.visible = false;
        const pt = raycastTerrain();
        if (pt && Math.abs(pt.x) < ISLAND_HALF_SIZE - 1.5 && Math.abs(pt.z) < ISLAND_HALF_SIZE - 1.5) {
          syncGhost();
          ghostContainer.position.set(pt.x, Math.max(ISLAND_WATER_LEVEL - 0.08, pt.y), pt.z);
          ghostContainer.rotation.y = placementRotation;
          ghostContainer.visible = true;
          renderer.domElement.style.cursor = 'copy';
        } else {
          ghostContainer.visible = false;
          renderer.domElement.style.cursor = 'grab';
        }
      } else {
        brushRing.visible = false;
        ghostContainer.visible = false;
        const hitItemId = raycastItems();
        renderer.domElement.style.cursor = hitItemId
          ? mode === 'erase'
            ? 'not-allowed'
            : 'pointer'
          : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isBrushing) {
        isBrushing = false;
        controls.enabled = true;
        propsRef.current.onBrushStrokeEnd();
        return;
      }
      if (e.button !== 0) return;
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist > 7) return; // Ignore orbit drags

      updateMouseFromEvent(e);
      const { mode } = propsRef.current;

      if (mode === 'make') {
        const pt = raycastTerrain();
        if (pt && Math.abs(pt.x) < ISLAND_HALF_SIZE - 1.5 && Math.abs(pt.z) < ISLAND_HALF_SIZE - 1.5) {
          propsRef.current.onPlaceItem(pt.x, pt.z);
        }
      } else if (mode === 'erase') {
        const hitId = raycastItems();
        if (hitId) {
          propsRef.current.onEraseItem(hitId);
        }
      } else if (mode === 'explore') {
        const hitId = raycastItems();
        propsRef.current.onSelectItem(hitId);
      }
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError('3D graphics context paused. Reload or click back to restore.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(320, mountEl.clientWidth || 960);
      const h = Math.max(240, mountEl.clientHeight || 640);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(mountEl);

    // Frame loop with software-WebGL afterDraw(tick) pacing so SwiftShader never stalls
    let disposed = false;
    let frameId = 0;
    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;

      waterUniforms.uTime.value = elapsed;

      // Smoothly damp atmosphere colors & sun direction
      const dampAlpha = 1 - Math.exp(-3.2 * dt);
      _tmpSky.setHex(targetRig.skyHex);
      _tmpFog.setHex(targetRig.fogHex);
      _tmpSun.setHex(targetRig.sunHex);
      _tmpHemiSky.setHex(targetRig.hemiSkyHex);
      _tmpHemiGround.setHex(targetRig.hemiGroundHex);
      _tmpWater.setHex(targetRig.waterHex);

      (scene.background as THREE.Color).lerp(_tmpSky, dampAlpha);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_tmpFog, dampAlpha);
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetRig.fogDensity, dampAlpha);
      }
      sunLight.color.lerp(_tmpSun, dampAlpha);
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, targetRig.sunIntensity, dampAlpha);
      sunLight.position.x = THREE.MathUtils.lerp(sunLight.position.x, targetRig.sunPos[0], dampAlpha);
      sunLight.position.y = THREE.MathUtils.lerp(sunLight.position.y, targetRig.sunPos[1], dampAlpha);
      sunLight.position.z = THREE.MathUtils.lerp(sunLight.position.z, targetRig.sunPos[2], dampAlpha);
      hemiLight.color.lerp(_tmpHemiSky, dampAlpha);
      hemiLight.groundColor.lerp(_tmpHemiGround, dampAlpha);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetRig.hemiIntensity, dampAlpha);
      waterMat.color.lerp(_tmpWater, dampAlpha);

      // Animate lighthouse beacons, bobbing harbour boats, swaying maple canopies, and drifting leaves
      for (const beacon of animatedBeacons) {
        beacon.rotation.y = elapsed * 0.55;
      }
      for (let i = 0; i < animatedBoats.length; i += 1) {
        const boat = animatedBoats[i];
        boat.position.y = 0.14 + Math.sin(elapsed * 1.45 + i) * 0.065;
        boat.rotation.z = Math.sin(elapsed * 1.15 + i * 1.3) * 0.06;
        boat.rotation.x = Math.cos(elapsed * 0.95 + i) * 0.035;
      }
      for (let i = 0; i < animatedCanopies.length; i += 1) {
        animatedCanopies[i].rotation.z = Math.sin(elapsed * 0.9 + i * 1.7) * 0.025;
      }

      const pPos = particleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i += 1) {
        const seed = particleSeeds[i];
        let y = pPos.getY(i) - dt * 0.18;
        if (y < 0.7) y = 9.5 + (seed % 2);
        const x = pPos.getX(i) + Math.sin(elapsed * 0.55 + seed) * dt * 0.25;
        pPos.setXY(i, x > 18 ? -18 : x < -18 ? 18 : x, y);
      }
      pPos.needsUpdate = true;

      // Smooth camera preset glide
      if (camTransitionActive) {
        const camAlpha = 1 - Math.exp(-5.0 * dt);
        camera.position.lerp(_targetCamPos, camAlpha);
        controls.target.lerp(_targetLookAt, camAlpha);
        if (
          camera.position.distanceToSquared(_targetCamPos) < 0.05 &&
          controls.target.distanceToSquared(_targetLookAt) < 0.05
        ) {
          camTransitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      mats.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      bumpTex.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      seabedGeo.dispose();
      seabedMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      particleTex.dispose();
      selectionRingGeo.dispose();
      selectionRingMat.dispose();
      brushRingGeo.dispose();
      brushRingMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      sceneBridgeRef.current = null;
    };
  }, []);

  // Reactive bridges into the persistent Three.js scene
  useEffect(() => {
    sceneBridgeRef.current?.syncTerrain();
  }, [props.terrainVersion]);

  useEffect(() => {
    sceneBridgeRef.current?.syncItems();
  }, [props.items, props.selectedItemId]);

  useEffect(() => {
    sceneBridgeRef.current?.syncGhost();
  }, [props.selectedPropKind, props.placementRotation, props.mode]);

  useEffect(() => {
    sceneBridgeRef.current?.syncAtmosphere();
  }, [props.atmosphere]);

  useEffect(() => {
    if (props.cameraPresetRequest) {
      sceneBridgeRef.current?.flyToPreset(props.cameraPresetRequest.preset);
    }
  }, [props.cameraPresetRequest]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#181716] text-[var(--text-primary)] p-8 text-center">
        <div className="max-w-md space-y-2">
          <p className="font-editorial text-xl">October Island 3D View Paused</p>
          <p className="text-sm text-[var(--text-secondary)]">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="october-island-canvas"
      data-mode={props.mode}
      data-atmosphere={props.atmosphere}
      data-items-count={props.items.length}
      className="w-full h-full relative overflow-hidden select-none"
    />
  );
};
