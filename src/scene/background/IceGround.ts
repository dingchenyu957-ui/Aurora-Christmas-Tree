import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import type { SceneModule } from "../types";

const ringVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aRadius;
  attribute float aAngle;

  uniform float uTime;
  uniform float uRingReveal;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  varying float vAlpha;

  void main() {
    float rotSpeed = uReducedMotion > 0.5 ? 0.0 : 0.08;
    float angle = aAngle + uTime * rotSpeed * (4.5 / max(aRadius, 1.5));
    vec3 pos = vec3(
      cos(angle) * aRadius,
      position.y + sin(uTime * 1.2 + aPhase) * 0.025,
      sin(angle) * aRadius
    );

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = uReducedMotion > 0.5
      ? 0.8
      : 0.45 + 0.55 * sin(uTime * 2.1 + aPhase);
    float radialFade = 1.0 - smoothstep(3.0, 8.8, aRadius);

    vAlpha = uRingReveal * twinkle * (0.20 + 0.40 * radialFade);
    gl_PointSize = aSize * uPixelRatio * (24.0 / max(-mvPosition.z, 1.0));
  }
`;

const ringFragmentShader = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 24.0);
    float alpha = core * vAlpha;
    gl_FragColor = vec4(vec3(0.84, 0.93, 1.0), alpha);
  }
`;

export interface IceGroundModule extends SceneModule {
  setTreeGlow(value: number): void;
  setRingReveal(value: number): void;
  impact(): void;
  setReflection(value: number, color: string): void;
}

