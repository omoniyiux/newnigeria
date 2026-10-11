import * as THREE from 'three';
import { IKOYI, LAGOS_ISLAND, LEKKI, VI, type TerrainData } from '../game/world/terrain';
import { externalRoutes } from './Scenery';
import { railPath } from './Transit';

/**
 * Island road network continuing from the bridges, so bridges land on streets rather than
 * inside buildings. Loosely follows Marina/Broad Street, Awolowo Road, Ozumba Mbadiwe and the
 * Lekki–Epe Expressway.
 */
export function islandRoads(terrain: TerrainData): THREE.Vector3[][] {
  const line = (pts: [number, number][]) => {
    const out: THREE.Vector3[] = [];
    for (let s = 0; s < pts.length - 1; s++) {
      const [x0, z0] = pts[s], [x1, z1] = pts[s + 1];
      const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 10));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        const g = terrain.sample(x, z);
        out.push(new THREE.Vector3(x, g > 0.2 ? g + 0.25 : 2.6, z));
      }
    }
    const [lx, lz] = pts[pts.length - 1];
    out.push(new THREE.Vector3(lx, Math.max(terrain.sample(lx, lz) + 0.25, 0.6), lz));
    return out;
  };
  const LI = LAGOS_ISLAND;
  return [
    // Third Mainland landing → Marina, along the island's south shore → Ikoyi (Awolowo Road).
    line([[252, 234], [LI.cx + 10, LI.cz + 10], [LI.cx + 60, LI.cz + 18], [IKOYI.cx - 40, IKOYI.cz + 30], [IKOYI.cx + 50, IKOYI.cz + 22]]),
    // Eko Bridge landing → Marina.
    line([[190, 258], [LI.cx - 10, LI.cz + 34], [LI.cx + 10, LI.cz + 10]]),
    // Falomo-style link from Ikoyi across Five Cowrie Creek to Victoria Island, then Ozumba Mbadiwe east.
    line([[IKOYI.cx - 20, IKOYI.cz + 30], [IKOYI.cx - 20, VI.cz - 40], [VI.cx - 100, VI.cz - 40], [VI.cx + 110, VI.cz - 40]]),
    // Lekki–Epe Expressway east along the peninsula.
    line([[VI.cx + 110, VI.cz - 40], [LEKKI.x0 + 20, LEKKI.north + 26], [LEKKI.x1 - 20, LEKKI.north + 30]]),
  ];
}

let cache: { terrain: TerrainData; grid: Map<string, [number, number, number, number][]> } | null = null;
const BUCKET = 20;

/** Spatial index over every route, bridge, rail and island road segment. */
function index(terrain: TerrainData) {
  if (cache?.terrain === terrain) return cache.grid;
  const lines: THREE.Vector3[][] = [
    ...externalRoutes(terrain).map((r) => r.points),
    railPath(terrain),
    // Clear ground around the island rail terminus.
    (() => {
      const r = railPath(terrain);
      const e = r[r.length - 1], p = r[r.length - 2];
      const d = e.clone().sub(p).setY(0).normalize();
      return [e, e.clone().addScaledVector(d, 26)];
    })(),
    ...islandRoads(terrain),
    [new THREE.Vector3(IKOYI.cx + 56, 0, IKOYI.cz + 18), new THREE.Vector3(LEKKI.x0 + 40, 0, LEKKI.north + 14)],
  ];
  const grid = new Map<string, [number, number, number, number][]>();
  for (const pts of lines) {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      const seg: [number, number, number, number] = [a.x, a.z, b.x, b.z];
      const x0 = Math.floor((Math.min(a.x, b.x) - 30) / BUCKET), x1 = Math.floor((Math.max(a.x, b.x) + 30) / BUCKET);
      const z0 = Math.floor((Math.min(a.z, b.z) - 30) / BUCKET), z1 = Math.floor((Math.max(a.z, b.z) + 30) / BUCKET);
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const key = `${x},${z}`;
          let l = grid.get(key);
          if (!l) grid.set(key, (l = []));
          l.push(seg);
        }
    }
  }
  cache = { terrain, grid };
  return grid;
}

/** Distance from a point to the nearest transport corridor (capped at 30). */
export function corridorDistance(terrain: TerrainData, x: number, z: number): number {
  const segs = index(terrain).get(`${Math.floor(x / BUCKET)},${Math.floor(z / BUCKET)}`);
  if (!segs) return 30;
  let best = 30;
  for (const [ax, az, bx, bz] of segs) {
    const abx = bx - ax, abz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz || 1)));
    const d = Math.hypot(x - (ax + abx * t), z - (az + abz * t));
    if (d < best) best = d;
  }
  return best;
}
