import * as THREE from 'three';

export type WeatherType = 'sunny' | 'breezy' | 'rainy' | 'misty';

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
};

export const WEATHER_CYCLE: WeatherType[] = ['sunny', 'breezy', 'rainy', 'misty'];

export class WeatherSystem {
  readonly group = new THREE.Group();

  private current: WeatherType = 'sunny';
  private readonly rainCount = 340;
  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainPositions: Float32Array;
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
