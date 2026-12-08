import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneModule } from "../types";
import { TREE_BASE_Y, TREE_HEIGHT } from "./constants";
import { createOrnamentLayout, type OrnamentPlacement } from "./ornamentLayout";
import { DEFAULT_ORNAMENTS, type OrnamentSettings, type ThemeConfig } from "../theme/ThemeConfig";

export interface OrnamentsModule extends SceneModule {
  setProgress(value: number): void;
  setTheme(theme: ThemeConfig): void;
  setSettings(settings: OrnamentSettings): void;
}

export function createOrnaments(count: number, reducedMotion: boolean): OrnamentsModule {
  const group = new THREE.Group();
  let parts: { mesh: THREE.InstancedMesh; type: number; color: number; offset: THREE.Matrix4 }[] = [];
  const materials = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: "white", metalness: 0.72, roughness: 0.24 }));
  const silver = new THREE.MeshStandardMaterial({ color: "#dceaff", metalness: 0.8, roughness: 0.23 });
  const white = new THREE.MeshStandardMaterial({ color: "#fff3ed", metalness: 0.25, roughness: 0.28 });
  const red = materials[0];
  const geometries: THREE.BufferGeometry[] = [];
  function part(type: number, geometry: THREE.BufferGeometry, material: THREE.Material, color = -1, transform = new THREE.Matrix4()) {
    geometries.push(geometry); const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false; group.add(mesh); parts.push({ mesh, type, color, offset: transform });
  }
  const offset = (x: number, y: number, z: number, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), new THREE.Vector3(1, 1, 1));
  for (let i = 0; i < 4; i++) part(0, new THREE.SphereGeometry(.15, 16, 12), materials[i], i);
  part(0, new THREE.CylinderGeometry(.045, .06, .055, 10), silver, -1, offset(0,.16,0));
  // Open bell shell and clapper.
  const bellPoints = [new THREE.Vector2(.13,-.12),new THREE.Vector2(.105,-.08),new THREE.Vector2(.08,.05),new THREE.Vector2(.025,.12)];
  part(1, new THREE.LatheGeometry(bellPoints, 16), materials[1]);
  part(1, new THREE.SphereGeometry(.035, 8, 6), silver, -1, offset(0,-.105,0));
  // Six separated spokes leave the snowflake visibly open.
  for (let i=0;i<6;i++) { const a=i*Math.PI/3; part(2,new THREE.BoxGeometry(.035,.3,.025),silver,-1,offset(0,0,0,a)); part(2,new THREE.BoxGeometry(.025,.12,.025),silver,-1,offset(-Math.sin(a)*.09,Math.cos(a)*.09,0,a+.7)); }
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.18,0),new THREE.Vector3(0,.08,0),new THREE.Vector3(-.03,.16,0),new THREE.Vector3(-.12,.17,0),new THREE.Vector3(-.17,.1,0)]);
  part(3,new THREE.TubeGeometry(path,28,.035,8,false),white);
  // Short red bands follow the bent cane.
  for(let i=0;i<6;i++){ const t=(i+.3)/7; const p=path.getPoint(t), tangent=path.getTangent(t); const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),tangent); part(3,new THREE.CylinderGeometry(.036,.036,.035,8),red,-1,new THREE.Matrix4().compose(p,q,new THREE.Vector3(1,1,1))); }
  const shape=new THREE.Shape(); for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.07:.16; if(i===0)shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);else shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();
  part(4,new THREE.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelSize:.01,bevelThickness:.01,bevelSegments:1}),materials[1]);
  part(5,new THREE.SphereGeometry(.1,10,8).scale(1.3,.65,.3),red,-1,offset(-.1,0,0,-.35)); part(5,new THREE.SphereGeometry(.1,10,8).scale(1.3,.65,.3),red,-1,offset(.1,0,0,.35)); part(5,new THREE.SphereGeometry(.045,8,6),materials[1]);
  part(6,new THREE.OctahedronGeometry(.16,0).scale(.55,1.45,.55),silver);
  // Shared hanging thread, batched once per kind.
  for(let i=0;i<7;i++) part(i,new THREE.CylinderGeometry(.006,.006,.13,5),silver,-1,offset(0,.23,0));
  // Components of one ornament that share a material can be baked together,
  // reducing draw calls in both the main view and the mirrored ice view.
  const batches = new Map<string, typeof parts>();
  const materialIds = new Map<THREE.Material, number>();
  for (const item of parts) {
    const material = item.mesh.material as THREE.Material;
    if (!materialIds.has(material)) materialIds.set(material, materialIds.size);
    const geometry = item.mesh.geometry;
    const attributes = Object.entries(geometry.attributes).map(([name, attribute]) => `${name}:${attribute.itemSize}:${attribute.normalized}`).sort().join(",");
    const key = `${item.type}:${item.color}:${materialIds.get(material)}:${geometry.index !== null}:${attributes}`;
    const batch = batches.get(key) ?? [];
    batch.push(item); batches.set(key, batch);
  }
  const mergedParts: typeof parts = [];
  for (const batch of batches.values()) {
    if (batch.length === 1) { mergedParts.push(batch[0]); continue; }
    const transformed = batch.map(item => item.mesh.geometry.clone().applyMatrix4(item.offset));
    const geometry = mergeGeometries(transformed);
    transformed.forEach(g => g.dispose());
    if (!geometry) { mergedParts.push(...batch); continue; }
    for (const item of batch) { group.remove(item.mesh); item.mesh.dispose(); }
    geometries.push(geometry);
    const first = batch[0];
    const mesh = new THREE.InstancedMesh(geometry, first.mesh.material, count);
    mesh.frustumCulled = false; group.add(mesh);
    mergedParts.push({ mesh, type: first.type, color: first.color, offset: new THREE.Matrix4() });
  }
  parts = mergedParts;
  let settings: OrnamentSettings = DEFAULT_ORNAMENTS;
  let positions = createOrnamentLayout(count, settings.size);
  let progress = 0, time = 0, frame = 0;
  let appliedSize = settings.size;
  let version = 0;
  let worker: Worker | null = null;
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  const base = new THREE.Object3D(); const matrix = new THREE.Matrix4();
  const baseMatrices = Array.from({ length: count }, () => new THREE.Matrix4());
  function refresh() {
    for (let i = 0; i < positions.length; i++) {
      const x = positions[i];
      base.position.set(x.x, x.y, x.z);
      base.rotation.set(0, -x.angle + Math.PI / 2, reducedMotion ? 0 : Math.sin(time * 1.2 + x.phase) * .08);
      base.scale.setScalar(appliedSize); base.updateMatrix(); baseMatrices[i].copy(base.matrix);
    }
    for (const item of parts) {
      let n = 0;
      for (let i = 0; i < positions.length; i++) {
        const x = positions[i];
        if (x.type !== item.type || (item.color >= 0 && x.color !== item.color) || !settings.enabled[x.type] || i >= Math.min(count, settings.count) * settings.density || (x.y - TREE_BASE_Y) / TREE_HEIGHT > progress) continue;
        matrix.multiplyMatrices(baseMatrices[i], item.offset);
        item.mesh.setMatrixAt(n++, matrix);
      }
      item.mesh.count = n; item.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function applyLayout(next: OrnamentPlacement[], size: number, requestVersion: number) {
    if (disposed || requestVersion !== version) return;
    positions = next; appliedSize = size; refresh();
  }
  function requestLayout(size: number) {
    const requestVersion = ++version;
    if (fallbackTimer) clearTimeout(fallbackTimer);
    if (!worker && typeof Worker !== "undefined") {
      try {
        worker = new Worker(new URL("./ornamentLayout.worker.ts", import.meta.url));
        worker.onmessage = (event: MessageEvent<{ positions: OrnamentPlacement[]; size: number; version: number }>) =>
          applyLayout(event.data.positions, event.data.size, event.data.version);
        worker.onerror = () => {
          worker?.terminate(); worker = null;
          const latestVersion = version, latestSize = settings.size;
          fallbackTimer = setTimeout(() => applyLayout(createOrnamentLayout(count, latestSize), latestSize, latestVersion), 150);
        };
      } catch { worker = null; }
    }
    // Coalesce rapid slider input so the worker only calculates the latest size.
    fallbackTimer = setTimeout(() => {
      if (worker) worker.postMessage({ count, size, version: requestVersion });
      else applyLayout(createOrnamentLayout(count, size), size, requestVersion);
    }, 100);
  }
  refresh();
  return {
    object: group,
    update(elapsed) { time = elapsed; if (!reducedMotion && progress > 0 && frame++ % 3 === 0) refresh(); },
    setProgress(v) { if (v !== progress) { progress = v; refresh(); } },
    setTheme(theme) { materials.forEach((m, i) => m.color.set(theme.ornamentColors[i])); },
    setSettings(v) { const sizeChanged = v.size !== settings.size; settings = v; if (sizeChanged) requestLayout(v.size); refresh(); },
    dispose() { disposed = true; worker?.terminate(); if (fallbackTimer) clearTimeout(fallbackTimer); parts.forEach(part => part.mesh.dispose()); geometries.forEach(g => g.dispose()); [...materials, silver, white].forEach(m => m.dispose()); },
  };
}
