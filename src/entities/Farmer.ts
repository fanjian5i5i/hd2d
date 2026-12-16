import * as THREE from 'three';
import type { EquippedItemId } from '../assets/PixelTextures';
import type { CollisionSystem } from '../systems/CollisionSystem';
import { PixelSprite } from './PixelSprite';

export type FacingDirection = 'down' | 'up' | 'left' | 'right';
export type ToolActionType = 'chop' | 'fish' | 'dig' | 'water' | 'plant' | 'hand' | 'build';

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

const ACTION_DURATIONS: Record<ToolActionType, number> = {
  chop: 0.36,
  dig: 0.36,
  water: 0.44,
  plant: 0.34,
  hand: 0.3,
  build: 0.36,
  fish: 1.15,
};

export interface FishingVisualState {
  active: boolean;
  phase: 'cast' | 'wait' | 'reel';
  waterX: number;
  waterY: number;
  waterZ: number;
  timer: number;
  duration: number;
  rippleEmitted: boolean;
  reelTriggered: boolean;
  onCatch: (() => void) | null;
}

export class Farmer {
  readonly group = new THREE.Group();
  readonly fishingGroup = new THREE.Group();
  readonly radius = 0.36;

  private readonly sprite: PixelSprite;
  private readonly toolTextures: Record<EquippedItemId, THREE.CanvasTexture>;
  private readonly toolPivot = new THREE.Group();
  private readonly toolMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly switchHalo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  // Fishing line + bobber rendered in world space via fishingGroup
  private readonly fishingLine: THREE.Line;
  private readonly fishingLinePositions: Float32Array;
  private readonly bobberGroup = new THREE.Group();
  private readonly rodTipWorld = new THREE.Vector3();

  private readonly velocity = new THREE.Vector2();
  private readonly desiredVelocity = new THREE.Vector2();
  private facing: FacingDirection = 'down';
  private walkTimer = 0;
  private idleTimer = 0;

  private equippedItem: EquippedItemId = 'hand';
  private displayItem: EquippedItemId = 'hand';
  private switchTimer = 0;
  private readonly switchDuration = 0.28;

  private activeAction: ToolActionType | null = null;
  private actionTimer = 0;
  private actionDuration = 0.3;

  private readonly fishing: FishingVisualState = {
    active: false,
    phase: 'cast',
    waterX: 0,
    waterY: 0,
    waterZ: 0,
    timer: 0,
    duration: 1.15,
    rippleEmitted: false,
    reelTriggered: false,
    onCatch: null,
  };

  private readonly maxSpeed = 4.9;
  private readonly accelRate = 18;
  private readonly decelRate = 16;

