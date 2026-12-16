import * as THREE from 'three';

interface FloatingParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  gravity: number;
  age: number;
  lifetime: number;
  fadeOut: boolean;
  expandRing: boolean;
}

export class FeedbackEffects {
  readonly group = new THREE.Group();
  private readonly particles: FloatingParticle[] = [];
  private readonly iconGeo = new THREE.PlaneGeometry(0.62, 0.62);
  private readonly chipGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  private readonly ringGeo = new THREE.RingGeometry(0.14, 0.22, 16);

  constructor() {
    this.ringGeo.rotateX(-Math.PI / 2);
  }

  spawnFloatingIcon(
    texture: THREE.Texture,
    x: number,
    y: number,
    z: number,
    lifetime = 1.05,
  ): void {
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.iconGeo, material);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.particles.push({
      mesh,
      velocity: new THREE.Vector3(0, 1.15, 0),
      gravity: 0,
      age: 0,
      lifetime,
      fadeOut: true,
      expandRing: false,
    });
  }

  spawnBurst(
    color: number,
    x: number,
    y: number,
    z: number,
    count = 6,
  ): void {
    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.85,
        transparent: true,
      });
      const mesh = new THREE.Mesh(this.chipGeo, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.35;
      const speed = 1.2 + (i % 3) * 0.45;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          2.2 + (i % 2) * 0.8,
          Math.sin(angle) * speed,
        ),
        gravity: 8.5,
        age: 0,
        lifetime: 0.55 + (i % 3) * 0.08,
        fadeOut: true,
        expandRing: false,
      });
    }
  }

  spawnWaterRipple(x: number, y: number, z: number): void {
    const material = new THREE.MeshBasicMaterial({
      color: 0xdff7ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, material);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.particles.push({
      mesh,
      velocity: new THREE.Vector3(0, 0, 0),
      gravity: 0,
      age: 0,
      lifetime: 0.9,
      fadeOut: true,
      expandRing: true,
    });
  }

  spawnWaterPour(x: number, y: number, z: number): void {
    const colors = [0x4ab8f0, 0x8ad9ff, 0xd4f4ff];
    for (let i = 0; i < 9; i++) {
      const material = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.35,
        transparent: true,
      });
      const mesh = new THREE.Mesh(this.chipGeo, material);
      mesh.scale.set(0.65, 1.1, 0.65);
      const spreadX = ((i % 3) - 1) * 0.16;
      const spreadZ = (Math.floor(i / 3) - 1) * 0.16;
      mesh.position.set(x + spreadX * 0.5, y + 0.35 + (i % 2) * 0.15, z + spreadZ * 0.5);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(spreadX * 2.2, 0.5 + (i % 3) * 0.25, spreadZ * 2.2),
        gravity: 9.5,
        age: 0,
        lifetime: 0.42 + (i % 3) * 0.06,
        fadeOut: true,
        expandRing: false,
      });
    }
    this.spawnWaterRipple(x, 0.03, z);
  }

  spawnSeedScatter(x: number, y: number, z: number, accentHex = 0xe8c474): void {
    const colors = [accentHex, 0xd8b262, 0x8de06e];
    for (let i = 0; i < 8; i++) {
      const material = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.85,
        transparent: true,
      });
      const mesh = new THREE.Mesh(this.chipGeo, material);
      mesh.scale.setScalar(0.58);
      const angle = (i / 8) * Math.PI * 2 + 0.2;
      const speed = 0.75 + (i % 3) * 0.35;
      mesh.position.set(x, y + 0.48, z);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          1.35 + (i % 2) * 0.45,
          Math.sin(angle) * speed,
        ),
        gravity: 7.5,
        age: 0,
        lifetime: 0.48 + (i % 3) * 0.06,
        fadeOut: true,
        expandRing: false,
      });
    }
  }

  spawnEquipSparkle(x: number, y: number, z: number): void {
    const colors = [0xfff6b8, 0xffd859, 0xffffff];
    for (let i = 0; i < 5; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
      });
      const mesh = new THREE.Mesh(this.chipGeo, material);
      mesh.scale.setScalar(0.48);
      const angle = (i / 5) * Math.PI * 2;
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * 0.95,
          0.85 + (i % 2) * 0.35,
          Math.sin(angle) * 0.95,
        ),
        gravity: 1.5,
        age: 0,
        lifetime: 0.28,
        fadeOut: true,
        expandRing: false,
      });
    }
  }

  spawnSnowSpray(x: number, y: number, z: number, fwdX: number, fwdZ: number): void {
    const colors = [0xffffff, 0xe8f5ff, 0xcce6fa];
    const sideX = fwdZ;
    const sideZ = -fwdX;
    for (let i = 0; i < 8; i++) {
      const material = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.7,
        transparent: true,
      });
      const mesh = new THREE.Mesh(this.chipGeo, material);
      const s = 0.65 + (i % 3) * 0.25;
      mesh.scale.setScalar(s);
      const sideDir = i % 2 === 0 ? 1 : -1;
      const lateral = sideDir * (1.2 + (i % 3) * 0.55);
      const forward = 0.9 + (i % 2) * 0.65;
      mesh.position.set(x + sideX * sideDir * 0.22, y + 0.14, z + sideZ * sideDir * 0.22);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          fwdX * forward + sideX * lateral,
          1.9 + (i % 3) * 0.55,
          fwdZ * forward + sideZ * lateral,
        ),
        gravity: 7.4,
        age: 0,
        lifetime: 0.45 + (i % 3) * 0.08,
        fadeOut: true,
        expandRing: false,
      });
    }
  }

  update(delta: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += delta;
      if (p.age >= p.lifetime) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }

      const t = p.age / p.lifetime;
      p.velocity.y -= p.gravity * delta;
      p.mesh.position.addScaledVector(p.velocity, delta);

      if (p.expandRing) {
        const s = 1 + t * 3.2;
        p.mesh.scale.set(s, s, s);
      } else if (p.gravity > 0) {
        p.mesh.rotation.x += delta * 6;
        p.mesh.rotation.y += delta * 5;
      }

      if (p.fadeOut) {
        const mat = p.mesh.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
        mat.opacity = 1 - t * t;
      }
    }
  }

  dispose(): void {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles.length = 0;
    this.iconGeo.dispose();
    this.chipGeo.dispose();
    this.ringGeo.dispose();
  }
}
