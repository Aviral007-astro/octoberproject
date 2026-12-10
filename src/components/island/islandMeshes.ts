import * as THREE from 'three';
import { IslandAtmosphere, IslandPropKind } from '../../types';

export interface IslandMaterialLibrary {
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  timberLight: THREE.MeshStandardMaterial;
  creamPlaster: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  lighthouseRed: THREE.MeshStandardMaterial;
  lighthouseCream: THREE.MeshStandardMaterial;
  awningCream: THREE.MeshStandardMaterial;
  bookSpineWarm: THREE.MeshStandardMaterial;
  bookSpineTeal: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  beaconBeam: THREE.MeshBasicMaterial;
  trunkBark: THREE.MeshStandardMaterial;
  mapleCrimson: THREE.MeshStandardMaterial;
  mapleAmber: THREE.MeshStandardMaterial;
  mapleOchre: THREE.MeshStandardMaterial;
  pineDeep: THREE.MeshStandardMaterial;
  pineSage: THREE.MeshStandardMaterial;
  mossStone: THREE.MeshStandardMaterial;
  boatHull: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  ghostValid: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(18, 14, 10, 0.55)');
    grad.addColorStop(0.55, 'rgba(18, 14, 10, 0.22)');
    grad.addColorStop(1, 'rgba(18, 14, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTerrainMicroReliefTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    let seed = 1337;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967295;
    };
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(110 + rand() * 44);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  return tex;
}

export function createIslandMaterialLibrary(): IslandMaterialLibrary {
  const contactTex = createContactShadowTexture();

  const lib: IslandMaterialLibrary = {
    stone: new THREE.MeshStandardMaterial({ color: 0xb7aa98, roughness: 0.88, metalness: 0.04 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: 0x6c665f, roughness: 0.9, metalness: 0.06 }),
    timber: new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.82, metalness: 0.05 }),
    timberLight: new THREE.MeshStandardMaterial({ color: 0x8f6645, roughness: 0.78, metalness: 0.04 }),
    creamPlaster: new THREE.MeshStandardMaterial({ color: 0xebe0cc, roughness: 0.85, metalness: 0.02 }),
    terracottaRoof: new THREE.MeshStandardMaterial({ color: 0xa44b32, roughness: 0.62, metalness: 0.08 }),
    slateRoof: new THREE.MeshStandardMaterial({ color: 0x3b444d, roughness: 0.56, metalness: 0.14 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.82 }),
    wroughtIron: new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.42, metalness: 0.72 }),
    lighthouseRed: new THREE.MeshStandardMaterial({ color: 0xb64034, roughness: 0.58, metalness: 0.08 }),
    lighthouseCream: new THREE.MeshStandardMaterial({ color: 0xf1e7d4, roughness: 0.72, metalness: 0.04 }),
    awningCream: new THREE.MeshStandardMaterial({ color: 0xf2e4c9, roughness: 0.8, metalness: 0.02 }),
    bookSpineWarm: new THREE.MeshStandardMaterial({ color: 0x9f3f2c, roughness: 0.65, metalness: 0.08 }),
    bookSpineTeal: new THREE.MeshStandardMaterial({ color: 0x2f6865, roughness: 0.65, metalness: 0.08 }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xf4b350,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.1,
    }),
    beaconBeam: new THREE.MeshBasicMaterial({
      color: 0xffd584,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    trunkBark: new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.92, metalness: 0.02 }),
    mapleCrimson: new THREE.MeshStandardMaterial({ color: 0xb8442a, roughness: 0.78, metalness: 0.03 }),
    mapleAmber: new THREE.MeshStandardMaterial({ color: 0xd87c2b, roughness: 0.76, metalness: 0.03 }),
    mapleOchre: new THREE.MeshStandardMaterial({ color: 0xe0a43b, roughness: 0.76, metalness: 0.03 }),
    pineDeep: new THREE.MeshStandardMaterial({ color: 0x264836, roughness: 0.84, metalness: 0.03 }),
    pineSage: new THREE.MeshStandardMaterial({ color: 0x355c43, roughness: 0.82, metalness: 0.03 }),
    mossStone: new THREE.MeshStandardMaterial({ color: 0x627058, roughness: 0.9, metalness: 0.04 }),
    boatHull: new THREE.MeshStandardMaterial({ color: 0x7e4d30, roughness: 0.68, metalness: 0.06 }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
    ghostValid: new THREE.MeshStandardMaterial({
      color: 0xe6b462,
      transparent: true,
      opacity: 0.45,
      roughness: 0.35,
      metalness: 0.1,
      depthWrite: false,
    }),
    textures: [contactTex],
    dispose() {
      const mats = Object.values(lib).filter((v): v is THREE.Material => v instanceof THREE.Material);
      mats.forEach((m) => m.dispose());
      lib.textures.forEach((t) => t.dispose());
    },
  };

  return lib;
}