  constructor(
    spriteSheet: THREE.Texture,
    toolTextures: Record<EquippedItemId, THREE.CanvasTexture>,
  ) {
    this.toolTextures = toolTextures;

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

    // Handheld pixel-art tool anchored near the handle (bottom-left) so swings pivot naturally
    const toolGeo = new THREE.PlaneGeometry(0.68, 0.68);
    toolGeo.translate(0.2, 0.22, 0);
    const toolMat = new THREE.MeshStandardMaterial({
      map: this.toolTextures.hand,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.05,
    });
    this.toolMesh = new THREE.Mesh(toolGeo, toolMat);
    this.toolMesh.castShadow = true;
    this.toolPivot.add(this.toolMesh);

    // Subtle golden sparkle ring that flashes briefly on item switch
    const haloGeo = new THREE.RingGeometry(0.18, 0.3, 12);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffe87a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.switchHalo = new THREE.Mesh(haloGeo, haloMat);
    this.switchHalo.position.set(0.2, 0.22, 0.02);
    this.switchHalo.visible = false;
    this.toolPivot.add(this.switchHalo);

    this.group.add(this.toolPivot);
    this.group.position.set(0, 0, 0.5);

    // World-space fishing line & red/white pixel bobber
    this.fishingLinePositions = new Float32Array(24 * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(this.fishingLinePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xeef7ff,
      transparent: true,
      opacity: 0.9,
    });
    this.fishingLine = new THREE.Line(lineGeo, lineMat);
    this.fishingLine.frustumCulled = false;

    const bobberTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.11, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xe83b3b, roughness: 0.4 }),
    );
    bobberTop.position.y = 0.08;
    const bobberBottom = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.1, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.5 }),
    );
    bobberBottom.position.y = -0.02;
    this.bobberGroup.add(bobberTop, bobberBottom);

    this.fishingGroup.add(this.fishingLine, this.bobberGroup);
    this.fishingGroup.visible = false;

    this.applyToolTexture('hand');
    this.updateToolTransform(0, 0);
  }

  setSpriteSheet(spriteSheet: THREE.Texture): void {
    this.sprite.setTexture(spriteSheet);
  }

  setEquippedItem(itemId: EquippedItemId, playSwitchAnim = true): void {
    const changed = this.equippedItem !== itemId;
    this.equippedItem = itemId;
    if (!this.fishing.active) {
      this.applyToolTexture(itemId);
    }
    if (playSwitchAnim && changed) {
      this.triggerSwitchPop();
    }
  }

  triggerSwitchPop(): void {
    this.switchTimer = this.switchDuration;
    this.switchHalo.visible = true;
  }

  getEquippedItem(): EquippedItemId {
    return this.equippedItem;
  }

  getFacing(): FacingDirection {
    return this.facing;
  }

  getSpeed(): number {
    return this.velocity.length();
  }

  faceToward(worldX: number, worldZ: number): void {
    const dx = worldX - this.group.position.x;
    const dz = worldZ - this.group.position.z;
    if (Math.hypot(dx, dz) < 0.05) return;
    if (Math.abs(dx) > Math.abs(dz)) {
      this.facing = dx < 0 ? 'left' : 'right';
    } else {
      this.facing = dz < 0 ? 'up' : 'down';
    }
  }

  getHandWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    this.toolPivot.getWorldPosition(target);
    target.y += 0.2;
    return target;
  }

  isFishing(): boolean {
    return this.fishing.active;
  }

  triggerActionSwing(): void {
    this.triggerToolAction('hand');
  }

  triggerToolAction(action: ToolActionType, targetX?: number, targetZ?: number): void {
    if (targetX !== undefined && targetZ !== undefined) {
      this.faceToward(targetX, targetZ);
    }
    this.activeAction = action;
    this.actionDuration = ACTION_DURATIONS[action];
    this.actionTimer = this.actionDuration;
  }

  startFishingCast(
    waterX: number,
    waterZ: number,
    onRipple: (x: number, z: number) => void,
    onCatch: () => void,
    waterY = 0,
  ): void {
    this.faceToward(waterX, waterZ);
    this.fishing.active = true;
    this.fishing.phase = 'cast';
    this.fishing.waterX = waterX;
    this.fishing.waterY = waterY;
    this.fishing.waterZ = waterZ;
    this.fishing.timer = 0;
    this.fishing.duration = ACTION_DURATIONS.fish;
    this.fishing.rippleEmitted = false;
    this.fishing.reelTriggered = false;
    this.fishing.onCatch = onCatch;
    this.onFishingRipple = onRipple;

    this.applyToolTexture('fishingRod');
    this.activeAction = 'fish';
    this.actionDuration = ACTION_DURATIONS.fish;
    this.actionTimer = ACTION_DURATIONS.fish;
    this.fishingGroup.visible = true;
  }

  private onFishingRipple: ((x: number, z: number) => void) | null = null;

  cancelFishing(): void {
    if (!this.fishing.active) return;
    this.fishing.active = false;
    this.fishing.onCatch = null;
    this.onFishingRipple = null;
    this.fishingGroup.visible = false;
    this.applyToolTexture(this.equippedItem);
    if (this.activeAction === 'fish') {
      this.activeAction = null;
      this.actionTimer = 0;
    }
  }

  getFacingVector(target: THREE.Vector2): THREE.Vector2 {
    const [fx, fz] = FACING_VECTORS[this.facing];
    return target.set(fx, fz);
  }

  setSeatedPose(worldPos: THREE.Vector3, facing: FacingDirection): void {
    this.cancelFishing();
    this.facing = facing;
    this.velocity.set(0, 0);
    this.group.position.copy(worldPos);
    this.sprite.setFrame(0, DIRECTION_ROW[facing]);
    this.sprite.mesh.position.y = 0;
    this.sprite.mesh.rotation.z = 0;
    this.toolPivot.visible = false;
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
    this.toolPivot.visible = true;
    const hasInput = input.lengthSq() > 0.001;

    // If player walks away mid-fishing, cancel the cast cleanly
    if (this.fishing.active && hasInput && this.fishing.timer > 0.18) {
      this.cancelFishing();
    }

    const moveInput = this.fishing.active ? this.desiredVelocity.set(0, 0) : this.desiredVelocity.copy(input).multiplyScalar(this.maxSpeed);

    const rate = hasInput && !this.fishing.active ? this.accelRate : this.decelRate;
    const blend = 1 - Math.exp(-rate * delta);
    this.velocity.lerp(moveInput, blend);

    if (this.velocity.lengthSq() < 0.0004) {
      this.velocity.set(0, 0);
    }

    this.group.position.x += this.velocity.x * delta;
    this.group.position.z += this.velocity.y * delta;
    collision.resolveCircle(this.group.position, this.radius);

    const speed = this.velocity.length();
    if (hasInput && !this.fishing.active) {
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

    let bodyLean = 0;
    if (this.actionTimer > 0 && this.activeAction) {
      this.actionTimer = Math.max(0, this.actionTimer - delta);
      const progress = 1 - this.actionTimer / Math.max(0.001, this.actionDuration);
      const dirSign = this.facing === 'left' ? 1 : -1;

      if (this.activeAction === 'chop') {
        if (progress < 0.35) {
          bodyLean = -dirSign * (progress / 0.35) * 0.12;
          yOffset += (progress / 0.35) * 0.1;
        } else {
          const swingP = Math.sin(((progress - 0.35) / 0.65) * Math.PI);
          bodyLean = dirSign * swingP * 0.18;
          yOffset += swingP * 0.09;
        }
      } else if (this.activeAction === 'dig') {
        const p = Math.sin(progress * Math.PI);
        bodyLean = dirSign * p * 0.14;
        yOffset += p * 0.08;
      } else if (this.activeAction === 'water') {
        const p = Math.sin(progress * Math.PI);
        bodyLean = dirSign * p * 0.1;
      } else if (this.activeAction === 'fish') {
        if (progress < 0.25) {
          bodyLean = -dirSign * Math.sin((progress / 0.25) * Math.PI) * 0.12;
        } else if (progress > 0.78) {
          const tug = Math.sin(((progress - 0.78) / 0.22) * Math.PI);
          bodyLean = -dirSign * tug * 0.16;
          yOffset += tug * 0.12;
        }
      } else {
        const p = Math.sin(progress * Math.PI);
        yOffset += p * 0.11;
        bodyLean = dirSign * p * 0.11;
      }

      if (this.actionTimer <= 0) {
        this.activeAction = null;
      }
    }

    this.sprite.mesh.rotation.z = bodyLean;
    this.sprite.mesh.position.y = yOffset;

    if (this.switchTimer > 0) {
      this.switchTimer = Math.max(0, this.switchTimer - delta);
    }

    this.updateToolTransform(yOffset, speed);
    this.updateFishingVisuals(delta);
  }

  private applyToolTexture(itemId: EquippedItemId): void {
    this.displayItem = itemId;
    this.toolMesh.material.map = this.toolTextures[itemId];
    this.toolMesh.material.needsUpdate = true;
  }

  private updateToolTransform(bodyYOffset: number, speed: number): void {
    const isLeft = this.facing === 'left';
    const isUp = this.facing === 'up';
    const isDown = this.facing === 'down';

    // Base anchor per facing direction
    let bx = 0.34;
    let by = 0.56 + bodyYOffset;
    let bz = 0.1;
    let flipX = 1;
    let baseRotZ = -0.18;

    if (isLeft) {
      bx = -0.34;
      by = 0.56 + bodyYOffset;
      bz = 0.1;
      flipX = -1;
      baseRotZ = 0.18;
    } else if (isDown) {
      bx = 0.31;
      by = 0.52 + bodyYOffset;
      bz = 0.14;
      flipX = 1;
      baseRotZ = -0.25;
    } else if (isUp) {
      bx = 0.27;
      by = 0.58 + bodyYOffset;
      bz = -0.12;
      flipX = 1;
      baseRotZ = -0.1;
    }

    // Subtle idle / walk hand bob
    const walkSwing = speed > 0.25 ? Math.sin(this.walkTimer * Math.PI * 0.5) * 0.12 : Math.sin(this.idleTimer * 2.4) * 0.03;
    let offsetX = 0;
    let offsetY = 0;
    let offsetZ = 0;
    let rotZ = baseRotZ + walkSwing * flipX;
    let scale = this.displayItem === 'hand' ? 0.62 : this.displayItem === 'fishingRod' ? 1.28 : 0.92;

    // Equip / item-switch pop animation
    if (this.switchTimer > 0) {
      const p = 1 - this.switchTimer / this.switchDuration;
      // Snappy overshoot pop: 0.45 -> 1.28 -> 1.0
      const bounce =
        p < 0.45
          ? 0.45 + (p / 0.45) * 0.83
          : 1.28 - ((p - 0.45) / 0.55) * 0.28;
      scale *= bounce;
      offsetY += Math.sin(p * Math.PI) * 0.3;
      rotZ += flipX * Math.sin(p * Math.PI) * 0.45;

      this.switchHalo.visible = true;
      const haloScale = 0.65 + p * 1.15;
      this.switchHalo.scale.setScalar(haloScale);
      this.switchHalo.material.opacity = (1 - p) * 0.85;
    } else {
      this.switchHalo.visible = false;
    }

    // Per-tool action animation curves
    if (this.activeAction && this.actionTimer > 0) {
      const p = 1 - this.actionTimer / Math.max(0.001, this.actionDuration);
      const [fx, fz] = FACING_VECTORS[this.facing];

      if (this.activeAction === 'chop') {
        // Overhead wind-up -> crisp downward chop arc -> recovery
        if (p < 0.34) {
          const t = p / 0.34;
          rotZ = flipX * (0.2 + t * 1.25);
          offsetY += t * 0.36;
          offsetX -= fx * t * 0.12;
        } else if (p < 0.68) {
          const t = (p - 0.34) / 0.34;
          const ease = t * t * (3 - 2 * t);
          rotZ = flipX * (1.45 - ease * 2.8);
          offsetY += (1 - ease) * 0.36 - ease * 0.1;
          offsetX += fx * ease * 0.28;
          offsetZ += fz * ease * 0.24;
        } else {
          const t = (p - 0.68) / 0.32;
          rotZ = flipX * (-1.35 + t * 1.17);
          offsetX += fx * (1 - t) * 0.28;
          offsetZ += fz * (1 - t) * 0.24;
        }
      } else if (this.activeAction === 'dig') {
        // Forward/downward thrust -> scoop & lift -> settle
        if (p < 0.42) {
          const t = p / 0.42;
          offsetX += fx * t * 0.32;
          offsetZ += fz * t * 0.28;
          offsetY -= t * 0.22;
          rotZ = flipX * (-0.3 - t * 0.75);
        } else if (p < 0.78) {
          const t = (p - 0.42) / 0.36;
          offsetX += fx * (0.32 - t * 0.1);
          offsetZ += fz * (0.28 - t * 0.08);
          offsetY += -0.22 + t * 0.54;
          rotZ = flipX * (-1.05 + t * 1.55);
        } else {
          const t = (p - 0.78) / 0.22;
          offsetX += fx * (1 - t) * 0.22;
          offsetZ += fz * (1 - t) * 0.2;
          offsetY += (1 - t) * 0.32;
          rotZ = flipX * (0.5 - t * 0.68);
        }
      } else if (this.activeAction === 'water') {
        // Tilt-forward pour with gentle watering pulse
        const env = Math.sin(p * Math.PI);
        const pulse = Math.sin(p * Math.PI * 5) * 0.08;
        offsetX += fx * env * 0.28;
        offsetZ += fz * env * 0.24;
        offsetY += env * 0.08 + pulse * 0.25;
        rotZ = flipX * (-0.2 - env * 0.85 + pulse);
      } else if (this.activeAction === 'plant') {
        // Left-to-right seed scattering wave
        const env = Math.sin(p * Math.PI);
        const wave = Math.sin(p * Math.PI * 3);
        offsetX += fx * env * 0.22 + wave * 0.14;
        offsetZ += fz * env * 0.2;
        offsetY += env * 0.12;
        rotZ = flipX * (-0.15 + wave * 0.55);
      } else if (this.activeAction === 'hand') {
        // Gentle forward reach & double pat
        const env = Math.sin(p * Math.PI);
        const pat = Math.abs(Math.sin(p * Math.PI * 2));
        offsetX += fx * env * 0.26;
        offsetZ += fz * env * 0.22;
        offsetY += pat * 0.14;
        rotZ = flipX * (-0.1 - pat * 0.35);
      } else if (this.activeAction === 'build') {
        // Two crisp carpenter hammer taps
        const tap = Math.sin(p * Math.PI * 4);
        offsetX += fx * 0.22;
        offsetZ += fz * 0.2;
        offsetY += Math.max(0, tap) * 0.22;
        rotZ = flipX * (-0.25 - Math.max(0, -tap) * 0.95 + Math.max(0, tap) * 0.55);
      } else if (this.activeAction === 'fish') {
        if (p < 0.14) {
          // Wind back rod
          const t = p / 0.14;
          rotZ = flipX * (0.2 + t * 0.9);
          offsetY += t * 0.22;
        } else if (p < 0.28) {
          // Cast forward over water
          const t = (p - 0.14) / 0.14;
          rotZ = flipX * (1.1 - t * 1.55);
          offsetX += fx * t * 0.3;
          offsetZ += fz * t * 0.26;
          offsetY += (1 - t) * 0.22;
        } else if (p < 0.78) {
          // Hold rod extended over water with gentle anticipation bob
          const bob = Math.sin(p * Math.PI * 10) * 0.05;
          rotZ = flipX * (-0.45 + bob);
          offsetX += fx * 0.3;
          offsetZ += fz * 0.26;
        } else {
          // Reel-in tug back!
          const t = (p - 0.78) / 0.22;
          const tug = Math.sin(t * Math.PI);
          rotZ = flipX * (-0.45 + tug * 1.35);
          offsetX += fx * (0.3 - tug * 0.14);
          offsetZ += fz * (0.26 - tug * 0.1);
          offsetY += tug * 0.26;
        }
      }
    }

    this.toolPivot.position.set(bx + offsetX, by + offsetY, bz + offsetZ);
    this.toolPivot.rotation.set(0, 0, rotZ);
    this.toolPivot.scale.set(flipX * scale, scale, scale);
  }

  private updateFishingVisuals(delta: number): void {
    if (!this.fishing.active) return;

    this.fishing.timer += delta;
    const p = Math.min(1, this.fishing.timer / this.fishing.duration);

    if (p < 0.26) {
      this.fishing.phase = 'cast';
    } else if (p < 0.78) {
      this.fishing.phase = 'wait';
      if (!this.fishing.rippleEmitted) {
        this.fishing.rippleEmitted = true;
        this.onFishingRipple?.(this.fishing.waterX, this.fishing.waterZ);
      }
    } else {
      this.fishing.phase = 'reel';
      if (!this.fishing.reelTriggered) {
        this.fishing.reelTriggered = true;
        this.onFishingRipple?.(this.fishing.waterX, this.fishing.waterZ);
      }
    }

    // Compute rod tip in world space
    this.group.updateMatrixWorld(true);
    this.rodTipWorld.set(0.58, 0.62, 0);
    this.toolPivot.localToWorld(this.rodTipWorld);

    // Compute bobber position along cast / float / reel
    const surfaceY = this.fishing.waterY - 0.02;
    let bx = this.fishing.waterX;
    let by = surfaceY;
    let bz = this.fishing.waterZ;

    if (p < 0.26) {
      const t = Math.min(1, p / 0.26);
      bx = THREE.MathUtils.lerp(this.rodTipWorld.x, this.fishing.waterX, t);
      bz = THREE.MathUtils.lerp(this.rodTipWorld.z, this.fishing.waterZ, t);
      by = THREE.MathUtils.lerp(this.rodTipWorld.y, surfaceY, t) + Math.sin(t * Math.PI) * 1.1;
    } else if (p < 0.78) {
      const floatT = (p - 0.26) / 0.52;
      by = surfaceY - 0.01 + Math.sin(floatT * Math.PI * 6) * 0.045;
      // Quick nibble dip right before reel-in
      if (floatT > 0.78) {
        by -= Math.sin(((floatT - 0.78) / 0.22) * Math.PI) * 0.14;
      }
    } else {
      const t = (p - 0.78) / 0.22;
      bx = THREE.MathUtils.lerp(this.fishing.waterX, this.rodTipWorld.x, t);
      bz = THREE.MathUtils.lerp(this.fishing.waterZ, this.rodTipWorld.z, t);
      by = THREE.MathUtils.lerp(surfaceY, this.rodTipWorld.y, t) + Math.sin(t * Math.PI) * 0.85;
    }

    this.bobberGroup.position.set(bx, by, bz);

    // Update curved fishing line from rod tip to bobber
    const segments = 23;
    const sag = this.fishing.phase === 'wait' ? 0.22 : 0.08;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const lx = THREE.MathUtils.lerp(this.rodTipWorld.x, bx, t);
      const lz = THREE.MathUtils.lerp(this.rodTipWorld.z, bz, t);
      const ly = THREE.MathUtils.lerp(this.rodTipWorld.y, by + 0.08, t) - Math.sin(t * Math.PI) * sag;
      this.fishingLinePositions[i * 3] = lx;
      this.fishingLinePositions[i * 3 + 1] = ly;
      this.fishingLinePositions[i * 3 + 2] = lz;
    }
    const posAttr = this.fishingLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;

    if (p >= 1) {
      const cb = this.fishing.onCatch;
      this.cancelFishing();
      cb?.();
    }
  }
}
