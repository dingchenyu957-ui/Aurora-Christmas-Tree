import * as THREE from "three";
import type { ThemeConfig } from "../theme/ThemeConfig";
import type { SceneModule } from "../types";
import { TREE_BASE_RADIUS, TREE_BASE_Y, TREE_HEIGHT } from "./constants";

const ribbonVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const ribbonFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uProgress;
  uniform float uReducedMotion;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    if (uProgress <= 0.001) discard;

    // Draw progressively along the tube from bottom (0.0) to top (1.0)
    float head = uProgress;
    float drawMask = step(vUv.x, head);
    if (drawMask <= 0.002) discard;

    // Bright leading comet head while drawing
    float headGlow = exp(-pow((vUv.x - head + 0.015) * 28.0, 2.0)) * (1.0 - smoothstep(0.96, 1.0, uProgress));

    // Center-bright, edge-fading ribbon profile using view-space alignment
    vec3 viewDir = normalize(vViewPos);
    float facing = abs(dot(normalize(vNormalView), viewDir));
    float core = pow(facing, 1.8);
    float innerCore = pow(facing, 5.0);

    float t = uReducedMotion > 0.5 ? 0.0 : uTime;
    float shimmer = 0.88 + 0.12 * sin(vUv.x * 48.0 - t * 3.2);

    // Subtle taper at very start and very end of the ribbon
    float endTaper = smoothstep(0.0, 0.006, vUv.x);

    vec3 iceTint = uColor;
    vec3 pureWhite = mix(uColor, vec3(1.0), .6);
    vec3 col = mix(iceTint, pureWhite, innerCore) * (0.95 + headGlow * 0.85) * shimmer;

    float alpha = (core * 0.58 + innerCore * 0.42 + headGlow * 0.55) * drawMask * endTaper;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
  }
`;

const stardustVertexShader = /* glsl */ `
  attribute float aProgress;
  attribute float aSize;
  attribute float aPhase;
  attribute float aFreq;
  attribute vec3 aOffset;

  uniform float uTime;
  uniform float uProgress;
  uniform float uStardustBoost;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  varying float vAlpha;

  void main() {
    float t = uReducedMotion > 0.5 ? 0.0 : uTime;

    float reveal = (1.0 - smoothstep(uProgress - 0.025, uProgress, aProgress)) * step(0.001, uProgress);
    vec3 pos = position + aOffset * (0.65 + 0.35 * sin(t * 0.9 + aPhase));
    pos.y += sin(t * 1.3 + aPhase) * 0.04;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = uReducedMotion > 0.5
      ? 0.85
      : 0.4 + 0.6 * sin(t * aFreq + aPhase);
    float boost = mix(0.45, 0.85, uStardustBoost);

    vAlpha = reveal * twinkle * boost * 0.55;
    gl_PointSize = aSize * mix(0.85, 1.15, uStardustBoost) * uPixelRatio * (26.0 / max(-mvPosition.z, 1.0));
  }
`;

const stardustFragmentShader = /* glsl */ `
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 28.0);
    float halo = exp(-d * d * 8.0) * 0.35;
    gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), clamp((core + halo) * vAlpha, 0.0, 1.0));
  }