export function applyAtmosphereToMaterials(
  mats: IslandMaterialLibrary,
  atmosphere: IslandAtmosphere
): void {
  if (atmosphere === 'starlit-night') {
    mats.windowGlow.emissiveIntensity = 1.9;
    mats.beaconBeam.opacity = 0.28;
  } else if (atmosphere === 'autumn-dusk') {
    mats.windowGlow.emissiveIntensity = 1.35;
    mats.beaconBeam.opacity = 0.22;
  } else if (atmosphere === 'morning-mist') {
    mats.windowGlow.emissiveIntensity = 0.75;
    mats.beaconBeam.opacity = 0.14;
  } else {
    mats.windowGlow.emissiveIntensity = 0.55;
    mats.beaconBeam.opacity = 0.11;
  }
}

function addShadowDisc(group: THREE.Group, mats: IslandMaterialLibrary, radius: number): void {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), mats.contactShadow);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  disc.renderOrder = 2;
  group.add(disc);
}

function enableShadows(group: THREE.Group, castShadow: boolean): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material !== undefined) {
      if (obj.geometry instanceof THREE.CircleGeometry) return;
      obj.castShadow = castShadow;
      obj.receiveShadow = true;
    }
  });
}

/**
 * Builds composite 3–12 part procedural 3D October models pivoted cleanly at bottom-center (y = 0).
 */
