import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const Hd2dTiltShiftVignetteShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uFocusY: { value: 0.48 },
    uFocusBand: { value: 0.22 },
    uBlurAmount: { value: 2.3 },
    uVignetteStrength: { value: 0.28 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelSize;
    uniform float uFocusY;
    uniform float uFocusBand;
    uniform float uBlurAmount;
    uniform float uVignetteStrength;
    varying vec2 vUv;

    void main() {
      float distFromBand = max(0.0, abs(vUv.y - uFocusY) - uFocusBand);
      float blurFactor = smoothstep(0.0, 0.36, distFromBand);
      vec2 radius = uTexelSize * uBlurAmount * blurFactor;

      vec4 color = texture2D(tDiffuse, vUv) * 0.24;
      color += texture2D(tDiffuse, vUv + vec2( radius.x,  0.0)) * 0.11;
      color += texture2D(tDiffuse, vUv + vec2(-radius.x,  0.0)) * 0.11;
      color += texture2D(tDiffuse, vUv + vec2( 0.0,  radius.y)) * 0.11;
      color += texture2D(tDiffuse, vUv + vec2( 0.0, -radius.y)) * 0.11;
      color += texture2D(tDiffuse, vUv + vec2( radius.x,  radius.y) * 0.85) * 0.08;
      color += texture2D(tDiffuse, vUv + vec2(-radius.x,  radius.y) * 0.85) * 0.08;
      color += texture2D(tDiffuse, vUv + vec2( radius.x, -radius.y) * 0.85) * 0.08;
      color += texture2D(tDiffuse, vUv + vec2(-radius.x, -radius.y) * 0.85) * 0.08;

      vec2 centered = (vUv - 0.5) * vec2(1.25, 1.05);
      float vignette = smoothstep(0.45, 1.15, dot(centered, centered));
      vec3 vignetteTint = mix(vec3(1.0), vec3(0.86, 0.80, 0.72), vignette * uVignetteStrength);

      gl_FragColor = vec4(color.rgb * vignetteTint, color.a);
    }
  `,
};

export class PostProcessing {
  private readonly composer: EffectComposer;
  private readonly tiltShiftPass: ShaderPass;
  private readonly renderTarget: THREE.WebGLRenderTarget;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
  ) {
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });

    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(scene, camera);
    this.composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24,
      0.45,
      0.86,
    );
    this.composer.addPass(bloomPass);

    this.tiltShiftPass = new ShaderPass(Hd2dTiltShiftVignetteShader);
    this.tiltShiftPass.uniforms.uTexelSize.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
    this.composer.addPass(this.tiltShiftPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
    this.tiltShiftPass.uniforms.uTexelSize.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
  }

  render(): void {
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
    this.renderTarget.dispose();
  }
}