`;

export interface SpiralRibbonModule extends SceneModule {
  setTheme(theme: ThemeConfig): void;
  getPosition(progress: number, target: THREE.Vector3): THREE.Vector3;
  setProgress(value: number): void;
  setStardustBoost(value: number): void;
}

export function createSpiralRibbon(
  stardustCount: number,
  reducedMotion: boolean
): SpiralRibbonModule {
  const group = new THREE.Group();


  // Build a continuous launch path followed by the conical spiral.
  const totalPoints = 220;
  const turns = 6.5;
  const curvePoints: THREE.Vector3[] = [];

  const maxRadius = TREE_BASE_RADIUS + 0.28;
  const startAngle = -Math.PI * 0.35;
  const helixStartY = TREE_BASE_Y + 0.40;

  // Match the star's final lake impact position in world space.
  // Keep 0.58 and 1.20 synchronized with ChristmasSceneManager.
  const starStart = new THREE.Vector3(0, 0.58 / 1.20, 0);

  // Original first point of the conical helix.
  const helixStart = new THREE.Vector3(
    Math.cos(startAngle) * maxRadius,
    helixStartY,
    Math.sin(startAngle) * maxRadius
  );

  // Calculate the tangent direction of the original helix.
  // This makes the launch curve connect smoothly to the spiral.
  const angularRate = Math.PI * 2 * turns;
  const radiusRate = -0.86 * maxRadius;

  const tangent = new THREE.Vector3(
    -Math.sin(startAngle) * angularRate * maxRadius +
      Math.cos(startAngle) * radiusRate,
    TREE_HEIGHT - 0.37,
    Math.cos(startAngle) * angularRate * maxRadius +
      Math.sin(startAngle) * radiusRate
  ).normalize();

  // A short upward rebound followed by an outward sweeping arc.
  const entryCurve = new THREE.CubicBezierCurve3(
    starStart,
    new THREE.Vector3(0, starStart.y + 0.38, 0),
    helixStart.clone().addScaledVector(tangent, -0.65),
    helixStart
  );

  // Sample the launch curve.
  const entrySteps = 32;
  for (let i = 0; i <= entrySteps; i++) {
    curvePoints.push(entryCurve.getPoint(i / entrySteps));
  }

  // Continue directly into the original conical spiral.
  for (let i = 1; i <= totalPoints; i++) {
    const t = i / totalPoints;
    const angle = startAngle + t * Math.PI * 2 * turns;
    const radius = maxRadius * Math.pow(1.0 - t, 0.86);
    const y = helixStartY + t * (TREE_HEIGHT - 0.37);

    curvePoints.push(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        y,
        Math.sin(angle) * radius
      )
    );
  }

  const curve = new THREE.CatmullRomCurve3(curvePoints);

  curve.arcLengthDivisions = 2000;
  curve.updateArcLengths();

  // Tube UVs are distributed by arc length. Cache a precise mapping from the
  // angular curve parameter to those UVs, so the eased star stays at the head.

  const tubeGeo = new THREE.TubeGeometry(curve, 420, 0.055, 10, false);

  const tubeMat = new THREE.ShaderMaterial({
    vertexShader: ribbonVertexShader,
    fragmentShader: ribbonFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color() },
      uProgress: { value: 0 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
  tubeMesh.renderOrder = 2;
  group.add(tubeMesh);

  // Companion stardust cloud hugging the spiral ribbon
  const dustGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(stardustCount * 3);
  const progressAttr = new Float32Array(stardustCount);
  const sizes = new Float32Array(stardustCount);
  const phases = new Float32Array(stardustCount);
  const freqs = new Float32Array(stardustCount);
  const offsets = new Float32Array(stardustCount * 3);

  const tmpPoint = new THREE.Vector3();

  for (let i = 0; i < stardustCount; i++) {
    const t = Math.random();
    curve.getPointAt(t, tmpPoint);

    const spread = 0.08 + Math.random() * 0.38 * (1.0 - t * 0.55);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    const ox = Math.sin(phi) * Math.cos(theta) * spread;
    const oy = Math.cos(phi) * spread * 0.75;
    const oz = Math.sin(phi) * Math.sin(theta) * spread;

    positions[i * 3] = tmpPoint.x + ox * 0.45;
    positions[i * 3 + 1] = tmpPoint.y + oy * 0.45;
    positions[i * 3 + 2] = tmpPoint.z + oz * 0.45;

    offsets[i * 3] = ox * 0.55;
    offsets[i * 3 + 1] = oy * 0.55;
    offsets[i * 3 + 2] = oz * 0.55;

    progressAttr[i] = t;
    sizes[i] = 0.8 + Math.random() * 1.8;
    phases[i] = Math.random() * Math.PI * 2;
    freqs[i] = 1.6 + Math.random() * 3.5;
  }

  dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  dustGeo.setAttribute(
    "aProgress",
    new THREE.BufferAttribute(progressAttr, 1)
  );
  dustGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  dustGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  dustGeo.setAttribute("aFreq", new THREE.BufferAttribute(freqs, 1));
  dustGeo.setAttribute("aOffset", new THREE.BufferAttribute(offsets, 3));

  const dustMat = new THREE.ShaderMaterial({
    vertexShader: stardustVertexShader,
    fragmentShader: stardustFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uStardustBoost: { value: 0 },
      uPixelRatio: { value: 1 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.renderOrder = 3;
  group.add(dustPoints);

  return {
    object: group,
    update(elapsed: number) {
      tubeMat.uniforms.uTime.value = elapsed;
      dustMat.uniforms.uTime.value = elapsed;
    },
    setTheme(theme) { tubeMat.uniforms.uColor.value.set(theme.ribbonColor); },
  
getPosition(progress, target) {
  return curve.getPointAt(
    THREE.MathUtils.clamp(progress, 0, 1),
    target
  );
},

setProgress(value: number) {
  const progress = THREE.MathUtils.clamp(value, 0, 1);

  tubeMat.uniforms.uProgress.value = progress;
  dustMat.uniforms.uProgress.value = progress;
},

    setStardustBoost(value: number) {
      dustMat.uniforms.uStardustBoost.value = value;
    },
    dispose() {
      tubeGeo.dispose();
      tubeMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
    },
  };
}
