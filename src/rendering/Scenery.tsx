import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GROUND_Y, HALF, cellCenter } from '../game/world/grid';
import { EKO_ATLANTIC, IKOYI, LAGOS_ISLAND, LEKKI, VI, type TerrainData } from '../game/world/terrain';
import { Rng } from '../game/simulation/rng';
import { Geo, PART, h01 } from './geo';
import { corridorDistance, islandRoads } from './corridors';

/** External road polylines that vehicles can drive along (world xz, y). */
export interface ExternalRoute {
  id: string;
  points: THREE.Vector3[];
  /** Grid cell the route connects to. */
  cell: [number, number];
}

const BRIDGE_SPLIT = 30;

/**
 * Resample a road polyline every 3 units and lift it clear of the ground across its full width,
 * so hills never poke through. Points over water keep their bridge height.
 */
function drape(terrain: TerrainData, pts: THREE.Vector3[], keepFirst = 0): THREE.Vector3[] {
  const out: THREE.Vector3[] = pts.slice(0, keepFirst);
  for (let k = Math.max(0, keepFirst - 1); k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / 3));
    const nx = -(b.z - a.z) / (len || 1), nz = (b.x - a.x) / (len || 1);
    for (let s = k < keepFirst ? 1 : 0; s < n; s++) {
      const t = s / n;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const ground = Math.max(...[-4.5, -2, 0, 2, 4.5].map((o) => terrain.sample(x + nx * o, z + nz * o)));
      const overWater = terrain.sample(x, z) < 0.15;
      out.push(new THREE.Vector3(x, overWater ? a.y + (b.y - a.y) * t : ground + 0.35, z));
    }
  }
  out.push(pts[pts.length - 1].clone());
  // Smooth vertical kinks so the road flows over the hills.
  for (let pass = 0; pass < 2; pass++)
    for (let k = 1; k < out.length - 1; k++) {
      const g = terrain.sample(out[k].x, out[k].z);
      if (g < 0.15) continue;
      out[k].y = Math.max(out[k].y, (out[k - 1].y + out[k + 1].y) / 2);
    }
  return out;
}

