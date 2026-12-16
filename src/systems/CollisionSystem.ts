import * as THREE from 'three';

export interface BoxCollider2D {
  id?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export class CollisionSystem {
  private readonly colliders: BoxCollider2D[] = [];
  private bounds: WorldBounds | null = null;

  setWorldBounds(bounds: WorldBounds | null): void {
    this.bounds = bounds;
  }

  getWorldBounds(): WorldBounds | null {
    return this.bounds;
  }

  addBox(
    centerX: number,
    centerZ: number,
    width: number,
    depth: number,
    id?: string,
  ): void {
    this.colliders.push({
      id,
      minX: centerX - width * 0.5,
      maxX: centerX + width * 0.5,
      minZ: centerZ - depth * 0.5,
      maxZ: centerZ + depth * 0.5,
    });
  }

  removeBox(id: string): void {
    for (let i = this.colliders.length - 1; i >= 0; i--) {
      if (this.colliders[i].id === id) {
        this.colliders.splice(i, 1);
      }
    }
  }

  removeBoxesByPrefix(prefix: string): void {
    for (let i = this.colliders.length - 1; i >= 0; i--) {
      const id = this.colliders[i].id;
      if (id && id.startsWith(prefix)) {
        this.colliders.splice(i, 1);
      }
    }
  }

  isPointBlocked(x: number, z: number, margin = 0.2): boolean {
    if (this.bounds) {
      if (
        x < this.bounds.minX + margin ||
        x > this.bounds.maxX - margin ||
        z < this.bounds.minZ + margin ||
        z > this.bounds.maxZ - margin
      ) {
        return true;
      }
    }
    for (const box of this.colliders) {
      if (
        x >= box.minX - margin &&
        x <= box.maxX + margin &&
        z >= box.minZ - margin &&
        z <= box.maxZ + margin
      ) {
        return true;
      }
    }
    return false;
  }

  resolveCircle(position: THREE.Vector3, radius: number): void {
    for (let pass = 0; pass < 2; pass++) {
      if (this.bounds) {
        position.x = THREE.MathUtils.clamp(
          position.x,
          this.bounds.minX + radius,
          this.bounds.maxX - radius,
        );
        position.z = THREE.MathUtils.clamp(
          position.z,
          this.bounds.minZ + radius,
          this.bounds.maxZ - radius,
        );
      }

      for (const box of this.colliders) {
        const closestX = THREE.MathUtils.clamp(position.x, box.minX, box.maxX);
        const closestZ = THREE.MathUtils.clamp(position.z, box.minZ, box.maxZ);
        const dx = position.x - closestX;
        const dz = position.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq >= radius * radius) continue;

        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          position.x += (dx / dist) * overlap;
          position.z += (dz / dist) * overlap;
        } else {
          const penLeft = Math.abs(position.x - box.minX);
          const penRight = Math.abs(box.maxX - position.x);
          const penTop = Math.abs(position.z - box.minZ);
          const penBottom = Math.abs(box.maxZ - position.z);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);

          if (minPen === penLeft) position.x = box.minX - radius;
          else if (minPen === penRight) position.x = box.maxX + radius;
          else if (minPen === penTop) position.z = box.minZ - radius;
          else position.z = box.maxZ + radius;
        }
      }
    }
  }
}
