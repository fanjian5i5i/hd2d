import * as THREE from 'three';
import { ANIMAL_BY_ID, type AnimalSpeciesId, type Gender } from '../assets/FarmCatalog';
import type { CollisionSystem } from '../systems/CollisionSystem';
import type { FacingDirection } from './Farmer';
import { PixelSprite } from './PixelSprite';

export interface FarmAnimalConfig {
  name: string;
  speciesId: AnimalSpeciesId;
  gender: Gender;
  texture: THREE.Texture;
  home: THREE.Vector3;
  roamRadius: number;
  rand: () => number;
  isBaby?: boolean;
  isWild?: boolean;
  wildId?: string;
  wildBadgeTexture?: THREE.Texture;
  tameRequired?: number;
  friendliness?: number;
}

export class FarmAnimal {
  readonly group = new THREE.Group();
  readonly name: string;
  readonly speciesId: AnimalSpeciesId;
  readonly gender: Gender;
  readonly radius: number;
  readonly wildId: string | null;
  readonly tameRequired: number;

  private readonly sprite: PixelSprite;
  private readonly speed: number;
  private readonly home: THREE.Vector3;
  private readonly roamRadius: number;
  private readonly rand: () => number;
  private wildBadgeMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;

  private readonly target = new THREE.Vector3();
  private state: 'idle' | 'wander' | 'flee' = 'idle';
  private stateTimer = 0;
  private animTimer = 0;
  private hopTimer = 0;
  private fleeCooldown = 0;
  private returningHome = false;
  private facingRight = true;
  private facingDir: FacingDirection = 'right';
  private babyGrowthTimer = 0;
  private readonly spriteHeight: number;
  private readonly genderScale: number;
  private mounted = false;
  private carried = false;
  private currentSpeed = 0;
  following = false;
  isBaby: boolean;
  isWild: boolean;
  tameProgress = 0;
  friendliness: number;

