import * as THREE from 'three';
import type { PixelTextureKit } from '../assets/PixelTextures';
import { CollisionSystem } from '../systems/CollisionSystem';

/**
 * Cozy HD-2D farmhouse interior diorama with a crafting workbench,
 * warm hearth fireplace, patchwork bed, and exit door mat.
 */
export class HouseInterior {
  readonly group = new THREE.Group();
  readonly collision = new CollisionSystem();
  readonly spawnPoint = new THREE.Vector3(0, 0, 2.2);
  readonly exitPosition = new THREE.Vector3(0, 0, 3.0);
  readonly workbenchPosition = new THREE.Vector3(2.4, 0, -1.7);

  private readonly hearthLight: THREE.PointLight;

  constructor(textures: PixelTextureKit) {
    this.group.visible = false;

    const roomW = 9.0;
    const roomD = 7.2;

    this.collision.setWorldBounds({
      minX: -roomW * 0.5 + 0.5,
      maxX: roomW * 0.5 - 0.5,
      minZ: -roomD * 0.5 + 0.7,
      maxZ: roomD * 0.5 - 0.4,
    });

    const floorTex = textures.woodTrim.clone();
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(5, 4);
    floorTex.magFilter = THREE.NearestFilter;
    floorTex.minFilter = THREE.NearestFilter;
    floorTex.generateMipmaps = false;
    floorTex.needsUpdate = true;

    const wallTex = textures.barnWall.clone();
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(5, 2);
    wallTex.magFilter = THREE.NearestFilter;
    wallTex.minFilter = THREE.NearestFilter;
    wallTex.generateMipmaps = false;
    wallTex.needsUpdate = true;

    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 });
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
    const trimMat = new THREE.MeshStandardMaterial({ map: textures.woodTrim, roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.92 });

    // Thick diorama floor slab
    const floor = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 0.5, roomD + 0.4), floorMat);
    floor.position.set(0, -0.25, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Back, left, and right walls (open front wall for HD-2D cutaway view)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 3.2, 0.35), wallMat);
    backWall.position.set(0, 1.6, -roomD * 0.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, roomD + 0.2), wallMat);
    leftWall.position.set(-roomW * 0.5, 1.6, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, roomD + 0.2), wallMat);
    rightWall.position.set(roomW * 0.5, 1.6, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;

    this.group.add(backWall, leftWall, rightWall);

    // Cozy woven rug in center of room
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.04, 2.3),
      new THREE.MeshStandardMaterial({ color: 0xb54b3c, roughness: 0.95 }),
    );
    rug.position.set(0, 0.02, 0.3);
    rug.receiveShadow = true;
    this.group.add(rug);

    const rugInner = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.045, 1.75),
      new THREE.MeshStandardMaterial({ color: 0xe3b868, roughness: 0.95 }),
    );
    rugInner.position.set(0, 0.022, 0.3);
    rugInner.receiveShadow = true;
    this.group.add(rugInner);

    // Exit door mat at south edge
    const doorMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.05, 0.75),
      new THREE.MeshStandardMaterial({
        color: 0xcfa465,
        emissive: 0x3b2a12,
        emissiveIntensity: 0.45,
        roughness: 0.95,
      }),
    );
    doorMat.position.set(this.exitPosition.x, 0.025, this.exitPosition.z + 0.15);
    doorMat.receiveShadow = true;
    this.group.add(doorMat);

    // Warm stone fireplace on back wall
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 0.9), stoneMat);
    hearth.position.set(-0.3, 1.1, -roomD * 0.5 + 0.55);
    hearth.castShadow = true;
    hearth.receiveShadow = true;
    this.group.add(hearth);

    const fireGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.65, 0.3),
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff7b29,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );
    fireGlow.position.set(-0.3, 0.42, -roomD * 0.5 + 0.92);
    this.group.add(fireGlow);

    this.hearthLight = new THREE.PointLight(0xffad5c, 26, 12, 2);
    this.hearthLight.position.set(-0.3, 1.2, -roomD * 0.5 + 1.4);
    this.group.add(this.hearthLight);

    // Cozy bed on the left side
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 2.3), trimMat);
    bedFrame.position.set(-3.1, 0.225, -1.6);
    bedFrame.castShadow = true;
    bedFrame.receiveShadow = true;
    const quilt = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.24, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x4c78a8, roughness: 0.9 }),
    );
    quilt.position.set(-3.1, 0.55, -1.35);
    quilt.castShadow = true;
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.2, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.9 }),
    );
    pillow.position.set(-3.1, 0.56, -2.35);
    this.group.add(bedFrame, quilt, pillow);
    this.collision.addBox(-3.1, -1.6, 1.75, 2.45, 'bed');

    // Crafting Workbench on the right side
    const benchGroup = new THREE.Group();
    benchGroup.position.copy(this.workbenchPosition);

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.15), trimMat);
    benchTop.position.y = 0.85;
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    benchGroup.add(benchTop);

    for (const lx of [-0.9, 0.9]) {
      for (const lz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.16), trimMat);
        leg.position.set(lx, 0.41, lz);
        leg.castShadow = true;
        benchGroup.add(leg);
      }
    }

    // Stacked planks & golden blueprint on workbench so it clearly reads as a Craft station
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.12, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xc99659, roughness: 0.88 }),
    );
    plank.position.set(-0.45, 1.0, 0.05);
    plank.rotation.y = 0.18;
    const blueprint = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.03, 0.48),
      new THREE.MeshStandardMaterial({
        color: 0xf7e6b7,
        emissive: 0x6b5324,
        emissiveIntensity: 0.45,
        roughness: 0.8,
      }),
    );
    blueprint.position.set(0.45, 0.955, 0);
    benchGroup.add(plank, blueprint);

    this.group.add(benchGroup);
    this.collision.addBox(this.workbenchPosition.x, this.workbenchPosition.z, 2.2, 1.25, 'workbench');
    this.collision.addBox(-0.3, -roomD * 0.5 + 0.55, 1.9, 1.0, 'hearth');

    // Warm sunlit window on back wall
    const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.15), trimMat);
    windowFrame.position.set(2.4, 1.9, -roomD * 0.5 + 0.2);
    const windowPane = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.95, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xfff1c4,
        emissive: 0xffd782,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    windowPane.position.set(2.4, 1.9, -roomD * 0.5 + 0.21);
    this.group.add(windowFrame, windowPane);
  }

  isNearWorkbench(pos: THREE.Vector3): boolean {
    return (
      Math.hypot(pos.x - this.workbenchPosition.x, pos.z - this.workbenchPosition.z) < 2.2
    );
  }

  isNearBed(pos: THREE.Vector3): boolean {
    return Math.hypot(pos.x - -3.1, pos.z - -1.6) < 2.15;
  }

  isNearExit(pos: THREE.Vector3): boolean {
    return Math.hypot(pos.x - this.exitPosition.x, pos.z - this.exitPosition.z) < 1.35;
  }

  update(elapsedSeconds: number): void {
    this.hearthLight.intensity = 26 + Math.sin(elapsedSeconds * 6.5) * 3.2;
  }
}
