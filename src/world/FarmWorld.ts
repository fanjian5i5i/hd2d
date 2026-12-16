import * as THREE from 'three';
import {
  ANIMAL_CATALOG,
  VEGETABLE_BY_ID,
  type AnimalSpeciesId,
  type Gender,
  type VegetableId,
} from '../assets/FarmCatalog';
import type { PixelTextureKit } from '../assets/PixelTextures';
import { PixelSprite } from '../entities/PixelSprite';
import type { CollisionSystem } from '../systems/CollisionSystem';
import type { FeedbackEffects } from '../systems/FeedbackEffects';
import type {
  SavedClearedTile,
  SavedFarmlandTile,
  SavedFence,
  SavedPaver,
  SavedShed,
} from '../game/SaveState';
import { createSeededRandom } from '../utils/random';

type BaseTileType =
  | 'grass'
  | 'grassFlowers'
  | 'forestMoss'
  | 'sand'
  | 'cobble'
  | 'dirt'
  | 'snow'
  | 'frostShore';

export type MinimapTerrainKind =
  | 'water'
  | 'snow'
  | 'forest'
  | 'sand'
  | 'cobble'
  | 'dirt'
  | 'grass';

export interface WildAnimalSpawnSpec {
  id: string;
  chunkKey: string;
  speciesId: AnimalSpeciesId;
  gender: Gender;
  x: number;
  z: number;
  isSnow: boolean;
}

const SNOW_WILD_SPECIES: AnimalSpeciesId[] = [
  'sheep',
  'goat',
  'cow',
  'horse',
  'rabbit',
  'donkey',
];

const WATER_WILD_SPECIES: AnimalSpeciesId[] = [
  'duck',
  'rabbit',
  'sheep',
  'goat',
  'pig',
];

interface SwayingProp {
  mesh: THREE.Object3D;
  phase: number;
  amplitude: number;
}

export interface FarmlandTile {
  key: string;
  tileX: number;
  tileZ: number;
  soilMesh: THREE.Mesh;
  watered: boolean;
  cropId: VegetableId | null;
  stage: 0 | 1 | 2;
  growthTimer: number;
  cropSprite: PixelSprite | null;
}

interface ChoppableTree {
  id: string;
  chunkKey: string;
  x: number;
  z: number;
  hp: number;
  standing: boolean;
  canopyGroup: THREE.Group;
  shakeTimer: number;
}

export type BucketPropKind = 'rock' | 'bush' | 'wildflower' | 'tree' | 'stump' | 'snowdrift';

export interface BucketHarvestHit {
  kind: BucketPropKind;
  x: number;
  z: number;
}

interface GatherableProp {
  id: string;
  kind: 'rock' | 'bush' | 'wildflower' | 'stump' | 'snowdrift';
  x: number;
  z: number;
  radius: number;
  hasCollider: boolean;
  mesh: THREE.Object3D;
  cleared: boolean;
}

interface ChunkLakeSpec {
  cx: number;
  cz: number;
  width: number;
  depth: number;
  isLake: boolean;
  isSnow: boolean;
  waterY: number;
}

interface WorldChunk {
  key: string;
  cx: number;
  cz: number;
  colliderPrefix: string;
  group: THREE.Group;
  trees: ChoppableTree[];
  props: GatherableProp[];
  fish: PondFish[];
  lake: ChunkLakeSpec | null;
  wildSpawns: WildAnimalSpawnSpec[];
  swayingProps: SwayingProp[];
  instancedMeshes: THREE.InstancedMesh[];
  disposableGeos: THREE.BufferGeometry[];
  disposableSprites: PixelSprite[];
}

const CHUNK_SIZE = 16;
const CHUNK_LOAD_RADIUS = 3;

interface PondFish {
  mesh: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

export interface AnimalShed {
  id: string;
  x: number;
  z: number;
  speciesId: AnimalSpeciesId | null;
  breedTimer: number;
  breedDuration: number;
  group: THREE.Group;
}

export class FarmWorld {
  readonly group = new THREE.Group();
  worldSeed: number;

  readonly farmhouseDoorPos = new THREE.Vector3(-6.5, 0, -1.6);
  readonly shippingBinPos = new THREE.Vector3(-3.1, 0, -3.3);
  readonly merchantPos = new THREE.Vector3(0.5, 0, 7.6);
  readonly pondCenter = new THREE.Vector3(7.5, 0, 5.5);
  readonly wellPos = new THREE.Vector3(-1.6, 0, -4.5);

  readonly sheds: AnimalShed[] = [];

  private readonly textures: PixelTextureKit;
  private readonly collision: CollisionSystem;
  private readonly waterTexture: THREE.Texture;
  private readonly swayingProps: SwayingProp[] = [];
  private readonly farmland = new Map<string, FarmlandTile>();
  private readonly placedFences = new Set<string>();
  private readonly placedFenceGroups = new Map<string, THREE.Group>();
  private readonly placedPavers = new Set<string>();
  private readonly placedPaverMeshes = new Map<string, THREE.Mesh>();
  private readonly clearedTerrain = new Map<string, { tileX: number; tileZ: number; mesh: THREE.Mesh }>();
  private readonly choppedTrees = new Set<string>();
  private readonly clearedProps = new Set<string>();
  private readonly extraPondFishColors: Array<'gold' | 'blue'> = [];
  private readonly chunksGroup = new THREE.Group();
  private readonly loadedChunks = new Map<string, WorldChunk>();
  private readonly lakeSpecCache = new Map<string, ChunkLakeSpec | null>();
  private lastCenterChunkX = Number.NaN;
  private lastCenterChunkZ = Number.NaN;

  private readonly fish: PondFish[] = [];
  private readonly porchLight: THREE.PointLight;
  private readonly merchantGroup: THREE.Group;
  private readonly merchantSpriteMesh: THREE.Mesh;
  private readonly windmillBlades: THREE.Group;
  private merchantPresent = false;

  private readonly drySoilMat: THREE.MeshStandardMaterial;
  private readonly wetSoilMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly tileOverlayGeo: THREE.PlaneGeometry;
  private readonly paverSlabGeo: THREE.BoxGeometry;

  // Shared chunk geometries & materials (reused across all streaming chunks)
  private readonly chunkTileGeo: THREE.PlaneGeometry;
  private readonly tileMaterials: Record<BaseTileType, THREE.MeshStandardMaterial>;
  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly foliageMat: THREE.MeshStandardMaterial;
  private readonly pineMat: THREE.MeshStandardMaterial;
  private readonly snowPineMat: THREE.MeshStandardMaterial;
  private readonly snowCapMat: THREE.MeshStandardMaterial;
  private readonly iceRockMat: THREE.MeshStandardMaterial;
  private readonly iceEdgeMat: THREE.MeshStandardMaterial;
  private readonly boulderMat: THREE.MeshStandardMaterial;
  private readonly trunkGeo: THREE.BoxGeometry;
  private readonly oakCanopyGeo1: THREE.BoxGeometry;
  private readonly oakCanopyGeo2: THREE.BoxGeometry;
  private readonly oakCanopyGeo3: THREE.BoxGeometry;
  private readonly pineTierGeo1: THREE.ConeGeometry;
  private readonly pineTierGeo2: THREE.ConeGeometry;
  private readonly pineTierGeo3: THREE.ConeGeometry;
  private readonly snowCapGeo: THREE.ConeGeometry;
  private readonly snowdriftGeo: THREE.DodecahedronGeometry;
  private readonly stumpGeo: THREE.CylinderGeometry;
  private readonly bushGeo: THREE.BoxGeometry;
  private readonly boulderGeo: THREE.DodecahedronGeometry;
  private readonly lakeBedMat: THREE.MeshStandardMaterial;
  private readonly lakeWaterMat: THREE.MeshStandardMaterial;
  private readonly lilyGeo: THREE.CylinderGeometry;
  private readonly lilyMat: THREE.MeshStandardMaterial;
  private readonly fishGeo: THREE.PlaneGeometry;
  private readonly fishGoldMat: THREE.MeshBasicMaterial;
  private readonly fishBlueMat: THREE.MeshBasicMaterial;

  private rippleTimer = 0;

  constructor(textures: PixelTextureKit, collision: CollisionSystem) {
    this.textures = textures;
    this.collision = collision;
    this.waterTexture = textures.water;

    this.drySoilMat = new THREE.MeshStandardMaterial({
      map: textures.tilledSoil,
      roughness: 0.96,
      metalness: 0.0,
    });
    this.wetSoilMat = new THREE.MeshStandardMaterial({
      map: textures.wetTilledSoil,
      roughness: 0.72,
      metalness: 0.04,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodTrim,
      roughness: 0.9,
    });
    this.tileOverlayGeo = new THREE.PlaneGeometry(0.98, 0.98);
    this.tileOverlayGeo.rotateX(-Math.PI / 2);
    this.paverSlabGeo = new THREE.BoxGeometry(0.98, 0.04, 0.98);

    this.chunkTileGeo = new THREE.PlaneGeometry(1, 1);
    this.chunkTileGeo.rotateX(-Math.PI / 2);

    this.tileMaterials = {
      grass: new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.95 }),
      grassFlowers: new THREE.MeshStandardMaterial({ map: textures.grassFlowers, roughness: 0.95 }),
      forestMoss: new THREE.MeshStandardMaterial({ map: textures.forestMoss, roughness: 0.96 }),
      sand: new THREE.MeshStandardMaterial({ map: textures.sand, roughness: 0.92 }),
      cobble: new THREE.MeshStandardMaterial({ map: textures.cobble, roughness: 0.94 }),
      dirt: new THREE.MeshStandardMaterial({ map: textures.dirtPath, roughness: 0.94 }),
      snow: new THREE.MeshStandardMaterial({ map: textures.snow, roughness: 0.88 }),
      frostShore: new THREE.MeshStandardMaterial({ map: textures.frostShore, roughness: 0.78 }),
    };

