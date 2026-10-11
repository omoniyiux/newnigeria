import { cellAt, GRID, GROUND_Y, HALF } from './grid';
import { createNoise2D } from './noise';

/** World extent beyond the playable district, used for vistas. */
export const WORLD = 1500;
export const TER_RES = 4; // world units per raster sample
export const TER_N = WORLD / TER_RES + 1;

export interface TerrainData {
  heights: Float32Array; // TER_N * TER_N
  sdf: Float32Array; // signed distance to shore, + land / - water
  sample: (x: number, z: number) => number;
  sdfAt: (x: number, z: number) => number;
  isLand: (x: number, z: number) => boolean;
  hillAt: (x: number, z: number) => number;
}

export const ISLAND = { cx: 470, cz: 30, rx: 150, rz: 210 };
export const BRIDGE_ROW_Z = 24 * 7 - HALF + 3.5;

function analyticLand(x: number, z: number, n: (x: number, y: number) => number): boolean {
  const nx = n(x * 0.006, z * 0.006);
  // Mainland: south coast and east coast with wobble.
  const coastZ = 150 + 22 * n(x * 0.004 + 3, 1.7) + 8 * nx;
  const eastCoast = 152 + 26 * n(z * 0.005, 9.1) + 6 * nx;
  const northShelf = -96 + 30 * n(x * 0.005, 4.2);
  let mainland = z < coastZ && !(x > eastCoast && z > northShelf);
  if (x > 150 && z < northShelf) mainland = true;
  // Barrier strip with Atlantic beach.
  const barrierA = 370 + 18 * n(x * 0.003, 6.6);
  const barrierB = 440 + 14 * n(x * 0.004, 2.2);
  const barrier = z > barrierA && z < barrierB;
  // Island skyline across the lagoon.
  const dx = (x - ISLAND.cx) / ISLAND.rx;
  const dz = (z - ISLAND.cz) / ISLAND.rz;
  const island = dx * dx + dz * dz < 1 + 0.18 * n(x * 0.01, z * 0.01);
  // Islets in the lagoon.
  const islets: [number, number, number][] = [
    [-70, 270, 34], [230, 260, 26], [610, 330, 40], [-330, 300, 50], [120, 330, 18],
  ];
  let islet = false;
  for (const [cx, cz, r] of islets) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r * (1 + 0.25 * n(x * 0.03, z * 0.03))) islet = true;
  }
  return mainland || barrier || island || islet;
}

