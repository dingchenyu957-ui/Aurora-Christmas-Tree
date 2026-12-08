import * as THREE from "three";
import type { SceneModule } from "../types";

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aDrift;
  attribute float aOpacity;
  attribute float aLayer;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;
  varying float vAlpha;
  varying float vLayer;
  varying float vRotation;

  void main() {
    float t = uReducedMotion > .5 ? 0.0 : uTime;
    float y = mod(position.y - t * aSpeed + 22.0, 22.0);
    float x = position.x + sin(t * (.35 + aLayer * .12) + aPhase) * aDrift;
    float z = position.z + cos(t * .3 + aPhase * 1.3) * aDrift * .45;
    vec4 view = modelViewMatrix * vec4(x, y, z, 1.0);
    gl_Position = projectionMatrix * view;
    float dist = max(-view.z, 1.0);
    float heightFade = smoothstep(.05, 1.2, y) * (1.0 - smoothstep(19.0, 22.0, y));
    float depthFade = (1.0 - smoothstep(30.0, 56.0, dist)) * smoothstep(1.0, 3.0, dist);
    float flicker = .83 + .17 * sin(t * (.7 + aLayer * .3) + aPhase);
    vAlpha = aOpacity * heightFade * depthFade * flicker;
    vLayer = aLayer;
    vRotation = aPhase + t * (.16 + .05 * sin(aPhase));
    gl_PointSize = min(24.0, aSize * uPixelRatio * (32.0 / dist));
  }
`;

const fragmentShader = /* glsl */ `
  varying float vAlpha;
  varying float vLayer;
  varying float vRotation;

  float lineSegment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    return length(p - (a + t * ab));
  }
  float branch(vec2 p) {
    float d = lineSegment(p, vec2(-.42, 0.), vec2(.42, 0.));
    d = min(d, lineSegment(p, vec2(.21, 0.), vec2(.32, .105)));
    d = min(d, lineSegment(p, vec2(.21, 0.), vec2(.32, -.105)));
    d = min(d, lineSegment(p, vec2(-.21, 0.), vec2(-.32, .105)));
    d = min(d, lineSegment(p, vec2(-.21, 0.), vec2(-.32, -.105)));
    return d;
  }
  void main() {
    vec2 p = gl_PointCoord - .5;
    float d = length(p);
    if (d > .5) discard;
    float shape;
    if (vLayer > 1.5) {
      float c = cos(vRotation), s = sin(vRotation);
      p = mat2(c, -s, s, c) * p;
      mat2 rotation = mat2(.5, -.8660254, .8660254, .5);
      float flake = min(branch(p), min(branch(rotation * p), branch(rotation * rotation * p)));
      shape = (1.0 - smoothstep(.016, .045, flake)) * (1.0 - smoothstep(.38, .49, d));
    } else {
      float core = exp(-d * d * (vLayer < .5 ? 27.0 : 17.0));
      shape = core * (1.0 - smoothstep(.35, .5, d));
    }
    gl_FragColor = vec4(vec3(.88, .94, 1.0), shape * vAlpha);
  }
`;

export function createSnowfall(count: number, reducedMotion: boolean): SceneModule {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);
  const drifts = new Float32Array(count);
  const opacities = new Float32Array(count);
  const layers = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const fraction = i / count;
    const layer = fraction < .75 ? 0 : fraction < .93 ? 1 : 2;
    layers[i] = layer;
    positions[i * 3] = (Math.random() - .5) * (layer === 0 ? 48 : layer === 1 ? 32 : 25);
    positions[i * 3 + 1] = Math.random() * 22;
    positions[i * 3 + 2] = layer === 0 ? -30 + Math.random() * 23 : layer === 1 ? -7 + Math.random() * 13 : 4 + Math.random() * 9;
    sizes[i] = layer === 0 ? .65 + Math.random() * .65 : layer === 1 ? 1.1 + Math.random() * 1.0 : 1.8 + Math.random() * 1.5;
    speeds[i] = layer === 0 ? .24 + Math.random() * .22 : layer === 1 ? .4 + Math.random() * .32 : .55 + Math.random() * .4;
    drifts[i] = layer === 0 ? .15 + Math.random() * .3 : layer === 1 ? .35 + Math.random() * .55 : .55 + Math.random() * .8;
    opacities[i] = layer === 0 ? .22 + Math.random() * .32 : layer === 1 ? .28 + Math.random() * .38 : .24 + Math.random() * .35;
    phases[i] = Math.random() * Math.PI * 2;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aDrift", new THREE.BufferAttribute(drifts, 1));
  geometry.setAttribute("aOpacity", new THREE.BufferAttribute(opacities, 1));
  geometry.setAttribute("aLayer", new THREE.BufferAttribute(layers, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uReducedMotion: { value: reducedMotion ? 1 : 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.renderOrder = 4;
  points.frustumCulled = false;
  return { object: points, update(elapsed) { material.uniforms.uTime.value = elapsed; }, dispose() { geometry.dispose(); material.dispose(); } };
}