    this.barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.95 });
    this.foliageMat = new THREE.MeshStandardMaterial({ map: textures.foliage, roughness: 0.9 });
    this.pineMat = new THREE.MeshStandardMaterial({ map: textures.forestMoss, roughness: 0.92 });
    this.snowPineMat = new THREE.MeshStandardMaterial({ map: textures.snowPine, roughness: 0.86 });
    this.snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf0f8ff, roughness: 0.82 });
    this.iceRockMat = new THREE.MeshStandardMaterial({ map: textures.iceRock, roughness: 0.72 });
    this.iceEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xd8f0ff,
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82,
    });
    this.boulderMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.95 });

    this.trunkGeo = new THREE.BoxGeometry(0.5, 1.75, 0.5);
    this.oakCanopyGeo1 = new THREE.BoxGeometry(2.15, 1.15, 2.15);
    this.oakCanopyGeo2 = new THREE.BoxGeometry(1.55, 0.95, 1.55);
    this.oakCanopyGeo3 = new THREE.BoxGeometry(0.9, 0.55, 0.9);
    this.pineTierGeo1 = new THREE.ConeGeometry(1.35, 1.6, 6);
    this.pineTierGeo2 = new THREE.ConeGeometry(1.05, 1.45, 6);
    this.pineTierGeo3 = new THREE.ConeGeometry(0.7, 1.15, 6);
    this.snowCapGeo = new THREE.ConeGeometry(0.68, 0.58, 6);
    this.snowdriftGeo = new THREE.DodecahedronGeometry(0.85, 0);
    this.stumpGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.28, 7);
    this.bushGeo = new THREE.BoxGeometry(0.95, 0.65, 0.95);
    this.boulderGeo = new THREE.DodecahedronGeometry(1.0, 0);

    this.lakeBedMat = new THREE.MeshStandardMaterial({ color: 0x1d4d63, roughness: 0.92 });
    this.lakeWaterMat = new THREE.MeshStandardMaterial({
      map: textures.water,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.74,
      emissive: 0x17526b,
      emissiveIntensity: 0.18,
    });
    this.lilyGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.03, 7);
    this.lilyMat = new THREE.MeshStandardMaterial({ color: 0x4ca64c, roughness: 0.85 });
    this.fishGeo = new THREE.PlaneGeometry(0.68, 0.42);
    this.fishGeo.rotateX(-Math.PI / 2);
    this.fishGoldMat = new THREE.MeshBasicMaterial({
      map: textures.fishGold,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    this.fishBlueMat = new THREE.MeshBasicMaterial({
      map: textures.fishBlue,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });

    this.worldSeed = Math.floor(Math.random() * 900_000) + 100_000;

    // Endless open world — no fixed boundary clamp!
    collision.setWorldBounds(null);

    this.group.add(this.chunksGroup);

    // Central starter farmstead landmarks
    this.buildPond(textures, collision);
    this.porchLight = this.buildFarmhouse(textures, collision);
    this.buildBarnAndSilo(textures, collision);
    this.windmillBlades = this.buildWindmill(textures, collision);
    this.buildGreenhouse(textures, collision);
    this.buildWoodshed(textures, collision);
    this.buildStarterGarden();
    this.buildFences(collision);
    this.buildBackPastureProps(textures, collision);
    this.buildStoneWell(textures, collision);

    const merchantBuilt = this.buildMerchantCart(textures);
    this.merchantGroup = merchantBuilt.group;
    this.merchantSpriteMesh = merchantBuilt.spriteMesh;
    this.group.add(this.merchantGroup);

    // Stream initial chunks around the central farmstead
    this.updateStreaming(0, 0);
  }

  private tileKey(tileX: number, tileZ: number): string {
    return `${tileX.toFixed(1)},${tileZ.toFixed(1)}`;
  }

  getFarmlandAt(tileX: number, tileZ: number): FarmlandTile | undefined {
    return this.farmland.get(this.tileKey(tileX, tileZ));
  }

  canTillAt(tileX: number, tileZ: number): boolean {
    const key = this.tileKey(tileX, tileZ);
    if (this.farmland.has(key) || this.placedFences.has(key) || this.placedPavers.has(key)) {
      return false;
    }
    if (this.collision.isPointBlocked(tileX, tileZ, 0.35)) return false;
    if (this.isOnFarmhousePorch(tileX, tileZ)) return false;
    return true;
  }

  tillTile(tileX: number, tileZ: number): boolean {
    if (!this.canTillAt(tileX, tileZ)) return false;
    const key = this.tileKey(tileX, tileZ);
    const soilGeo = this.buildConformingTileGeometry(tileX, tileZ, 0.98, 0.015);
    const soilMesh = new THREE.Mesh(soilGeo, this.drySoilMat);
    soilMesh.receiveShadow = true;
    this.group.add(soilMesh);

    this.farmland.set(key, {
      key,
      tileX,
      tileZ,
      soilMesh,
      watered: false,
      cropId: null,
      stage: 0,
      growthTimer: 0,
      cropSprite: null,
    });
    return true;
  }

  plantCrop(tileX: number, tileZ: number, vegId: VegetableId): boolean {
    const plot = this.farmland.get(this.tileKey(tileX, tileZ));
    if (!plot || plot.cropId !== null) return false;
    plot.cropId = vegId;
    plot.stage = 0;
    plot.growthTimer = 0;
    this.refreshCropSprite(plot);
    return true;
  }

  waterTile(tileX: number, tileZ: number): boolean {
    const plot = this.farmland.get(this.tileKey(tileX, tileZ));
    if (!plot || plot.watered) return false;
    plot.watered = true;
    plot.soilMesh.material = this.wetSoilMat;
    return true;
  }

  harvestCrop(tileX: number, tileZ: number): VegetableId | null {
    const plot = this.farmland.get(this.tileKey(tileX, tileZ));
    if (!plot || !plot.cropId || plot.stage < 2) return null;
    const harvested = plot.cropId;
    if (plot.cropSprite) {
      this.group.remove(plot.cropSprite.mesh);
      plot.cropSprite.mesh.geometry.dispose();
      plot.cropSprite.mesh.material.dispose();
      plot.cropSprite = null;
    }
    plot.cropId = null;
    plot.stage = 0;
    plot.growthTimer = 0;
    plot.watered = false;
    plot.soilMesh.material = this.drySoilMat;
    return harvested;
  }

  findTreeNear(x: number, z: number, maxDist = 1.65): ChoppableTree | null {
    let best: ChoppableTree | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const chunk of this.loadedChunks.values()) {
      for (const tree of chunk.trees) {
        if (!tree.standing) continue;
        const dx = tree.x - x;
        const dz = tree.z - z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = tree;
        }
      }
    }
    return best;
  }

  chopTree(tree: ChoppableTree): { felled: boolean; remainingHp: number; woodGained: number } {
    tree.hp -= 1;
    tree.shakeTimer = 0.28;
    if (tree.hp > 0) {
      return { felled: false, remainingHp: tree.hp, woodGained: 0 };
    }

    tree.standing = false;
    tree.canopyGroup.visible = false;
    this.choppedTrees.add(tree.id);
    this.collision.removeBox(tree.id);

    // Leave a low cozy tree stump inside the chunk group (clearable by tractor bucket!)
    const stump = new THREE.Mesh(this.stumpGeo, this.barkMat);
    const stumpGroundY = this.getTerrainHeightAt(tree.x, tree.z);
    stump.position.set(tree.x, stumpGroundY + 0.14, tree.z);
    stump.castShadow = true;
    stump.receiveShadow = true;
    const chunk = this.loadedChunks.get(tree.chunkKey);
    if (chunk) {
      chunk.group.add(stump);
      chunk.props.push({
        id: `${tree.id}_stump`,
        kind: 'stump',
        x: tree.x,
        z: tree.z,
        radius: 0.55,
        hasCollider: false,
        mesh: stump,
        cleared: false,
      });
    } else {
      this.group.add(stump);
    }

    return { felled: true, remainingHp: 0, woodGained: 3 };
  }

  /**
   * Sweeps world props in front of the Tractor's Front Loader Bucket,
   * destroying rocks, bushes, wildflowers, trees, and stumps and persisting
   * their cleared state across chunk reloads.
   */
  harvestWithBucket(
    bucketX: number,
    bucketZ: number,
    sweepRadius = 1.2,
  ): BucketHarvestHit[] {
    const hits: BucketHarvestHit[] = [];

    for (const chunk of this.loadedChunks.values()) {
      // Standing trees
      for (const tree of chunk.trees) {
        if (!tree.standing) continue;
        const dx = tree.x - bucketX;
        const dz = tree.z - bucketZ;
        const r = sweepRadius + 0.55;
        if (dx * dx + dz * dz <= r * r) {
          tree.standing = false;
          tree.canopyGroup.visible = false;
          this.choppedTrees.add(tree.id);
          this.clearedProps.add(`${tree.id}_stump`);
          this.collision.removeBox(tree.id);
          hits.push({ kind: 'tree', x: tree.x, z: tree.z });
        }
      }

      // Rocks, bushes, wildflowers, and stumps
      for (const prop of chunk.props) {
        if (prop.cleared) continue;
        const dx = prop.x - bucketX;
        const dz = prop.z - bucketZ;
        const r = sweepRadius + prop.radius;
        if (dx * dx + dz * dz <= r * r) {
          prop.cleared = true;
          prop.mesh.visible = false;
          this.clearedProps.add(prop.id);
          if (prop.hasCollider) {
            this.collision.removeBox(prop.id);
          }
          hits.push({ kind: prop.kind, x: prop.x, z: prop.z });
        }
      }
    }

    return hits;
  }

  canPlaceFenceAt(tileX: number, tileZ: number, playerPos: THREE.Vector3): boolean {
    const key = this.tileKey(tileX, tileZ);
    if (this.placedFences.has(key)) return false;
    if (this.collision.isPointBlocked(tileX, tileZ, 0.35)) return false;
    if (this.isOnFarmhousePorch(tileX, tileZ)) return false;
    if (Math.hypot(playerPos.x - tileX, playerPos.z - tileZ) < 0.72) return false;
    return true;
  }

  canPlacePaverAt(tileX: number, tileZ: number): boolean {
    const key = this.tileKey(tileX, tileZ);
    if (this.placedPavers.has(key)) return false;
    if (this.farmland.has(key)) return false;
    if (this.isOnFarmhousePorch(tileX, tileZ)) return false;
    if (tileX >= 4.4 && tileX <= 10.6 && tileZ >= 2.9 && tileZ <= 8.1) return false;
    if (this.collision.isPointBlocked(tileX, tileZ, 0.32)) return false;
    return true;
  }

  placePaverAt(tileX: number, tileZ: number): boolean {
    if (!this.canPlacePaverAt(tileX, tileZ)) return false;
    const key = this.tileKey(tileX, tileZ);
    this.placedPavers.add(key);

    const mesh = new THREE.Mesh(this.paverSlabGeo, this.tileMaterials.cobble);
    const y = this.getTerrainHeightAt(tileX, tileZ);
    mesh.position.set(tileX, y + 0.025, tileZ);
    this.alignObjectToSlope(mesh, tileX, tileZ, 0);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.placedPaverMeshes.set(key, mesh);
    return true;
  }

  getPlacedPaversForMinimap(): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    for (const key of this.placedPavers) {
      const [sx, sz] = key.split(',');
      out.push({ x: Number(sx), z: Number(sz) });
    }
    return out;
  }

  getSurfaceKindAt(
    wx: number,
    wz: number,
  ): 'water' | 'paver' | 'farmland' | 'snow' | 'sand' | 'dirt' | 'grass' {
    const tileX = Math.floor(wx) + 0.5;
    const tileZ = Math.floor(wz) + 0.5;
    const key = this.tileKey(tileX, tileZ);

    if (this.placedPavers.has(key)) return 'paver';
    if (this.farmland.has(key)) return 'farmland';
    if (this.clearedTerrain.has(key)) return 'dirt';

    const terrain = this.sampleMinimapTerrain(wx, wz);
    if (terrain === 'water') return 'water';
    if (terrain === 'cobble') return 'paver';
    if (terrain === 'snow') return 'snow';
    if (terrain === 'sand') return 'sand';
    if (terrain === 'dirt') return 'dirt';
    return 'grass';
  }

  canClearTerrainAt(tileX: number, tileZ: number): 'snow' | 'turf' | null {
    const key = this.tileKey(tileX, tileZ);
    if (
      this.clearedTerrain.has(key) ||
      this.placedPavers.has(key) ||
      this.placedFences.has(key) ||
      this.farmland.has(key)
    ) {
      return null;
    }
    if (this.isOnFarmhousePorch(tileX, tileZ)) return null;
    if (this.collision.isPointBlocked(tileX, tileZ, 0.35)) return null;

    const surface = this.sampleMinimapTerrain(tileX, tileZ);
    if (surface === 'snow') return 'snow';
    if (surface === 'grass' || surface === 'forest') return 'turf';
    return null;
  }

  clearTerrainWithBucket(
    tileX: number,
    tileZ: number,
  ): { cleared: boolean; kind: 'snow' | 'turf' | null; y: number } {
    const kind = this.canClearTerrainAt(tileX, tileZ);
    if (!kind) {
      return { cleared: false, kind: null, y: 0 };
    }
    const key = this.tileKey(tileX, tileZ);
    const geo = this.buildConformingTileGeometry(tileX, tileZ, 1.0, 0.011);
    const mesh = new THREE.Mesh(geo, this.tileMaterials.dirt);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.clearedTerrain.set(key, { tileX, tileZ, mesh });
    return { cleared: true, kind, y: this.getTerrainHeightAt(tileX, tileZ) };
  }

  placeFenceAt(tileX: number, tileZ: number, playerPos: THREE.Vector3): boolean {
    if (!this.canPlaceFenceAt(tileX, tileZ, playerPos)) return false;
    const key = this.tileKey(tileX, tileZ);
    this.placedFences.add(key);

    const fence = new THREE.Group();
    const groundY = this.getTerrainHeightAt(tileX, tileZ);
    fence.position.set(tileX, groundY, tileZ);

    const postGeo = new THREE.BoxGeometry(0.18, 1.04, 0.18);
    const postL = new THREE.Mesh(postGeo, this.woodMat);
    postL.position.set(-0.38, 0.36, 0);
    postL.castShadow = true;
    postL.receiveShadow = true;

    const postR = new THREE.Mesh(postGeo, this.woodMat);
    postR.position.set(0.38, 0.36, 0);
    postR.castShadow = true;
    postR.receiveShadow = true;

    for (const ry of [0.3, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.12), this.woodMat);
      rail.position.set(0, ry, 0);
      rail.castShadow = true;
      rail.receiveShadow = true;
      fence.add(rail);
    }

    fence.add(postL, postR);
    this.group.add(fence);
    this.placedFenceGroups.set(key, fence);
    this.collision.addBox(tileX, tileZ, 0.94, 0.38, `fence_${key}`);
    return true;
  }

  canPlaceShedAt(tileX: number, tileZ: number, playerPos: THREE.Vector3): boolean {
    if (this.collision.isPointBlocked(tileX, tileZ, 1.45)) return false;
    if (this.isOnFarmhousePorch(tileX, tileZ)) return false;
    if (Math.hypot(playerPos.x - tileX, playerPos.z - tileZ) < 1.6) return false;
    return true;
  }

  placeShedAt(
    tileX: number,
    tileZ: number,
    playerPos: THREE.Vector3,
    defaultSpecies: AnimalSpeciesId | null,
  ): AnimalShed | null {
    if (!this.canPlaceShedAt(tileX, tileZ, playerPos)) return null;
    const id = `shed_${this.sheds.length + 1}`;
    const shedGroup = new THREE.Group();
    const shedGroundY = this.getTerrainHeightAt(tileX, tileZ);
    shedGroup.position.set(tileX, shedGroundY, tileZ);

    const roofMat = new THREE.MeshStandardMaterial({
      map: this.textures.roofShingle,
      roughness: 0.9,
    });
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xdfb85c, roughness: 0.96 });

    // Wooden shed floor & foundation skirt so sheds sit solidly on gentle slopes
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 2.0), this.woodMat);
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    const hay = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.5), hayMat);
    hay.position.set(0, 0.16, -0.1);
    hay.receiveShadow = true;

    // Back, left, right timber walls (open south front so animals & hay are visible)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.65, 0.16), this.woodMat);
    backWall.position.set(0, 0.9, -0.92);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 1.9), this.woodMat);
    leftWall.position.set(-1.22, 0.9, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 1.9), this.woodMat);
    rightWall.position.set(1.22, 0.9, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;

    // Pitched shingle roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 2.35), roofMat);
    roof.position.set(0, 1.88, 0);
    roof.rotation.x = 0.14;
    roof.castShadow = true;
    roof.receiveShadow = true;

    // Front sign board
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.34, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf4dca8, roughness: 0.85 }),
    );
    sign.position.set(0, 1.62, 0.96);

    shedGroup.add(floor, hay, backWall, leftWall, rightWall, roof, sign);
    this.group.add(shedGroup);
    this.collision.addBox(tileX, tileZ, 2.65, 2.05, id);

    const shed: AnimalShed = {
      id,
      x: tileX,
      z: tileZ,
      speciesId: defaultSpecies,
      breedTimer: 0,
      breedDuration: 20,
      group: shedGroup,
    };
    this.sheds.push(shed);
    return shed;
  }

  findShedNear(pos: THREE.Vector3, maxDist = 2.4): AnimalShed | null {
    let best: AnimalShed | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const shed of this.sheds) {
      const dx = shed.x - pos.x;
      const dz = shed.z - pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = shed;
      }
    }
    return best;
  }

  setMerchantPresent(present: boolean): void {
    if (this.merchantPresent === present) return;
    this.merchantPresent = present;
    this.merchantGroup.visible = present;
    if (present) {
      this.collision.addBox(this.merchantPos.x, this.merchantPos.z, 2.8, 1.9, 'merchant_cart');
    } else {
      this.collision.removeBox('merchant_cart');
    }
  }

  isMerchantPresent(): boolean {
    return this.merchantPresent;
  }

  isNearMerchant(pos: THREE.Vector3): boolean {
    if (!this.merchantPresent) return false;
    return Math.hypot(pos.x - this.merchantPos.x, pos.z - this.merchantPos.z) < 2.65;
  }

  isNearShippingBin(pos: THREE.Vector3): boolean {
    return Math.hypot(pos.x - this.shippingBinPos.x, pos.z - this.shippingBinPos.z) < 1.85;
  }

  addPondFish(color: 'gold' | 'blue'): void {
    this.extraPondFishColors.push(color);
    const cx = this.pondCenter.x;
    const cz = this.pondCenter.z;
    const idx = this.fish.length;
    const fishGeo = new THREE.PlaneGeometry(0.68, 0.42);
    fishGeo.rotateX(-Math.PI / 2);
    const fishMat = new THREE.MeshBasicMaterial({
      map: color === 'gold' ? this.textures.fishGold : this.textures.fishBlue,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(fishGeo, fishMat);
    mesh.position.set(cx, -0.11, cz);
    this.group.add(mesh);
    this.fish.push({
      mesh,
      centerX: cx,
      centerZ: cz,
      radiusX: 1.0 + (idx % 3) * 0.45,
      radiusZ: 0.8 + ((idx + 1) % 3) * 0.35,
      speed: (idx % 2 === 0 ? 1 : -1) * (0.55 + (idx % 4) * 0.08),
      phase: idx * 1.37,
    });
  }

  getActiveCropCount(): number {
    let count = 0;
    for (const plot of this.farmland.values()) {
      if (plot.cropId) count++;
    }
    return count;
  }

  getPondFishCount(): number {
    return this.fish.length;
  }

  waterAllFarmland(): number {
    let wateredCount = 0;
    for (const plot of this.farmland.values()) {
      if (!plot.watered) {
        plot.watered = true;
        plot.soilMesh.material = this.wetSoilMat;
        wateredCount++;
      }
    }
    return wateredCount;
  }

  exportWorldState(): {
    worldSeed: number;
    farmland: SavedFarmlandTile[];
    placedFences: SavedFence[];
    placedPavers: SavedPaver[];
    clearedTerrainTiles: SavedClearedTile[];
    sheds: SavedShed[];
    choppedTrees: string[];
    clearedProps: string[];
    extraPondFish: Array<'gold' | 'blue'>;
  } {
    const farmland: SavedFarmlandTile[] = [];
    for (const plot of this.farmland.values()) {
      farmland.push({
        tileX: plot.tileX,
        tileZ: plot.tileZ,
        watered: plot.watered,
        cropId: plot.cropId,
        stage: plot.stage,
        growthTimer: plot.growthTimer,
      });
    }

    const placedFences: SavedFence[] = [];
    for (const key of this.placedFences) {
      const [sx, sz] = key.split(',');
      placedFences.push({ tileX: Number(sx), tileZ: Number(sz) });
    }

    const placedPavers: SavedPaver[] = [];
    for (const key of this.placedPavers) {
      const [sx, sz] = key.split(',');
      placedPavers.push({ tileX: Number(sx), tileZ: Number(sz) });
    }

    const clearedTerrainTiles: SavedClearedTile[] = [];
    for (const entry of this.clearedTerrain.values()) {
      clearedTerrainTiles.push({ tileX: entry.tileX, tileZ: entry.tileZ });
    }

    const sheds: SavedShed[] = this.sheds.map((s) => ({
      x: s.x,
      z: s.z,
      speciesId: s.speciesId,
      breedTimer: s.breedTimer,
    }));

    return {
      worldSeed: this.worldSeed,
      farmland,
      placedFences,
      placedPavers,
      clearedTerrainTiles,
      sheds,
      choppedTrees: Array.from(this.choppedTrees),
      clearedProps: Array.from(this.clearedProps),
      extraPondFish: [...this.extraPondFishColors],
    };
  }

  private clearDynamicWorldState(): void {
    // Clear farmland & crop sprites
    for (const plot of this.farmland.values()) {
      this.group.remove(plot.soilMesh);
      if (plot.soilMesh.geometry !== this.tileOverlayGeo) {
        plot.soilMesh.geometry.dispose();
      }
      if (plot.cropSprite) {
        this.group.remove(plot.cropSprite.mesh);
        plot.cropSprite.mesh.geometry.dispose();
        plot.cropSprite.mesh.material.dispose();
      }
    }
    this.farmland.clear();

    // Clear player-placed pavers
    for (const mesh of this.placedPaverMeshes.values()) {
      this.group.remove(mesh);
    }
    this.placedPaverMeshes.clear();
    this.placedPavers.clear();

    // Clear bucket-plowed / cleared terrain tiles
    for (const entry of this.clearedTerrain.values()) {
      this.group.remove(entry.mesh);
      entry.mesh.geometry.dispose();
    }
    this.clearedTerrain.clear();

    // Clear player-placed fences
    for (const [key, group] of this.placedFenceGroups) {
      this.group.remove(group);
      this.collision.removeBox(`fence_${key}`);
    }
    this.placedFenceGroups.clear();
    this.placedFences.clear();

    // Clear player-built sheds
    for (const shed of this.sheds) {
      this.group.remove(shed.group);
      this.collision.removeBox(shed.id);
    }
    this.sheds.length = 0;

    // Clear extra purchased pond fish (keep the 4 starter pond fish)
    while (this.fish.length > 4) {
      const removed = this.fish.pop();
      if (removed) {
        this.group.remove(removed.mesh);
        removed.mesh.geometry.dispose();
        if (removed.mesh.material instanceof THREE.Material) {
          removed.mesh.material.dispose();
        }
      }
    }
    this.extraPondFishColors.length = 0;

    // Unload all currently streamed chunks so they regenerate cleanly
    for (const chunk of this.loadedChunks.values()) {
      this.unloadChunk(chunk);
    }
    this.loadedChunks.clear();
    this.lakeSpecCache.clear();
    this.lastCenterChunkX = Number.NaN;
    this.lastCenterChunkZ = Number.NaN;

    this.choppedTrees.clear();
    this.clearedProps.clear();
  }

  resetToStarterWorld(focusX = 0, focusZ = 0): void {
    this.clearDynamicWorldState();
    this.worldSeed = Math.floor(Math.random() * 900_000) + 100_000;
    this.buildStarterGarden();
    this.updateStreaming(focusX, focusZ);
  }

  loadWorldState(
    state: {
      worldSeed: number;
      farmland: SavedFarmlandTile[];
      placedFences: SavedFence[];
      placedPavers?: SavedPaver[];
      clearedTerrainTiles?: SavedClearedTile[];
      sheds: SavedShed[];
      choppedTrees: string[];
      clearedProps: string[];
      extraPondFish: Array<'gold' | 'blue'>;
    },
    focusX: number,
    focusZ: number,
  ): void {
    this.clearDynamicWorldState();
    this.worldSeed = state.worldSeed;

    for (const id of state.choppedTrees) this.choppedTrees.add(id);
    for (const id of state.clearedProps) this.clearedProps.add(id);

    // Stream chunks around saved player/tractor position first
    this.updateStreaming(focusX, focusZ);

    // Restore farmland & crops directly
    for (const f of state.farmland) {
      const key = this.tileKey(f.tileX, f.tileZ);
      const soilGeo = this.buildConformingTileGeometry(f.tileX, f.tileZ, 0.98, 0.015);
      const soilMesh = new THREE.Mesh(
        soilGeo,
        f.watered ? this.wetSoilMat : this.drySoilMat,
      );
      soilMesh.receiveShadow = true;
      this.group.add(soilMesh);

      const plot: FarmlandTile = {
        key,
        tileX: f.tileX,
        tileZ: f.tileZ,
        soilMesh,
        watered: f.watered,
        cropId: f.cropId,
        stage: f.stage,
        growthTimer: f.growthTimer,
        cropSprite: null,
      };
      this.farmland.set(key, plot);
      if (plot.cropId) {
        this.refreshCropSprite(plot);
      }
    }

    // Restore placed fences
    const dummyPlayer = new THREE.Vector3(99999, 0, 99999);
    for (const fence of state.placedFences) {
      this.placeFenceAt(fence.tileX, fence.tileZ, dummyPlayer);
    }

    // Restore player-placed stone pavers
    for (const paver of state.placedPavers ?? []) {
      this.placePaverAt(paver.tileX, paver.tileZ);
    }

    // Restore bucket-plowed snow & cleared earth tiles
    for (const cleared of state.clearedTerrainTiles ?? []) {
      const key = this.tileKey(cleared.tileX, cleared.tileZ);
      if (this.clearedTerrain.has(key)) continue;
      const geo = this.buildConformingTileGeometry(cleared.tileX, cleared.tileZ, 1.0, 0.011);
      const mesh = new THREE.Mesh(geo, this.tileMaterials.dirt);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.clearedTerrain.set(key, { tileX: cleared.tileX, tileZ: cleared.tileZ, mesh });
    }

    // Restore player-built sheds
    for (const s of state.sheds) {
      const placed = this.placeShedAt(s.x, s.z, dummyPlayer, s.speciesId);
      if (placed) {
        placed.breedTimer = s.breedTimer;
      }
    }

    // Restore extra pond fish
    for (const color of state.extraPondFish) {
      this.addPondFish(color);
    }
  }

  isNearFarmhouseDoor(pos: THREE.Vector3): boolean {
    return Math.hypot(pos.x - this.farmhouseDoorPos.x, pos.z - this.farmhouseDoorPos.z) < 1.55;
  }

  findNearestWaterBody(
    pos: THREE.Vector3,
  ): { x: number; z: number; waterY: number; isLake: boolean } | null {
    // Starter homestead pond
    const dx0 = Math.abs(pos.x - this.pondCenter.x);
    const dz0 = Math.abs(pos.z - this.pondCenter.z);
    if (dx0 < 4.3 && dz0 < 3.7) {
      return { x: this.pondCenter.x, z: this.pondCenter.z, waterY: 0, isLake: false };
    }

    // Any loaded procedural lake or pond
    for (const chunk of this.loadedChunks.values()) {
      const lake = chunk.lake;
      if (!lake) continue;
      const dx = Math.abs(pos.x - lake.cx);
      const dz = Math.abs(pos.z - lake.cz);
      if (dx < lake.width * 0.5 + 1.55 && dz < lake.depth * 0.5 + 1.55) {
        return { x: lake.cx, z: lake.cz, waterY: lake.waterY, isLake: lake.isLake };
      }
    }
    return null;
  }

  isNearPond(pos: THREE.Vector3): boolean {
    return this.findNearestWaterBody(pos) !== null;
  }

  isNearWaterSource(pos: THREE.Vector3): 'pond' | 'well' | null {
    if (this.isNearPond(pos)) return 'pond';
    if (Math.hypot(pos.x - this.wellPos.x, pos.z - this.wellPos.z) < 1.85) return 'well';
    return null;
  }

  update(
    delta: number,
    elapsedSeconds: number,
    effects: FeedbackEffects,
    windStrength = 1.0,
  ): void {
    // Water shimmer
    this.waterTexture.offset.x = Math.sin(elapsedSeconds * 0.5) * 0.08;
    this.waterTexture.offset.y = Math.cos(elapsedSeconds * 0.35) * 0.06;

    // Animated windmill sails driven by weather wind strength
    this.windmillBlades.rotation.z -= delta * 0.85 * windStrength;

    // Animated pixel fish swimming beneath starter pond & procedural chunk lakes
    const animateFish = (f: PondFish) => {
      const t = elapsedSeconds * f.speed + f.phase;
      const x = f.centerX + Math.cos(t) * f.radiusX;
      const z = f.centerZ + Math.sin(t * 1.4) * f.radiusZ;
      const vx = -Math.sin(t) * f.radiusX * f.speed;
      const vz = Math.cos(t * 1.4) * f.radiusZ * f.speed * 1.4;
      f.mesh.position.set(x, -0.11, z);
      f.mesh.rotation.y = Math.atan2(-vz, vx);
    };

    for (const f of this.fish) {
      animateFish(f);
    }
    for (const chunk of this.loadedChunks.values()) {
      for (const f of chunk.fish) {
        animateFish(f);
      }
    }

    // Subtle periodic pond surface ripples
    this.rippleTimer -= delta;
    if (this.rippleTimer <= 0) {
      this.rippleTimer = 1.65;
      const pick = this.fish[Math.floor(elapsedSeconds) % this.fish.length];
      if (pick) {
        effects.spawnWaterRipple(pick.mesh.position.x, -0.02, pick.mesh.position.z);
      }
    }

    // Breeze sway on crops, reeds & loaded chunk wildflowers
    const swayMult = Math.min(1.8, windStrength);
    const swayFreq = 2.0 * windStrength;
    for (const prop of this.swayingProps) {
      prop.mesh.rotation.z =
        Math.sin(elapsedSeconds * swayFreq + prop.phase) * prop.amplitude * swayMult;
    }
    for (const chunk of this.loadedChunks.values()) {
      for (const prop of chunk.swayingProps) {
        prop.mesh.rotation.z =
          Math.sin(elapsedSeconds * swayFreq + prop.phase) * prop.amplitude * swayMult;
      }
      // Tree chop shake
      for (const tree of chunk.trees) {
        if (tree.shakeTimer > 0) {
          tree.shakeTimer = Math.max(0, tree.shakeTimer - delta);
          const decay = tree.shakeTimer / 0.28;
          tree.canopyGroup.rotation.z = Math.sin(tree.shakeTimer * 52) * 0.19 * decay;
        } else {
          tree.canopyGroup.rotation.z = 0;
        }
      }
    }

    // Watered crop growth lifecycle (seedling -> growing -> mature)
    for (const plot of this.farmland.values()) {
      if (!plot.cropId || !plot.watered || plot.stage >= 2) continue;
      const veg = VEGETABLE_BY_ID[plot.cropId];
      plot.growthTimer += delta;
      if (plot.growthTimer >= veg.stageSeconds) {
        plot.growthTimer = 0;
        plot.stage = (plot.stage + 1) as 0 | 1 | 2;
        this.refreshCropSprite(plot);
        effects.spawnFloatingIcon(
          this.textures.sparkleIcon,
          plot.tileX,
          0.75,
          plot.tileZ,
          0.7,
        );
      }
    }

    // Hearth porch lantern flicker
    this.porchLight.intensity = 18 + Math.sin(elapsedSeconds * 4.7) * 1.4;

    if (this.merchantPresent) {
      this.merchantSpriteMesh.position.y = Math.sin(elapsedSeconds * 2.6) * 0.03;
    }
  }

  private buildMerchantCart(textures: PixelTextureKit): {
    group: THREE.Group;
    spriteMesh: THREE.Mesh;
  } {
    const group = new THREE.Group();
    group.position.copy(this.merchantPos);
    group.visible = false;

    const cartBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 1.35), this.woodMat);
    cartBody.position.set(0, 0.62, -0.15);
    cartBody.castShadow = true;
    cartBody.receiveShadow = true;

    // Wheels
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x4b311d, roughness: 0.92 });
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.14, 10);
    wheelGeo.rotateX(Math.PI / 2);
    for (const wx of [-0.75, 0.75]) {
      for (const wz of [-0.82, 0.52]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.38, wz);
        wheel.castShadow = true;
        group.add(wheel);
      }
    }

    // Canopy posts & emerald merchant awning
    const postGeo = new THREE.BoxGeometry(0.12, 1.2, 0.12);
    for (const px of [-1.05, 1.05]) {
      for (const pz of [-0.75, 0.45]) {
        const post = new THREE.Mesh(postGeo, this.woodMat);
        post.position.set(px, 1.65, pz);
        post.castShadow = true;
        group.add(post);
      }
    }

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.24, 1.75),
      new THREE.MeshStandardMaterial({ color: 0x2f7d57, roughness: 0.85 }),
    );
    canopy.position.set(0, 2.32, -0.15);
    canopy.castShadow = true;

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.62, 0.12, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xf4e3b8, roughness: 0.85 }),
    );
    stripe.position.set(0, 2.4, -0.15);

    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.28, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0xfff0b8,
        emissive: 0xffc65c,
        emissiveIntensity: 1.9,
      }),
    );
    lantern.position.set(-1.12, 1.95, 0.58);

    const merchantSprite = new PixelSprite({
      texture: textures.merchantSprite,
      width: 1.05,
      height: 1.56,
    });
    merchantSprite.mesh.position.set(0.35, 0, 0.85);

    group.add(cartBody, canopy, stripe, lantern, merchantSprite.mesh);
    return { group, spriteMesh: merchantSprite.mesh };
  }

  private isOnFarmhousePorch(x: number, z: number): boolean {
    return x >= -8.5 && x <= -4.5 && z >= -3.0 && z <= -0.5;
  }

  private refreshCropSprite(plot: FarmlandTile): void {
    if (plot.cropSprite) {
      this.group.remove(plot.cropSprite.mesh);
      plot.cropSprite.mesh.geometry.dispose();
      plot.cropSprite.mesh.material.dispose();
      plot.cropSprite = null;
    }
    if (!plot.cropId) return;

    const veg = VEGETABLE_BY_ID[plot.cropId];
    const tex =
      plot.stage === 0
        ? this.textures.cropSprout
        : plot.stage === 1
          ? this.textures.cropGrowing
          : this.textures.crops[plot.cropId];

    const height =
      plot.stage === 0 ? 0.42 : plot.stage === 1 ? 0.62 : veg.height;

    const sprite = new PixelSprite({
      texture: tex,
      width: 0.82,
      height,
    });
    const groundY = this.getTerrainHeightAt(plot.tileX, plot.tileZ);
    sprite.mesh.position.set(plot.tileX, groundY + 0.015, plot.tileZ);
    this.group.add(sprite.mesh);
    plot.cropSprite = sprite;
    this.swayingProps.push({
      mesh: sprite.mesh,
      phase: plot.tileX * 0.7 + plot.tileZ * 0.5,
      amplitude: plot.stage === 2 ? 0.04 : 0.025,
    });
  }

  /**
   * Streams 16x16 procedural chunks around (focusX, focusZ) and unloads distant chunks.
   */
  updateStreaming(focusX: number, focusZ: number): void {
    const centerCx = Math.floor(focusX / CHUNK_SIZE);
    const centerCz = Math.floor(focusZ / CHUNK_SIZE);
    if (centerCx === this.lastCenterChunkX && centerCz === this.lastCenterChunkZ) {
      return;
    }
    this.lastCenterChunkX = centerCx;
    this.lastCenterChunkZ = centerCz;

    const needed = new Set<string>();
    for (let dx = -CHUNK_LOAD_RADIUS; dx <= CHUNK_LOAD_RADIUS; dx++) {
      for (let dz = -CHUNK_LOAD_RADIUS; dz <= CHUNK_LOAD_RADIUS; dz++) {
        const cx = centerCx + dx;
        const cz = centerCz + dz;
        const key = `${cx},${cz}`;
        needed.add(key);
        if (!this.loadedChunks.has(key)) {
          this.loadChunk(cx, cz, key);
        }
      }
    }

    for (const [key, chunk] of this.loadedChunks) {
      if (!needed.has(key)) {
        this.unloadChunk(chunk);
        this.loadedChunks.delete(key);
      }
    }
  }

  private chunkSeed(cx: number, cz: number): number {
    let h = this.worldSeed ^ Math.imul(cx, 374761393) ^ Math.imul(cz, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  private terrainNoise(x: number, z: number): number {
    const s = this.worldSeed * 0.0017;
    const n1 = Math.sin(x * 0.14 + s) * Math.cos(z * 0.13 - s * 0.7);
    const n2 = Math.sin((x + z) * 0.08 + s * 1.3) * 0.65;
    const n3 = Math.cos((x - z) * 0.21 - s * 0.4) * 0.35;
    return (n1 + n2 + n3) / 2.0;
  }

  private biomeNoise(x: number, z: number): number {
    const s = this.worldSeed * 0.0029;
    const b1 = Math.sin(x * 0.045 - s) * Math.cos(z * 0.048 + s * 0.5);
    const b2 = Math.cos((x * 0.032 - z * 0.038) + s * 0.9) * 0.6;
    return (b1 + b2) / 1.6;
  }

  private snowNoise(x: number, z: number): number {
    const s = this.worldSeed * 0.0037;
    const w1 = Math.cos(x * 0.028 + s * 1.1) * Math.sin(z * 0.031 - s * 0.6);
    const w2 = Math.sin((x * 0.022 + z * 0.025) - s * 0.8) * 0.55;
    // Slight northern tundra bias so heading north or far out reliably finds snow
    const northBias = z < -28 ? 0.24 : 0;
    return (w1 + w2) / 1.55 + northBias;
  }

  isSnowBiomeAt(wx: number, wz: number): boolean {
    const dist = Math.hypot(wx, wz);
    if (dist < 26) return false;
    return this.snowNoise(wx, wz) > 0.26;
  }

  getLoadedWildSpawns(): WildAnimalSpawnSpec[] {
    const out: WildAnimalSpawnSpec[] = [];
    for (const chunk of this.loadedChunks.values()) {
      for (const spawn of chunk.wildSpawns) {
        out.push(spawn);
      }
    }
    return out;
  }

  getFarmlandTilesForMinimap(): Array<{ x: number; z: number; hasCrop: boolean }> {
    const out: Array<{ x: number; z: number; hasCrop: boolean }> = [];
    for (const plot of this.farmland.values()) {
      out.push({ x: plot.tileX, z: plot.tileZ, hasCrop: plot.cropId !== null });
    }
    return out;
  }

  getMapResources(): {
    rocks: Array<{ x: number; z: number }>;
    trees: Array<{ x: number; z: number }>;
    flora: Array<{ x: number; z: number }>;
    lakes: Array<{ x: number; z: number; radius: number }>;
    sheds: Array<{ x: number; z: number }>;
  } {
    const rocks: Array<{ x: number; z: number }> = [];
    const trees: Array<{ x: number; z: number }> = [];
    const flora: Array<{ x: number; z: number }> = [];
    const lakes: Array<{ x: number; z: number; radius: number }> = [
      { x: this.pondCenter.x, z: this.pondCenter.z, radius: 3.0 },
    ];

    for (const chunk of this.loadedChunks.values()) {
      for (const tree of chunk.trees) {
        if (!this.choppedTrees.has(tree.id)) {
          trees.push({ x: tree.x, z: tree.z });
        }
      }
      if (chunk.lake) {
        lakes.push({
          x: chunk.lake.cx,
          z: chunk.lake.cz,
          radius: Math.max(chunk.lake.width, chunk.lake.depth) * 0.5,
        });
      }
      for (const prop of chunk.props) {
        if (prop.cleared) continue;
        if (prop.kind === 'rock') {
          rocks.push({ x: prop.x, z: prop.z });
        } else if (prop.kind === 'bush' || prop.kind === 'wildflower') {
          flora.push({ x: prop.x, z: prop.z });
        }
      }
    }

    const sheds = this.sheds.map((s) => ({ x: s.x, z: s.z }));
    return { rocks, trees, flora, lakes, sheds };
  }

  sampleMinimapTerrain(wx: number, wz: number): MinimapTerrainKind {
    // Starter pond
    if (wx >= 4.5 && wx <= 10.5 && wz >= 3.0 && wz <= 8.0) {
      return 'water';
    }
    // Check deterministic chunk lakes (works for both loaded & distant expanded-map chunks)
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const lake = this.getChunkLakeSpec(cx, cz);
    if (lake) {
      if (Math.abs(wx - lake.cx) < lake.width * 0.5 && Math.abs(wz - lake.cz) < lake.depth * 0.5) {
        return 'water';
      }
      if (
        Math.abs(wx - lake.cx) < lake.width * 0.5 + 1.5 &&
        Math.abs(wz - lake.cz) < lake.depth * 0.5 + 1.5
      ) {
        return lake.isSnow ? 'snow' : 'sand';
      }
    }
    if (this.isOnDirtRoad(wx, wz)) return 'dirt';
    const tileKey = this.tileKey(Math.floor(wx) + 0.5, Math.floor(wz) + 0.5);
    if (this.clearedTerrain.has(tileKey)) return 'dirt';
    if (this.isSnowBiomeAt(wx, wz)) return 'snow';

    const n = this.terrainNoise(wx, wz);
    const b = this.biomeNoise(wx, wz);
    const distFromPond = Math.hypot(wx - this.pondCenter.x, wz - this.pondCenter.z);
    if (distFromPond < 5.6 || (b > 0.46 && n > 0.08)) return 'sand';

    const inHomestead = Math.abs(wx) <= 24 && wz >= -24 && wz <= 20;
    if (inHomestead && ((wz < -18.5 && n > -0.1) || (wx > 14 && wz < -7 && n > 0.05))) {
      return 'cobble';
    }
    const isOuterGrove = !inHomestead || Math.abs(wx) > 13.5 || wz > 11.5 || wz < -18.0;
    if (isOuterGrove && ((inHomestead && n < 0.25) || (!inHomestead && b < 0.12 && n < 0.18))) {
      return 'forest';
    }
    return 'grass';
  }

  private trailNoise(x: number, z: number): number {
    const s = this.worldSeed * 0.0011;
    return Math.sin(x * 0.055 + Math.cos(z * 0.045 + s) * 2.2) +
      Math.cos(z * 0.052 + Math.sin(x * 0.042 - s) * 2.2) * 0.45;
  }

  private isOnDirtRoad(wx: number, wz: number): boolean {
    // Central homestead road network + endless cardinal country roads
    if (wx >= -7.5 && wx <= -5.5 && wz >= -2.5 && wz <= 1.5) return true;
    if (wz >= -0.5 && wz <= 1.5) return true; // Endless East-West country road
    if (wx >= -0.5 && wx <= 1.5) return true; // Endless North-South country road
    if (wx >= 1.5 && wx <= 4.5 && wz >= 4.5 && wz <= 6.5) return true;
    if (wx >= 11.5 && wx <= 17.5 && wz >= -10.5 && wz <= -8.5) return true;
    if (wx >= -17.5 && wx <= -15.5 && wz >= 0.5 && wz <= 4.5) return true;

    // Winding procedural frontier trails outside the central homestead
    const outsideHomestead = Math.abs(wx) > 22 || wz < -22 || wz > 18;
    if (outsideHomestead && Math.abs(this.trailNoise(wx, wz)) < 0.075) {
      return true;
    }
    return false;
  }

  private classifyTile(wx: number, wz: number, rand: () => number): BaseTileType {
    if (this.isOnDirtRoad(wx, wz)) return 'dirt';

    if (this.isSnowBiomeAt(wx, wz)) {
      return 'snow';
    }

    const n = this.terrainNoise(wx, wz);
    const b = this.biomeNoise(wx, wz);
    const distFromPond = Math.hypot(wx - this.pondCenter.x, wz - this.pondCenter.z);

    // Sandy pond shoreline + sandy frontier coves
    if (distFromPond < 5.6 || (b > 0.46 && n > 0.08)) {
      return 'sand';
    }

    // Rocky cobblestone highlands (north ridge, windmill hill, and distant mountain biomes)
    const inHomestead = Math.abs(wx) <= 24 && wz >= -24 && wz <= 20;
    if (inHomestead && ((wz < -18.5 && n > -0.1) || (wx > 14 && wz < -7 && n > 0.05))) {
      return 'cobble';
    }

    // Deep woodland moss groves
    const isOuterGrove = !inHomestead || Math.abs(wx) > 13.5 || wz > 11.5 || wz < -18.0;
    if (isOuterGrove && ((inHomestead && n < 0.25) || (!inHomestead && b < 0.12 && n < 0.18))) {
      return 'forestMoss';
    }

    if (rand() < 0.18 || n > 0.42) {
      return 'grassFlowers';
    }
    return 'grass';
  }

  private smoothstep(edge0: number, edge1: number, x: number): number {
    const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  private rawTerrainHeightNoLake(wx: number, wz: number): number {
    // Keep central base farm homestead flat (y = 0) with a smooth 10-tile blend out
    const hx = Math.max(0, Math.abs(wx) - 18.5);
    const hz = wz < -18.5 ? -18.5 - wz : wz > 14.5 ? wz - 14.5 : 0;
    const distFromHomestead = Math.hypot(hx, hz);
    const homesteadMask = this.smoothstep(0, 11, distFromHomestead);
    if (homesteadMask <= 0.0001) return 0;

    const s = this.worldSeed * 0.0019;
    const h1 =
      Math.sin(wx * 0.04 + s) * Math.cos(wz * 0.037 - s * 0.65) +
      0.55 * Math.sin((wx - wz) * 0.027 + s * 1.15);
    const h2 = Math.cos(wx * 0.088 - s * 0.4) * Math.sin(wz * 0.082 + s * 0.75) * 0.35;

    let raw = Math.max(0, h1 * 0.78 + h2 * 0.32 + 0.72);

    // Slightly higher gentle ridges in Snow / Tundra and deep woodland groves
    const snowFactor = this.smoothstep(0.18, 0.55, this.snowNoise(wx, wz));
    const forestFactor = this.smoothstep(0.15, -0.35, this.biomeNoise(wx, wz));
    raw += snowFactor * 0.72 + forestFactor * 0.32;

    // Blend 72% smooth rolling + 28% soft HD-2D terracing (keeps slopes comfortably driveable)
    const step = 0.65;
    const q = raw / step;
    const terraced = (Math.floor(q) + this.smoothstep(0.2, 0.8, q - Math.floor(q))) * step;
    const blended = raw * 0.72 + terraced * 0.28;

    return Math.min(2.85, blended) * homesteadMask;
  }

  getTerrainHeightAt(wx: number, wz: number): number {
    let h = this.rawTerrainHeightNoLake(wx, wz);

    // Flatten terrain smoothly around any procedural lake/pond in this or neighboring chunk
    const cx0 = Math.floor(wx / CHUNK_SIZE);
    const cz0 = Math.floor(wz / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const lake = this.getChunkLakeSpec(cx0 + dx, cz0 + dz);
        if (!lake) continue;
        const ox = Math.max(0, Math.abs(wx - lake.cx) - (lake.width * 0.5 + 1.4));
        const oz = Math.max(0, Math.abs(wz - lake.cz) - (lake.depth * 0.5 + 1.4));
        const distOut = Math.hypot(ox, oz);
        if (distOut < 3.6) {
          const blend = this.smoothstep(0, 3.6, distOut);
          h = lake.waterY + (h - lake.waterY) * blend;
        }
      }
    }
    return h;
  }

  getTerrainNormalAt(wx: number, wz: number, target = new THREE.Vector3()): THREE.Vector3 {
    const eps = 0.45;
    const hL = this.getTerrainHeightAt(wx - eps, wz);
    const hR = this.getTerrainHeightAt(wx + eps, wz);
    const hD = this.getTerrainHeightAt(wx, wz - eps);
    const hU = this.getTerrainHeightAt(wx, wz + eps);
    return target.set(hL - hR, 2 * eps, hD - hU).normalize();
  }

  alignObjectToSlope(obj: THREE.Object3D, wx: number, wz: number, yaw = 0): void {
    const normal = this.getTerrainNormalAt(wx, wz);
    const qSlope = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    obj.quaternion.copy(qSlope).multiply(qYaw);
  }

  private buildConformingTileGeometry(
    tileX: number,
    tileZ: number,
    size: number,
    yLift: number,
  ): THREE.BufferGeometry {
    const h = size * 0.5;
    const x0 = tileX - h;
    const x1 = tileX + h;
    const z0 = tileZ - h;
    const z1 = tileZ + h;

    const y00 = this.getTerrainHeightAt(x0, z0) + yLift;
    const y10 = this.getTerrainHeightAt(x1, z0) + yLift;
    const y01 = this.getTerrainHeightAt(x0, z1) + yLift;
    const y11 = this.getTerrainHeightAt(x1, z1) + yLift;

    const n00 = this.getTerrainNormalAt(x0, z0);
    const n10 = this.getTerrainNormalAt(x1, z0);
    const n01 = this.getTerrainNormalAt(x0, z1);
    const n11 = this.getTerrainNormalAt(x1, z1);

    const positions = new Float32Array([
      x0, y00, z0,
      x0, y01, z1,
      x1, y11, z1,
      x0, y00, z0,
      x1, y11, z1,
      x1, y10, z0,
    ]);
    const normals = new Float32Array([
      n00.x, n00.y, n00.z,
      n01.x, n01.y, n01.z,
      n11.x, n11.y, n11.z,
      n00.x, n00.y, n00.z,
      n11.x, n11.y, n11.z,
      n10.x, n10.y, n10.z,
    ]);
    const uvs = new Float32Array([
      0, 1,
      0, 0,
      1, 0,
      0, 1,
      1, 0,
      1, 1,
    ]);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return geo;
  }

  private buildElevatedChunkTileGeometry(coords: Array<[number, number]>): THREE.BufferGeometry {
    const count = coords.length;
    const positions = new Float32Array(count * 6 * 3);
    const normals = new Float32Array(count * 6 * 3);
    const uvs = new Float32Array(count * 6 * 2);
    const n00 = new THREE.Vector3();
    const n10 = new THREE.Vector3();
    const n01 = new THREE.Vector3();
    const n11 = new THREE.Vector3();

    let pIdx = 0;
    let uIdx = 0;

    for (let i = 0; i < count; i++) {
      const wx = coords[i][0];
      const wz = coords[i][1];
      const x0 = wx - 0.5;
      const x1 = wx + 0.5;
      const z0 = wz - 0.5;
      const z1 = wz + 0.5;

      const y00 = this.getTerrainHeightAt(x0, z0);
      const y10 = this.getTerrainHeightAt(x1, z0);
      const y01 = this.getTerrainHeightAt(x0, z1);
      const y11 = this.getTerrainHeightAt(x1, z1);

      this.getTerrainNormalAt(x0, z0, n00);
      this.getTerrainNormalAt(x1, z0, n10);
      this.getTerrainNormalAt(x0, z1, n01);
      this.getTerrainNormalAt(x1, z1, n11);

      // Triangle 1: (x0,z0) -> (x0,z1) -> (x1,z1)
      positions[pIdx] = x0; positions[pIdx + 1] = y00; positions[pIdx + 2] = z0;
      normals[pIdx] = n00.x; normals[pIdx + 1] = n00.y; normals[pIdx + 2] = n00.z;
      pIdx += 3;

      positions[pIdx] = x0; positions[pIdx + 1] = y01; positions[pIdx + 2] = z1;
      normals[pIdx] = n01.x; normals[pIdx + 1] = n01.y; normals[pIdx + 2] = n01.z;
      pIdx += 3;

      positions[pIdx] = x1; positions[pIdx + 1] = y11; positions[pIdx + 2] = z1;
      normals[pIdx] = n11.x; normals[pIdx + 1] = n11.y; normals[pIdx + 2] = n11.z;
      pIdx += 3;

      // Triangle 2: (x0,z0) -> (x1,z1) -> (x1,z0)
      positions[pIdx] = x0; positions[pIdx + 1] = y00; positions[pIdx + 2] = z0;
      normals[pIdx] = n00.x; normals[pIdx + 1] = n00.y; normals[pIdx + 2] = n00.z;
      pIdx += 3;

      positions[pIdx] = x1; positions[pIdx + 1] = y11; positions[pIdx + 2] = z1;
      normals[pIdx] = n11.x; normals[pIdx + 1] = n11.y; normals[pIdx + 2] = n11.z;
      pIdx += 3;

      positions[pIdx] = x1; positions[pIdx + 1] = y10; positions[pIdx + 2] = z0;
      normals[pIdx] = n10.x; normals[pIdx + 1] = n10.y; normals[pIdx + 2] = n10.z;
      pIdx += 3;

      uvs[uIdx] = 0; uvs[uIdx + 1] = 1;
      uvs[uIdx + 2] = 0; uvs[uIdx + 3] = 0;
      uvs[uIdx + 4] = 1; uvs[uIdx + 5] = 0;
      uvs[uIdx + 6] = 0; uvs[uIdx + 7] = 1;
      uvs[uIdx + 8] = 1; uvs[uIdx + 9] = 0;
      uvs[uIdx + 10] = 1; uvs[uIdx + 11] = 1;
      uIdx += 12;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return geo;
  }

  private getChunkLakeSpec(cx: number, cz: number): ChunkLakeSpec | null {
    const key = `${cx},${cz}`;
    if (this.lakeSpecCache.has(key)) {
      return this.lakeSpecCache.get(key) ?? null;
    }

    // Keep starter homestead clear (central chunks near 0,0 already have the starter pond & buildings)
    if (Math.abs(cx) <= 1 && Math.abs(cz) <= 1) {
      this.lakeSpecCache.set(key, null);
      return null;
    }

    const rand = createSeededRandom((this.chunkSeed(cx, cz) ^ 0x51a7e1) >>> 0);

    // ~28% of outer chunks contain a natural pond or lake
    if (rand() > 0.28) {
      this.lakeSpecCache.set(key, null);
      return null;
    }

    const isLake = rand() > 0.45;
    const width = isLake ? 8 + Math.floor(rand() * 3) : 5 + Math.floor(rand() * 3);
    const depth = isLake ? 6 + Math.floor(rand() * 3) : 4 + Math.floor(rand() * 3);

    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const lcx = startX + 8;
    const lcz = startZ + 8;

    // Keep clear of the endless cardinal dirt roads (x ≈ 0.5, z ≈ 0.5)
    if (Math.abs(lcx) < width * 0.5 + 3.2 || Math.abs(lcz) < depth * 0.5 + 3.2) {
      this.lakeSpecCache.set(key, null);
      return null;
    }

    const isSnow = this.isSnowBiomeAt(lcx, lcz);
    const waterY = Math.round(this.rawTerrainHeightNoLake(lcx, lcz) * 0.55 * 4) / 4;
    const spec: ChunkLakeSpec = { cx: lcx, cz: lcz, width, depth, isLake, isSnow, waterY };
    this.lakeSpecCache.set(key, spec);
    return spec;
  }

  private buildChunkLake(
    lake: ChunkLakeSpec,
    colliderPrefix: string,
    rand: () => number,
    chunkGroup: THREE.Group,
    chunkFish: PondFish[],
    swayingProps: SwayingProp[],
    disposableGeos: THREE.BufferGeometry[],
    disposableSprites: PixelSprite[],
  ): void {
    const { cx, cz, width, depth, isLake, isSnow, waterY } = lake;

    const bedGeo = new THREE.PlaneGeometry(width, depth);
    const bed = new THREE.Mesh(bedGeo, this.lakeBedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(cx, waterY - 0.34, cz);
    chunkGroup.add(bed);
    disposableGeos.push(bedGeo);

    const waterGeo = new THREE.PlaneGeometry(width, depth);
    const waterMesh = new THREE.Mesh(waterGeo, this.lakeWaterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(cx, waterY - 0.04, cz);
    waterMesh.receiveShadow = true;
    chunkGroup.add(waterMesh);
    disposableGeos.push(waterGeo);

    // Chilly frosted ice shelves around snowy tundra lakes/ponds (leaving center open for fishing!)
    if (isSnow) {
      const shelfNS = new THREE.BoxGeometry(width + 0.12, 0.08, 0.72);
      const shelfEW = new THREE.BoxGeometry(0.72, 0.08, depth - 0.6);
      disposableGeos.push(shelfNS, shelfEW);
      const northIce = new THREE.Mesh(shelfNS, this.iceEdgeMat);
      northIce.position.set(cx, waterY - 0.01, cz - depth * 0.5 + 0.34);
      const southIce = new THREE.Mesh(shelfNS, this.iceEdgeMat);
      southIce.position.set(cx, waterY - 0.01, cz + depth * 0.5 - 0.34);
      const westIce = new THREE.Mesh(shelfEW, this.iceEdgeMat);
      westIce.position.set(cx - width * 0.5 + 0.34, waterY - 0.01, cz);
      const eastIce = new THREE.Mesh(shelfEW, this.iceEdgeMat);
      eastIce.position.set(cx + width * 0.5 - 0.34, waterY - 0.01, cz);
      for (const ice of [northIce, southIce, westIce, eastIce]) {
        ice.receiveShadow = true;
        chunkGroup.add(ice);
      }
    }

    // Swimming pixel-art fish inside the generated lake/pond
    const fishCount = isLake ? 5 : 3;
    for (let i = 0; i < fishCount; i++) {
      const mat = i % 2 === 0 ? this.fishGoldMat : this.fishBlueMat;
      const mesh = new THREE.Mesh(this.fishGeo, mat);
      mesh.position.set(cx, waterY - 0.11, cz);
      chunkGroup.add(mesh);
      chunkFish.push({
        mesh,
        centerX: cx + (rand() - 0.5) * (width * 0.25),
        centerZ: cz + (rand() - 0.5) * (depth * 0.25),
        radiusX: Math.max(0.9, width * 0.26 * (0.65 + rand() * 0.45)),
        radiusZ: Math.max(0.8, depth * 0.26 * (0.65 + rand() * 0.45)),
        speed: (i % 2 === 0 ? 1 : -1) * (0.5 + rand() * 0.25),
        phase: rand() * Math.PI * 2,
      });
    }

    // Floating lily pads
    const lilyCount = isLake ? 5 : 3;
    for (let i = 0; i < lilyCount; i++) {
      const pad = new THREE.Mesh(this.lilyGeo, this.lilyMat);
      pad.position.set(
        cx + (rand() - 0.5) * (width - 1.4),
        waterY - 0.02,
        cz + (rand() - 0.5) * (depth - 1.4),
      );
      pad.receiveShadow = true;
      chunkGroup.add(pad);
    }

    // Swaying shoreline cattails
    const corners: Array<[number, number]> = [
      [cx - width * 0.5 - 0.25, cz - depth * 0.35],
      [cx + width * 0.5 + 0.25, cz - depth * 0.3],
      [cx + width * 0.5 + 0.25, cz + depth * 0.35],
      [cx - width * 0.5 - 0.25, cz + depth * 0.35],
    ];
    for (const [rx, rz] of corners) {
      const sprite = new PixelSprite({
        texture: this.textures.cattail,
        width: 0.72,
        height: 0.92,
      });
      sprite.mesh.position.set(rx, waterY, rz);
      chunkGroup.add(sprite.mesh);
      disposableSprites.push(sprite);
      swayingProps.push({ mesh: sprite.mesh, phase: rx + rz, amplitude: 0.05 });
    }

    this.collision.addBox(cx, cz, width + 0.15, depth + 0.15, `${colliderPrefix}lake`);
  }

  private loadChunk(cx: number, cz: number, key: string): void {
    const rand = createSeededRandom(this.chunkSeed(cx, cz));
    const chunkGroup = new THREE.Group();
    const colliderPrefix = `chunk_${cx}_${cz}_`;
    const trees: ChoppableTree[] = [];
    const props: GatherableProp[] = [];
    const chunkFish: PondFish[] = [];
    const swayingProps: SwayingProp[] = [];
    const instancedMeshes: THREE.InstancedMesh[] = [];
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableSprites: PixelSprite[] = [];

    const lake = this.getChunkLakeSpec(cx, cz);

    const buckets: Record<BaseTileType, Array<[number, number]>> = {
      grass: [],
      grassFlowers: [],
      forestMoss: [],
      sand: [],
      cobble: [],
      dirt: [],
      snow: [],
      frostShore: [],
    };

    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = startX + lx + 0.5;
        const wz = startZ + lz + 0.5;

        // Skip starter pond water footprint
        if (wx >= 4.5 && wx <= 10.5 && wz >= 3.0 && wz <= 8.0) {
          continue;
        }

        // Skip generated lake/pond basin and surround it with a sandy or frosted shore
        if (lake) {
          const halfW = lake.width * 0.5;
          const halfD = lake.depth * 0.5;
          if (Math.abs(wx - lake.cx) < halfW && Math.abs(wz - lake.cz) < halfD) {
            continue;
          }
          if (Math.abs(wx - lake.cx) < halfW + 1.5 && Math.abs(wz - lake.cz) < halfD + 1.5) {
            buckets[lake.isSnow ? 'frostShore' : 'sand'].push([wx, wz]);
            continue;
          }
        }

        const type = this.classifyTile(wx, wz, rand);
        buckets[type].push([wx, wz]);
      }
    }

    for (const type of [
      'grass',
      'grassFlowers',
      'forestMoss',
      'sand',
      'cobble',
      'dirt',
      'snow',
      'frostShore',
    ] as BaseTileType[]) {
      const coords = buckets[type];
      if (coords.length === 0) continue;
      const geo = this.buildElevatedChunkTileGeometry(coords);
      const mesh = new THREE.Mesh(geo, this.tileMaterials[type]);
      mesh.receiveShadow = true;
      chunkGroup.add(mesh);
      disposableGeos.push(geo);
    }

    if (lake) {
      this.buildChunkLake(
        lake,
        colliderPrefix,
        rand,
        chunkGroup,
        chunkFish,
        swayingProps,
        disposableGeos,
        disposableSprites,
      );
    }

    this.populateChunkProps(
      cx,
      cz,
      key,
      colliderPrefix,
      startX,
      startZ,
      rand,
      chunkGroup,
      trees,
      props,
      swayingProps,
      disposableSprites,
    );

    const wildSpawns = this.computeChunkWildSpawns(
      cx,
      cz,
      key,
      colliderPrefix,
      startX,
      startZ,
      lake,
      rand,
    );

    this.chunksGroup.add(chunkGroup);
    this.loadedChunks.set(key, {
      key,
      cx,
      cz,
      colliderPrefix,
      group: chunkGroup,
      trees,
      props,
      fish: chunkFish,
      lake,
      wildSpawns,
      swayingProps,
      instancedMeshes,
      disposableGeos,
      disposableSprites,
    });
  }

  private computeChunkWildSpawns(
    cx: number,
    cz: number,
    chunkKey: string,
    colliderPrefix: string,
    startX: number,
    startZ: number,
    lake: ChunkLakeSpec | null,
    rand: () => number,
  ): WildAnimalSpawnSpec[] {
    // Keep starter homestead chunks clear of wild spawns
    if (Math.abs(cx) <= 1 && Math.abs(cz) <= 1) return [];

    const roll = rand();
    const count = roll < 0.35 ? 0 : roll < 0.82 ? 1 : 2;
    if (count === 0) return [];

    const spawns: WildAnimalSpawnSpec[] = [];
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const wx = startX + 2.5 + rand() * (CHUNK_SIZE - 5);
        const wz = startZ + 2.5 + rand() * (CHUNK_SIZE - 5);
        if (this.isOnDirtRoad(wx, wz)) continue;
        if (this.collision.isPointBlocked(wx, wz, 0.9)) continue;

        const isSnow = this.isSnowBiomeAt(wx, wz);
        let speciesId: AnimalSpeciesId;
        if (isSnow) {
          speciesId = SNOW_WILD_SPECIES[Math.floor(rand() * SNOW_WILD_SPECIES.length)];
        } else if (lake && Math.hypot(wx - lake.cx, wz - lake.cz) < Math.max(lake.width, lake.depth) * 0.75 + 2.5) {
          speciesId = WATER_WILD_SPECIES[Math.floor(rand() * WATER_WILD_SPECIES.length)];
        } else {
          speciesId = ANIMAL_CATALOG[Math.floor(rand() * ANIMAL_CATALOG.length)].id;
        }
        const gender: Gender = rand() > 0.5 ? 'female' : 'male';
        spawns.push({
          id: `${colliderPrefix}wild_${i}`,
          chunkKey,
          speciesId,
          gender,
          x: wx,
          z: wz,
          isSnow,
        });
        break;
      }
    }
    return spawns;
  }

  private populateChunkProps(
    _cx: number,
    _cz: number,
    chunkKey: string,
    colliderPrefix: string,
    startX: number,
    startZ: number,
    rand: () => number,
    chunkGroup: THREE.Group,
    trees: ChoppableTree[],
    props: GatherableProp[],
    swayingProps: SwayingProp[],
    disposableSprites: PixelSprite[],
  ): void {
    // Scatter deterministic choppable Oak & Pine trees
    for (let slot = 0; slot < 7; slot++) {
      const tx = startX + 1.5 + rand() * (CHUNK_SIZE - 3);
      const tz = startZ + 1.5 + rand() * (CHUNK_SIZE - 3);

      // Keep central farmyard, back pasture, garden, paths, and pond open
      const inCentralZone = tx > -13.5 && tx < 13.0 && tz > -16.8 && tz < 10.5;
      if (inCentralZone) continue;
      if (this.isOnDirtRoad(tx, tz) || this.isOnDirtRoad(tx + 1, tz) || this.isOnDirtRoad(tx, tz + 1)) {
        continue;
      }

      const biome = this.biomeNoise(tx, tz);
      const n = this.terrainNoise(tx, tz);
      // Fewer trees in open sand/meadow, denser in forest moss
      const treeChance = biome < 0.15 ? 0.78 : biome > 0.44 ? 0.15 : 0.45;
      if (rand() > treeChance) continue;

      if (this.collision.isPointBlocked(tx, tz, 1.75)) continue;

      const id = `${colliderPrefix}tree_${slot}`;
      const treeGroundY = this.getTerrainHeightAt(tx, tz);
      if (this.choppedTrees.has(id)) {
        const stumpId = `${id}_stump`;
        if (!this.clearedProps.has(stumpId)) {
          const stump = new THREE.Mesh(this.stumpGeo, this.barkMat);
          stump.position.set(tx, treeGroundY + 0.14, tz);
          stump.castShadow = true;
          stump.receiveShadow = true;
          chunkGroup.add(stump);
          props.push({
            id: stumpId,
            kind: 'stump',
            x: tx,
            z: tz,
            radius: 0.55,
            hasCollider: false,
            mesh: stump,
            cleared: false,
          });
        }
        continue;
      }

      const scale = 0.92 + rand() * 0.34;
      const inSnow = this.isSnowBiomeAt(tx, tz);
      const isPine = inSnow || biome < -0.1 || n < -0.15 || rand() > 0.55;
      const canopyGroup = new THREE.Group();
      canopyGroup.position.set(tx, treeGroundY, tz);
      canopyGroup.scale.setScalar(scale);

      const trunk = new THREE.Mesh(this.trunkGeo, this.barkMat);
      trunk.position.y = 0.875;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      canopyGroup.add(trunk);

      if (isPine) {
        const pMat = inSnow ? this.snowPineMat : this.pineMat;
        const tier1 = new THREE.Mesh(this.pineTierGeo1, pMat);
        tier1.position.y = 2.15;
        tier1.castShadow = true;
        const tier2 = new THREE.Mesh(this.pineTierGeo2, pMat);
        tier2.position.y = 3.15;
        tier2.castShadow = true;
        const tier3 = new THREE.Mesh(this.pineTierGeo3, pMat);
        tier3.position.y = 4.0;
        tier3.castShadow = true;
        canopyGroup.add(tier1, tier2, tier3);
        if (inSnow) {
          const cap = new THREE.Mesh(this.snowCapGeo, this.snowCapMat);
          cap.position.y = 4.42;
          cap.castShadow = true;
          canopyGroup.add(cap);
        }
      } else {
        const c1 = new THREE.Mesh(this.oakCanopyGeo1, this.foliageMat);
        c1.position.y = 2.05;
        c1.castShadow = true;
        c1.receiveShadow = true;
        const c2 = new THREE.Mesh(this.oakCanopyGeo2, this.foliageMat);
        c2.position.y = 2.95;
        c2.castShadow = true;
        const c3 = new THREE.Mesh(this.oakCanopyGeo3, this.foliageMat);
        c3.position.y = 3.55;
        c3.castShadow = true;
        canopyGroup.add(c1, c2, c3);
      }

      canopyGroup.rotation.y = (rand() - 0.5) * 0.4;
      chunkGroup.add(canopyGroup);

      this.collision.addBox(tx, tz, 0.95 * scale, 0.95 * scale, id);
      trees.push({
        id,
        chunkKey,
        x: tx,
        z: tz,
        hp: 3,
        standing: true,
        canopyGroup,
        shakeTimer: 0,
      });
    }

    // Scatter highland boulders & woodland bushes (gatherable with Tractor Front Bucket!)
    for (let slot = 0; slot < 4; slot++) {
      const rx = startX + 1.5 + rand() * (CHUNK_SIZE - 3);
      const rz = startZ + 1.5 + rand() * (CHUNK_SIZE - 3);
      if (rx > -13 && rx < 13 && rz > -16 && rz < 10) continue;
      if (this.isOnDirtRoad(rx, rz)) continue;
      if (this.collision.isPointBlocked(rx, rz, 1.35)) continue;

      const b = this.biomeNoise(rx, rz);
      const inSnow = this.isSnowBiomeAt(rx, rz);
      const propGroundY = this.getTerrainHeightAt(rx, rz);
      if (b < -0.22 || rz < -17 || slot === 0) {
        const rockId = `${colliderPrefix}rock_${slot}`;
        if (this.clearedProps.has(rockId)) continue;
        const s = 0.65 + rand() * 0.45;
        const boulder = new THREE.Mesh(this.boulderGeo, inSnow ? this.iceRockMat : this.boulderMat);
        boulder.scale.setScalar(s);
        boulder.position.set(rx, propGroundY + s * 0.5, rz);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        chunkGroup.add(boulder);
        this.collision.addBox(rx, rz, s * 1.35, s * 1.35, rockId);
        props.push({
          id: rockId,
          kind: 'rock',
          x: rx,
          z: rz,
          radius: s * 0.8,
          hasCollider: true,
          mesh: boulder,
          cleared: false,
        });
      } else if (inSnow && rand() < 0.72) {
        const driftId = `${colliderPrefix}drift_${slot}`;
        if (this.clearedProps.has(driftId)) continue;
        const drift = new THREE.Mesh(this.snowdriftGeo, this.snowCapMat);
        drift.scale.set(1.25, 0.42, 0.95);
        drift.position.set(rx, propGroundY + 0.16, rz);
        drift.castShadow = true;
        drift.receiveShadow = true;
        chunkGroup.add(drift);
        props.push({
          id: driftId,
          kind: 'snowdrift',
          x: rx,
          z: rz,
          radius: 0.65,
          hasCollider: false,
          mesh: drift,
          cleared: false,
        });
      } else if (rand() < 0.72) {
        const bushId = `${colliderPrefix}bush_${slot}`;
        if (this.clearedProps.has(bushId)) continue;
        const bush = new THREE.Mesh(this.bushGeo, this.foliageMat);
        bush.position.set(rx, propGroundY + 0.3, rz);
        bush.castShadow = true;
        bush.receiveShadow = true;
        chunkGroup.add(bush);
        this.collision.addBox(rx, rz, 0.95, 0.95, bushId);
        props.push({
          id: bushId,
          kind: 'bush',
          x: rx,
          z: rz,
          radius: 0.6,
          hasCollider: true,
          mesh: bush,
          cleared: false,
        });
      }
    }

    // Scatter swaying wildflowers (gatherable into Seeds with Tractor Front Bucket!)
    for (let slot = 0; slot < 5; slot++) {
      const fx = startX + 1 + rand() * (CHUNK_SIZE - 2);
      const fz = startZ + 1 + rand() * (CHUNK_SIZE - 2);
      if (fx >= 4.2 && fx <= 10.8 && fz >= 2.8 && fz <= 8.2) continue;
      if (this.isOnDirtRoad(fx, fz)) continue;
      if (this.isSnowBiomeAt(fx, fz)) continue;
      if (this.collision.isPointBlocked(fx, fz, 0.45)) continue;

      const flowerId = `${colliderPrefix}flower_${slot}`;
      if (this.clearedProps.has(flowerId)) continue;

      const sprite = new PixelSprite({
        texture: this.textures.wildflower,
        width: 0.65,
        height: 0.65,
        castShadow: false,
        receiveShadow: true,
      });
      sprite.mesh.position.set(fx, this.getTerrainHeightAt(fx, fz), fz);
      chunkGroup.add(sprite.mesh);
      disposableSprites.push(sprite);
      swayingProps.push({ mesh: sprite.mesh, phase: fx * 0.7 + fz * 0.5, amplitude: 0.045 });
      props.push({
        id: flowerId,
        kind: 'wildflower',
        x: fx,
        z: fz,
        radius: 0.45,
        hasCollider: false,
        mesh: sprite.mesh,
        cleared: false,
      });
    }
  }

  private unloadChunk(chunk: WorldChunk): void {
    this.chunksGroup.remove(chunk.group);
    this.collision.removeBoxesByPrefix(chunk.colliderPrefix);
    for (const inst of chunk.instancedMeshes) {
      inst.dispose();
    }
    for (const geo of chunk.disposableGeos) {
      geo.dispose();
    }
    for (const sprite of chunk.disposableSprites) {
      sprite.mesh.geometry.dispose();
      sprite.mesh.material.dispose();
    }
  }

  private buildPond(textures: PixelTextureKit, collision: CollisionSystem): void {
    const cx = this.pondCenter.x;
    const cz = this.pondCenter.z;
    const pondW = 6.0;
    const pondD = 5.0;

    // Deep pond bed
    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(pondW, pondD),
      new THREE.MeshStandardMaterial({ color: 0x1d4d63, roughness: 0.92 }),
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(cx, -0.34, cz);
    this.group.add(bed);

    // Semi-transparent shimmering pixel water surface so swimming fish show clearly underneath
    textures.water.repeat.set(pondW / 1.5, pondD / 1.5);
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(pondW, pondD),
      new THREE.MeshStandardMaterial({
        map: textures.water,
        roughness: 0.18,
        metalness: 0.08,
        transparent: true,
        opacity: 0.74,
        emissive: 0x17526b,
        emissiveIntensity: 0.18,
      }),
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(cx, -0.04, cz);
    waterMesh.receiveShadow = true;
    this.group.add(waterMesh);

    // 4 animated pixel-art fish swimming just below the water surface
    const fishConfigs = [
      { tex: textures.fishGold, rx: 1.6, rz: 1.2, speed: 0.65, phase: 0.0 },
      { tex: textures.fishBlue, rx: 1.8, rz: 0.9, speed: -0.55, phase: 2.1 },
      { tex: textures.fishGold, rx: 1.1, rz: 1.5, speed: 0.72, phase: 4.0 },
      { tex: textures.fishBlue, rx: 1.4, rz: 1.1, speed: -0.62, phase: 5.2 },
    ];
    for (const cfg of fishConfigs) {
      const fishGeo = new THREE.PlaneGeometry(0.68, 0.42);
      fishGeo.rotateX(-Math.PI / 2);
      const fishMat = new THREE.MeshBasicMaterial({
        map: cfg.tex,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(fishGeo, fishMat);
      mesh.position.set(cx, -0.11, cz);
      this.group.add(mesh);
      this.fish.push({
        mesh,
        centerX: cx,
        centerZ: cz,
        radiusX: cfg.rx,
        radiusZ: cfg.rz,
        speed: cfg.speed,
        phase: cfg.phase,
      });
    }

    // Stone rim around pond
    const rimMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.92 });
    const nsGeo = new THREE.BoxGeometry(pondW + 0.4, 0.22, 0.28);
    const ewGeo = new THREE.BoxGeometry(0.28, 0.22, pondD + 0.1);

    const rimN = new THREE.Mesh(nsGeo, rimMat);
    rimN.position.set(cx, 0.03, cz - pondD * 0.5);
    const rimS = new THREE.Mesh(nsGeo, rimMat);
    rimS.position.set(cx, 0.03, cz + pondD * 0.5);
    const rimW = new THREE.Mesh(ewGeo, rimMat);
    rimW.position.set(cx - pondW * 0.5, 0.03, cz);
    const rimE = new THREE.Mesh(ewGeo, rimMat);
    rimE.position.set(cx + pondW * 0.5, 0.03, cz);

    for (const r of [rimN, rimS, rimW, rimE]) {
      r.castShadow = true;
      r.receiveShadow = true;
      this.group.add(r);
    }

    // Wooden fishing dock on the west shore of the pond
    const dock = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 1.4), this.woodMat);
    dock.position.set(cx - pondW * 0.5 - 0.15, 0.08, cz);
    dock.castShadow = true;
    dock.receiveShadow = true;
    this.group.add(dock);

    // Lily pads & reeds
    const lilyMat = new THREE.MeshStandardMaterial({ color: 0x4ca64c, roughness: 0.85 });
    for (const [lx, lz] of [
      [cx - 1.4, cz - 1.1],
      [cx + 1.5, cz + 1.2],
      [cx + 1.7, cz - 1.2],
    ]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 7), lilyMat);
      pad.position.set(lx, -0.02, lz);
      pad.receiveShadow = true;
      this.group.add(pad);
    }

    for (const [rx, rz] of [
      [cx - 2.7, cz - 2.1],
      [cx + 2.8, cz - 2.0],
      [cx + 2.8, cz + 1.9],
      [cx - 2.0, cz + 2.4],
    ]) {
      const sprite = new PixelSprite({ texture: textures.cattail, width: 0.72, height: 0.92 });
      sprite.mesh.position.set(rx, 0, rz);
      this.group.add(sprite.mesh);
      this.swayingProps.push({ mesh: sprite.mesh, phase: rx + rz, amplitude: 0.05 });
    }

    collision.addBox(cx, cz, pondW + 0.3, pondD + 0.3, 'pond');
  }

  private buildFarmhouse(
    textures: PixelTextureKit,
    collision: CollisionSystem,
  ): THREE.PointLight {
    const house = new THREE.Group();
    const hx = -6.5;
    const hz = -4.6;
    house.position.set(hx, 0, hz);

    const wallTex = textures.barnWall.clone();
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(3, 2);
    wallTex.magFilter = THREE.NearestFilter;
    wallTex.minFilter = THREE.NearestFilter;
    wallTex.generateMipmaps = false;
    wallTex.needsUpdate = true;

    const roofTex = textures.roofShingle.clone();
    roofTex.wrapS = THREE.RepeatWrapping;
    roofTex.wrapT = THREE.RepeatWrapping;
    roofTex.repeat.set(4, 2);
    roofTex.magFilter = THREE.NearestFilter;
    roofTex.minFilter = THREE.NearestFilter;
    roofTex.generateMipmaps = false;
    roofTex.needsUpdate = true;

    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.95 });

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 4.0), stoneMat);
    foundation.position.y = 0.175;
    foundation.castShadow = true;
    foundation.receiveShadow = true;
    house.add(foundation);

    const body = new THREE.Mesh(new THREE.BoxGeometry(4.9, 2.35, 3.7), wallMat);
    body.position.y = 1.525;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    for (const sx of [-2.42, 2.42]) {
      for (const sz of [-1.82, 1.82]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), this.woodMat);
        post.position.set(sx, 1.55, sz);
        post.castShadow = true;
        house.add(post);
      }
    }

    const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.2, 2.65), roofMat);
    roofLeft.position.set(0, 3.32, -1.0);
    roofLeft.rotation.x = -0.58;
    roofLeft.castShadow = true;
    roofLeft.receiveShadow = true;

    const roofRight = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.2, 2.65), roofMat);
    roofRight.position.set(0, 3.32, 1.0);
    roofRight.rotation.x = 0.58;
    roofRight.castShadow = true;
    roofRight.receiveShadow = true;

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.85, 0);
    gableShape.lineTo(1.85, 0);
    gableShape.lineTo(0, 1.25);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 4.86, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-2.43, 2.7, 0);
    const gableMesh = new THREE.Mesh(gableGeo, wallMat);
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 0.24), this.woodMat);
    ridge.position.set(0, 4.02, 0);
    ridge.castShadow = true;
    house.add(roofLeft, roofRight, gableMesh, ridge);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.75), stoneMat);
    chimney.position.set(1.65, 3.6, -0.8);
    chimney.castShadow = true;
    house.add(chimney);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.55, 0.12), this.woodMat);
    door.position.set(0, 1.12, 1.86);
    house.add(door);

    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffc864,
      emissiveIntensity: 1.45,
      roughness: 0.3,
    });
    for (const wx of [-1.45, 1.45]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.14), this.woodMat);
      frame.position.set(wx, 1.55, 1.86);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.16), windowGlowMat);
      pane.position.set(wx, 1.55, 1.87);
      house.add(frame, pane);
    }

    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 1.0), this.woodMat);
    porch.position.set(0, 0.08, 2.35);
    porch.receiveShadow = true;
    house.add(porch);

    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xfff0c2,
        emissive: 0xffb84d,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
    );
    lantern.position.set(0.95, 2.05, 2.08);
    house.add(lantern);

    const porchLight = new THREE.PointLight(0xffbe66, 18, 9, 2);
    porchLight.position.set(hx + 0.95, 2.05, hz + 2.35);
    this.group.add(porchLight);

    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.85), this.woodMat);
    bin.position.set(3.4, 0.36, 1.3);
    bin.castShadow = true;
    bin.receiveShadow = true;
    house.add(bin);

    this.group.add(house);

    collision.addBox(hx, hz, 5.3, 4.1, 'farmhouse');
    collision.addBox(hx + 3.4, hz + 1.3, 1.2, 0.9, 'shipping_bin');
    return porchLight;
  }

  private buildStarterGarden(): void {
    const starterCrops: VegetableId[] = [
      'turnip',
      'carrot',
      'tomato',
      'pumpkin',
      'corn',
      'cabbage',
      'radish',
      'eggplant',
      'pepper',
      'onion',
      'lettuce',
      'potato',
    ];
    let idx = 0;
    for (let x = 3; x <= 9; x++) {
      for (let z = -5; z <= -1; z++) {
        const tx = x + 0.5;
        const tz = z + 0.5;
        this.tillTile(tx, tz);
        // Leave a walking aisle at x === 6
        if (x === 6) continue;
        const vegId = starterCrops[idx % starterCrops.length];
        this.plantCrop(tx, tz, vegId);
        const plot = this.farmland.get(this.tileKey(tx, tz));
        if (plot) {
          plot.stage = idx % 3 === 0 ? 1 : 2;
          if (plot.stage === 1) {
            plot.watered = true;
            plot.soilMesh.material = this.wetSoilMat;
          }
          this.refreshCropSprite(plot);
        }
        idx++;
      }
    }
  }

  private buildFences(collision: CollisionSystem): void {
    const addFenceRun = (x1: number, z1: number, x2: number, z2: number) => {
      const length = Math.hypot(x2 - x1, z2 - z1);
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const isHorizontal = Math.abs(x2 - x1) >= Math.abs(z2 - z1);

      for (const ry of [0.3, 0.62]) {
        const railGeo = isHorizontal
          ? new THREE.BoxGeometry(length, 0.11, 0.1)
          : new THREE.BoxGeometry(0.1, 0.11, length);
        const rail = new THREE.Mesh(railGeo, this.woodMat);
        rail.position.set(midX, ry, midZ);
        rail.castShadow = true;
        rail.receiveShadow = true;
        this.group.add(rail);
      }

      const postCount = Math.max(2, Math.round(length / 1.6) + 1);
      const postGeo = new THREE.BoxGeometry(0.16, 0.85, 0.16);
      for (let i = 0; i < postCount; i++) {
        const t = i / (postCount - 1);
        const post = new THREE.Mesh(postGeo, this.woodMat);
        post.position.set(
          THREE.MathUtils.lerp(x1, x2, t),
          0.425,
          THREE.MathUtils.lerp(z1, z2, t),
        );
        post.castShadow = true;
        post.receiveShadow = true;
        this.group.add(post);
      }

      collision.addBox(
        midX,
        midZ,
        isHorizontal ? length + 0.15 : 0.28,
        isHorizontal ? 0.28 : length + 0.15,
      );
    };

    // East garden fence with open west entrance
    addFenceRun(2.4, -5.6, 10.6, -5.6);
    addFenceRun(10.6, -5.6, 10.6, -0.4);
    addFenceRun(2.4, -0.4, 10.6, -0.4);
    addFenceRun(2.4, -5.6, 2.4, -3.9);
    addFenceRun(2.4, -2.1, 2.4, -0.4);

    // Spacious back pasture fence behind the farmhouse (with wide open gate at x = -0.6..2.2)
    addFenceRun(-14.2, -16.6, 11.4, -16.6);
    addFenceRun(-14.2, -16.6, -14.2, -8.2);
    addFenceRun(11.4, -16.6, 11.4, -8.2);
    addFenceRun(-14.2, -8.2, -0.8, -8.2);
    addFenceRun(2.2, -8.2, 11.4, -8.2);

    // Cozy south-west yard pasture corner fence
    addFenceRun(-13.5, 10.5, -4.0, 10.5);
    addFenceRun(-13.5, 3.0, -13.5, 10.5);
  }

  private buildBackPastureProps(
    textures: PixelTextureKit,
    collision: CollisionSystem,
  ): void {
    // Hay bale & water trough in the spacious back pasture
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xe0b95a, roughness: 0.96 });
    for (const [hx, hz] of [
      [-11.8, -14.8],
      [-10.5, -14.6],
    ]) {
      const bale = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 0.85), hayMat);
      bale.position.set(hx, 0.36, hz);
      bale.castShadow = true;
      bale.receiveShadow = true;
      this.group.add(bale);
      collision.addBox(hx, hz, 1.1, 0.9);
    }

    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.52, 0.8), this.woodMat);
    trough.position.set(5.5, 0.26, -15.2);
    trough.castShadow = true;
    trough.receiveShadow = true;
    const troughWater = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.55),
      new THREE.MeshStandardMaterial({ map: textures.water, roughness: 0.2 }),
    );
    troughWater.rotation.x = -Math.PI / 2;
    troughWater.position.set(5.5, 0.53, -15.2);
    this.group.add(trough, troughWater);
    collision.addBox(5.5, -15.2, 2.3, 0.9);
  }

  private buildStoneWell(
    textures: PixelTextureKit,
    collision: CollisionSystem,
  ): void {
    const { x: wx, z: wz } = this.wellPos;
    const well = new THREE.Group();
    well.position.set(wx, 0, wz);

    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.94 });
    const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofShingle, roughness: 0.9 });

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.75, 8), stoneMat);
    ring.position.y = 0.375;
    ring.castShadow = true;
    ring.receiveShadow = true;
    well.add(ring);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.05, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b8eb0, roughness: 0.2 }),
    );
    water.position.y = 0.65;
    well.add(water);

    for (const sx of [-0.55, 0.55]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, 0.12), this.woodMat);
      post.position.set(sx, 1.15, 0);
      post.castShadow = true;
      well.add(post);
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.72, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.15;
    roof.castShadow = true;
    well.add(roof);

    this.group.add(well);
    collision.addBox(wx, wz, 1.5, 1.5, 'well');
  }

  private buildBarnAndSilo(
    textures: PixelTextureKit,
    collision: CollisionSystem,
  ): void {
    const barn = new THREE.Group();
    const bx = -12.5;
    const bz = -20.2;
    barn.position.set(bx, 0, bz);

    const wallMat = new THREE.MeshStandardMaterial({ map: textures.barnWall, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofShingle, roughness: 0.9 });
    const whiteTrim = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.92 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.1, 4.2), wallMat);
    body.position.y = 1.55;
    body.castShadow = true;
    body.receiveShadow = true;

    const roofL = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.22, 3.0), roofMat);
    roofL.position.set(0, 3.85, -1.1);
    roofL.rotation.x = -0.62;
    roofL.castShadow = true;

    const roofR = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.22, 3.0), roofMat);
    roofR.position.set(0, 3.85, 1.1);
    roofR.rotation.x = 0.62;
    roofR.castShadow = true;

    // Classic white barn door trim
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 0.14), whiteTrim);
    doorFrame.position.set(0, 1.1, 2.12);
    const doorInner = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.9, 0.16), wallMat);
    doorInner.position.set(0, 1.08, 2.13);
    const loftWindow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.16), whiteTrim);
    loftWindow.position.set(0, 2.65, 2.12);

    barn.add(body, roofL, roofR, doorFrame, doorInner, loftWindow);
    this.group.add(barn);
    collision.addBox(bx, bz, 5.8, 4.4, 'barn');

    // Tall Stone Grain Silo beside the Barn
    const sx = -17.4;
    const sz = -19.8;
    const silo = new THREE.Group();
    silo.position.set(sx, 0, sz);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 5.2, 12), stoneMat);
    tower.position.y = 2.6;
    tower.castShadow = true;
    tower.receiveShadow = true;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.38, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
    dome.position.y = 5.2;
    dome.castShadow = true;

    silo.add(tower, dome);
    this.group.add(silo);
    collision.addBox(sx, sz, 3.0, 3.0, 'silo');
  }

  private buildWindmill(
    textures: PixelTextureKit,
    collision: CollisionSystem,
  ): THREE.Group {
    const wx = 18.2;
    const wz = -10.5;
    const mill = new THREE.Group();
    mill.position.set(wx, 0, wz);

    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.92 });
    const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofShingle, roughness: 0.9 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf7ebd2, roughness: 0.85 });

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.65, 5.6, 8), stoneMat);
    tower.position.y = 2.8;
    tower.castShadow = true;
    tower.receiveShadow = true;

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.35, 8), roofMat);
    cap.position.y = 6.25;
    cap.castShadow = true;

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.25), this.woodMat);
    door.position.set(0, 0.7, 1.55);

    const blades = new THREE.Group();
    blades.position.set(0, 4.9, 1.25);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 8), this.woodMat);
    hub.rotation.x = Math.PI / 2;
    blades.add(hub);

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.12), this.woodMat);
      spar.position.y = 1.35;
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.1, 0.05), sailMat);
      sail.position.set(0.32, 1.55, 0.03);
      sail.castShadow = true;
      arm.add(spar, sail);
      blades.add(arm);
    }

    mill.add(tower, cap, door, blades);
    this.group.add(mill);
    collision.addBox(wx, wz, 3.4, 3.4, 'windmill');
    return blades;
  }

  private buildGreenhouse(
    textures: PixelTextureKit,
    collision: CollisionSystem,
  ): void {
    const gx = 16.5;
    const gz = -1.2;
    const gh = new THREE.Group();
    gh.position.set(gx, 0, gz);

    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.92 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbff0ff,
      transparent: true,
      opacity: 0.46,
      roughness: 0.15,
      metalness: 0.1,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 3.6), stoneMat);
    base.position.y = 0.275;
    base.castShadow = true;
    base.receiveShadow = true;

    const glassWalls = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 3.4), glassMat);
    glassWalls.position.y = 1.42;

    const roofL = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 2.2), glassMat);
    roofL.position.set(0, 2.68, -0.9);
    roofL.rotation.x = -0.52;

    const roofR = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 2.2), glassMat);
    roofR.position.set(0, 2.68, 0.9);
    roofR.rotation.x = 0.52;

    // Timber corner posts
    for (const px of [-2.22, 0, 2.22]) {
      for (const pz of [-1.72, 1.72]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), this.woodMat);
        post.position.set(px, 1.15, pz);
        gh.add(post);
      }
    }

    // Lush crops visible inside the greenhouse
    const bed = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 2.4), this.wetSoilMat);
    bed.position.y = 0.42;
    gh.add(base, bed, glassWalls, roofL, roofR);

    for (const [cx, cz] of [
      [-1.0, -0.5],
      [0, -0.5],
      [1.0, -0.5],
      [-1.0, 0.5],
      [0, 0.5],
      [1.0, 0.5],
    ]) {
      const sprite = new PixelSprite({
        texture: cx < 0 ? textures.crops.tomato : cx === 0 ? textures.crops.pepper : textures.crops.corn,
        width: 0.72,
        height: 0.85,
        castShadow: false,
      });
      sprite.mesh.position.set(cx, 0.55, cz);
      gh.add(sprite.mesh);
    }

    this.group.add(gh);
    collision.addBox(gx, gz, 4.8, 3.8, 'greenhouse');
  }

  private buildWoodshed(
    textures: PixelTextureKit,
    collision: CollisionSystem,
  ): void {
    const cx = -18.5;
    const cz = 4.6;
    const cabin = new THREE.Group();
    cabin.position.set(cx, 0, cz);

    const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofShingle, roughness: 0.9 });
    const barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.95 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.1, 3.0), this.woodMat);
    body.position.y = 1.05;
    body.castShadow = true;
    body.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.22, 3.5), roofMat);
    roof.position.y = 2.25;
    roof.rotation.x = 0.14;
    roof.castShadow = true;

    // Stacked firewood logs outside the woodshed
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 7), barkMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(2.35, 0.18 + (i >= 2 ? 0.28 : 0), (i % 2 === 0 ? -0.22 : 0.22));
      log.castShadow = true;
      cabin.add(log);
    }

    cabin.add(body, roof);
    this.group.add(cabin);
    collision.addBox(cx, cz, 4.2, 3.2, 'woodshed');
  }
}
