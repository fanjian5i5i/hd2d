import * as THREE from 'three';

export type WeatherType = 'sunny' | 'breezy' | 'rainy' | 'misty' | 'snowy';

export interface WeatherPreset {
  type: WeatherType;
  label: string;
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiIntensity: number;
  windStrength: number;
}

const PRESETS: Record<WeatherType, WeatherPreset> = {
  sunny: {
    type: 'sunny',
    label: 'Sunny',
    skyColor: new THREE.Color(0xcce2f0),
    fogColor: new THREE.Color(0xd8e8dc),
    fogDensity: 0.01,
    sunColor: new THREE.Color(0xfff0d4),
    sunIntensity: 2.85,
    hemiIntensity: 0.78,
    windStrength: 1.0,
  },
  breezy: {
    type: 'breezy',
    label: 'Breezy',
    skyColor: new THREE.Color(0xd6ecfa),
    fogColor: new THREE.Color(0xdfeee6),
    fogDensity: 0.0105,
    sunColor: new THREE.Color(0xfff5e0),
    sunIntensity: 2.6,
    hemiIntensity: 0.82,
    windStrength: 2.3,
  },
  rainy: {
    type: 'rainy',
    label: 'Rainy',
    skyColor: new THREE.Color(0x8aa2b8),
    fogColor: new THREE.Color(0x94aab8),
    fogDensity: 0.016,
    sunColor: new THREE.Color(0xcfdff0),
    sunIntensity: 1.35,
    hemiIntensity: 0.92,
    windStrength: 1.7,
  },
  misty: {
    type: 'misty',
    label: 'Misty',
    skyColor: new THREE.Color(0xb8ccd2),
    fogColor: new THREE.Color(0xc5d8d6),
    fogDensity: 0.019,
    sunColor: new THREE.Color(0xf2ecd8),
    sunIntensity: 1.85,
    hemiIntensity: 0.88,
    windStrength: 0.7,
  },
  snowy: {
    type: 'snowy',
    label: 'Snowy',
    skyColor: new THREE.Color(0xcfe1f0),
    fogColor: new THREE.Color(0xdbeaf5),
    fogDensity: 0.015,
    sunColor: new THREE.Color(0xe6f2ff),
    sunIntensity: 2.1,
    hemiIntensity: 0.94,
    windStrength: 1.35,
  },
};

export const WEATHER_CYCLE: WeatherType[] = ['sunny', 'breezy', 'rainy', 'misty', 'snowy'];

export class WeatherSystem {
  readonly group = new THREE.Group();

  private current: WeatherType = 'sunny';
  private readonly rainCount = 340;
  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainPositions: Float32Array;
  private readonly snowCount = 260;
  private readonly snowMesh: THREE.InstancedMesh;
  private readonly snowPositions: Float32Array;
  private readonly petalCount = 70;
  private readonly petalMesh: THREE.InstancedMesh;
  private readonly petalPositions: Float32Array;
  private readonly dummy = new THREE.Object3D();

