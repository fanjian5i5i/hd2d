import * as THREE from 'three';
import type { Tractor } from '../entities/Tractor';
import type { FarmWorld } from '../world/FarmWorld';

interface TrackStamp {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  age: number;
  maxAge: number;
  baseOpacity: number;
  active: boolean;
}

function createTireTreadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 12;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for tire tread texture');
  }
  ctx.imageSmoothingEnabled = false;

  // Soft pressed rut base down the tire center
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(1, 0, 10, 16);

  // Staggered chunky tractor chevron lugs
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  const rows = [1, 5, 9, 13];
  for (const y of rows) {
    // Left chevron lug
    ctx.fillRect(1, y, 4, 2);
    ctx.fillRect(4, y + 1, 2, 2);
    // Right staggered chevron lug
    ctx.fillRect(7, y + 1, 4, 2);
    ctx.fillRect(6, y + 2, 2, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class TireTrackSystem {
  readonly group = new THREE.Group();

  private readonly maxStamps = 440;
  private readonly stampSpacing = 0.35;
  private readonly stampLifetime = 36;
  private readonly fadeWindow = 8;

  private readonly treadTexture: THREE.CanvasTexture;
  private readonly stampGeo: THREE.PlaneGeometry;
  private readonly pool: TrackStamp[] = [];
  private nextIndex = 0;

  private hasLastPos = false;
  private lastX = 0;
  private lastZ = 0;
  private distanceAccum = 0;

  private readonly leftWheelPos = new THREE.Vector3();
  private readonly rightWheelPos = new THREE.Vector3();

  constructor() {
    this.treadTexture = createTireTreadTexture();
    this.stampGeo = new THREE.PlaneGeometry(0.32, 0.44);
    this.stampGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < this.maxStamps; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.treadTexture,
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
    this.hasLastPos = false;
    this.distanceAccum = 0;
    for (const stamp of this.pool) {
      stamp.active = false;
      stamp.age = 0;
      stamp.mesh.visible = false;
    }
  }

  recordTractorMotion(
    tractor: Tractor,
    world: FarmWorld,
    isRainy: boolean,
  ): void {
    const px = tractor.group.position.x;
    const pz = tractor.group.position.z;

    if (!this.hasLastPos) {
      this.lastX = px;
      this.lastZ = pz;
      this.hasLastPos = true;
      return;
    }

    const moved = Math.hypot(px - this.lastX, pz - this.lastZ);
    this.lastX = px;
    this.lastZ = pz;

    // Ignore teleports / huge jumps
    if (moved > 4.0) {
      this.distanceAccum = 0;
      return;
    }

    this.distanceAccum += moved;
    if (this.distanceAccum < this.stampSpacing) return;
    this.distanceAccum = this.distanceAccum % this.stampSpacing;

    tractor.getRearWheelWorldPositions(this.leftWheelPos, this.rightWheelPos);
    const yaw = tractor.getYaw();

    this.stampAt(this.leftWheelPos.x, this.leftWheelPos.z, yaw, world, isRainy);
    this.stampAt(this.rightWheelPos.x, this.rightWheelPos.z, yaw, world, isRainy);
  }

  private stampAt(
    wx: number,
    wz: number,
    yaw: number,
    world: FarmWorld,
    isRainy: boolean,
  ): void {
    const surface = world.getSurfaceKindAt(wx, wz);
    if (surface === 'water') return;

    let colorHex = 0x4c361e;
    let opacity = 0.62;

    if (surface === 'paver') {
      // Very faint dusty scuff on stone pavers
      colorHex = 0x5c6168;
      opacity = isRainy ? 0.2 : 0.13;
    } else if (surface === 'snow') {
      colorHex = 0x8aa8c4;
      opacity = 0.74;
    } else if (surface === 'sand') {
      colorHex = 0xa68752;
      opacity = isRainy ? 0.72 : 0.6;
    } else if (surface === 'farmland' || surface === 'dirt') {
      colorHex = isRainy ? 0x2e190b : 0x482b15;
      opacity = isRainy ? 0.84 : 0.68;
    } else {
      // Grass / meadow / forest moss
      colorHex = isRainy ? 0x331e0e : 0x4c361e;
      opacity = isRainy ? 0.82 : 0.6;
    }

    const idx = this.nextIndex;
    this.nextIndex = (this.nextIndex + 1) % this.maxStamps;
    const stamp = this.pool[idx];

    // Align to terrain height & slope with tiny cyclic Y lift to prevent z-fighting
    const groundY = world.getTerrainHeightAt(wx, wz);
    const yLift = 0.022 + (idx % 7) * 0.0003;
    stamp.mesh.position.set(wx, groundY + yLift, wz);
    world.alignObjectToSlope(stamp.mesh, wx, wz, yaw);
    stamp.mesh.material.color.setHex(colorHex);
    stamp.mesh.material.opacity = opacity;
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
    for (const stamp of this.pool) {
      this.group.remove(stamp.mesh);
      stamp.mesh.material.dispose();
    }
    this.pool.length = 0;
    this.stampGeo.dispose();
    this.treadTexture.dispose();
  }
}