export function createIceGround(
  ringParticleCount: number,
  reducedMotion: boolean,
  mobile = false
): IceGroundModule {
  const group = new THREE.Group();

  // Reflector renders the live scene from a mirrored camera into a small target.
  const planeGeo = new THREE.CircleGeometry(80, 96);
  const reflector = new Reflector(planeGeo, {
    textureWidth: mobile ? 128 : 256, textureHeight: mobile ? 128 : 256,
    multisample: 0, clipBias: 0.003,
    shader: {
      uniforms: { color: { value: new THREE.Color("#18445c") }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uStrength: { value: 0.5 }, uImpact: { value: -10 }, uTreeGlow: { value: 0 } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vReflect; varying vec3 vWorld; varying vec2 vLocal; void main(){ vLocal=position.xy; vReflect=textureMatrix*vec4(position,1.); vec4 world=modelMatrix*vec4(position,1.); vWorld=world.xyz; gl_Position=projectionMatrix*viewMatrix*world; }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 color; uniform float uTime; uniform float uStrength; uniform float uImpact; uniform float uTreeGlow; varying vec4 vReflect; varying vec3 vWorld; varying vec2 vLocal;
      void main(){ vec2 uv=vReflect.xy/vReflect.w; float d=length(vLocal); float age=uTime-uImpact; float wave=exp(-abs(d-age*5.)*4.)*exp(-max(age,0.)*1.8)*step(0.,age); vec2 distortion=vec2(sin(vWorld.x*1.7+uTime*.35),cos(vWorld.z*1.4-uTime*.27))*.002 + normalize(vLocal+vec2(.001))*wave*.008; uv+=distortion;
      vec3 ref=texture2D(tDiffuse,uv).rgb*.4; ref+=texture2D(tDiffuse,uv+vec2(.003,0.)).rgb*.15; ref+=texture2D(tDiffuse,uv-vec2(.003,0.)).rgb*.15; ref+=texture2D(tDiffuse,uv+vec2(0.,.003)).rgb*.15; ref+=texture2D(tDiffuse,uv-vec2(0.,.003)).rgb*.15;
      float fresnel=.25+.45*pow(1.-abs(normalize(cameraPosition-vWorld).y),3.); float grain=sin(vWorld.x*2.7)*sin(vWorld.z*3.1)*.001; vec3 ice=vec3(.004,.010,.021)+color*(.025+uTreeGlow*.018)+grain; vec3 col=ice+ref*mix(vec3(.45,.60,.75),color,.45)*fresnel*uStrength*.72+vec3(.30,.55,.78)*wave*.35; gl_FragColor=vec4(col,1.); }`
    }
  });
  reflector.rotation.x = -Math.PI / 2;
  // Reuse the most recent reflection between updates to reduce the second scene render.
  const renderReflection = reflector.onBeforeRender.bind(reflector);
  let reflectionFrame = 0;
  reflector.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    if (reflectionFrame++ % (mobile ? 4 : 2) === 0) renderReflection(renderer, scene, camera, geometry, material, group);
  };
  group.add(reflector);
  const planeMat = reflector.material as THREE.ShaderMaterial;

  // Reusable impact sparks, animated on the GPU without per-impact allocations.
  const splashGeo = new THREE.BufferGeometry();
  const splashPositions = new Float32Array(64 * 3);
  for (let i=0; i<64; i++) { const angle = i * 2.399; const speed = .45 + Math.random() * 1.5; splashPositions[i*3] = Math.cos(angle)*speed; splashPositions[i*3+1] = .6+Math.random()*1.8; splashPositions[i*3+2] = Math.sin(angle)*speed; }
  splashGeo.setAttribute("position", new THREE.BufferAttribute(splashPositions, 3));
  const splashMat = new THREE.ShaderMaterial({ uniforms: { uTime: {value:0}, uImpact: {value:-10} }, vertexShader: `uniform float uTime; uniform float uImpact; varying float vAlpha; void main(){ float age=uTime-uImpact; vec3 p=position*age; p.y=.05+position.y*age-3.2*age*age; vAlpha=step(0.,age)*step(p.y,4.)*step(0.,p.y)*max(0.,1.-age*1.5); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=3.5*min(2.,18./-mv.z); }`, fragmentShader: `varying float vAlpha; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.8,.93,1.,vAlpha*smoothstep(.5,0.,d)); }`, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending });
  const splash = new THREE.Points(splashGeo, splashMat); splash.frustumCulled = false; group.add(splash);

  // Concentric spiral particle rings on the ground around tree base
  const ringGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(ringParticleCount * 3);
  const sizes = new Float32Array(ringParticleCount);
  const phases = new Float32Array(ringParticleCount);
  const radii = new Float32Array(ringParticleCount);
  const angles = new Float32Array(ringParticleCount);

  for (let i = 0; i < ringParticleCount; i++) {
    const t = i / ringParticleCount;
    const spiralTurns = 4.2;
    const baseRadius = 2.6 + t * 5.8 + (Math.random() - 0.5) * 0.35;
    const angle = t * Math.PI * 2 * spiralTurns + (Math.random() - 0.5) * 0.18;

    positions[i * 3] = Math.cos(angle) * baseRadius;
    positions[i * 3 + 1] = 0.04 + Math.random() * 0.08;
    positions[i * 3 + 2] = Math.sin(angle) * baseRadius;

    sizes[i] = 1.0 + Math.random() * 2.1;
    phases[i] = Math.random() * Math.PI * 2;
    radii[i] = baseRadius;
    angles[i] = angle;
  }

  ringGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  ringGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  ringGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  ringGeo.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
  ringGeo.setAttribute("aAngle", new THREE.BufferAttribute(angles, 1));

  const ringMat = new THREE.ShaderMaterial({
    vertexShader: ringVertexShader,
    fragmentShader: ringFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uRingReveal: { value: 0 },
      uPixelRatio: { value: 1 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const ringPoints = new THREE.Points(ringGeo, ringMat);
  ringPoints.renderOrder = -2;
  group.add(ringPoints);

  return {
    object: group,
    update(elapsed: number) {
      planeMat.uniforms.uTime.value = elapsed;
      ringMat.uniforms.uTime.value = elapsed;
      splashMat.uniforms.uTime.value = elapsed;
    },
    setTreeGlow(value: number) {
      planeMat.uniforms.uTreeGlow.value = value;
    },
    setRingReveal(value: number) {
      ringMat.uniforms.uRingReveal.value = value;
    },
    impact() { planeMat.uniforms.uImpact.value = planeMat.uniforms.uTime.value; splashMat.uniforms.uImpact.value = planeMat.uniforms.uTime.value; },
    setReflection(value, color) { planeMat.uniforms.uStrength.value = value; planeMat.uniforms.color.value.set(color); },
    dispose() {
      reflector.dispose();
      planeGeo.dispose();
      planeMat.dispose();
      splashGeo.dispose(); splashMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    },
  };
}
