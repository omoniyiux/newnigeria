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

/** Real Lagos geography, compressed: islands south-east of the mainland district. */
export const LAGOS_ISLAND = { cx: 232, cz: 238, rx: 80, rz: 58 };
export const IKOYI = { cx: 382, cz: 210, rx: 62, rz: 54 };
export const VI = { cx: 330, cz: 352, rx: 125, rz: 46 };
export const LEKKI = { x0: 430, x1: 760, north: 296, south: 404 };
export const EKO_ATLANTIC = { x0: 200, x1: 300, z0: 392, z1: 438 };
/** Centre of the island skyline (Ikoyi/VI/Lagos Island), used by scenery. */
export const ISLAND = { cx: 320, cz: 270, rx: 150, rz: 120 };
export const BRIDGE_ROW_Z = 24 * 7 - HALF + 3.5;
/** Murtala Muhammed International Airport (Ikeja), flattened land north-west of the district. */
export const AIRPORT = { x0: -470, x1: -170, z0: -640, z1: -500 };

const inEllipse = (x: number, z: number, e: { cx: number; cz: number; rx: number; rz: number }, wobble: number) =>
  ((x - e.cx) / e.rx) ** 2 + ((z - e.cz) / e.rz) ** 2 < 1 + wobble;

export function onIslands(x: number, z: number): boolean {
  return inEllipse(x, z, LAGOS_ISLAND, 0) || inEllipse(x, z, IKOYI, 0) || inEllipse(x, z, VI, 0) || (x > LEKKI.x0 && x < LEKKI.x1 && z > LEKKI.north && z < LEKKI.south);
}

function analyticLand(x: number, z: number, n: (x: number, y: number) => number): boolean {
  const w = n(x * 0.01, z * 0.01);
  // Mainland: west and north of the district. The lagoon runs along its east side;
  // the far north-east shore is the Ikorodu side of the lagoon.
  const eastCoast = 156 + 14 * n(z * 0.006, 9.1);
  const southCoast = 150 + 16 * n(x * 0.005 + 3, 1.7);
  const ikoroduShore = -390 + 30 * n(x * 0.004, 4.2);
  let mainland = x < eastCoast && z < southCoast;
  if (z < ikoroduShore) mainland = true;
  // Western coastal strip beyond the harbour (towards Badagry), facing the Atlantic.
  const strip = x < 150 && z > 395 + 10 * n(x * 0.004, 6.6) && z < 455 + 12 * n(x * 0.004, 2.2);
  // Islands.
  const lagosIsland = inEllipse(x, z, LAGOS_ISLAND, 0.12 * w);
  const ikoyi = inEllipse(x, z, IKOYI, 0.12 * w) && !(x > 306 && x < 318);
  const vi = inEllipse(x, z, VI, 0.08 * w);
  const lekki = x > LEKKI.x0 && x < LEKKI.x1 && z > LEKKI.north + 12 * n(x * 0.01, 3.3) && z < LEKKI.south + 6 * n(x * 0.02, 1.1);
  const ekoAtlantic = x > EKO_ATLANTIC.x0 && x < EKO_ATLANTIC.x1 && z > EKO_ATLANTIC.z0 && z < EKO_ATLANTIC.z1;
  // Five Cowrie Creek between Ikoyi/Lagos Island and Victoria Island.
  const creek = z > 286 && z < 300 && x > 180 && x < 450;
  // Small islands out in the Atlantic for the vista.
  const islets: [number, number, number][] = [
    [-420, 560, 70], [-120, 600, 45], [520, 600, 70], [700, 520, 40], [-620, 640, 55], [60, 290, 22], [560, 120, 30], [640, -60, 40],
  ];
  let islet = false;
  for (const [cx, cz, r] of islets) if (Math.hypot(x - cx, z - cz) < r * (1 + 0.25 * n(x * 0.03, z * 0.03))) islet = true;
  return (mainland || strip || lagosIsland || ikoyi || (vi && !creek) || lekki || ekoAtlantic || islet) && !(creek && !lekki && !ekoAtlantic);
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
    const ramp = smooth(24, 170, dCity);
    const ridge = 1 - Math.abs(noise(x * 0.004 + 11, z * 0.004 - 3));
    const base = (fbm(x * 0.0045, z * 0.0045, 5) * 0.5 + 0.5) * 34 + ridge * ridge * 30;
    // Escarpments: abrupt steps give rocky outcrops and cliffs.
    const step = noise(x * 0.006 - 9, z * 0.006 + 4) * 0.5 + 0.5;
    const cliff = smooth(0.52, 0.56, step) * 14 + smooth(0.68, 0.71, step) * 12;
    const ax = Math.max(AIRPORT.x0 - x, x - AIRPORT.x1, 0), az = Math.max(AIRPORT.z0 - z, z - AIRPORT.z1, 0);
    const airportFlat = smooth(0, 60, Math.hypot(ax, az));
    return (base + cliff) * ramp * airportFlat;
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
          const beach = smooth(0, 26, s);
          const isBarrier = (z > 330 && z < 470) || onIslands(x, z) || (x > 150 && z > -380 && z < 420);
          const islandHill = z >= 470 ? (noise(x * 0.02, z * 0.02) * 0.5 + 0.7) * smooth(6, 40, s) * 26 : 0;
          const hl = isBarrier ? 0 : z >= 470 ? islandHill : hill(x, z) * smooth(12, 70, s);
          h = 0.15 + beach * 0.5 + hl + noise(x * 0.05, z * 0.05) * 0.15 * beach;
          const dCity = Math.max(Math.abs(x) - HALF, Math.abs(z) - HALF);
          // Rocky sea cliffs along parts of the outer coast, rising sharply from a narrow shore.
          const cliffN = noise(x * 0.008 + 21, z * 0.008 - 7);
          const nearTheatre = Math.hypot(x + 255, z - 120) < 70;
          if (!isBarrier && !nearTheatre && dCity > 60 && cliffN > -0.02) {
            const strength = smooth(-0.02, 0.18, cliffN);
            const face = smooth(3, 11, s) * (11 + 7 * (noise(x * 0.04, z * 0.04) * 0.5 + 0.5));
            h = Math.max(h, 0.3 + face * strength + noise(x * 0.12, z * 0.12) * 0.8 * strength * smooth(3, 11, s));
          }
          // Blend to the flat city edge.
          if (dCity < 24) h = lerp(GROUND_Y, h, smooth(0, 24, dCity));
        }
      } else {
        const ocean = z > 430 ? smooth(430, 520, z) : 0;
        h = -1.0 + s * 0.17 - ocean * 10 * Math.min(1, -s / 45);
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
