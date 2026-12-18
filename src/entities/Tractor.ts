import * as THREE from 'three';
import {
  TRACTOR_BY_ID,
  type TractorAttachmentId,
  type TractorTierDef,
  type TractorTierId,
} from '../assets/FarmCatalog';
import type { CollisionSystem } from '../systems/CollisionSystem';

export interface TileCoord {
  tileX: number;
  tileZ: number;
}

export class Tractor {
  readonly group = new THREE.Group();
  readonly colliderId: string;
  readonly radius = 0.86;

  plowEngaged = true;
  bucketEngaged = true;
  attachment: TractorAttachmentId = 'plow';

  private readonly bodyGroup = new THREE.Group();
  private readonly wheels: THREE.Group[] = [];
  private readonly plowRig = new THREE.Group();
  private readonly seederRig = new THREE.Group();
  private readonly harvesterRig = new THREE.Group();
  private readonly harvesterReel = new THREE.Group();
  private readonly backhoeRig = new THREE.Group();
  private readonly backhoeArm = new THREE.Group();
  private readonly bucketRig = new THREE.Group();
  private readonly bucketScoop = new THREE.Group();
  private readonly velocity = new THREE.Vector2();
  private readonly desiredVelocity = new THREE.Vector2();
  private readonly seatLocalOffset = new THREE.Vector3(0, 0.72, -0.25);
  private readonly exhaustLocalOffset = new THREE.Vector3(0.32, 1.38, 0.62);
  private readonly bucketLocalOffset = new THREE.Vector3(0, 0.25, 1.78);

  private yaw = Math.PI * 0.5; // Parked facing east
  private chugPhase = 0;
  private smokeTimer = 0;
  private scoopJoltTimer = 0;
  private backhoeDigTimer = 0;
  private mounted = false;

  private tier: TractorTierDef = TRACTOR_BY_ID.compact;
  private maxSpeed = TRACTOR_BY_ID.compact.maxSpeed;
  private readonly accelRate = 9.5;
  private readonly decelRate = 11.5;

  private paintMat!: THREE.MeshStandardMaterial;
  private accentMat!: THREE.MeshStandardMaterial;
  private ironMat!: THREE.MeshStandardMaterial;

  constructor(startX: number, startZ: number, tierId: TractorTierId = 'compact') {
    this.colliderId = `parked_tractor_${tierId}`;
    this.group.position.set(startX, 0, startZ);
    this.group.rotation.y = this.yaw;

    this.buildVisuals();
    this.setTier(tierId);
    this.setAttachment('plow');
    this.group.add(this.bodyGroup);
  }

  getTier(): TractorTierDef {
    return this.tier;
  }

  getTierId(): TractorTierId {
    return this.tier.id;
  }

  setAttachment(attachment: TractorAttachmentId): void {
    this.attachment = attachment;
    this.plowRig.visible = attachment === 'plow';
    this.seederRig.visible = attachment === 'seeder';
    this.harvesterRig.visible = attachment === 'harvester';
    this.backhoeRig.visible = attachment === 'backhoe';
  }

  triggerBackhoeDig(): void {
    this.backhoeDigTimer = 0.36;
  }

  getBackhoeTile(): TileCoord {
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const bx = this.group.position.x - fx * (1.85 * this.tier.bodyScale);
    const bz = this.group.position.z - fz * (1.85 * this.tier.bodyScale);
    return {
      tileX: Math.floor(bx) + 0.5,
      tileZ: Math.floor(bz) + 0.5,
    };
  }

  setTier(tierId: TractorTierId): void {
    const next = TRACTOR_BY_ID[tierId] ?? TRACTOR_BY_ID.compact;
    this.tier = next;
    this.maxSpeed = next.maxSpeed;

    this.paintMat.color.setHex(next.bodyColor);
    this.accentMat.color.setHex(next.accentColor);
    this.ironMat.color.setHex(next.bucketColor);

    this.bodyGroup.scale.setScalar(next.bodyScale);
    this.plowRig.scale.set(next.plowRows / 2, 1, 1);
    this.seederRig.scale.set(next.plowRows / 2, 1, 1);
    this.harvesterRig.scale.set(next.plowRows / 2, 1, 1);
    this.backhoeRig.scale.setScalar(next.bodyScale);
    this.bucketRig.scale.set(next.bucketRows / 2, 1, 1);
  }

