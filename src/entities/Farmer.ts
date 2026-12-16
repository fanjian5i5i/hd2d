import * as THREE from 'three';
import type { CollisionSystem } from '../systems/CollisionSystem';
import { PixelSprite } from './PixelSprite';

type FacingDirection = 'down' | 'up' | 'left' | 'right';

const DIRECTION_ROW: Record<FacingDirection, number> = {
  down: 0,
  up: 1,
  left: 2,
  right: 3,
};

const FACING_VECTORS: Record<FacingDirection, [number, number]> = {
  down: [0, 1],
  up: [0, -1],
  left: [-1, 0],
  right: [1, 0],
};

export class Farmer {
  readonly group = new THREE.Group();
  readonly radius = 0.36;

  private readonly sprite: PixelSprite;
  private readonly velocity = new THREE.Vector2();
  private readonly desiredVelocity = new THREE.Vector2();
  private facing: FacingDirection = 'down';
  private walkTimer = 0;
  private idleTimer = 0;
  private actionTimer = 0;
  private readonly maxSpeed = 4.9;
  private readonly accelRate = 18;
  private readonly decelRate = 16;

  constructor(spriteSheet: THREE.Texture) {
    this.sprite = new PixelSprite({
      texture: spriteSheet,
      width: 1.05,
      height: 1.58,
      cols: 4,
      rows: 4,
      castShadow: true,
      receiveShadow: true,
    });
    this.group.add(this.sprite.mesh);
    this.group.position.set(0, 0, 0.5);
  }

  setSpriteSheet(spriteSheet: THREE.Texture): void {
    this.sprite.setTexture(spriteSheet);
  }

  triggerActionSwing(): void {
    this.actionTimer = 0.22;
  }

  getFacingVector(target: THREE.Vector2): THREE.Vector2 {
    const [fx, fz] = FACING_VECTORS[this.facing];
    return target.set(fx, fz);
  }

  setSeatedPose(worldPos: THREE.Vector3, facing: FacingDirection): void {
    this.facing = facing;
    this.velocity.set(0, 0);
    this.group.position.copy(worldPos);
    this.sprite.setFrame(0, DIRECTION_ROW[facing]);
    this.sprite.mesh.position.y = 0;
    this.sprite.mesh.rotation.z = 0;
  }

  getTargetTile(): { tileX: number; tileZ: number } {
    const [fx, fz] = FACING_VECTORS[this.facing];
    const probeX = this.group.position.x + fx * 0.95;
    const probeZ = this.group.position.z + fz * 0.95;
    return {
      tileX: Math.floor(probeX) + 0.5,
      tileZ: Math.floor(probeZ) + 0.5,
    };
  }

  update(
    delta: number,
    input: THREE.Vector2,
    collision: CollisionSystem,
  ): void {
    const hasInput = input.lengthSq() > 0.001;
    this.desiredVelocity.copy(input).multiplyScalar(this.maxSpeed);

    const rate = hasInput ? this.accelRate : this.decelRate;
    const blend = 1 - Math.exp(-rate * delta);
    this.velocity.lerp(this.desiredVelocity, blend);

    if (this.velocity.lengthSq() < 0.0004) {
      this.velocity.set(0, 0);
    }

    this.group.position.x += this.velocity.x * delta;
    this.group.position.z += this.velocity.y * delta;
    collision.resolveCircle(this.group.position, this.radius);

    const speed = this.velocity.length();
    if (hasInput) {
      if (Math.abs(input.x) > Math.abs(input.y) * 1.05) {
        this.facing = input.x < 0 ? 'left' : 'right';
      } else {
        this.facing = input.y < 0 ? 'up' : 'down';
      }
    }

    const row = DIRECTION_ROW[this.facing];
    let yOffset = 0;
    if (speed > 0.25) {
      this.idleTimer = 0;
      this.walkTimer += delta * (5.5 + speed * 0.9);
      const frame = Math.floor(this.walkTimer) % 4;
      this.sprite.setFrame(frame, row);
      yOffset = Math.abs(Math.sin(this.walkTimer * Math.PI * 0.5)) * 0.05;
    } else {
      this.walkTimer = 0;
      this.idleTimer += delta;
      this.sprite.setFrame(0, row);
      yOffset = Math.sin(this.idleTimer * 2.4) * 0.015;
    }

    if (this.actionTimer > 0) {
      this.actionTimer = Math.max(0, this.actionTimer - delta);
      const p = Math.sin((this.actionTimer / 0.22) * Math.PI);
      yOffset += p * 0.14;
      this.sprite.mesh.rotation.z = (this.facing === 'left' ? 1 : -1) * p * 0.14;
    } else {
      this.sprite.mesh.rotation.z = 0;
    }

    this.sprite.mesh.position.y = yOffset;
  }
}
