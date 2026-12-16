import * as THREE from 'three';

export class CameraRig {
  private readonly desiredPosition = new THREE.Vector3();
  private readonly currentTarget = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly offset = new THREE.Vector3(0, 10.5, 13.5),
  ) {}

  snapTo(target: THREE.Vector3): void {
    this.currentTarget.copy(target).add(new THREE.Vector3(0, 0.55, 0));
    this.camera.position.copy(target).add(this.offset);
    this.camera.lookAt(this.currentTarget);
  }

  update(delta: number, target: THREE.Vector3, lag = 0.16): void {
    const factor = 1 - Math.exp(-delta / Math.max(0.001, lag));
    this.desiredPosition.copy(target).add(this.offset);
    this.camera.position.lerp(this.desiredPosition, factor);

    this.desiredTarget.copy(target).add(new THREE.Vector3(0, 0.55, -0.35));
    this.currentTarget.lerp(this.desiredTarget, factor);
    this.camera.lookAt(this.currentTarget);
  }
}
