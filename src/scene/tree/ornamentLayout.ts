import { TREE_BASE_RADIUS, TREE_BASE_Y, TREE_HEIGHT } from "./constants";

/** Conservative enclosing sphere includes the thread and the full range of sway. */
export interface OrnamentPlacement {
  x: number;
  y: number;
  z: number;
  angle: number;
  type: number;
  color: number;
  phase: number;
  radius: number;
}

export function createOrnamentLayout(count: number, size: number): OrnamentPlacement[] {
  let seed = 4421;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const placements: OrnamentPlacement[] = [];
  const radius = 0.315 * size;
  // Rejection sampling keeps a collision-free subset even at the largest size.
  for (let attempt = 0; attempt < 12000 && placements.length < count; attempt++) {
    const h = 0.055 + (1 - Math.sqrt(1 - random())) * 0.83;
    const top = h + radius / TREE_HEIGHT;
    const outerRadius = TREE_BASE_RADIUS * Math.pow(Math.max(0, 1 - top), 0.84);
    const radial = outerRadius - radius - 0.015;
    if (radial <= radius || TREE_BASE_Y + h * TREE_HEIGHT - radius < 0.02) continue;
    const angle = random() * Math.PI * 2;
    const x = Math.cos(angle) * radial;
    const y = TREE_BASE_Y + h * TREE_HEIGHT;
    const z = Math.sin(angle) * radial;
    if (placements.some(p => {
      const dx = x - p.x, dy = y - p.y, dz = z - p.z;
      const clearance = radius + p.radius + 0.025;
      return dx * dx + dy * dy + dz * dz < clearance * clearance;
    })) continue;
    const i = placements.length;
    placements.push({ x, y, z, angle, type: i % 7, color: Math.floor(i / 7) % 4, phase: random() * Math.PI * 2, radius });
  }
  return placements;
}
