import * as THREE from "three";
import type { ThemeConfig } from "../theme/ThemeConfig";
import type { SceneModule } from "../types";
import { STAR_CENTER_START_Y } from "./constants";

const starMeshVertexShader = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vFacetColor;

  void main() {
    vFacetColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const starMeshFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uBurst;
  uniform float uReducedMotion;
  uniform float uCrown;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vFacetColor;

  void main() {
    if (uOpacity <= 0.002) discard;

    float t = uReducedMotion > 0.5 ? 0.0 : uTime;
    float pulse = 0.99 + 0.01 * sin(t * 0.55);

    vec3 viewDir = normalize(vViewPos);
    float facet = abs(dot(normalize(vNormalView), viewDir));

    vec3 silver = mix(vec3(1.0), uColor, uCrown * .7);
    vec3 coreWhite = vec3(1.0, 1.0, 1.0);
    float faceLight = .74 + .26 * max(dot(normalize(vNormalView), normalize(vec3(-.4, .65, .65))), 0.0);
    vec3 col = (silver * vFacetColor * faceLight + coreWhite * pow(facet, 12.0) * .08)
      * (0.78 + uCrown * 0.22 + uBurst * 0.08) * pulse;

    gl_FragColor = vec4(col, uOpacity);
  }
`;

const starburstVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const starburstFragmentShader = /* glsl */ `
  uniform vec3 uColor; uniform float uHalo; uniform float uCrown;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uBurst;
  uniform float uReducedMotion;

  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.002) discard;

    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;

    float t = uReducedMotion > 0.5 ? 0.0 : uTime;
    float pulse = 0.99 + 0.01 * sin(t * 0.55);

    // 4-way primary diffraction spikes + 45deg secondary spikes
    float hRay = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 2.8);
    float vRay = exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 4.2);
    vec2 pRot = vec2(p.x * 0.7071 - p.y * 0.7071, p.x * 0.7071 + p.y * 0.7071);
    float dRay1 = exp(-abs(pRot.y) * 34.0) * exp(-abs(pRot.x) * 4.5);
    float dRay2 = exp(-abs(pRot.x) * 34.0) * exp(-abs(pRot.y) * 4.5);

    float coreHalo = exp(-d * d * 12.0) * 0.85;
    float outerHalo = exp(-d * d * 3.5) * 0.25;

    float intensity = hRay * .36 + vRay * .20 + (dRay1 + dRay2) * .045 + coreHalo * .35 + outerHalo * .12;
    intensity *= (.45 + uCrown * .35 + uBurst * .08) * pulse;
    vec3 col = mix(vec3(1.0), uColor, uCrown * .45);
    float alpha = clamp(intensity * uHalo * uOpacity * (1.0 - smoothstep(.65, 1.0, d)), 0.0, .8);

    gl_FragColor = vec4(col, alpha);
  }
`;

function createFivePointedStarGeometry(
  outerRadius: number,
  innerRadius: number,
  depth: number
): THREE.BufferGeometry {
  const vertices: number[] = [];
  const colors: number[] = [];
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
  }
  // Two rings of independent triangular facets on each side catch light
  // differently, giving the center the cut-crystal structure in the reference.
  function face(verticesForFace: THREE.Vector3[], shade: number) {
    for (const vertex of verticesForFace) {
      vertices.push(vertex.x, vertex.y, vertex.z);
      colors.push(shade * .98, shade, Math.min(1, shade * 1.02));
    }
  }
  for (const side of [1, -1]) {
    const center = new THREE.Vector3(0, 0, depth * side);
    for (let i = 0; i < 10; i++) {
      const a = points[i], b = points[(i + 1) % 10];
      const innerA = new THREE.Vector3(a.x * .53, a.y * .53, depth * .72 * side);
      const innerB = new THREE.Vector3(b.x * .53, b.y * .53, depth * .72 * side);
      const shade = i % 2 === 0 ? .92 : .53;
      const triangles = [[center, innerA, innerB], [innerA, a, b], [innerA, b, innerB]];
      const shades = [shade, i % 2 === 0 ? .62 : .84, i % 2 === 0 ? .96 : .46];
      triangles.forEach((triangle, index) => {
        face(side > 0 ? triangle : [triangle[0], triangle[2], triangle[1]], shades[index] * (side > 0 ? 1 : .9));
      });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export interface TopStarModule extends SceneModule {
  setTheme(theme: ThemeConfig): void;
  setCrown(value: number): void;
  setOpacity(value: number): void;
  setPosition(x: number, y: number, z: number): void;
  setBurst(value: number): void;
  setScale(scale: number): void;
}

export function createTopStar(reducedMotion: boolean): TopStarModule {
  const group = new THREE.Group();
  group.position.set(0, STAR_CENTER_START_Y, 0);

  const starGeo = createFivePointedStarGeometry(0.56, 0.225, 0.19);
  const starMat = new THREE.ShaderMaterial({
    vertexShader: starMeshVertexShader,
    fragmentShader: starMeshFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uCrown: { value: 0 },
      uColor: { value: new THREE.Color() },
      uOpacity: { value: 0 },
      uBurst: { value: 0 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    transparent: true,
    vertexColors: true,
    depthWrite: false,
  });

  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.renderOrder = 5;
  group.add(starMesh);

  const rayGeo = new THREE.PlaneGeometry(2.8, 2.8);
  const rayMat = new THREE.ShaderMaterial({
    vertexShader: starburstVertexShader,
    fragmentShader: starburstFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uCrown: { value: 0 },
      uColor: { value: new THREE.Color() }, uHalo: { value: 1 },
      uOpacity: { value: 0 },
      uBurst: { value: 0 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const rayMesh = new THREE.Mesh(rayGeo, rayMat);
  rayMesh.renderOrder = 6;
  group.add(rayMesh);

  return {
    object: group,
    update(elapsed: number) {
      starMat.uniforms.uTime.value = elapsed;
      rayMat.uniforms.uTime.value = elapsed;
      if (!reducedMotion) {
        starMesh.rotation.y = Math.sin(elapsed * 0.3) * 0.08;
      }
    },
    setTheme(theme) { starMat.uniforms.uColor.value.set(theme.starColor); rayMat.uniforms.uColor.value.set(theme.starColor); rayMat.uniforms.uHalo.value = theme.starHalo; },
    setCrown(value) { starMat.uniforms.uCrown.value = value; rayMat.uniforms.uCrown.value = value; },
    setOpacity(value: number) {
      starMat.uniforms.uOpacity.value = value;
      rayMat.uniforms.uOpacity.value = value;
    },
    setPosition(x, y, z) {
      group.position.set(x, y, z);
    },
    setBurst(value: number) {
      starMat.uniforms.uBurst.value = value;
      rayMat.uniforms.uBurst.value = value;
    },
    setScale(scale: number) {
      group.scale.setScalar(scale);
    },
    dispose() {
      starGeo.dispose();
      starMat.dispose();
      rayGeo.dispose();
      rayMat.dispose();
    },
  };
}