export function buildTerrain(grid: string, seed = 7): TerrainData {
  const { noise, fbm } = createNoise2D(seed);
  const N = TER_N;
  const land = new Uint8Array(N * N);
  const toWorld = (k: number) => k * TER_RES - WORLD / 2;

  for (let zk = 0; zk < N; zk++) {
    for (let xk = 0; xk < N; xk++) {
      const x = toWorld(xk);
      const z = toWorld(zk);
      let isLand: boolean;
      if (x > -HALF && x < HALF && z > -HALF && z < HALF) {
        const i = Math.floor((x + HALF) / 7);
        const j = Math.floor((z + HALF) / 7);
        isLand = cellAt(grid, Math.min(GRID - 1, i), Math.min(GRID - 1, j)) !== 'water';
      } else {
        isLand = analyticLand(x, z, noise);
      }
      land[zk * N + xk] = isLand ? 1 : 0;
    }
  }

  // Chamfer distance transform for both phases, giving a signed distance in world units.
  const distTo = (target: number) => {
    const INF = 1e9;
    const d = new Float32Array(N * N);
    for (let k = 0; k < N * N; k++) d[k] = land[k] === target ? 0 : INF;
    const a = 1, b = Math.SQRT2;
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const k = z * N + x;
        let v = d[k];
        if (x > 0) v = Math.min(v, d[k - 1] + a);
        if (z > 0) v = Math.min(v, d[k - N] + a);
        if (x > 0 && z > 0) v = Math.min(v, d[k - N - 1] + b);
        if (x < N - 1 && z > 0) v = Math.min(v, d[k - N + 1] + b);
        d[k] = v;
      }
    for (let z = N - 1; z >= 0; z--)
      for (let x = N - 1; x >= 0; x--) {
        const k = z * N + x;
        let v = d[k];
        if (x < N - 1) v = Math.min(v, d[k + 1] + a);
        if (z < N - 1) v = Math.min(v, d[k + N] + a);
        if (x < N - 1 && z < N - 1) v = Math.min(v, d[k + N + 1] + b);
        if (x > 0 && z < N - 1) v = Math.min(v, d[k + N - 1] + b);
        d[k] = v;
      }
    return d;
  };
  const toWater = distTo(0);
  const toLand = distTo(1);
  const sdf = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) sdf[k] = (land[k] ? toWater[k] : -toLand[k]) * TER_RES;

  const hill = (x: number, z: number) => {
    const dCity = Math.max(Math.abs(x) - HALF, Math.abs(z) - HALF, 0);
    const ramp = smooth(30, 260, dCity);
    const ridge = 1 - Math.abs(noise(x * 0.004 + 11, z * 0.004 - 3));
    const base = (fbm(x * 0.0045, z * 0.0045, 5) * 0.5 + 0.5) * 26 + ridge * ridge * 22;
    // Escarpments: abrupt steps give rocky outcrops and cliffs.
    const step = noise(x * 0.006 - 9, z * 0.006 + 4) * 0.5 + 0.5;
    const cliff = smooth(0.56, 0.6, step) * 11 + smooth(0.72, 0.75, step) * 8;
    return (base + cliff) * ramp;
  };

  const heights = new Float32Array(N * N);
  for (let zk = 0; zk < N; zk++) {
    for (let xk = 0; xk < N; xk++) {
      const k = zk * N + xk;
      const x = toWorld(xk);
      const z = toWorld(zk);
      const s = sdf[k];
      const inCity = x > -HALF - 4 && x < HALF + 4 && z > -HALF - 4 && z < HALF + 4;
      let h: number;
      if (s > 0) {
        if (inCity) h = GROUND_Y;
        else {
          const beach = smooth(0, 18, s);
          const isBarrier = z > 330;
          const hl = isBarrier ? 0 : hill(x, z) * smooth(12, 70, s);
          h = 0.15 + beach * 0.5 + hl + noise(x * 0.05, z * 0.05) * 0.15 * beach;
          // Blend to the flat city edge.
          const dCity = Math.max(Math.abs(x) - HALF, Math.abs(z) - HALF);
          if (dCity < 24) h = lerp(GROUND_Y, h, smooth(0, 24, dCity));
        }
      } else {
        const ocean = z > 430 ? smooth(430, 520, z) : 0;
        h = -1.0 + s * 0.17 - ocean * 10;
        h = Math.max(h, -15);
      }
      heights[k] = h;
    }
  }

  const bilinear = (arr: Float32Array, x: number, z: number) => {
    const fx = (x + WORLD / 2) / TER_RES;
    const fz = (z + WORLD / 2) / TER_RES;
    const x0 = Math.max(0, Math.min(N - 2, Math.floor(fx)));
    const z0 = Math.max(0, Math.min(N - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - x0));
    const tz = Math.min(1, Math.max(0, fz - z0));
    const a = arr[z0 * N + x0];
    const b = arr[z0 * N + x0 + 1];
    const c = arr[(z0 + 1) * N + x0];
    const d = arr[(z0 + 1) * N + x0 + 1];
    return lerp(lerp(a, b, tx), lerp(c, d, tx), tz);
  };

  return {
    heights,
    sdf,
    sample: (x, z) => bilinear(heights, x, z),
    sdfAt: (x, z) => bilinear(sdf, x, z),
    isLand: (x, z) => bilinear(sdf, x, z) > 0,
    hillAt: hill,
  };
}

export function smooth(a: number, b: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
