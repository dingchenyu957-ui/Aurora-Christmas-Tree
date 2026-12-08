import * as THREE from "three";
import type { SceneModule } from "../types";

const vertexShader = /* glsl */ `
  varying float vElevation;
  varying vec3 vNormalDir;
  varying float vDist;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vElevation = position.y;
    vNormalDir = normalize(normalMatrix * normal);
    vDist = length(worldPos.xz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = /* glsl */ `
  varying float vElevation;
  varying vec3 vNormalDir;
  varying float vDist;

  void main() {
    // Low-contrast deep arctic slate-blue
    vec3 baseCol = vec3(0.012, 0.022, 0.040);
    vec3 snowCol = vec3(0.047, 0.070, 0.105);

    // Subtle snow-cap highlight on upper ridges & moonlit slopes
    float ridgeMask = smoothstep(1.2, 4.8, vElevation);
    float slopeLight = clamp(dot(normalize(vNormalDir), normalize(vec3(0.25, 0.75, 0.6))), 0.0, 1.0);
    vec3 col = mix(baseCol, snowCol, ridgeMask * (0.35 + 0.65 * slopeLight));

    // Blend base seamlessly into horizon mist
    float mist = 1.0 - smoothstep(0.0, 1.6, vElevation);
    vec3 horizonMist = vec3(0.016, 0.029, 0.047);
    col = mix(col, horizonMist, mist * 0.85);

    // Fade outer edges subtly
    float distFade = 1.0 - smoothstep(68.0, 100.0, vDist);
    gl_FragColor = vec4(col, 0.92 * distFade + 0.08);
  }
`;

function mountainHeight(angle: number, layerSeed: number): number {
  const n1 = Math.sin(angle * 5.0 + layerSeed) * 1.4;
  const n2 = Math.sin(angle * 11.0 - layerSeed * 1.7) * 0.75;
  const n3 = Math.cos(angle * 19.0 + layerSeed * 2.3) * 0.38;
  const ridge = Math.abs(Math.sin(angle * 7.0 + layerSeed * 0.8));
  // Keep center-back slightly lower so the tree top & star stand out clearly
  const backDip = 1.0 - 0.38 * Math.exp(-Math.pow(Math.cos(angle), 2) * 8.0);
  const raw = Math.max(0.2, 1.5 + n1 + n2 + n3 + ridge * 1.9);
  return raw * backDip;
}

export function createSnowMountains(): SceneModule {
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const geometries: THREE.BufferGeometry[] = [];

  const layers = [
    { radius: 62, segments: 180, heightScale: 1.05, seed: 1.2 },
    { radius: 73, segments: 200, heightScale: 1.45, seed: 3.7 },
  ];

  for (const layer of layers) {
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= layer.segments; i++) {
      const t = i / layer.segments;
      const angle = t * Math.PI * 2;
      const x = Math.cos(angle) * layer.radius;
      const z = Math.sin(angle) * layer.radius;
      const h = mountainHeight(angle, layer.seed) * layer.heightScale;

      // Bottom vertex & peak vertex
      positions.push(x, -0.3, z);
      positions.push(x, h, z);
    }

    for (let i = 0; i < layer.segments; i++) {
      const b0 = i * 2;
      const p0 = i * 2 + 1;
      const b1 = (i + 1) * 2;
      const p1 = (i + 1) * 2 + 1;

      indices.push(b0, p0, b1);
      indices.push(p0, p1, b1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3)
    );
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geometries.push(geo);

    const mesh = new THREE.Mesh(geo, material);
    mesh.renderOrder = -6;
    group.add(mesh);
  }

  return {
    object: group,
    update() {
      // Static distant silhouettes
    },
    dispose() {
      for (const geo of geometries) {
        geo.dispose();
      }
      material.dispose();
    },
  };
}