export function externalRoutes(terrain: TerrainData): ExternalRoute[] {
  const [bx, bz] = cellCenter(45, 24);
  // Third Mainland Bridge: a ramp off Yaba joins the bridge, which runs south along the
  // lagoon just off Makoko and lands on Lagos Island.
  const bridge: THREE.Vector3[] = [];
  const ctrl: [number, number][] = [[bx + 3.5, bz], [175, bz], [198, 20], [206, 80], [210, 140], [216, 186]];
  for (let s = 0; s < ctrl.length - 1; s++) {
    const [x0, z0] = ctrl[s], [x1, z1] = ctrl[s + 1];
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      bridge.push(new THREE.Vector3(x0 + (x1 - x0) * t, GROUND_Y + 2.2, z0 + (z1 - z0) * t));
    }
  }
  bridge[0].y = GROUND_Y + 0.6;
  bridge[1].y = GROUND_Y + 1.4;
  const BRIDGE_LEN = bridge.length;
  for (let k = 0; k <= 6; k++) {
    const x = 216 + k * 6, z = 186 + k * 8;
    bridge.push(new THREE.Vector3(x, Math.max(terrain.sample(x, z), 0.4) + 0.2, z));
  }
  const [ex, ez] = cellCenter(16, 0);
  const express: THREE.Vector3[] = [];
  for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    const z = ez - 3.5 - t * 520;
    const x = ex - Math.pow(t, 1.6) * 90 + Math.sin(t * 5) * 14;
    express.push(new THREE.Vector3(x, terrain.sample(x, z) + 0.25, z));
  }
  const [wx, wz] = cellCenter(0, 24);
  const west: THREE.Vector3[] = [];
  for (let k = 0; k <= 30; k++) {
    const t = k / 30;
    const x = wx - 3.5 - t * 480;
    const z = wz - Math.sin(t * 3) * 30 - t * 60;
    west.push(new THREE.Vector3(x, terrain.sample(x, z) + 0.25, z));
  }
  void BRIDGE_LEN;
  // Third Mainland Bridge, northbound: from the Yaba ramp junction up the lagoon to Oworonshoki.
  const north: THREE.Vector3[] = [];
  const nctrl: [number, number][] = [[bx + 3.5, bz], [175, bz], [196, -10], [200, -120], [192, -240], [168, -330], [150, -372], [120, -400]];
  for (let s = 0; s < nctrl.length - 1; s++) {
    const [x0, z0] = nctrl[s], [x1, z1] = nctrl[s + 1];
    for (let k = 0; k < 5; k++) {
      const t = k / 5;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const ground = terrain.sample(x, z);
      north.push(new THREE.Vector3(x, ground > 0.2 ? ground + 0.25 : GROUND_Y + 2.2, z));
    }
  }
  north[0].y = GROUND_Y + 0.6;
  // Eko Bridge: from the Apapa/Ijora side across to the south-west of Lagos Island.
  const [kx, kz] = cellCenter(16, 43);
  const eko: THREE.Vector3[] = [];
  const ectrl: [number, number][] = [[kx, kz + 3.5], [kx, 160], [20, 205], [100, 248], [158, 262], [190, 258]];
  for (let s = 0; s < ectrl.length - 1; s++) {
    const [x0, z0] = ectrl[s], [x1, z1] = ectrl[s + 1];
    for (let k = 0; k < 5; k++) {
      const t = k / 5;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const ground = terrain.sample(x, z);
      eko.push(new THREE.Vector3(x, ground > 0.2 ? ground + 0.25 : GROUND_Y + 2.2, z));
    }
  }
  eko[0].y = GROUND_Y + 0.4;
  return [
    { id: 'bridge', points: bridge, cell: [45, 24] },
    { id: 'tmb_north', points: drape(terrain, north, 2), cell: [45, 24] },
    { id: 'eko', points: drape(terrain, eko, 2), cell: [16, 43] },
    { id: 'express', points: drape(terrain, express, 1), cell: [16, 0] },
    { id: 'west', points: drape(terrain, west, 1), cell: [0, 24] },
  ];
}

