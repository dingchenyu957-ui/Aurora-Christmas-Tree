import * as THREE from "three";
import type { SceneModule } from "../types";

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aFreq;
  attribute float aBrightness;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = uReducedMotion > 0.5
      ? 0.85
      : 0.55 + 0.45 * sin(uTime * aFreq + aPhase);
    twinkle = mix(0.45, 1.0, twinkle * twinkle);

    vAlpha = aBrightness * twinkle;
    vColor = aColor;

    gl_PointSize = aSize * uPixelRatio * (46.0 / max(-mvPosition.z, 1.0));
  }
`;

const fragmentShader = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 36.0);
    float halo = exp(-d * d * 10.0) * 0.45;
    float alpha = (core + halo) * vAlpha;

    gl_FragColor = vec4(vColor * (0.9 + core * 0.6), alpha);
  }
`;

export function createStarfield(
  count: number,
  reducedMotion: boolean
): SceneModule {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const freqs = new Float32Array(count);
  const brightness = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color("#ffffff"),
    new THREE.Color("#dbeafe"),
    new THREE.Color("#bae6fd"),
    new THREE.Color("#f8fafc"),
    new THREE.Color("#fef3c7"),
  ];

  for (let i = 0; i < count; i++) {
    // Upper hemisphere dome
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.05 + Math.random() * 0.95);
    const radius = 62 + Math.random() * 24;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi) - 1.5;
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const isBrightStar = Math.random() < 0.08;
    sizes[i] = isBrightStar
      ? 2.2 + Math.random() * 2.4
      : 0.7 + Math.random() * 1.5;
    phases[i] = Math.random() * Math.PI * 2;
    freqs[i] = 0.7 + Math.random() * 2.6;
    brightness[i] = isBrightStar
      ? 0.75 + Math.random() * 0.25
      : 0.25 + Math.random() * 0.55;

    const col = palette[Math.floor(Math.random() * palette.length)];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aFreq", new THREE.BufferAttribute(freqs, 1));
  geometry.setAttribute(
    "aBrightness",
    new THREE.BufferAttribute(brightness, 1)
  );
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.renderOrder = -8;

  return {
    object: points,
    update(elapsed: number) {
      material.uniforms.uTime.value = elapsed;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