export function buildIslandPropMesh(
  kind: IslandPropKind,
  mats: IslandMaterialLibrary,
  castShadow: boolean
): THREE.Group {
  const root = new THREE.Group();
  root.userData.propKind = kind;

  if (kind === 'grand-library') {
    // 1. Stone foundation plinth + front steps
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.48, 3.2), mats.stoneDark);
    plinth.position.y = 0.24;
    root.add(plinth);

    const steps = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.24, 0.65), mats.stone);
    steps.position.set(0, 0.12, 1.82);
    root.add(steps);

    // 2. Main stone & warm plaster hall
    const hall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.0, 2.7), mats.creamPlaster);
    hall.position.y = 1.48;
    root.add(hall);

    // 3. Timber corner pilasters
    const pilasterGeo = new THREE.BoxGeometry(0.24, 2.04, 0.24);
    for (const sx of [-1.82, 1.82]) {
      for (const sz of [-1.28, 1.28]) {
        const p = new THREE.Mesh(pilasterGeo, mats.timber);
        p.position.set(sx, 1.5, sz);
        root.add(p);
      }
    }

    // 4. Steep gabled slate roof using ExtrudeGeometry
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.15, 0);
    gableShape.lineTo(0, 1.65);
    gableShape.lineTo(2.15, 0);
    gableShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 3.1,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    roofGeo.center();
    const roof = new THREE.Mesh(roofGeo, mats.slateRoof);
    roof.position.set(0, 3.22, 0);
    root.add(roof);

    // 5. Front portico canopy & brass-trimmed arched doorway
    const porticoRoof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.72, 4), mats.terracottaRoof);
    porticoRoof.rotation.y = Math.PI / 4;
    porticoRoof.position.set(0, 2.38, 1.62);
    root.add(porticoRoof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.28, 0.14), mats.timber);
    door.position.set(0, 1.12, 1.36);
    root.add(door);

    const roseWindow = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 16), mats.windowGlow);
    roseWindow.rotation.x = Math.PI / 2;
    roseWindow.position.set(0, 2.95, 1.56);
    root.add(roseWindow);

    // 6. Glowing library reading windows along front & sides
    const winGeo = new THREE.BoxGeometry(0.52, 0.88, 0.12);
    for (const wx of [-1.18, 1.18]) {
      const wFront = new THREE.Mesh(winGeo, mats.windowGlow);
      wFront.position.set(wx, 1.52, 1.36);
      root.add(wFront);
      const wBack = new THREE.Mesh(winGeo, mats.windowGlow);
      wBack.position.set(wx, 1.52, -1.36);
      root.add(wBack);
    }

    // 7. Lantern cupola + brass weathervane finial on ridge
    const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.56, 8), mats.timber);
    cupolaBase.position.set(0, 4.15, 0);
    root.add(cupolaBase);

    const cupolaGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.38, 8), mats.windowGlow);
    cupolaGlass.position.set(0, 4.55, 0);
    root.add(cupolaGlass);

    const cupolaCap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.55, 8), mats.brass);
    cupolaCap.position.set(0, 4.98, 0);
    root.add(cupolaCap);

    // 8. Chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 0.42), mats.stoneDark);
    chimney.position.set(1.25, 3.65, -0.65);
    root.add(chimney);

    addShadowDisc(root, mats, 2.9);
  } else if (kind === 'writers-cottage') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.32, 2.1), mats.stoneDark);
    base.position.y = 0.16;
    root.add(base);

    const walls = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.48, 1.88), mats.creamPlaster);
    walls.position.y = 1.06;
    root.add(walls);

    const gable = new THREE.Shape();
    gable.moveTo(-1.38, 0);
    gable.lineTo(0, 1.25);
    gable.lineTo(1.38, 0);
    gable.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(gable, {
      depth: 2.24,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    roofGeo.center();
    const roof = new THREE.Mesh(roofGeo, mats.terracottaRoof);
    roof.position.set(0, 2.38, 0);
    root.add(roof);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.45, 0.38), mats.stone);
    chimney.position.set(0.75, 2.62, -0.35);
    root.add(chimney);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.98, 0.12), mats.timber);
    door.position.set(-0.42, 0.82, 0.95);
    root.add(door);

    const studyWin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.62, 0.12), mats.windowGlow);
    studyWin.position.set(0.48, 1.15, 0.95);
    root.add(studyWin);

    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.56), mats.windowGlow);
    sideWin.position.set(1.14, 1.15, 0);
    root.add(sideWin);

    const porch = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.62), mats.timberLight);
    porch.position.set(-0.42, 0.22, 1.25);
    root.add(porch);

    addShadowDisc(root, mats, 1.9);
  } else if (kind === 'lighthouse') {
    const rockyBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.48, 0.65, 10), mats.stoneDark);
    rockyBase.position.y = 0.32;
    root.add(rockyBase);

    // Striped tapered tower in 4 bands
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.02, 1.2, 14), mats.lighthouseCream);
    seg1.position.y = 1.24;
    root.add(seg1);

    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.86, 1.15, 14), mats.lighthouseRed);
    seg2.position.y = 2.41;
    root.add(seg2);

    const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.74, 1.1, 14), mats.lighthouseCream);
    seg3.position.y = 3.53;
    root.add(seg3);

    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.72, 0.24, 14), mats.wroughtIron);
    gallery.position.y = 4.2;
    root.add(gallery);

    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.72, 12), mats.windowGlow);
    lanternGlass.position.y = 4.68;
    root.add(lanternGlass);

    const dome = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.68, 12), mats.lighthouseRed);
    dome.position.y = 5.38;
    root.add(dome);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.brass);
    finial.position.y = 5.76;
    root.add(finial);

    // Keeper's tiny annex at base
    const annex = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.88, 0.95), mats.creamPlaster);
    annex.position.set(1.05, 0.76, 0.2);
    root.add(annex);

    const annexRoof = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.2, 1.08), mats.slateRoof);
    annexRoof.position.set(1.05, 1.28, 0.2);
    annexRoof.rotation.z = -0.18;
    root.add(annexRoof);

    // Rotating beacon sweep rig
    const beaconPivot = new THREE.Group();
    beaconPivot.position.y = 4.68;
    beaconPivot.userData.isBeaconPivot = true;
    const beamGeo = new THREE.ConeGeometry(1.4, 7.5, 14, 1, true);
    beamGeo.translate(0, -3.75, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, mats.beaconBeam);
    beaconPivot.add(beam);
    root.add(beaconPivot);

    addShadowDisc(root, mats, 1.7);
  } else if (kind === 'bookshop-pavilion') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.0), mats.timberLight);
    deck.position.y = 0.11;
    root.add(deck);

    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 1.75, 8);
    for (const px of [-1.1, 1.1]) {
      for (const pz of [-0.82, 0.82]) {
        const post = new THREE.Mesh(postGeo, mats.timber);
        post.position.set(px, 1.08, pz);
        root.add(post);
      }
    }

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.78, 0.65), mats.timber);
    counter.position.set(0, 0.6, -0.35);
    root.add(counter);

    // Miniature book stacks on display table
    const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.28), mats.bookSpineWarm);
    book1.position.set(-0.52, 1.12, -0.35);
    root.add(book1);

    const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.26), mats.bookSpineTeal);
    book2.position.set(0.05, 1.16, -0.35);
    root.add(book2);

    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), mats.brass);
    teapot.position.set(0.62, 1.12, -0.35);
    root.add(teapot);

    // Sloped terracotta + cream awning canopy
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.05, 0.92, 4), mats.terracottaRoof);
    canopy.rotation.y = Math.PI / 4;
    canopy.position.y = 2.32;
    root.add(canopy);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), mats.windowGlow);
    lantern.position.set(0, 1.74, 0.45);
    root.add(lantern);

    addShadowDisc(root, mats, 1.8);
  } else if (kind === 'reading-bench') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.48), mats.timberLight);
    seat.position.set(0, 0.48, 0);
    root.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 0.1), mats.timber);
    back.position.set(0, 0.78, -0.2);
    back.rotation.x = -0.14;
    root.add(back);

    for (const lx of [-0.56, 0.56]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.42), mats.stoneDark);
      leg.position.set(lx, 0.24, 0);
      root.add(leg);
    }

    // Companion wrought-iron lamp post
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.05, 8), mats.wroughtIron);
    pole.position.set(0.95, 1.02, -0.12);
    root.add(pole);

    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), mats.windowGlow);
    lampHead.position.set(0.95, 2.15, -0.12);
    root.add(lampHead);

    const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 4), mats.wroughtIron);
    lampCap.rotation.y = Math.PI / 4;
    lampCap.position.set(0.95, 2.42, -0.12);
    root.add(lampCap);

    // Book left open on bench
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.24), mats.bookSpineWarm);
    book.position.set(-0.22, 0.59, 0.02);
    book.rotation.y = 0.28;
    root.add(book);

    addShadowDisc(root, mats, 1.15);
  } else if (kind === 'story-signpost') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.24, 8), mats.stoneDark);
    plinth.position.y = 0.12;
    root.add(plinth);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.95, 8), mats.timber);
    post.position.y = 1.05;
    root.add(post);

    const board1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.32, 0.1), mats.timberLight);
    board1.position.set(0.22, 1.62, 0.06);
    board1.rotation.y = 0.14;
    root.add(board1);

    const board2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.1), mats.creamPlaster);
    board2.position.set(-0.18, 1.24, -0.04);
    board2.rotation.y = -0.32;
    root.add(board2);

    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.windowGlow);
    lantern.position.set(0.72, 1.4, 0.14);
    root.add(lantern);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.24, 6), mats.brass);
    cap.position.y = 2.12;
    root.add(cap);

    addShadowDisc(root, mats, 0.72);
  } else if (kind === 'harbour-pier') {
    // Timber deck extending out toward +Z
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 4.2), mats.timberLight);
    deck.position.set(0, 0.62, 1.2);
    root.add(deck);

    // Pilings sunk deep into seabed so pier never floats over water
    const pilingGeo = new THREE.CylinderGeometry(0.11, 0.12, 2.8, 8);
    for (const px of [-0.66, 0.66]) {
      for (const pz of [-0.55, 0.85, 2.25, 3.1]) {
        const piling = new THREE.Mesh(pilingGeo, mats.timber);
        piling.position.set(px, -0.42, pz);
        root.add(piling);
      }
    }

    // Pier end lantern bollard
    const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.2, 8), mats.wroughtIron);
    lanternPost.position.set(-0.62, 1.28, 3.05);
    root.add(lanternPost);

    const pierLantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), mats.windowGlow);
    pierLantern.position.set(-0.62, 1.98, 3.05);
    root.add(pierLantern);

    // Moored wooden rowboat (animated bobbing in loop)
    const boatGroup = new THREE.Group();
    boatGroup.position.set(1.55, 0.15, 2.45);
    boatGroup.rotation.y = 0.22;
    boatGroup.userData.isBobbingBoat = true;

    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 1.65, 8), mats.boatHull);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1.0, 1.0, 0.55);
    boatGroup.add(hull);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.22), mats.timberLight);
    bench.position.set(0, 0.14, 0);
    boatGroup.add(bench);

    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6), mats.awningCream);
    oar.rotation.x = Math.PI / 2;
    oar.rotation.z = 0.18;
    oar.position.set(0.18, 0.22, 0.1);
    boatGroup.add(oar);

    root.add(boatGroup);
  } else if (kind === 'maple-tree') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.26, 1.65, 8), mats.trunkBark);
    trunk.position.y = 0.82;
    root.add(trunk);

    const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.85, 6), mats.trunkBark);
    branchL.position.set(-0.28, 1.52, 0.06);
    branchL.rotation.z = 0.58;
    root.add(branchL);

    const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.78, 6), mats.trunkBark);
    branchR.position.set(0.26, 1.56, -0.08);
    branchR.rotation.z = -0.52;
    root.add(branchR);

    const canopy = new THREE.Group();
    canopy.userData.isSwayingCanopy = true;
    canopy.position.y = 1.65;

    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), mats.mapleAmber);
    c1.position.set(0, 0.65, 0);
    c1.scale.set(1.15, 0.82, 1.1);
    canopy.add(c1);

    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), mats.mapleCrimson);
    c2.position.set(-0.65, 0.28, 0.34);
    canopy.add(c2);

    const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.64, 1), mats.mapleOchre);
    c3.position.set(0.62, 0.36, -0.28);
    canopy.add(c3);

    const c4 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), mats.mapleCrimson);
    c4.position.set(0.12, 1.15, 0.14);
    canopy.add(c4);

    root.add(canopy);
    addShadowDisc(root, mats, 1.35);
  } else if (kind === 'pine-tree') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 1.35, 8), mats.trunkBark);
    trunk.position.y = 0.68;
    root.add(trunk);

    const canopy = new THREE.Group();
    canopy.userData.isSwayingCanopy = true;
    canopy.position.y = 1.1;

    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.45, 7), mats.pineDeep);
    tier1.position.y = 0.62;
    canopy.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.32, 7), mats.pineSage);
    tier2.position.y = 1.48;
    tier2.rotation.y = 0.45;
    canopy.add(tier2);

    const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 7), mats.pineDeep);
    tier3.position.y = 2.28;
    tier3.rotation.y = 0.9;
    canopy.add(tier3);

    root.add(canopy);
    addShadowDisc(root, mats, 1.15);
  } else if (kind === 'stone-cairn') {
    const rock1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), mats.stoneDark);
    rock1.position.set(-0.22, 0.42, 0.1);
    rock1.scale.set(1.2, 0.72, 1.0);
    root.add(rock1);

    const rock2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), mats.mossStone);
    rock2.position.set(0.46, 0.28, -0.18);
    rock2.scale.set(1.0, 0.76, 1.15);
    root.add(rock2);

    const stack1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats.stone);
    stack1.position.set(-0.18, 0.92, 0.08);
    stack1.scale.set(1.1, 0.62, 1.0);
    root.add(stack1);

    const stack2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), mats.stone);
    stack2.position.set(-0.16, 1.24, 0.08);
    stack2.scale.set(1.0, 0.65, 0.95);
    root.add(stack2);

    addShadowDisc(root, mats, 1.05);
  }

  enableShadows(root, castShadow);
  return root;
}