function roadRibbon(g: Geo, pts: THREE.Vector3[], width: number, bridge: boolean) {
  let cumLen = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    cumLen += Math.hypot(dx, dz);
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width / 2, nz = (dx / l) * width / 2;
    g.quad([a.x - nx, a.y, a.z - nz], [a.x + nx, a.y, a.z + nz], [b.x + nx, b.y, b.z + nz], [b.x - nx, b.y, b.z - nz], 0x34373b, PART.fixed);
    // centre line
    const cn = 0.08 / (width / 2);
    g.quad([a.x - nx * cn, a.y + 0.02, a.z - nz * cn], [a.x + nx * cn, a.y + 0.02, a.z + nz * cn], [b.x + nx * cn, b.y + 0.02, b.z + nz * cn], [b.x - nx * cn, b.y + 0.02, b.z - nz * cn], 0xf2c230, PART.fixed);
    if (bridge) {
      for (const side of [-1, 1]) {
        const ox = nx * side, oz = nz * side;
        const ix = nx * side * 0.92, iz = nz * side * 0.92;
        g.quad([a.x + ix, a.y, a.z + iz], [b.x + ix, b.y, b.z + iz], [b.x + ix, b.y + 1.0, b.z + iz], [a.x + ix, a.y + 1.0, a.z + iz], 0xd9d4ca, PART.fixed);
        g.quad([b.x + ox, b.y, b.z + oz], [a.x + ox, a.y, a.z + oz], [a.x + ox, a.y + 1.0, a.z + oz], [b.x + ox, b.y + 1.0, b.z + oz], 0xd9d4ca, PART.fixed);
        g.quad([a.x + ix, a.y + 1, a.z + iz], [b.x + ix, b.y + 1, b.z + iz], [b.x + ox, b.y + 1, b.z + oz], [a.x + ox, a.y + 1, a.z + oz], 0xe8e4dc, PART.fixed);
      }
      // deck underside and piers
      g.quad([a.x - nx, a.y - 0.9, a.z - nz], [b.x - nx, b.y - 0.9, b.z - nz], [b.x + nx, b.y - 0.9, b.z + nz], [a.x + nx, a.y - 0.9, a.z + nz], 0x8d877d, PART.fixed);
      for (const side of [-1, 1]) {
        g.quad([b.x + nx * side, b.y - 0.9, b.z + nz * side], [a.x + nx * side, a.y - 0.9, a.z + nz * side], [a.x + nx * side, a.y, a.z + nz * side], [b.x + nx * side, b.y, b.z + nz * side], 0xa29c90, PART.fixed);
      }
      if (a.y > 1.5 && Math.floor(cumLen / 26) !== Math.floor((cumLen - Math.hypot(dx, dz)) / 26)) {
        g.cbox(a.x, -3, a.z, 1.6, a.y - 0.9 + 3, 3.4, 0xb0aaa0, PART.fixed);
        // street lamps
        g.cbox(a.x, a.y + 1, a.z + nz * 0.95, 0.12, 3.8, 0.12, 0x9aa0a6, PART.fixed);
        g.cbox(a.x + 0.4, a.y + 4.7, a.z + nz * 0.8, 1.0, 0.15, 0.3, 0x9aa0a6, PART.fixed);
      }
    } else {
      for (const side of [-1, 1]) {
        const ox = nx * side * 1.25, oz = nz * side * 1.25;
        const ix = nx * side, iz = nz * side;
        if (side > 0) g.quad([a.x + ix, a.y - 0.02, a.z + iz], [a.x + ox, a.y - 0.25, a.z + oz], [b.x + ox, b.y - 0.25, b.z + oz], [b.x + ix, b.y - 0.02, b.z + iz], 0x9a8e74, PART.fixed);
        else g.quad([a.x + ox, a.y - 0.25, a.z + oz], [a.x + ix, a.y - 0.02, a.z + iz], [b.x + ix, b.y - 0.02, b.z + iz], [b.x + ox, b.y - 0.25, b.z + oz], 0x9a8e74, PART.fixed);
      }
    }
  }
}

interface Zone {
  inside: (x: number, z: number) => boolean;
  x0: number; x1: number; z0: number; z1: number;
  count: number;
  minH: number; maxH: number;
  tallShare: number;
  glassShare: number;
}