  isMounted(): boolean {
    return this.mounted;
  }

  setMounted(value: boolean): void {
    this.mounted = value;
    if (!value) {
      this.velocity.set(0, 0);
      this.bodyGroup.position.y = 0;
    }
  }

  isNear(pos: THREE.Vector3, maxDist = 2.2): boolean {
    const dx = pos.x - this.group.position.x;
    const dz = pos.z - this.group.position.z;
    return dx * dx + dz * dz <= maxDist * maxDist;
  }

  getSpeed(): number {
    return this.velocity.length();
  }

  getYaw(): number {
    return this.yaw;
  }

  setTransform(x: number, z: number, yaw: number, y = 0): void {
    this.group.position.set(x, y, z);
    this.yaw = yaw;
    this.group.rotation.y = yaw;
    this.bodyGroup.rotation.x = 0;
    this.bodyGroup.rotation.z = 0;
    this.velocity.set(0, 0);
  }

  alignToTerrain(getHeight: (x: number, z: number) => number, delta: number): void {
    const px = this.group.position.x;
    const pz = this.group.position.z;
    const groundY = getHeight(px, pz);
    this.group.position.y = groundY;

    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);

    const hFront = getHeight(px + fx * 0.72, pz + fz * 0.72);
    const hRear = getHeight(px - fx * 0.72, pz - fz * 0.72);
    const hRight = getHeight(px + rx * 0.62, pz + rz * 0.62);
    const hLeft = getHeight(px - rx * 0.62, pz - rz * 0.62);

    // Local +Z is forward: nose-up when hFront > hRear corresponds to negative rotation.x
    const targetPitch = THREE.MathUtils.clamp(-Math.atan2(hFront - hRear, 1.44), -0.24, 0.24);
    // Local +X is right: right-wheel-up when hRight > hLeft corresponds to positive rotation.z
    const targetRoll = THREE.MathUtils.clamp(Math.atan2(hRight - hLeft, 1.24), -0.22, 0.22);

