import * as THREE from "three";
import type { ThemeConfig } from "../theme/ThemeConfig";
import type { SceneModule } from "../types";

const vertexShader = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uReducedMotion;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uAccent;
  uniform float uIntensity;
  uniform float uFlowSpeed;
  uniform float uWaveAmplitude;
  varying vec3 vWorldPosition;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), u.x),
               mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float sum = 0.0, amp = 0.5;
    mat2 rotate = mat2(.8, .6, -.6, .8);
    for (int i = 0; i < 4; i++) {
      sum += amp * noise(p);
      p = rotate * p * 2.03 + vec2(2.7, 1.4);
      amp *= .5;
    }
    return sum;
  }

  // A warped lower edge, translucent veil and bright, narrow emission seam.
  vec3 curtain(float height, float edge, float width) {
    float d = height - edge;
    float lower = smoothstep(-.035, .025, d);
    float upper = 1.0 - smoothstep(width * .48, width, d);
    float seam = exp(-abs(d - .027) * 20.0);
    float body = lower * upper;
    return vec3(body, seam * body, clamp(d / width, 0.0, 1.0));
  }

  // Nonuniform, slightly leaning filaments with independently drifting detail.
  float rays(float x, float height, float time, float warp, float seed) {
    float lean = height * (.18 + .12 * noise(vec2(x * 2.3 + seed, time * .12)));
    float q = x + lean + (warp - .45) * .11;
    float wide = noise(vec2(q * 19. + seed, time * .10 + seed));
    float fine = noise(vec2(q * 43. - seed * 2., time * .07 + seed * 3.));
    float clusters = fbm(vec2(q * 3.2 + seed, time * .08));
    float thin = pow(clamp(fine, 0., 1.), 3.0);
    float broad = pow(clamp(wide, 0., 1.), 1.7);
    return .28 + broad * .55 + thin * (.45 + clusters * .85);
  }

  void main() {
    vec3 dir = normalize(vWorldPosition - vec3(0.0, 2.0, 0.0));
    float height = dir.y;
    float x = dir.x / max(-dir.z, .24);
    vec3 sky = mix(vec3(.008, .018, .037), vec3(.002, .006, .018), smoothstep(-.02, .55, height));
    float t = uReducedMotion > .5 ? 0.0 : uTime * uFlowSpeed;

    // Independently advected FBM fields deform the three overlapping curtains.
    float warpA = fbm(vec2(x * .8 + t * .07, 5.3 + t * .025));
    float warpB = fbm(vec2(x * 1.45 - t * .055 + warpA * 1.5, 11.2 + t * .021));
    float warpC = fbm(vec2(x * 2.7 + t * .037 + warpB * 1.1, 21.7 - t * .018));
    float warpedX = x + (warpA - .48) * .32 + (warpB - .48) * .18;
    float foldA = fbm(vec2(warpedX * 1.25 + t * .036, 3.7 + warpC));
    float foldB = fbm(vec2(warpedX * 2.2 - t * .052, 9.1 + warpA * 1.4));
    float foldC = fbm(vec2(warpedX * 3.1 + t * .025, 18.5 + warpB));

    // The green seam dips towards the center like the reference while the star
    // remains legible through a soft opening in the curtains.
    float bowl = .05 * smoothstep(.0, .85, abs(x));
    float edgeMain = .225 + bowl + uWaveAmplitude * ((foldA - .47) * .24 + (foldB - .48) * .15);
    float edgeUpper = .315 + bowl * .48 + uWaveAmplitude * ((warpA - .48) * .11 + (foldC - .48) * .05);
    float edgeLower = .20 + bowl * .8 + uWaveAmplitude * ((foldC - .48) * .08 + (warpB - .48) * .04);
    vec3 mainCurtain = curtain(height, edgeMain, .16);
    vec3 upperCurtain = curtain(height, edgeUpper, .24);
    vec3 lowerCurtain = curtain(height, edgeLower, .085);

    float strandMain = rays(warpedX, height, t * .8, foldB, 2.1);
    float strandUpper = rays(warpedX * .83 + .2, height, -t * .55, warpA, 6.3);
    float strandLower = rays(warpedX * 1.16, height, t * .43, foldC, 13.7);
    float localLight = .50 + .65 * fbm(vec2(x * 2.2 + t * .025, height * 1.4 + warpB));
    float centerClear = mix(.42, 1., smoothstep(.07, .52, abs(x)));
    float altitude = smoothstep(.12, .20, height) * (1. - smoothstep(.65, .86, height));

    // A multistop palette keeps upper violet and lower cyan spatially distinct.
    vec3 violet = uSecondary * vec3(.75, .55, 1.15);
    vec3 magenta = uSecondary * vec3(1.12, .65, 1.08);
    vec3 emerald = uPrimary;
    vec3 turquoise = mix(uPrimary, uAccent, .58);
    vec3 arctic = mix(uAccent, vec3(.35, .65, 1.), .32);
    vec3 upperColor = mix(violet, magenta, smoothstep(.3, .75, warpA + upperCurtain.z * .25));
    vec3 mainColor = mix(emerald, turquoise, .12 + .22 * (1. - smoothstep(.0, .38, mainCurtain.z)));

    vec3 lowerColor = mix(arctic, turquoise, smoothstep(.05, .8, lowerCurtain.z));

    float mainEmission = mainCurtain.x * (.35 + .65 * strandMain) * localLight + mainCurtain.y * .32;
    float upperEmission = upperCurtain.x * (.32 + .48 * strandUpper) * (.45 + warpA * .8);
    float lowerEmission = lowerCurtain.x * (.24 + .55 * strandLower) * (.42 + foldC * .65);
    // Fade overlap between layers before compositing so the colors remain distinct.
    float upperMask = smoothstep(edgeUpper - .015, edgeUpper + .055, height);
    float mainMask = 1.0 - .7 * upperMask;
    float lowerMask = 1.0 - smoothstep(edgeMain + .015, edgeMain + .075, height);
    vec3 aurora = mainColor * mainEmission * mainMask * .48
      + upperColor * upperEmission * upperMask * .55
      + lowerColor * lowerEmission * lowerMask * .22;
    sky += aurora * altitude * centerClear * uIntensity;
    gl_FragColor = vec4(sky, 1.0);
  }