function skyline(g: Geo, terrain: TerrainData) {
  const rng = new Rng(77);
  const glass = [0x3d6f8f, 0x2f5463, 0x6a8fa8, 0x4f7a6a, 0x8aa6b8, 0x5a7f96];
  const walls = [0xf2efe8, 0xd9d4ca, 0xe8dcc4, 0xc9d4da, 0xe6c9a0, 0xd8b8a0];
  const roofs = [0x8a4b2c, 0xb03224, 0x9aa1a6, 0x2f5fa8];
  const ell = (e: { cx: number; cz: number; rx: number; rz: number }, k = 0.85) => (x: number, z: number) => ((x - e.cx) / e.rx) ** 2 + ((z - e.cz) / e.rz) ** 2 < k;
  const zones: Zone[] = [
    // Victoria Island: banks, hotels and glass towers.
    { inside: ell(VI), x0: VI.cx - VI.rx, x1: VI.cx + VI.rx, z0: VI.cz - VI.rz, z1: VI.cz + VI.rz, count: 90, minH: 14, maxH: 64, tallShare: 0.65, glassShare: 0.7 },
    // Ikoyi: leafy streets with residential towers.
    { inside: ell(IKOYI), x0: IKOYI.cx - IKOYI.rx, x1: IKOYI.cx + IKOYI.rx, z0: IKOYI.cz - IKOYI.rz, z1: IKOYI.cz + IKOYI.rz, count: 55, minH: 6, maxH: 46, tallShare: 0.4, glassShare: 0.5 },
    // Lagos Island: dense old town, markets, Marina towers on the south edge.
    { inside: ell(LAGOS_ISLAND), x0: LAGOS_ISLAND.cx - LAGOS_ISLAND.rx, x1: LAGOS_ISLAND.cx + LAGOS_ISLAND.rx, z0: LAGOS_ISLAND.cz - LAGOS_ISLAND.rz, z1: LAGOS_ISLAND.cz + LAGOS_ISLAND.rz, count: 120, minH: 5, maxH: 40, tallShare: 0.18, glassShare: 0.3 },
    // Eko Atlantic: new towers on reclaimed land.
    { inside: (x, z) => x > EKO_ATLANTIC.x0 + 6 && x < EKO_ATLANTIC.x1 - 6 && z > EKO_ATLANTIC.z0 + 6 && z < EKO_ATLANTIC.z1 - 6, x0: EKO_ATLANTIC.x0, x1: EKO_ATLANTIC.x1, z0: EKO_ATLANTIC.z0, z1: EKO_ATLANTIC.z1, count: 26, minH: 30, maxH: 80, tallShare: 1, glassShare: 0.9 },
    // Lekki: estates, a few towers.
    { inside: (x, z) => x > LEKKI.x0 + 10 && x < LEKKI.x1 - 20 && z > LEKKI.north + 14 && z < LEKKI.south - 14, x0: LEKKI.x0, x1: LEKKI.x1, z0: LEKKI.north, z1: LEKKI.south, count: 170, minH: 4, maxH: 34, tallShare: 0.08, glassShare: 0.4 },
  ];
  for (const zn of zones) {
    let placed = 0;
    for (let tries = 0; tries < zn.count * 6 && placed < zn.count; tries++) {
      const x = rng.range(zn.x0, zn.x1);
      const z = rng.range(zn.z0, zn.z1);
      if (!zn.inside(x, z) || terrain.sdfAt(x, z) < 5) continue;
      const tall = rng.chance(zn.tallShare);
      const h = tall ? rng.range(Math.max(zn.minH, 18), zn.maxH) : rng.range(zn.minH * 0.6, Math.min(16, zn.maxH));
      const w = tall ? rng.range(7, 13) : rng.range(5, 10);
      const d = tall ? rng.range(7, 13) : rng.range(5, 10);
      // Keep bridges, rail and island roads clear of buildings.
      if (corridorDistance(terrain, x, z) < Math.hypot(w, d) / 2 + 5) continue;
      placed++;
      const y = terrain.sample(x, z);
      const isGlass = tall && rng.chance(zn.glassShare);
      const col = isGlass ? glass[placed % glass.length] : walls[placed % walls.length];
      g.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, col, isGlass ? PART.glass : PART.fixed);
      if (!isGlass) {
        g.windows(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, Math.max(1, Math.floor(h / 1.8)), 1.8, 1.6, 0.9, 1.0, 0x3c5260, PART.glass);
        if (!tall) g.hip(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h, 1.4, roofs[placed % roofs.length], PART.fixed, 0.3);
      } else {
        for (let f = 3; f < h; f += 3) g.box(x - w / 2 - 0.05, y + f, z - d / 2 - 0.05, x + w / 2 + 0.05, y + f + 0.25, z + d / 2 + 0.05, 0xe8e8e8, PART.fixed);
      }
      if (tall && rng.chance(0.4)) g.box(x - w / 4, y + h, z - d / 4, x + w / 4, y + h + rng.range(2, 6), z + d / 4, 0xe8e8e8, PART.fixed);
    }
  }
  // A landmark tower on Victoria Island with an original crown silhouette.
  const lx = VI.cx - 40, lz = VI.cz + 4;
  const ly = terrain.sample(lx, lz);
  g.cyl(lx, ly, lz, 6, 70, 16, 0x3d6f8f, PART.glass, 5.4);
  for (let f = 4; f < 70; f += 4) g.cyl(lx, ly + f, lz, 6.05, 0.4, 16, 0xf2f0ea, PART.fixed, 6.05);
  g.cyl(lx, ly + 70, lz, 5.4, 4, 16, 0xf2f0ea, PART.fixed, 3.5);
  g.cone(lx, ly + 74, lz, 3.5, 10, 16, 0x1f8a55, PART.fixed);
}

function shipGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  g.box(-3.2, -1.2, -14, 3.2, 2.2, 12, 0x2a3f5a);
  g.box(-3.25, -1.2, -14, 3.25, -0.2, 12, 0xa8362a);
  g.tri([-3.2, 2.2, 12], [3.2, 2.2, 12], [0, 2.2, 17], 0x2a3f5a, PART.fixed);
  g.tri([3.2, -1.2, 12], [-3.2, -1.2, 12], [0, 2.2, 17], 0x2a3f5a, PART.fixed);
  g.box(-2.9, 2.2, -13, 2.9, 2.3, 12, 0x6d6a64);
  const cols = [0xb8352a, 0x2a5fa8, 0x2f8a55, 0xe07a2a, 0xe9e5dc];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) for (let s = 0; s < 2 + ((r + c) % 2); s++) g.box(-2.6 + c * 2.7, 2.3 + s * 1.25, -8 + r * 3.1, -0.1 + c * 2.7, 3.5 + s * 1.25, -5.1 + r * 3.1, cols[(r * 3 + c + s) % 5]);
  g.box(-2.6, 2.3, -13.5, 2.6, 8, -10, 0xf2f0ea);
  g.windows(-2.6, -13.5, 2.6, -10, 6, 1, 1.5, 1.0, 0.7, 0.6, 0x2a3f5a, PART.glass, [0]);
  g.cbox(1.4, 8, -12, 0.9, 2.5, 0.9, 0xc8372d);
  return g.toGeometry();
}

function canoeGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  g.box(-0.45, -0.1, -2.4, 0.45, 0.35, 2.4, 0x6b4426);
  g.tri([-0.45, 0.35, 2.4], [0.45, 0.35, 2.4], [0, 0.4, 3.3], 0x6b4426, PART.fixed);
  g.tri([0.45, 0.35, -2.4], [-0.45, 0.35, -2.4], [0, 0.4, -3.3], 0x6b4426, PART.fixed);
  g.cbox(0, 0.35, 0.6, 0.35, 0.75, 0.35, 0x2a66b3);
  g.cbox(0, 1.1, 0.6, 0.25, 0.25, 0.25, 0x5a3a22);
  g.cbox(0.3, 0.6, 0.4, 0.06, 0.06, 2.2, 0x8a6a45);
  return g.toGeometry();
}

