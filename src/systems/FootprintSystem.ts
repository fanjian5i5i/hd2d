import * as THREE from 'three';
import type { AnimalSpeciesId } from '../assets/FarmCatalog';
import type { FarmAnimal } from '../entities/FarmAnimal';
import type { FarmWorld } from '../world/FarmWorld';

export type FootprintKind = 'boot' | 'hoof' | 'bird' | 'paw';

interface FootprintStamp {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  age: number;
  maxAge: number;
  baseOpacity: number;
  active: boolean;
}

interface MotionTracker {
  lastX: number;
  lastZ: number;
  distanceAccum: number;
  stepSide: 1 | -1;
}

function makePixelTexture(draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 12;
  canvas.height = 12;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for footprint texture');
  }
  ctx.imageSmoothingEnabled = false;
  draw(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBootTexture(): THREE.CanvasTexture {
  return makePixelTexture((ctx) => {
    // Soft depression halo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(3, 1, 6, 10);
    // Front sole (pointing along +Z / forward)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fillRect(4, 1, 4, 1);
    ctx.fillRect(3, 2, 6, 4);
    ctx.fillRect(4, 6, 4, 1);
    // Distinct heel block
    ctx.fillRect(4, 8, 4, 3);
  });
}

function createHoofTexture(): THREE.CanvasTexture {
  return makePixelTexture((ctx) => {
    // Outer curved/cloven hoof wall
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fillRect(3, 2, 2, 7);
    ctx.fillRect(7, 2, 2, 7);
    ctx.fillRect(4, 1, 4, 2);
    ctx.fillRect(2, 4, 1, 4);
    ctx.fillRect(9, 4, 1, 4);
    // Soft frog/center depression
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(5, 3, 2, 5);
  });
}

function createBirdTexture(): THREE.CanvasTexture {
  return makePixelTexture((ctx) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    // Center toe
    ctx.fillRect(5, 1, 2, 7);
    // Left splayed toe
    ctx.fillRect(2, 3, 2, 2);
    ctx.fillRect(3, 5, 2, 2);
    // Right splayed toe
    ctx.fillRect(8, 3, 2, 2);
    ctx.fillRect(7, 5, 2, 2);
    // Back spur
    ctx.fillRect(5, 9, 2, 2);
  });
}

function createPawTexture(): THREE.CanvasTexture {
  return makePixelTexture((ctx) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    // 3 toe beans
    ctx.fillRect(2, 3, 2, 2);
    ctx.fillRect(5, 1, 2, 2);
    ctx.fillRect(8, 3, 2, 2);
    // Main central pad
    ctx.fillRect(3, 6, 6, 4);
    ctx.fillRect(4, 5, 4, 1);
  });
}

function getAnimalFootprintProfile(speciesId: AnimalSpeciesId, isBaby: boolean): {
  kind: FootprintKind;
  scale: number;
  spacing: number;
  lateralOffset: number;
} {
  const babyMult = isBaby ? 0.68 : 1.0;
  switch (speciesId) {
    case 'horse':
    case 'cow':
      return {
        kind: 'hoof',
        scale: 0.25 * babyMult,
        spacing: 0.56 * babyMult,
        lateralOffset: 0.14 * babyMult,
      };
    case 'donkey':
    case 'pig':
    case 'sheep':
    case 'goat':
      return {
        kind: 'hoof',
        scale: 0.19 * babyMult,
        spacing: 0.46 * babyMult,
        lateralOffset: 0.1 * babyMult,
      };
    case 'chicken':
    case 'duck':
    case 'turkey':
      return {
        kind: 'bird',
        scale: 0.15 * babyMult,
        spacing: 0.36 * babyMult,
        lateralOffset: 0.06 * babyMult,
      };
    case 'rabbit':
    default:
      return {
        kind: 'paw',
        scale: 0.15 * babyMult,
        spacing: 0.38 * babyMult,
        lateralOffset: 0.06 * babyMult,
      };
  }
}

export class FootprintSystem {
  readonly group = new THREE.Group();

  private readonly maxStamps = 420;
  private readonly stampLifetime = 24;
  private readonly fadeWindow = 6;
  private readonly maxAnimalStampDistance = 28;

  private readonly textures: Record<FootprintKind, THREE.CanvasTexture>;
  private readonly stampGeo: THREE.PlaneGeometry;
  private readonly pool: FootprintStamp[] = [];
  private nextIndex = 0;

  private readonly trackers = new WeakMap<object, MotionTracker>();

