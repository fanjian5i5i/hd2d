import * as THREE from 'three';

export interface PixelSpriteOptions {
  texture: THREE.Texture;
  width: number;
  height: number;
  cols?: number;
  rows?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Upright HD-2D pixel-art sprite mesh anchored at its bottom center (y = 0)
 * with NearestFilter crispness, alphaTest cutout, and silhouette-accurate
 * real-time directional shadow casting via customDepthMaterial.
 */
export class PixelSprite {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private texture: THREE.Texture;
  private readonly cols: number;
  private readonly rows: number;
  private currentCol = 0;
  private currentRow = 0;

  constructor(options: PixelSpriteOptions) {
    this.cols = options.cols ?? 1;
    this.rows = options.rows ?? 1;

    // Clone texture reference per sprite instance so UV offset/repeat are independent.
    this.texture = options.texture.clone();
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.repeat.set(1 / this.cols, 1 / this.rows);
    this.texture.needsUpdate = true;

    const geometry = new THREE.PlaneGeometry(options.width, options.height);
    // Anchor bottom edge at local y = 0 so sprites stand cleanly on the ground.
    geometry.translate(0, options.height * 0.5, 0);

    const material = new THREE.MeshStandardMaterial({
      map: this.texture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = options.castShadow ?? true;
    this.mesh.receiveShadow = options.receiveShadow ?? true;

    // Custom depth material ensures shadows match the pixel-art cutout silhouette.
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.texture,
      alphaTest: 0.5,
    });

    this.setFrame(0, 0);
  }

  setTexture(newSource: THREE.Texture): void {
    const oldTex = this.texture;
    const next = newSource.clone();
    next.magFilter = THREE.NearestFilter;
    next.minFilter = THREE.NearestFilter;
    next.generateMipmaps = false;
    next.colorSpace = THREE.SRGBColorSpace;
    next.repeat.set(1 / this.cols, 1 / this.rows);
    next.needsUpdate = true;

    this.texture = next;
    this.mesh.material.map = next;
    this.mesh.material.needsUpdate = true;

    if (this.mesh.customDepthMaterial instanceof THREE.MeshDepthMaterial) {
      this.mesh.customDepthMaterial.map = next;
      this.mesh.customDepthMaterial.needsUpdate = true;
    }

    oldTex.dispose();
    this.setFrame(this.currentCol, this.currentRow);
  }

  /**
   * Selects frame (col, row) where row 0 is the TOP row of the sprite sheet.
   */
  setFrame(col: number, row: number): void {
    this.currentCol = col;
    this.currentRow = row;
    const safeCol = ((col % this.cols) + this.cols) % this.cols;
    const safeRow = ((row % this.rows) + this.rows) % this.rows;
    this.texture.offset.set(
      safeCol / this.cols,
      (this.rows - 1 - safeRow) / this.rows,
    );
  }
}