`;

export interface AuroraParameters {
  primary: THREE.IUniform<THREE.Color>;
  secondary: THREE.IUniform<THREE.Color>;
  accent: THREE.IUniform<THREE.Color>;
  intensity: THREE.IUniform<number>;
  flowSpeed: THREE.IUniform<number>;
  waveAmplitude: THREE.IUniform<number>;
}

export interface AuroraSkyModule extends SceneModule {
  /** Shared uniforms are available to future effects without copying colors. */
  readonly parameters: AuroraParameters;
  setTheme(theme: ThemeConfig): void;
}

export function createAuroraSky(reducedMotion: boolean): AuroraSkyModule {
  const parameters: AuroraParameters = {
    primary: { value: new THREE.Color() },
    secondary: { value: new THREE.Color() },
    accent: { value: new THREE.Color() },
    intensity: { value: 1 },
    flowSpeed: { value: 0.15 },
    waveAmplitude: { value: 1 },
  };
  const geometry = new THREE.SphereGeometry(95, 48, 32);
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uPrimary: parameters.primary,
      uSecondary: parameters.secondary,
      uAccent: parameters.accent,
      uIntensity: parameters.intensity,
      uFlowSpeed: parameters.flowSpeed,
      uWaveAmplitude: parameters.waveAmplitude,
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -10;
  return {
    object: mesh,
    parameters,
    update(elapsed: number) { material.uniforms.uTime.value = elapsed; },
    setTheme(theme) {
      parameters.primary.value.set(theme.auroraPrimary);
      parameters.secondary.value.set(theme.auroraSecondary);
      parameters.accent.value.set(theme.auroraAccent);
      parameters.intensity.value = theme.auroraIntensity;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
