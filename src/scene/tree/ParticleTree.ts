import * as THREE from "three";
import type { ThemeConfig } from "../theme/ThemeConfig";
import type { SceneModule } from "../types";
import { TREE_BASE_RADIUS, TREE_BASE_Y, TREE_HEIGHT } from "./constants";

const vertexShader = /* glsl */ `
  attribute float aNormalizedY;
  attribute float aSize;
  attribute float aBrightness;
  attribute float aPhase;
  attribute float aFreq;
  attribute float aColorMix;
  attribute float aDriftAmp;

  uniform float uTime;
  uniform float uTreeReveal;
  uniform float uFullGlow;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  varying float vAlpha;
  varying float vColorMix;
  varying float vTwinkle;
  varying float vSoftness;

  void main() {
    float t = uReducedMotion > 0.5 ? 0.0 : uTime;

    // Subtle floating and breathing motion
    float breath = 1.0 + sin(t * 0.85 + aNormalizedY * 3.0) * 0.012;
    vec3 pos = position;
    pos.xz *= breath;
    pos.x += sin(t * 1.15 + aPhase) * aDriftAmp;
    pos.y += cos(t * 0.95 + aPhase * 1.3) * (aDriftAmp * 0.8);
    pos.z += sin(t * 1.05 + aPhase * 0.7) * aDriftAmp;

    // Bottom-to-top growth reveal
    float revealEdge = uTreeReveal;
    float revealMask = (1.0 - smoothstep(revealEdge - 0.08, revealEdge, aNormalizedY)) * step(0.001, uTreeReveal);

    // Leading growth front shimmer
    float waveFront = exp(-pow((aNormalizedY - revealEdge + 0.04) * 14.0, 2.0)) * step(0.01, uTreeReveal) * (1.0 - smoothstep(0.95, 1.0, uTreeReveal));

    // Slight upward settle during reveal
    pos.y -= (1.0 - revealMask) * 0.25;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = uReducedMotion > 0.5
      ? 0.85
      : 0.52 + 0.48 * sin(t * aFreq + aPhase);
    twinkle = mix(0.45, 1.15, twinkle * twinkle);

    float glowBoost = mix(0.55, 1.0, uFullGlow);
    vAlpha = revealMask * aBrightness * twinkle * glowBoost + waveFront * 0.35;
    vColorMix = aColorMix;
    vTwinkle = twinkle;

    float dist = max(-mvPosition.z, 1.0);
    // Subtle DOF-like softness for particles further from focal plane
    vSoftness = clamp(abs(dist - 14.5) / 8.0, 0.0, 1.0);

    float sizeScale = mix(0.85, 1.05, uFullGlow) + waveFront * 0.25;
    gl_PointSize = aSize * sizeScale * uPixelRatio * (28.0 / dist);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uPrimary; uniform vec3 uHighlight; uniform float uIntensity;
  varying float vAlpha;
  varying float vColorMix;
  varying float vTwinkle;
  varying float vSoftness;

  void main() {
    if (vAlpha <= 0.004) discard;

    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float sharpness = mix(46.0, 22.0, vSoftness * 0.65);
    float core = exp(-d * d * sharpness);
    float halo = exp(-d * d * 12.0) * 0.16;
    float shape = core + halo;

    vec3 deepIce = uPrimary;
    vec3 silverWhite = uHighlight;
    vec3 col = mix(deepIce, silverWhite, vColorMix);
    col += vec3(0.12, 0.18, 0.28) * core * vTwinkle;

    gl_FragColor = vec4(col * uIntensity, clamp(shape * vAlpha, 0.0, 0.85));
  }
`;

export interface ParticleTreeModule extends SceneModule {
  setTheme(theme: ThemeConfig): void;
  setReveal(value: number): void;
  setFullGlow(value: number): void;
}

export function createParticleTree(
  count: number,
  reducedMotion: boolean
): ParticleTreeModule {
  const geometry = new THREE.BufferGeometry();

  const positions = new Float32Array(count * 3);
  const normalizedYAttr = new Float32Array(count);
  const sizes = new Float32Array(count);
  const brightness = new Float32Array(count);
  const phases = new Float32Array(count);
  const freqs = new Float32Array(count);
  const colorMix = new Float32Array(count);
  const driftAmp = new Float32Array(count);

  const tierCount = 11;

  for (let i = 0; i < count; i++) {
    // Bias slightly toward lower/wider part of cone for uniform area density
    const u = Math.random();
    const hNorm = Math.random() < 0.45 ? u * 0.985 : 1.0 - Math.sqrt(1.0 - u * 0.97);

    // Tiered pine-bough modulation
    const tierPhase = hNorm * tierCount;
    const tierLocal = tierPhase - Math.floor(tierPhase);
    const tierFlare = 0.84 + 0.24 * (1.0 - tierLocal);

    const coneRadius =
      TREE_BASE_RADIUS * Math.pow(1.0 - hNorm, 0.84) * tierFlare;

    // 45% outer silhouette & branch tips, 55% internal volume fill
    const isOuter = Math.random() < 0.45;
    const radialFraction = isOuter
      ? 0.72 + Math.random() * 0.32
      : Math.pow(Math.random(), 0.6) * 0.76;

    const angle = Math.random() * Math.PI * 2;
    // Slight branch droop toward outer edge
    const droop = radialFraction * (1.0 - hNorm) * 0.16;

    const r = coneRadius * radialFraction;
    const x = Math.cos(angle) * r;
    const y = TREE_BASE_Y + hNorm * TREE_HEIGHT - droop;
    const z = Math.sin(angle) * r;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    normalizedYAttr[i] = hNorm;

    const isSparkle = Math.random() < 0.07;
    sizes[i] = isSparkle
      ? 2.0 + Math.random() * 1.6
      : 0.75 + Math.random() * 1.15;

    brightness[i] = isSparkle
      ? 0.48 + Math.random() * 0.28
      : isOuter
        ? 0.20 + Math.random() * 0.22
        : 0.08 + Math.random() * 0.14;

    phases[i] = Math.random() * Math.PI * 2;
    freqs[i] = 1.2 + Math.random() * 3.4;
    colorMix[i] = isOuter ? 0.45 + Math.random() * 0.55 : Math.random() * 0.65;
    driftAmp[i] = 0.012 + Math.random() * 0.032;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute(
    "aNormalizedY",
    new THREE.BufferAttribute(normalizedYAttr, 1)
  );
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute(
    "aBrightness",
    new THREE.BufferAttribute(brightness, 1)
  );
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aFreq", new THREE.BufferAttribute(freqs, 1));
  geometry.setAttribute("aColorMix", new THREE.BufferAttribute(colorMix, 1));
  geometry.setAttribute("aDriftAmp", new THREE.BufferAttribute(driftAmp, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color() }, uHighlight: { value: new THREE.Color() }, uIntensity: { value: 1 },
      uTreeReveal: { value: 0 },
      uFullGlow: { value: 0 },
      uPixelRatio: { value: 1 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.renderOrder = 1;

  return {
    object: points,
    update(elapsed: number) {
      material.uniforms.uTime.value = elapsed;
    },
    setTheme(theme) { material.uniforms.uPrimary.value.set(theme.treePrimary); material.uniforms.uHighlight.value.set(theme.treeHighlight); material.uniforms.uIntensity.value = theme.glowIntensity; },
    setReveal(value: number) {
      material.uniforms.uTreeReveal.value = value;
    },
    setFullGlow(value: number) {
      material.uniforms.uFullGlow.value = value;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
