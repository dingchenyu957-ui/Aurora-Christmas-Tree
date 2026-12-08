import * as THREE from "three";

export interface QualityProfile {
  isMobile: boolean;
  reducedMotion: boolean;
  pixelRatio: number;
  treeParticleCount: number;
  stardustCount: number;
  starCount: number;
  snowCount: number;
  groundRingCount: number;
  ornamentCount: number;
}

export interface SceneModule {
  object: THREE.Object3D;
  update(elapsed: number, delta: number): void;
  dispose(): void;
}

export function detectQualityProfile(): QualityProfile {
  const isMobile =
    typeof window !== "undefined" &&
    (window.innerWidth < 768 ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

  if (isMobile) {
    return {
      isMobile: true,
      reducedMotion,
      pixelRatio: Math.min(dpr, 1),
      treeParticleCount: 17000,
      stardustCount: 1800,
      starCount: 1100,
      snowCount: 700,
      groundRingCount: 1200,
      ornamentCount: 60,
    };
  }

  return {
    isMobile: false,
    reducedMotion,
    pixelRatio: Math.min(dpr, 1),
    treeParticleCount: 32000,
    stardustCount: 3600,
    starCount: 2200,
    snowCount: 1400,
    groundRingCount: 2400,
    ornamentCount: 88,
  };
}