export function Scenery({ terrain }: { terrain: TerrainData }) {
  const geometry = useMemo(() => {
    const g = new Geo();
    const routes = externalRoutes(terrain);
    roadRibbon(g, routes[0].points.slice(0, 31), 7.2, true);
    roadRibbon(g, routes[0].points.slice(30), 7.2, false);
    void BRIDGE_SPLIT;
    roadRibbon(g, routes[3].points, 7.2, false);
    roadRibbon(g, routes[4].points, 7.0, false);
    // Bridges render as raised decks where they cross water; island streets continue from them.
    for (const pts of [routes[1].points, routes[2].points, ...islandRoads(terrain)]) {
      // Split into continuous runs of bridge deck (over water) and road (on land).
      let run: THREE.Vector3[] = [pts[0]];
      let runWater = terrain.sample(pts[0].x, pts[0].z) < 0.1;
      for (let k = 1; k < pts.length; k++) {
        const mid = terrain.sample((pts[k - 1].x + pts[k].x) / 2, (pts[k - 1].z + pts[k].z) / 2) < 0.1;
        if (mid !== runWater && run.length > 1) {
          roadRibbon(g, run, 7.2, runWater);
          run = [pts[k - 1]];
        }
        runWater = mid;
        run.push(pts[k]);
      }
      if (run.length > 1) roadRibbon(g, run, 7.2, runWater);
    }
    skyline(g, terrain);
    // Lighthouse on the barrier beach
    const lx = 260, lz = 395;
    const ly = terrain.sample(lx, lz);
    g.cyl(lx, ly, lz, 1.6, 14, 10, 0xf2f0ea, PART.fixed, 1.2);
    for (let k = 0; k < 3; k++) g.cyl(lx, ly + 2 + k * 4, lz, 1.62 - k * 0.12, 1.4, 10, 0xc8372d, PART.fixed, 1.5 - k * 0.12);
    g.cyl(lx, ly + 14, lz, 1.3, 1.6, 10, 0x9fc6d8, PART.glass, 1.3);
    g.cone(lx, ly + 15.6, lz, 1.5, 1.5, 10, 0xc8372d);
    // Beach umbrellas on the Atlantic shore
    for (let k = 0; k < 40; k++) {
      const x = -400 + k * 22 + h01(k) * 8;
      for (let z = 405; z < 445; z += 2) {
        if (terrain.sdfAt(x, z) > 2 && terrain.sdfAt(x, z) < 9 && z > 420) {
          const y = terrain.sample(x, z);
          g.cbox(x, y, z, 0.08, 2.0, 0.08, 0xdddddd);
          g.cone(x, y + 1.6, z, 1.2, 0.5, 8, [0xc8372d, 0xf2c230, 0x1f6fb3, 0x1f8a55][k % 4]);
          break;
        }
      }
    }
    return g.toGeometry();
  }, [terrain]);

  const shipGeo = useMemo(() => shipGeometry(), []);
  const canoeGeo = useMemo(() => canoeGeometry(), []);
  const ships = useRef<THREE.Group>(null);
  const canoes = useMemo(
    () =>
      Array.from({ length: 14 }, (_, k) => ({
        cx: 120 + h01(k * 3) * 300,
        cz: 190 + h01(k * 7) * 140,
        r: 20 + h01(k * 11) * 50,
        speed: 0.02 + h01(k * 13) * 0.03,
        phase: h01(k * 17) * Math.PI * 2,
      })).filter((c) => terrain.sdfAt(c.cx, c.cz) < -6),
    [terrain],
  );
  const canoeRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    canoes.forEach((c, k) => {
      const m = canoeRefs.current[k];
      if (!m) return;
      const a = c.phase + t * c.speed;
      m.position.set(c.cx + Math.cos(a) * c.r, 0.05 + Math.sin(t * 1.5 + k) * 0.05, c.cz + Math.sin(a) * c.r);
      m.rotation.y = -a;
    });
    if (ships.current) {
      ships.current.children.forEach((s, k) => {
        s.position.y = Math.sin(t * 0.6 + k) * 0.15;
        s.rotation.z = Math.sin(t * 0.5 + k) * 0.01;
      });
    }
  });

  const [qx, qz] = cellCenter(6, 47);
  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.8} metalness={0.05} />
      </mesh>
      <group ref={ships}>
        <mesh geometry={shipGeo} position={[qx + 2, 0, qz + 6]} rotation-y={Math.PI / 2} castShadow>
          <meshStandardMaterial vertexColors roughness={0.7} />
        </mesh>
        <mesh geometry={shipGeo} position={[-260, 0, 520]} rotation-y={0.4} scale={1.6} castShadow>
          <meshStandardMaterial vertexColors roughness={0.7} />
        </mesh>
        <mesh geometry={shipGeo} position={[300, 0, 600]} rotation-y={-0.9} scale={1.8}>
          <meshStandardMaterial vertexColors roughness={0.7} />
        </mesh>
      </group>
      {canoes.map((_, k) => (
        <mesh key={k} ref={(m) => (canoeRefs.current[k] = m)} geometry={canoeGeo} castShadow>
          <meshStandardMaterial vertexColors roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[HALF + 400, -40, 0]} visible={false} />
    </group>
  );
}