  constructor() {
    // 3D falling pixel rain streaks
    const rainGeo = new THREE.BoxGeometry(0.035, 0.58, 0.035);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xd6f0ff,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.rainPositions[i * 3 + 1] = Math.random() * 14;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    this.group.add(this.rainMesh);

    // Drifting pixel-style snowflakes
    const snowGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const snowMat = new THREE.MeshBasicMaterial({
      color: 0xf4faff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, this.snowCount);
    this.snowMesh.frustumCulled = false;
    this.snowMesh.visible = false;
    this.snowPositions = new Float32Array(this.snowCount * 3);
    for (let i = 0; i < this.snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 36;
      this.snowPositions[i * 3 + 1] = Math.random() * 14;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    this.group.add(this.snowMesh);

    // Floating sunlit pollen / blossom petals
    const petalGeo = new THREE.PlaneGeometry(0.16, 0.12);
    const petalMat = new THREE.MeshBasicMaterial({
      color: 0xffeef2,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, this.petalCount);
    this.petalMesh.frustumCulled = false;
    this.petalPositions = new Float32Array(this.petalCount * 3);
    for (let i = 0; i < this.petalCount; i++) {
      this.petalPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.petalPositions[i * 3 + 1] = 0.8 + Math.random() * 8;
      this.petalPositions[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    this.group.add(this.petalMesh);
  }

  getWeather(): WeatherType {
    return this.current;
  }

  getPreset(): WeatherPreset {
    return PRESETS[this.current];
  }

  setWeather(type: WeatherType): WeatherPreset {
    this.current = type;
    this.rainMesh.visible = type === 'rainy';
    this.snowMesh.visible = type === 'snowy';
    this.petalMesh.visible = type === 'breezy' || type === 'sunny';
    const mat = this.petalMesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(type === 'breezy' ? 0xffdce6 : 0xfff5c0);
    mat.opacity = type === 'breezy' ? 0.85 : 0.55;
    return PRESETS[type];
  }

  update(
    delta: number,
    elapsed: number,
    focus: THREE.Vector3,
    visible: boolean,
  ): void {
    this.group.visible = visible;
    if (!visible) return;

    if (this.current === 'rainy') {
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 3;
        this.rainPositions[idx] -= delta * 2.4;
        this.rainPositions[idx + 1] -= delta * 18.5;
        this.rainPositions[idx + 2] += delta * 1.1;

        if (this.rainPositions[idx + 1] < 0) {
          this.rainPositions[idx] = (Math.random() - 0.5) * 34;
          this.rainPositions[idx + 1] = 10 + Math.random() * 6;
          this.rainPositions[idx + 2] = (Math.random() - 0.5) * 30;
        }

        this.dummy.position.set(
          focus.x + this.rainPositions[idx],
          this.rainPositions[idx + 1],
          focus.z + this.rainPositions[idx + 2],
        );
        this.dummy.rotation.set(0.08, 0, -0.12);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    } else if (this.current === 'snowy') {
      for (let i = 0; i < this.snowCount; i++) {
        const idx = i * 3;
        const sway = Math.sin(elapsed * 1.7 + i * 0.9) * 0.9;
        this.snowPositions[idx] += (sway - 0.65) * delta;
        this.snowPositions[idx + 1] -= (1.85 + (i % 4) * 0.32) * delta;
        this.snowPositions[idx + 2] += Math.cos(elapsed * 1.3 + i * 0.7) * 0.55 * delta;

        if (this.snowPositions[idx + 1] < 0.08) {
          this.snowPositions[idx] = (Math.random() - 0.5) * 36;
          this.snowPositions[idx + 1] = 11 + Math.random() * 4;
          this.snowPositions[idx + 2] = (Math.random() - 0.5) * 32;
        }
        if (this.snowPositions[idx] < -18) this.snowPositions[idx] = 18;
        if (this.snowPositions[idx] > 18) this.snowPositions[idx] = -18;

        this.dummy.position.set(
          focus.x + this.snowPositions[idx],
          this.snowPositions[idx + 1],
          focus.z + this.snowPositions[idx + 2],
        );
        this.dummy.rotation.set(elapsed * 0.9 + i, elapsed * 1.1 + i * 0.5, 0);
        const s = 0.72 + (i % 3) * 0.24;
        this.dummy.scale.set(s, s, s);
        this.dummy.updateMatrix();
        this.snowMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.snowMesh.instanceMatrix.needsUpdate = true;
    } else if (this.current === 'breezy' || this.current === 'sunny') {
      const driftX = this.current === 'breezy' ? 2.6 : 0.45;
      const fallY = this.current === 'breezy' ? 0.85 : 0.18;
      for (let i = 0; i < this.petalCount; i++) {
        const idx = i * 3;
        this.petalPositions[idx] += delta * driftX;
        this.petalPositions[idx + 1] -= delta * fallY;
        this.petalPositions[idx + 2] += Math.sin(elapsed * 1.6 + i) * delta * 0.6;

        if (this.petalPositions[idx] > 17) this.petalPositions[idx] = -17;
        if (this.petalPositions[idx + 1] < 0.3) this.petalPositions[idx + 1] = 8.5;

        this.dummy.position.set(
          focus.x + this.petalPositions[idx],
          this.petalPositions[idx + 1],
          focus.z + this.petalPositions[idx + 2],
        );
        this.dummy.rotation.set(
          elapsed * 1.2 + i,
          elapsed * 1.8 + i * 0.7,
          elapsed * 0.9,
        );
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.petalMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