    const blend = 1 - Math.exp(-10 * Math.max(0.001, delta));
    this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, targetPitch, blend);
    this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, targetRoll, blend);
  }

  getForwardXZ(): { x: number; z: number } {
    return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
  }

  getFacingDirection(): 'down' | 'up' | 'left' | 'right' {
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    if (Math.abs(fx) >= Math.abs(fz)) {
      return fx < 0 ? 'left' : 'right';
    }
    return fz < 0 ? 'up' : 'down';
  }

  getSeatWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    target.copy(this.seatLocalOffset);
    target.y += this.bodyGroup.position.y;
    target.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    return target.add(this.group.position);
  }

  getExhaustWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    target.copy(this.exhaustLocalOffset);
    target.y += this.bodyGroup.position.y;
    target.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    return target.add(this.group.position);
  }

  getBucketWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    target.copy(this.bucketLocalOffset);
    target.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    return target.add(this.group.position);
  }

  getRearWheelWorldPositions(
    leftOut: THREE.Vector3,
    rightOut: THREE.Vector3,
  ): void {
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const px = this.group.position.x;
    const pz = this.group.position.z;

    // Matches rear big farm wheels at local (-0.62, *, -0.45) and (+0.62, *, -0.45)
    leftOut.set(px - rx * 0.62 - fx * 0.45, 0, pz - rz * 0.62 - fz * 0.45);
    rightOut.set(px + rx * 0.62 - fx * 0.45, 0, pz + rz * 0.62 - fz * 0.45);
  }

  triggerScoopJolt(): void {
    this.scoopJoltTimer = 0.22;
  }

  /**
   * Returns `tier.plowRows` adjacent tile centers directly behind the tractor,
   * perpendicular to its travel direction (2, 3, 4, or 5-row plow swath).
   */
  getPlowTiles(): TileCoord[] {
    return this.getSwathTiles(-1.25 * this.tier.bodyScale, this.tier.plowRows);
  }

  /**
   * Returns `tier.bucketRows` adjacent tile centers directly under the lowered
   * Front Loader Bucket, perpendicular to the tractor's heading.
   */
  getBucketTiles(): TileCoord[] {
    return this.getSwathTiles(1.65 * this.tier.bodyScale, this.tier.bucketRows);
  }

  private getSwathTiles(forwardOffset: number, rows: number): TileCoord[] {
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);

    const cx = this.group.position.x + fx * forwardOffset;
    const cz = this.group.position.z + fz * forwardOffset;
    const out: TileCoord[] = [];
    const halfSpan = (rows - 1) * 0.5;

    if (Math.abs(fz) >= Math.abs(fx)) {
      const tileZ = Math.floor(cz) + 0.5;
      const startX = Math.floor(cx - halfSpan) + 0.5;
      for (let i = 0; i < rows; i++) {
        out.push({ tileX: startX + i, tileZ });
      }
    } else {
      const tileX = Math.floor(cx) + 0.5;
      const startZ = Math.floor(cz - halfSpan) + 0.5;
      for (let i = 0; i < rows; i++) {
        out.push({ tileX, tileZ: startZ + i });
      }
    }
    return out;
  }

  findDismountPosition(collision: CollisionSystem): THREE.Vector3 {
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);

    const candidates: Array<[number, number]> = [
      [rightX * 1.55, rightZ * 1.55],
      [-rightX * 1.55, -rightZ * 1.55],
      [fx * 1.65, fz * 1.65],
      [-fx * 1.9, -fz * 1.9],
    ];

    for (const [ox, oz] of candidates) {
      const cx = this.group.position.x + ox;
      const cz = this.group.position.z + oz;
      if (!collision.isPointBlocked(cx, cz, 0.4)) {
        return new THREE.Vector3(cx, 0, cz);
      }
    }
    return new THREE.Vector3(this.group.position.x, 0, this.group.position.z + 1.6);
  }

  update(
    delta: number,
    input: THREE.Vector2,
    collision: CollisionSystem,
  ): { emitSmoke: boolean } {
    let emitSmoke = false;

    if (this.mounted) {
      const hasInput = input.lengthSq() > 0.001;
      this.desiredVelocity.copy(input).multiplyScalar(this.maxSpeed);

      const rate = hasInput ? this.accelRate : this.decelRate;
      const blend = 1 - Math.exp(-rate * delta);
      this.velocity.lerp(this.desiredVelocity, blend);

      if (this.velocity.lengthSq() < 0.0005) {
        this.velocity.set(0, 0);
      }

      this.group.position.x += this.velocity.x * delta;
      this.group.position.z += this.velocity.y * delta;
      collision.resolveCircle(this.group.position, this.radius);

      const speed = this.velocity.length();
      if (speed > 0.15) {
        const targetYaw = Math.atan2(this.velocity.x, this.velocity.y);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, delta * 11);
        this.group.rotation.y = this.yaw;

        // Spin wheels proportionally to speed
        const spin = speed * delta * 2.4;
        for (const wheel of this.wheels) {
          wheel.rotation.x += spin;
        }
      }

      // Engine chug bounce
      this.chugPhase += delta * (speed > 0.3 ? 18 : 9);
      this.bodyGroup.position.y = Math.sin(this.chugPhase) * (speed > 0.3 ? 0.032 : 0.014);

      this.smokeTimer -= delta;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = speed > 0.4 ? 0.18 : 0.52;
        emitSmoke = true;
      }
    }

    // Smoothly lower/raise rear plow, seed drill, harvester, & animate backhoe dig
    const targetPlowY = this.plowEngaged ? -0.04 : 0.34;
    this.plowRig.position.y += (targetPlowY - this.plowRig.position.y) * Math.min(1, delta * 12);
    this.seederRig.position.y += (targetPlowY - this.seederRig.position.y) * Math.min(1, delta * 12);
    this.harvesterRig.position.y += (targetPlowY - this.harvesterRig.position.y) * Math.min(1, delta * 12);

    if (this.attachment === 'harvester' && this.plowEngaged) {
      const reelSpin = this.mounted ? 4.5 + this.velocity.length() * 2.2 : 0;
      this.harvesterReel.rotation.x += delta * reelSpin;
    }

    if (this.backhoeDigTimer > 0) {
      this.backhoeDigTimer = Math.max(0, this.backhoeDigTimer - delta);
    }
    const digSwing =
      this.backhoeDigTimer > 0 ? Math.sin((this.backhoeDigTimer / 0.36) * Math.PI) * 0.65 : 0;
    this.backhoeArm.rotation.x = -0.35 + digSwing;

    // Smoothly lower/raise the front loader bucket + crisp scoop jolt on obstacle gather
    if (this.scoopJoltTimer > 0) {
      this.scoopJoltTimer = Math.max(0, this.scoopJoltTimer - delta);
    }
    const jolt = this.scoopJoltTimer > 0 ? Math.sin((this.scoopJoltTimer / 0.22) * Math.PI) : 0;
    const targetArmPitch = this.bucketEngaged ? 0.34 - jolt * 0.26 : -0.38;
    this.bucketRig.rotation.x += (targetArmPitch - this.bucketRig.rotation.x) * Math.min(1, delta * 12);
    const targetScoopTilt = this.bucketEngaged ? -0.22 - jolt * 0.35 : 0.25;
    this.bucketScoop.rotation.x +=
      (targetScoopTilt - this.bucketScoop.rotation.x) * Math.min(1, delta * 14);

    return { emitSmoke };
  }

  private buildVisuals(): void {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc9382b, roughness: 0.65, metalness: 0.1 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf3c64f, roughness: 0.6, metalness: 0.1 });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x32363c, roughness: 0.8, metalness: 0.3 });
    this.paintMat = redMat;
    this.accentMat = yellowMat;
    this.ironMat = darkIronMat;
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.92 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.88 });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff5c0,
      emissive: 0xffe28a,
      emissiveIntensity: 0.9,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x8e98a3, roughness: 0.5, metalness: 0.45 });

    // Lower chassis frame
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 1.75), darkIronMat);
    chassis.position.set(0, 0.42, 0.05);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.bodyGroup.add(chassis);

    // Tractor engine hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 1.05), redMat);
    hood.position.set(0, 0.78, 0.42);
    hood.castShadow = true;
    hood.receiveShadow = true;
    this.bodyGroup.add(hood);

    // Yellow trim stripe along hood sides
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.98), yellowMat);
    stripe.position.set(0, 0.76, 0.42);
    this.bodyGroup.add(stripe);

    // Front radiator grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.08), darkIronMat);
    grille.position.set(0, 0.76, 0.95);
    this.bodyGroup.add(grille);

    // Headlights
    for (const sx of [-0.36, 0.36]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.12), headlightMat);
      lamp.position.set(sx, 0.84, 0.92);
      this.bodyGroup.add(lamp);
    }

    // Exhaust chimney stack
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.56, 6), darkIronMat);
    exhaust.position.set(0.32, 1.15, 0.62);
    exhaust.castShadow = true;
    this.bodyGroup.add(exhaust);

    // Rear wheel fenders
    for (const sx of [-0.56, 0.56]) {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.78), redMat);
      fender.position.set(sx, 0.92, -0.45);
      fender.castShadow = true;
      this.bodyGroup.add(fender);
    }

    // Driver seat & steering wheel
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.48), seatMat);
    seatBase.position.set(0, 0.72, -0.32);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.12), seatMat);
    seatBack.position.set(0, 0.92, -0.54);
    this.bodyGroup.add(seatBase, seatBack);

    const steerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 6), darkIronMat);
    steerPost.position.set(0, 0.98, 0.02);
    steerPost.rotation.x = -0.35;
    const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 6, 12), darkIronMat);
    steerWheel.position.set(0, 1.16, -0.06);
    steerWheel.rotation.x = 1.15;
    this.bodyGroup.add(steerPost, steerWheel);

    // Roll-bar canopy frame (open so pixel farmer stays clearly visible!)
    for (const sx of [-0.46, 0.46]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.07), darkIronMat);
      bar.position.set(sx, 1.35, -0.62);
      bar.castShadow = true;
      this.bodyGroup.add(bar);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.1), darkIronMat);
    topBar.position.set(0, 1.98, -0.62);
    this.bodyGroup.add(topBar);

    // Wheels helper (2 large rear, 2 smaller front)
    const addWheel = (x: number, y: number, z: number, radius: number, width: number) => {
      const wGroup = new THREE.Group();
      wGroup.position.set(x, y, z);

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 12), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      tire.receiveShadow = true;

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 10),
        yellowMat,
      );
      rim.rotation.z = Math.PI / 2;

      // Crossbar on rim so wheel spin is clearly visible
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.05, radius * 0.95, 0.08),
        darkIronMat,
      );

      wGroup.add(tire, rim, spoke);
      this.group.add(wGroup);
      this.wheels.push(wGroup);
    };

    // Rear big farm wheels
    addWheel(-0.62, 0.44, -0.45, 0.44, 0.28);
    addWheel(0.62, 0.44, -0.45, 0.44, 0.28);
    // Front steering wheels
    addWheel(-0.54, 0.28, 0.68, 0.28, 0.2);
    addWheel(0.54, 0.28, 0.68, 0.28, 0.2);

    // Rear 2-Row Plow Attachment
    this.plowRig.position.set(0, -0.04, -1.18);

    // Hitch arms
    for (const sx of [-0.28, 0.28]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.55), darkIronMat);
      arm.position.set(sx, 0.36, 0.24);
      this.plowRig.add(arm);
    }

    // Wide 2-row toolbar
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 0.14), redMat);
    bar.position.set(0, 0.34, 0);
    bar.castShadow = true;
    this.plowRig.add(bar);

    // Two angled steel plowshare blades spaced 1.0 unit apart (2 rows!)
    for (const bx of [-0.5, 0.5]) {
      const shank = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.12), darkIronMat);
      shank.position.set(bx, 0.18, -0.04);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.1), steelMat);
      blade.position.set(bx, 0.12, -0.14);
      blade.rotation.y = 0.36;
      blade.rotation.x = 0.22;
      blade.castShadow = true;
      this.plowRig.add(shank, blade);
    }

    this.group.add(this.plowRig);

    // Rear Seed Drill Attachment (wide seed hopper + drill coulters)
    const hopperMat = new THREE.MeshStandardMaterial({ color: 0x3b8c4a, roughness: 0.62 });
    this.seederRig.position.set(0, -0.04, -1.2);
    for (const sx of [-0.28, 0.28]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.55), darkIronMat);
      arm.position.set(sx, 0.36, 0.24);
      this.seederRig.add(arm);
    }
    const hopper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 0.36), hopperMat);
    hopper.position.set(0, 0.56, 0);
    hopper.castShadow = true;
    const hopperLid = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.07, 0.4), yellowMat);
    hopperLid.position.set(0, 0.76, 0);
    this.seederRig.add(hopper, hopperLid);
    for (const bx of [-0.68, -0.22, 0.22, 0.68]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.42, 6), steelMat);
      tube.position.set(bx, 0.22, -0.04);
      this.seederRig.add(tube);
    }
    this.seederRig.visible = false;
    this.group.add(this.seederRig);

    // Rear Crop Harvester Attachment (combine header trough + rotating 6-bar reel)
    const harvesterBodyMat = new THREE.MeshStandardMaterial({ color: 0xc83e2b, roughness: 0.56 });
    const reelGoldMat = new THREE.MeshStandardMaterial({ color: 0xf0be3c, roughness: 0.48, metalness: 0.25 });
    this.harvesterRig.position.set(0, -0.04, -1.26);
    for (const sx of [-0.3, 0.3]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.56), darkIronMat);
      arm.position.set(sx, 0.34, 0.26);
      this.harvesterRig.add(arm);
    }
    const headerBack = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.36, 0.14), harvesterBodyMat);
    headerBack.position.set(0, 0.34, 0.08);
    headerBack.castShadow = true;
    const headerFloor = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.08, 0.42), darkIronMat);
    headerFloor.position.set(0, 0.18, -0.08);
    const cutterBar = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.05, 0.08), steelMat);
    cutterBar.position.set(0, 0.16, -0.3);
    this.harvesterRig.add(headerBack, headerFloor, cutterBar);
    for (const sideX of [-1.01, 1.01]) {
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.58), yellowMat);
      divider.position.set(sideX, 0.32, -0.1);
      divider.castShadow = true;
      this.harvesterRig.add(divider);
    }
    // Rotating combine reel centered above the cutter trough
    this.harvesterReel.position.set(0, 0.48, -0.16);
    const reelAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.98, 8), darkIronMat);
    reelAxle.rotation.z = Math.PI * 0.5;
    this.harvesterReel.add(reelAxle);
    for (const discX of [-0.9, 0, 0.9]) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 10), reelGoldMat);
      disc.rotation.z = Math.PI * 0.5;
      disc.position.x = discX;
      this.harvesterReel.add(disc);
    }
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.035, 0.035), reelGoldMat);
      bar.position.set(0, Math.sin(angle) * 0.23, Math.cos(angle) * 0.23);
      this.harvesterReel.add(bar);
    }
    this.harvesterRig.add(this.harvesterReel);
    this.harvesterRig.visible = false;
    this.group.add(this.harvesterRig);

    // Rear Backhoe Digger Attachment (articulated boom + dipper + dig bucket)
    const backhoeMat = new THREE.MeshStandardMaterial({ color: 0xe09f24, roughness: 0.58 });
    this.backhoeRig.position.set(0, 0.36, -1.05);
    const mountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.36, 0.22), darkIronMat);
    this.backhoeRig.add(mountPlate);

    this.backhoeArm.position.set(0, 0.14, -0.1);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.92), backhoeMat);
    boom.position.set(0, 0.32, -0.36);
    boom.rotation.x = 0.62;
    boom.castShadow = true;
    const dipper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.15), backhoeMat);
    dipper.position.set(0, 0.16, -0.78);
    dipper.rotation.x = -0.32;
    dipper.castShadow = true;
    const digScoop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.34), darkIronMat);
    digScoop.position.set(0, -0.18, -0.88);
    digScoop.rotation.x = 0.4;
    digScoop.castShadow = true;
    this.backhoeArm.add(boom, dipper, digScoop);
    this.backhoeRig.add(this.backhoeArm);
    this.backhoeRig.visible = false;
    this.group.add(this.backhoeRig);

    // Front Loader Bucket & Twin Lift Arms
    this.bucketRig.position.set(0, 0.78, 0.56);
    this.bucketRig.rotation.x = 0.34;

    const bucketSteelMat = new THREE.MeshStandardMaterial({
      color: 0x6f7882,
      roughness: 0.52,
      metalness: 0.42,
    });
    const toothMat = new THREE.MeshStandardMaterial({
      color: 0xd9a938,
      roughness: 0.45,
      metalness: 0.35,
    });

    for (const sx of [-0.48, 0.48]) {
      const liftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.12), redMat);
      liftArm.position.set(sx, 0, 0.52);
      liftArm.castShadow = true;
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), steelMat);
      piston.rotation.x = Math.PI / 2 - 0.25;
      piston.position.set(sx, -0.1, 0.44);
      this.bucketRig.add(liftArm, piston);
    }

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), darkIronMat);
    crossBeam.position.set(0, 0, 0.96);
    this.bucketRig.add(crossBeam);

    // Heavy scoop bucket attached at the front end of the lift arms
    this.bucketScoop.position.set(0, -0.08, 1.12);
    this.bucketScoop.rotation.x = -0.22;

    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 0.09), bucketSteelMat);
    backPlate.position.set(0, 0.18, 0);
    backPlate.castShadow = true;
    backPlate.receiveShadow = true;

    const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 0.62), bucketSteelMat);
    bottomPlate.position.set(0, -0.08, 0.28);
    bottomPlate.castShadow = true;
    bottomPlate.receiveShadow = true;

    const topLip = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.24), bucketSteelMat);
    topLip.position.set(0, 0.44, 0.1);

    for (const sx of [-0.81, 0.81]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.58), bucketSteelMat);
      cheek.position.set(sx, 0.18, 0.26);
      cheek.castShadow = true;
      this.bucketScoop.add(cheek);
    }

    // Cutting teeth along the front scoop edge
    for (let i = -3; i <= 3; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.18), toothMat);
      tooth.position.set(i * 0.24, -0.09, 0.62);
      tooth.castShadow = true;
      this.bucketScoop.add(tooth);
    }

    this.bucketScoop.add(backPlate, bottomPlate, topLip);
    this.bucketRig.add(this.bucketScoop);
    this.group.add(this.bucketRig);
  }
}