  constructor(config: FarmAnimalConfig) {
    const spec = ANIMAL_BY_ID[config.speciesId];
    this.name = config.name;
    this.speciesId = config.speciesId;
    this.gender = config.gender;
    this.radius = spec.radius;
    this.speed = spec.speed;
    this.home = config.home.clone();
    this.roamRadius = config.roamRadius;
    this.rand = config.rand;
    this.isBaby = config.isBaby ?? false;
    this.isWild = config.isWild ?? false;
    this.wildId = config.wildId ?? null;
    this.tameRequired = config.tameRequired ?? 3;
    this.friendliness = this.isWild
      ? 0
      : Math.max(0, Math.min(100, config.friendliness ?? 25));

    this.genderScale = config.gender === 'male' ? 1.08 : 1.0;
    this.spriteHeight = spec.height * this.genderScale;
    this.sprite = new PixelSprite({
      texture: config.texture,
      width: spec.width * this.genderScale,
      height: this.spriteHeight,
      cols: 4,
      rows: 2,
      castShadow: true,
      receiveShadow: true,
    });

    // Subtle visual distinction between male and female coats/plumage
    if (config.gender === 'male') {
      this.sprite.mesh.material.color.setHex(0xf4e3cf);
    }

    this.group.add(this.sprite.mesh);
    this.group.position.copy(config.home);
    this.target.copy(config.home);
    this.facingRight = this.rand() > 0.5;
    this.stateTimer = 0.8 + this.rand() * 2.2;

    if (this.isWild && config.wildBadgeTexture) {
      const badgeGeo = new THREE.PlaneGeometry(0.76, 0.28);
      const badgeMat = new THREE.MeshBasicMaterial({
        map: config.wildBadgeTexture,
        transparent: true,
        alphaTest: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.wildBadgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
      this.wildBadgeMesh.position.set(0, this.spriteHeight + 0.28, 0.04);
      this.group.add(this.wildBadgeMesh);
    }

    if (this.isBaby) {
      this.group.scale.setScalar(0.62);
    }
  }

  getRoleLabel(): string {
    const spec = ANIMAL_BY_ID[this.speciesId];
    const role = this.gender === 'female' ? spec.femaleLabel : spec.maleLabel;
    const symbol = this.gender === 'female' ? '♀' : '♂';
    return `${this.isBaby ? 'Baby ' : ''}${role} ${symbol}`;
  }

  pet(): void {
    this.hopTimer = 0.42;
    this.state = 'idle';
    this.stateTimer = 2.0;
  }

  addFriendliness(amount: number): { value: number; gained: number; justMaxed: boolean } {
    const before = this.friendliness;
    this.friendliness = Math.max(0, Math.min(100, Math.round(before + amount)));
    this.hopTimer = 0.42;
    this.state = 'idle';
    this.stateTimer = 2.0;
    return {
      value: this.friendliness,
      gained: this.friendliness - before,
      justMaxed: before < 100 && this.friendliness >= 100,
    };
  }

  isRideableSpecies(): boolean {
    return Boolean(ANIMAL_BY_ID[this.speciesId].rideable);
  }

  canMount(): boolean {
    return !this.isWild && !this.isBaby && this.isRideableSpecies() && this.friendliness >= 100;
  }

  isMounted(): boolean {
    return this.mounted;
  }

  setMounted(flag: boolean): void {
    this.mounted = flag;
    this.currentSpeed = 0;
    this.returningHome = false;
    if (flag) {
      this.following = false;
    } else {
      this.state = 'idle';
      this.stateTimer = 2.4;
      this.sprite.mesh.position.y = 0;
    }
  }

  isCarried(): boolean {
    return this.carried;
  }

  setCarried(flag: boolean): void {
    this.carried = flag;
    this.returningHome = false;
    if (flag) {
      this.following = false;
      this.sprite.mesh.position.y = 0;
    } else {
      this.state = 'idle';
      this.stateTimer = 2.0;
    }
  }

  setHomePosition(pos: THREE.Vector3): void {
    this.home.copy(pos);
    this.target.copy(pos);
    this.returningHome = false;
  }

  canPickUp(): boolean {
    return !this.isWild && !this.mounted && this.friendliness >= 60;
  }

  canFollow(): boolean {
    return !this.isWild && !this.mounted && !this.carried && this.friendliness >= 100;
  }

  updateFollowing(
    delta: number,
    targetPos: THREE.Vector3,
    collision: CollisionSystem,
    getHeight: (x: number, z: number) => number,
  ): void {
    const dx = targetPos.x - this.group.position.x;
    const dz = targetPos.z - this.group.position.z;
    const dist = Math.hypot(dx, dz);

    // Gentle warp if player sped very far ahead (e.g. fast tractor)
    if (dist > 16) {
      const nx = dx / Math.max(0.01, dist);
      const nz = dz / Math.max(0.01, dist);
      const wx = targetPos.x - nx * 2.8;
      const wz = targetPos.z - nz * 2.8;
      this.group.position.set(wx, getHeight(wx, wz), wz);
      this.sprite.mesh.position.y = 0;
      return;
    }

    if (dist <= 2.1) {
      this.animTimer += delta * 1.5;
      const idleFrame = Math.floor(this.animTimer) % 2 === 0 ? 0 : 2;
      this.sprite.setFrame(idleFrame, this.facingRight ? 0 : 1);
      this.sprite.mesh.position.y = Math.sin(this.animTimer * 2.0) * 0.012;
      return;
    }

    const followSpeed = Math.min(8.2, Math.max(this.speed * 2.6, dist * 1.45));
    const step = Math.min(dist - 1.75, followSpeed * delta);
    const vx = (dx / dist) * step;
    const vz = (dz / dist) * step;
    if (Math.abs(dx) > 0.05) {
      this.facingRight = dx > 0;
    }

    this.group.position.x += vx;
    this.group.position.z += vz;
    collision.resolveCircle(this.group.position, this.radius);
    this.group.position.y = getHeight(this.group.position.x, this.group.position.z);

    this.animTimer += delta * (5.2 + followSpeed * 1.1);
    const frame = Math.floor(this.animTimer) % 4;
    this.sprite.setFrame(frame, this.facingRight ? 0 : 1);
    this.sprite.mesh.position.y =
      Math.abs(Math.sin(this.animTimer * Math.PI * 0.5)) * 0.055;
  }

  getSpeed(): number {
    return this.currentSpeed;
  }

  getFacingDirection(): FacingDirection {
    return this.facingDir;
  }

  getRiderSeatPosition(target: THREE.Vector3): THREE.Vector3 {
    const spec = ANIMAL_BY_ID[this.speciesId];
    const saddleH = (spec.saddleHeight ?? 0.8) * this.genderScale;
    const bounce = this.sprite.mesh.position.y;
    return target.set(
      this.group.position.x,
      this.group.position.y + saddleH + bounce,
      this.group.position.z - 0.04,
    );
  }

  findDismountPosition(collision: CollisionSystem): THREE.Vector3 {
    const offsets = [
      { x: 1.35, z: 0.25 },
      { x: -1.35, z: 0.25 },
      { x: 0, z: 1.35 },
      { x: 0, z: -1.35 },
    ];
    for (const off of offsets) {
      const cx = this.group.position.x + off.x;
      const cz = this.group.position.z + off.z;
      if (!collision.isPointBlocked(cx, cz, 0.36)) {
        return new THREE.Vector3(cx, 0, cz);
      }
    }
    return this.group.position.clone();
  }

  updateMounted(delta: number, moveInput: THREE.Vector2, collision: CollisionSystem): void {
    const spec = ANIMAL_BY_ID[this.speciesId];
    const maxSpeed = spec.rideSpeed ?? 6.2;
    const len = moveInput.length();

    if (len > 0.05) {
      const nx = moveInput.x / len;
      const nz = moveInput.y / len;
      const step = Math.min(1, len) * maxSpeed * delta;
      this.currentSpeed = Math.min(1, len) * maxSpeed;

      this.group.position.x += nx * step;
      this.group.position.z += nz * step;
      collision.resolveCircle(this.group.position, this.radius);

      if (Math.abs(nx) >= Math.abs(nz)) {
        this.facingRight = nx >= 0;
        this.facingDir = nx >= 0 ? 'right' : 'left';
      } else {
        this.facingDir = nz >= 0 ? 'down' : 'up';
      }

      this.animTimer += delta * (6.8 + this.currentSpeed * 1.15);
      const frame = Math.floor(this.animTimer) % 4;
      this.sprite.setFrame(frame, this.facingRight ? 0 : 1);
      this.sprite.mesh.position.y =
        Math.abs(Math.sin(this.animTimer * Math.PI * 0.5)) * 0.085;
    } else {
      this.currentSpeed = 0;
      this.animTimer += delta * 1.6;
      const idleFrame = Math.floor(this.animTimer) % 2 === 0 ? 0 : 2;
      this.sprite.setFrame(idleFrame, this.facingRight ? 0 : 1);
      this.sprite.mesh.position.y = Math.sin(this.animTimer * 2.0) * 0.012;
    }
  }

  advanceTame(
    amount: number,
    newFarmHome: THREE.Vector3,
  ): { tamed: boolean; progress: number; required: number } {
    this.tameProgress = Math.min(this.tameRequired, this.tameProgress + amount);
    this.hopTimer = 0.45;
    this.fleeCooldown = 4.0;
    this.state = 'idle';
    this.stateTimer = 2.2;

    if (this.tameProgress >= this.tameRequired) {
      this.isWild = false;
      this.friendliness = Math.max(this.friendliness, 30);
      this.removeWildBadge();
      this.home.copy(newFarmHome);
      this.target.copy(newFarmHome);
      this.group.position.copy(newFarmHome);
      this.returningHome = false;
      this.state = 'idle';
      this.stateTimer = 1.6;
      return { tamed: true, progress: this.tameRequired, required: this.tameRequired };
    }

    return {
      tamed: false,
      progress: this.tameProgress,
      required: this.tameRequired,
    };
  }

  getHomePosition(): THREE.Vector3 {
    return this.home;
  }

  getBabyGrowthTimer(): number {
    return this.babyGrowthTimer;
  }

  restorePositionAndGrowth(x: number, z: number, babyTimer: number): void {
    this.group.position.set(x, 0, z);
    this.babyGrowthTimer = babyTimer;
    if (this.isBaby) {
      const t = Math.min(1, this.babyGrowthTimer / 28);
      this.group.scale.setScalar(0.62 + t * 0.38);
    } else {
      this.group.scale.setScalar(1.0);
    }
  }

  dispose(): void {
    this.removeWildBadge();
    this.sprite.mesh.geometry.dispose();
    this.sprite.mesh.material.dispose();
  }

  update(
    delta: number,
    collision: CollisionSystem,
    playerPos?: THREE.Vector3,
    playerSpeed = 0,
  ): void {
    if (this.mounted || this.carried || this.following) return;
    if (this.isBaby) {
      this.babyGrowthTimer += delta;
      const t = Math.min(1, this.babyGrowthTimer / 28);
      this.group.scale.setScalar(0.62 + t * 0.38);
      if (t >= 1) {
        this.isBaby = false;
        this.group.scale.setScalar(1);
      }
    }

    if (this.fleeCooldown > 0) {
      this.fleeCooldown = Math.max(0, this.fleeCooldown - delta);
    }

    // Skittish wild behavior when the player sprints too close
    if (
      this.isWild &&
      this.state !== 'flee' &&
      this.fleeCooldown <= 0 &&
      playerPos &&
      playerSpeed > 3.25
    ) {
      const dx = this.group.position.x - playerPos.x;
      const dz = this.group.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05 && dist < 3.4) {
        const nx = dx / dist;
        const nz = dz / dist;
        this.target.set(
          this.group.position.x + nx * 3.4,
          0,
          this.group.position.z + nz * 3.4,
        );
        this.state = 'flee';
        this.stateTimer = 0.95;
        this.fleeCooldown = 3.2;
        this.hopTimer = 0.32;
      }
    }

    this.stateTimer -= delta;

    let hopOffset = 0;
    if (this.hopTimer > 0) {
      this.hopTimer = Math.max(0, this.hopTimer - delta);
      hopOffset = Math.sin((this.hopTimer / 0.42) * Math.PI) * 0.34;
    }

    if (this.wildBadgeMesh) {
      this.wildBadgeMesh.position.y =
        this.spriteHeight + 0.28 + Math.sin(this.animTimer * 2.2) * 0.05 + hopOffset * 0.5;
    }

    if (this.state === 'idle') {
      this.animTimer += delta * 1.4;
      const idleFrame = Math.floor(this.animTimer) % 2 === 0 ? 0 : 2;
      this.sprite.setFrame(idleFrame, this.facingRight ? 0 : 1);
      this.sprite.mesh.position.y = Math.sin(this.animTimer * 2.0) * 0.01 + hopOffset;

      if (this.stateTimer <= 0) {
        if (this.returningHome) {
          this.target.copy(this.home);
          this.state = 'wander';
          this.stateTimer = 10;
        } else {
          this.pickNextTarget();
          this.state = 'wander';
          this.stateTimer = 2.0 + this.rand() * 2.6;
        }
      }
      return;
    }

    const dx = this.target.x - this.group.position.x;
    const dz = this.target.z - this.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (this.returningHome && dist < 1.8) {
      this.returningHome = false;
      this.state = 'idle';
      this.stateTimer = 1.6 + this.rand() * 2.4;
      this.sprite.mesh.position.y = hopOffset;
      return;
    }

    if (dist < 0.18 || this.stateTimer <= 0) {
      this.state = 'idle';
      this.stateTimer = 1.6 + this.rand() * 3.0;
      this.sprite.mesh.position.y = hopOffset;
      return;
    }

    const moveSpeed =
      this.state === 'flee'
        ? this.speed * 1.85
        : this.returningHome
          ? this.speed * 1.55
          : this.speed;
    const step = Math.min(dist, moveSpeed * delta);
    const vx = (dx / dist) * step;
    const vz = (dz / dist) * step;
    if (Math.abs(dx) > 0.05) {
      this.facingRight = dx > 0;
    }

    this.group.position.x += vx;
    this.group.position.z += vz;
    collision.resolveCircle(this.group.position, this.radius);

    this.animTimer += delta * (4.5 + moveSpeed * 1.4);
    const frame = Math.floor(this.animTimer) % 4;
    this.sprite.setFrame(frame, this.facingRight ? 0 : 1);
    this.sprite.mesh.position.y =
      Math.abs(Math.sin(this.animTimer * Math.PI * 0.5)) * 0.04 + hopOffset;
  }

  private removeWildBadge(): void {
    if (!this.wildBadgeMesh) return;
    this.group.remove(this.wildBadgeMesh);
    this.wildBadgeMesh.geometry.dispose();
    this.wildBadgeMesh.material.dispose();
    this.wildBadgeMesh = null;
  }

  private pickNextTarget(): void {
    const angle = this.rand() * Math.PI * 2;
    const radius = (0.35 + this.rand() * 0.65) * this.roamRadius;
    this.target.set(
      this.home.x + Math.cos(angle) * radius,
      0,
      this.home.z + Math.sin(angle) * radius,
    );
  }
}
