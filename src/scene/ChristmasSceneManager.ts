import * as THREE from "three";
import gsap from "gsap";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

import { detectQualityProfile, type QualityProfile, type SceneModule } from "./types";
import { createAuroraSky } from "./background/AuroraSky";
import { createStarfield } from "./background/Starfield";
import { createSnowMountains } from "./background/SnowMountains";
import { createIceGround } from "./background/IceGround";
import { createSnowfall } from "./background/Snowfall";
import { createParticleTree } from "./tree/ParticleTree";
import { createSpiralRibbon } from "./tree/SpiralRibbon";
import { createTopStar } from "./tree/TopStar";
import { createOrnaments } from "./tree/Ornaments";
import { THEMES, DEFAULT_ORNAMENTS, type ThemeConfig, type OrnamentSettings } from "./theme/ThemeConfig";
import { STAR_CENTER_START_Y, TREE_BASE_Y, TREE_HEIGHT } from "./tree/constants";

const TREE_SCALE_XZ = 1.21;
const TREE_SCALE_Y = 1.20;
const TREE_DEPTH = -1.2;

export interface SceneCallbacks {
  onTitleProgress?: (progress: number) => void;
  onTimelineComplete?: () => void;
}

export class ChristmasSceneManager {
  private container: HTMLElement;
  private quality: QualityProfile;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private modules: SceneModule[] = [];
  private timeline: gsap.core.Timeline | null = null;
  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private disposed = false;

  private pointerTarget = { x: 0, y: 0 };
  private pointerCurrent = { x: 0, y: 0 };
  private baseCameraPos = new THREE.Vector3(0, 4.15, 14.5);
  private lookAtTarget = new THREE.Vector3(0, 3.85, 0);

  private spiralPoint = new THREE.Vector3();
  private animState = {
    starOpacity: 0,
    starX: 0,
    starY: STAR_CENTER_START_Y,
    starZ: 0,
    starFollow: 0,
    starScale: 1,
    starRotation: 0,
    starBurst: 0,
    starCrown: 0,
    ribbonProgress: 0,
    ringReveal: 0,
    treeFullGlow: 0,
    treeGlowGround: 0,
    stardustBoost: 0,
    titleProgress: 0,
  };

  private callbacks: SceneCallbacks;

