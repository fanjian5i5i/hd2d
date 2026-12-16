import * as THREE from 'three';
import { ANIMAL_BY_ID, type AnimalSpeciesId, type Gender } from '../assets/FarmCatalog';
import type { CollisionSystem } from '../systems/CollisionSystem';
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
}

export class FarmAnimal {
  readonly group = new THREE.Group();
  readonly name: string;
  readonly speciesId: AnimalSpeciesId;
  readonly gender: Gender;
  readonly radius: number;

  private readonly sprite: PixelSprite;
  private readonly speed: number;
  private readonly home: THREE.Vector3;
  private readonly roamRadius: number;
  private readonly rand: () => number;

  private readonly target = new THREE.Vector3();
  private state: 'idle' | 'wander' = 'idle';
  private stateTimer = 0;
  private animTimer = 0;
  private hopTimer = 0;
  private facingRight = true;
  private babyGrowthTimer = 0;
  isBaby: boolean;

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

    const genderScale = config.gender === 'male' ? 1.08 : 1.0;
    this.sprite = new PixelSprite({
      texture: config.texture,
      width: spec.width * genderScale,
      height: spec.height * genderScale,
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

  update(delta: number, collision: CollisionSystem): void {
    if (this.isBaby) {
      this.babyGrowthTimer += delta;
      const t = Math.min(1, this.babyGrowthTimer / 28);
      this.group.scale.setScalar(0.62 + t * 0.38);
      if (t >= 1) {
        this.isBaby = false;
        this.group.scale.setScalar(1);
      }
    }

    this.stateTimer -= delta;

    let hopOffset = 0;
    if (this.hopTimer > 0) {
      this.hopTimer = Math.max(0, this.hopTimer - delta);
      hopOffset = Math.sin((this.hopTimer / 0.42) * Math.PI) * 0.34;
    }

    if (this.state === 'idle') {
      this.animTimer += delta * 1.4;
      const idleFrame = Math.floor(this.animTimer) % 2 === 0 ? 0 : 2;
      this.sprite.setFrame(idleFrame, this.facingRight ? 0 : 1);
      this.sprite.mesh.position.y = Math.sin(this.animTimer * 2.0) * 0.01 + hopOffset;

      if (this.stateTimer <= 0) {
        this.pickNextTarget();
        this.state = 'wander';
        this.stateTimer = 2.0 + this.rand() * 2.6;
      }
      return;
    }

    const dx = this.target.x - this.group.position.x;
    const dz = this.target.z - this.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.18 || this.stateTimer <= 0) {
      this.state = 'idle';
      this.stateTimer = 1.6 + this.rand() * 3.0;
      this.sprite.mesh.position.y = hopOffset;
      return;
    }

    const step = Math.min(dist, this.speed * delta);
    const vx = (dx / dist) * step;
    const vz = (dz / dist) * step;
    if (Math.abs(dx) > 0.05) {
      this.facingRight = dx > 0;
    }

    this.group.position.x += vx;
    this.group.position.z += vz;
    collision.resolveCircle(this.group.position, this.radius);

    this.animTimer += delta * (4.5 + this.speed * 1.4);
    const frame = Math.floor(this.animTimer) % 4;
    this.sprite.setFrame(frame, this.facingRight ? 0 : 1);
    this.sprite.mesh.position.y =
      Math.abs(Math.sin(this.animTimer * Math.PI * 0.5)) * 0.04 + hopOffset;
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