  constructor() {
    this.textures = {
      boot: createBootTexture(),
      hoof: createHoofTexture(),
      bird: createBirdTexture(),
      paw: createPawTexture(),
    };

    this.stampGeo = new THREE.PlaneGeometry(1, 1);
    this.stampGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < this.maxStamps; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.boot,
        color: 0x4c361e,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(this.stampGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        age: 0,
        maxAge: this.stampLifetime,
        baseOpacity: 0,
        active: false,
      });
    }
  }

  reset(): void {
    for (const stamp of this.pool) {
      stamp.active = false;
      stamp.age = 0;
      stamp.mesh.visible = false;
    }
  }

  recordFarmerStep(
    farmerKey: object,
    px: number,
    pz: number,
    world: FarmWorld,
    isRainy: boolean,
  ): void {
    this.recordEntityMotion(farmerKey, px, pz, 'boot', 0.22, 0.42, 0.1, world, isRainy);
  }

  recordAnimalStep(
    animal: FarmAnimal,
    focusX: number,
    focusZ: number,
    world: FarmWorld,
    isRainy: boolean,
  ): void {
    if (animal.isCarried()) return;
    const px = animal.group.position.x;
    const pz = animal.group.position.z;
    const dxFocus = px - focusX;
    const dzFocus = pz - focusZ;
    if (dxFocus * dxFocus + dzFocus * dzFocus > this.maxAnimalStampDistance * this.maxAnimalStampDistance) {
      // Keep tracker synced without burning stamps far offscreen
      const tracker = this.trackers.get(animal);
      if (tracker) {
        tracker.lastX = px;
        tracker.lastZ = pz;
        tracker.distanceAccum = 0;
      }
      return;
    }

    const profile = getAnimalFootprintProfile(animal.speciesId, animal.isBaby);
    this.recordEntityMotion(
      animal,
      px,
      pz,
      profile.kind,
      profile.scale,
      profile.spacing,
      profile.lateralOffset,
      world,
      isRainy,
    );
  }

  private recordEntityMotion(
    entityKey: object,
    px: number,
    pz: number,
    kind: FootprintKind,
    scale: number,
    spacing: number,
    lateralOffset: number,
    world: FarmWorld,
    isRainy: boolean,
  ): void {
    let tracker = this.trackers.get(entityKey);
    if (!tracker) {
      tracker = { lastX: px, lastZ: pz, distanceAccum: 0, stepSide: 1 };
      this.trackers.set(entityKey, tracker);
      return;
    }

    const dx = px - tracker.lastX;
    const dz = pz - tracker.lastZ;
    const moved = Math.hypot(dx, dz);
    tracker.lastX = px;
    tracker.lastZ = pz;

    if (moved < 0.002) return;
    if (moved > 3.5) {
      tracker.distanceAccum = 0;
      return;
    }

    tracker.distanceAccum += moved;
    if (tracker.distanceAccum < spacing) return;
    tracker.distanceAccum = tracker.distanceAccum % spacing;

    const dirX = dx / moved;
    const dirZ = dz / moved;
    // Perpendicular right vector in XZ plane
    const perpX = -dirZ;
    const perpZ = dirX;
    const side = tracker.stepSide;
    tracker.stepSide = side === 1 ? -1 : 1;

    const sx = px + perpX * lateralOffset * side;
    const sz = pz + perpZ * lateralOffset * side;
    const yaw = Math.atan2(dirX, dirZ);

    this.stampAt(sx, sz, yaw, kind, scale, world, isRainy);
  }

  private stampAt(
    wx: number,
    wz: number,
    yaw: number,
    kind: FootprintKind,
    scale: number,
    world: FarmWorld,
    isRainy: boolean,
  ): void {
    const surface = world.getSurfaceKindAt(wx, wz);
    if (surface === 'water' || surface === 'paver') return;

    let colorHex = 0x3c5228;
    let opacity = 0.36;

    if (surface === 'snow') {
      // Crisp dark-blue/slate depressions in snow & tundra
      colorHex = 0x5c7c9c;
      opacity = 0.72;
    } else if (surface === 'farmland' || surface === 'dirt') {
      // Muddy brown prints on dirt & tilled soil
      colorHex = isRainy ? 0x291508 : 0x452813;
      opacity = isRainy ? 0.78 : 0.6;
    } else if (surface === 'sand') {
      // Warm recessed prints on sand
      colorHex = 0x9c7b46;
      opacity = isRainy ? 0.66 : 0.5;
    } else {
      // Grass / meadow / forest moss: subtle on dry days, muddy in rain
      colorHex = isRainy ? 0x331f0e : 0x385026;
      opacity = isRainy ? 0.62 : 0.34;
    }

    const idx = this.nextIndex;
    this.nextIndex = (this.nextIndex + 1) % this.maxStamps;
    const stamp = this.pool[idx];

    const groundY = world.getTerrainHeightAt(wx, wz);
    const yLift = 0.019 + (idx % 7) * 0.00025;
    stamp.mesh.position.set(wx, groundY + yLift, wz);
    stamp.mesh.scale.set(scale, 1, scale * (kind === 'boot' ? 1.25 : 1.0));
    world.alignObjectToSlope(stamp.mesh, wx, wz, yaw);

    const mat = stamp.mesh.material;
    const tex = this.textures[kind];
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
    mat.color.setHex(colorHex);
    mat.opacity = opacity;
    stamp.mesh.visible = true;
    stamp.age = 0;
    stamp.maxAge = this.stampLifetime;
    stamp.baseOpacity = opacity;
    stamp.active = true;
  }

  update(delta: number): void {
    for (const stamp of this.pool) {
      if (!stamp.active) continue;
      stamp.age += delta;
      if (stamp.age >= stamp.maxAge) {
        stamp.active = false;
        stamp.mesh.visible = false;
        continue;
      }
      const remaining = stamp.maxAge - stamp.age;
      if (remaining < this.fadeWindow) {
        stamp.mesh.material.opacity = stamp.baseOpacity * (remaining / this.fadeWindow);
      }
    }
  }

  dispose(): void {
    this.stampGeo.dispose();
    for (const tex of Object.values(this.textures)) {
      tex.dispose();
    }
    for (const stamp of this.pool) {
      stamp.mesh.material.dispose();
    }
  }
}
