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