  private auroraSky: ReturnType<typeof createAuroraSky>;
  private iceGround: ReturnType<typeof createIceGround>;
  private particleTree: ReturnType<typeof createParticleTree>;
  private spiralRibbon: ReturnType<typeof createSpiralRibbon>;
  private topStar: ReturnType<typeof createTopStar>;
  private ornaments: ReturnType<typeof createOrnaments>;

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = detectQualityProfile();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x020611, 1);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 200);
    this.updateResponsiveCamera(width, height);

    // Post-processing pipeline (restrained bloom so particle details stay crisp)
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.42, // strength: restrained so particle details stay crisp
      0.34, // radius
      0.78 // threshold: only brightest highlights bloom
    );
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // Build Phase 1: Background
    this.auroraSky = createAuroraSky(this.quality.reducedMotion);
    this.scene.add(new THREE.HemisphereLight(0xcdeaff, 0x142c46, 1.6));
    const keyLight = new THREE.DirectionalLight(0xfff2dc, 2.2); keyLight.position.set(3, 8, 6); this.scene.add(keyLight);
    const starfield = createStarfield(
      this.quality.starCount,
      this.quality.reducedMotion
    );
    const mountains = createSnowMountains();
    this.iceGround = createIceGround(
      this.quality.groundRingCount,
      this.quality.reducedMotion,
      this.quality.isMobile
    );
    const snowfall = createSnowfall(
      this.quality.snowCount,
      this.quality.reducedMotion
    );

    // Build Phase 2 & 3: Tree, Spiral Ribbon, Top Star, Ornaments
    this.particleTree = createParticleTree(
      this.quality.treeParticleCount,
      this.quality.reducedMotion
    );
    this.spiralRibbon = createSpiralRibbon(
      this.quality.stardustCount,
      this.quality.reducedMotion
    );
    this.topStar = createTopStar(this.quality.reducedMotion);
    this.ornaments = createOrnaments(
      this.quality.ornamentCount,
      this.quality.reducedMotion
    );

    // Move the tree and its ground effects together so impacts and reflections stay aligned.
    const treeDepth = TREE_DEPTH;
    for (const mod of [this.particleTree, this.spiralRibbon, this.topStar, this.ornaments, this.iceGround]) {
      mod.object.position.z = treeDepth;
    }
    // Scale tree, ribbon and ornaments together while the opening star keeps
    // its independent ground-contact trajectory.
    for (const mod of [this.particleTree, this.spiralRibbon, this.ornaments]) {
      mod.object.scale.set(TREE_SCALE_XZ, TREE_SCALE_Y, TREE_SCALE_XZ);
    }
    this.lookAtTarget.z = treeDepth;

    this.modules = [
      this.auroraSky,
      starfield,
      mountains,
      this.iceGround,
      snowfall,
      this.particleTree,
      this.spiralRibbon,
      this.topStar,
      this.ornaments,
    ];

    for (const mod of this.modules) {
      this.scene.add(mod.object);
    }

    this.setTheme(THEMES["Original Aurora"]);
    this.setOrnaments(DEFAULT_ORNAMENTS);
    this.syncPixelRatioUniforms();
    this.setupTimeline();

    window.addEventListener("resize", this.handleResize);
    window.addEventListener("pointermove", this.handlePointerMove);

    this.clock.start();
    this.animate();
  }

  private updateResponsiveCamera(width: number, height: number): void {
    const aspect = width / Math.max(height, 1);
    if (aspect < 0.75) {
      // Portrait mobile: pull back slightly so full tree + ground rings fit comfortably
      this.camera.fov = 49;
      this.baseCameraPos.set(0, 4.1, 20.0);
      this.lookAtTarget.set(0, 3.45, -1.2);
    } else if (aspect < 1.15) {
      this.camera.fov = 45;
      this.baseCameraPos.set(0, 4.1, 18.0);
      this.lookAtTarget.set(0, 3.65, -1.2);
    } else {
      // Widescreen desktop
      this.camera.fov = 42;
      this.baseCameraPos.set(0, 4.15, 17.2);
      this.lookAtTarget.set(0, 3.55, -1.2);
    }
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  private syncPixelRatioUniforms(): void {
    const pr = this.quality.pixelRatio;
    for (const mod of this.modules) {
      mod.object.traverse((child) => {
        if (
          child instanceof THREE.Points &&
          child.material instanceof THREE.ShaderMaterial &&
          child.material.uniforms.uPixelRatio
        ) {
          child.material.uniforms.uPixelRatio.value = pr;
        }
      });
    }
  }

  private applyAnimState(): void {
    this.topStar.setOpacity(this.animState.starOpacity);
    const progress = this.animState.ribbonProgress;
    this.spiralRibbon.getPosition(progress, this.spiralPoint);
    if (this.animState.starFollow > 0.5) {
      this.topStar.setPosition(this.spiralPoint.x * TREE_SCALE_XZ, this.spiralPoint.y * TREE_SCALE_Y, this.spiralPoint.z * TREE_SCALE_XZ + TREE_DEPTH);
    } else {
      this.topStar.setPosition(this.animState.starX, this.animState.starY, this.animState.starZ + TREE_DEPTH);
    }
    this.topStar.setScale(this.animState.starScale);
    this.topStar.object.rotation.z = this.animState.starRotation;
    this.topStar.setBurst(this.animState.starBurst);
    this.topStar.setCrown(this.animState.starCrown);

    this.spiralRibbon.setProgress(this.animState.ribbonProgress);
    this.spiralRibbon.setStardustBoost(this.animState.stardustBoost);

    this.iceGround.setRingReveal(this.animState.ringReveal);
    this.iceGround.setTreeGlow(this.animState.treeGlowGround);

    const growthHeight = (this.spiralPoint.y - TREE_BASE_Y) / TREE_HEIGHT;
    this.particleTree.setReveal(progress > 0 ? Math.min(growthHeight, 1) : 0);
    this.particleTree.setFullGlow(this.animState.treeFullGlow);

    this.ornaments.setProgress(progress > 0 ? Math.min(growthHeight, 1) : 0);
    this.callbacks.onTitleProgress?.(this.animState.titleProgress);
  }

  private resetAnimState(): void {
    this.animState.starOpacity = 0;
    this.animState.starX = 0;
    this.animState.starY = STAR_CENTER_START_Y;
    this.animState.starZ = 0;
    this.animState.starFollow = 0;
    this.animState.starScale = 0.95;
    this.animState.starRotation = 0;
    this.animState.starBurst = 0;
    this.animState.starCrown = 0;
    this.animState.ribbonProgress = 0;
    this.animState.ringReveal = 0;
    this.animState.treeFullGlow = 0;
    this.animState.treeGlowGround = 0;
    this.animState.stardustBoost = 0;
    this.animState.titleProgress = 0;
    this.applyAnimState();
  }

  private setupTimeline(): void {
    this.timeline?.kill();
    this.resetAnimState();

    const tl = gsap.timeline({
      onUpdate: () => this.applyAnimState(),
      onComplete: () => this.callbacks.onTimelineComplete?.(),
    });

    // A single star falls under gravity and rebounds three times at the ice.
    tl.to(this.animState, { starOpacity: 1, duration: 0.8, ease: "power2.out" }, 0.5);
    tl.to(this.animState, { starY: 0.58, starRotation: 0.35, duration: 1.8, ease: "power2.in" }, 1.0);
    const impact = (at: number) => { tl.call(() => this.iceGround.impact(), [], at); };
    impact(2.8);
    tl.to(this.animState, { starY: 2.0, starRotation: -0.24, duration: 0.62, ease: "power2.out" }, 2.8)
      .to(this.animState, { starY: 0.58, starRotation: 0.2, duration: 0.62, ease: "power2.in" }, 3.42);
    impact(4.04);
    tl.to(this.animState, { starY: 1.12, starRotation: -0.12, duration: 0.35, ease: "power2.out" }, 4.04)
      .to(this.animState, { starY: 0.58, starRotation: 0.1, duration: 0.35, ease: "power2.in" }, 4.39);
    impact(4.74);
    tl.to(this.animState, { starY: 0.72, starRotation: -0.04, duration: 0.18, ease: "power2.out" }, 4.74)
      .to(this.animState, { starY: 0.58, starRotation: 0, duration: 0.18, ease: "power2.in" }, 4.92);
    impact(5.1);
    // Move from the last impact to the exact first point, then share one
    // angular progress between star, ribbon, dust and tree growth.
  
  // Immediately transition from the final lake impact into the spiral.
  // The new spiral curve starts exactly at the star's impact position.
  tl.set(this.animState, {
    starFollow: 1,
  }, 5.1);

  tl.to(this.animState, {
    ribbonProgress: 1,
    starScale: 0.98,
    duration: 12.0,
    ease: "power1.out",
  }, 5.1);


    tl.to(this.animState, { ringReveal: 1, treeGlowGround: .6, stardustBoost: .7, duration: 3, ease: "power2.out" }, 6.2);
    tl.to(this.animState, { starCrown: 1, duration: 1.4, ease: "sine.inOut" }, 13.6);
    // 12-15s: Full particle brilliance, stardust boost, ornaments light up sequentially, star burst
    tl.to(
      this.animState,
      {
        treeFullGlow: 1.0,
        stardustBoost: 1.0,
        treeGlowGround: 1.0,
        duration: 2.6,
        ease: "power2.out",
      },
      15.8
    );
    tl.to(
      this.animState,
      {
        starBurst: 0.35,
        duration: 1.2,
        ease: "power2.out",
      },
      16.2
    ).to(
      this.animState,
      {
        starBurst: 0.12,
        duration: 1.4,
        ease: "power2.inOut",
      },
      17.4
    );

    // 15-20s: Fade in "Merry Christmas" and settle into continuous showcase
    tl.to(
      this.animState,
      {
        titleProgress: 1.0,
        duration: 3.5,
        ease: "power2.out",
      },
      17.2
    );
    // Pad timeline to full 20s mark
    tl.to({}, { duration: 1.3 }, 20.7);

    this.timeline = tl;

    if (this.quality.reducedMotion) {
      tl.progress(1);
    }
  }

  public setTheme(theme: ThemeConfig): void {
    this.auroraSky.setTheme(theme); this.particleTree.setTheme(theme); this.spiralRibbon.setTheme(theme); this.topStar.setTheme(theme); this.ornaments.setTheme(theme); this.iceGround.setReflection(theme.reflectionStrength, theme.groundReflectionColor); this.bloomPass.strength = theme.bloomStrength;
  }

  public setOrnaments(settings: OrnamentSettings): void { this.ornaments.setSettings(settings); }

  public replay(): void {
    if (!this.timeline) return;
    if (this.quality.reducedMotion) {
      this.timeline.progress(1);
      return;
    }
    this.timeline.restart();
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.quality.reducedMotion || this.quality.isMobile) return;
    const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    this.pointerTarget.x = nx * 0.45;
    this.pointerTarget.y = -ny * 0.22;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.quality.pixelRatio = this.quality.isMobile
      ? Math.min(window.devicePixelRatio || 1, 1)
      : Math.min(window.devicePixelRatio || 1, 1);

    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(this.quality.pixelRatio);
    this.composer.setSize(width, height);

    this.updateResponsiveCamera(width, height);
    this.syncPixelRatioUniforms();
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const delta = this.clock.getDelta();
    const elapsed = this.clock.elapsedTime;

    // Gentle cinematic camera breathing + subtle pointer parallax
    this.pointerCurrent.x += (this.pointerTarget.x - this.pointerCurrent.x) * 0.04;
    this.pointerCurrent.y += (this.pointerTarget.y - this.pointerCurrent.y) * 0.04;

    const driftX = this.quality.reducedMotion
      ? 0
      : Math.sin(elapsed * 0.14) * 0.35;
    const driftY = this.quality.reducedMotion
      ? 0
      : Math.cos(elapsed * 0.11) * 0.12;

    this.camera.position.set(
      this.baseCameraPos.x + driftX + this.pointerCurrent.x,
      this.baseCameraPos.y + driftY + this.pointerCurrent.y,
      this.baseCameraPos.z
    );
    this.camera.lookAt(this.lookAtTarget);

    for (const mod of this.modules) {
      mod.update(elapsed, delta);
    }

    this.composer.render();
  };

  public dispose(): void {
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.timeline?.kill();
    this.timeline = null;

    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("pointermove", this.handlePointerMove);

    for (const mod of this.modules) {
      mod.dispose();
    }
    this.modules = [];

    this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
