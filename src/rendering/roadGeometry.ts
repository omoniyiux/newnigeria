import * as THREE from 'three';
import type { DistrictId, GameState } from '../game/domain/types';
import { ARTERIAL_ROW, CELL, GRID, GROUND_Y, cellAt, cellCenter, districtAt, isRoad } from '../game/world/grid';
import { Geo, PART, h01 } from './geo';

const Y = GROUND_Y;
const SIDEWALK = 0.95;

function roadColor(cond: number, local: boolean, underserved: boolean): number {
  if (local && underserved && cond < 0.4) return 0xc4a47c; // compacted laterite lane
  // Sun-bleached, dusty surfaces: warm grey asphalt on main roads, sandy concrete on local streets.
  const good = new THREE.Color(local ? 0x8f8676 : 0x6a655e);
  const poor = new THREE.Color(local ? 0xa8977a : 0x837a6c);
  return good.lerp(poor, Math.max(0, Math.min(1, (0.85 - cond) / 0.6))).getHex();
}

export function roadConditionKey(state: GameState): string {
  return Object.values(state.districts)
    .map((d) => Math.round(d.roadCondition * 12))
    .join(',') + state.grid;
}

/** Build the full road network mesh for the current grid and district road conditions. */
export function buildRoadGeometry(state: GameState): THREE.BufferGeometry {
  const g = new Geo();
  const grid = state.grid;
  const road = (i: number, j: number) => isRoad(cellAt(grid, i, j));
  const h = CELL / 2;
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const kind = cellAt(grid, i, j);
      if (!isRoad(kind)) continue;
      const [cx, cz] = cellCenter(i, j);
      const district: DistrictId = districtAt(i, j);
      const cond = state.districts[district].roadCondition;
      const local = kind === 'road';
      const color = roadColor(cond, local, district === 'ebute');
      const n = road(i, j - 1) || (j === 0 && (i === 16 || i === 32));
      const s = road(i, j + 1);
      const e = road(i + 1, j) || (i === GRID - 1 && j === ARTERIAL_ROW) || (j === ARTERIAL_ROW && cellAt(grid, i + 1, j) === 'water');
      const w = road(i - 1, j) || (i === 0 && j === ARTERIAL_ROW);
      g.with(cx, Y, cz, 0, () => {
        g.box(-h, 0, -h, h, 0.04, h, color, PART.fixed);
        // sidewalks where the street meets a block
        const sw = 0xcbbd9f;
        const side = (dir: 'n' | 's' | 'e' | 'w') => {
          if (dir === 'n') g.box(-h, 0, -h, h, 0.16, -h + SIDEWALK, sw, PART.fixed);
          if (dir === 's') g.box(-h, 0, h - SIDEWALK, h, 0.16, h, sw, PART.fixed);
          if (dir === 'w') g.box(-h, 0, -h, -h + SIDEWALK, 0.16, h, sw, PART.fixed);
          if (dir === 'e') g.box(h - SIDEWALK, 0, -h, h, 0.16, h, sw, PART.fixed);
          // open drain channel inside the kerb on local streets
          if (local) {
            const d0 = SIDEWALK, d1 = SIDEWALK + 0.32;
            if (dir === 'n') g.box(-h, 0.04, -h + d0, h, 0.05, -h + d1, 0x3a3833);
            if (dir === 's') g.box(-h, 0.04, h - d1, h, 0.05, h - d0, 0x3a3833);
            if (dir === 'w') g.box(-h + d0, 0.04, -h, -h + d1, 0.05, h, 0x3a3833);
            if (dir === 'e') g.box(h - d1, 0.04, -h, h - d0, 0.05, h, 0x3a3833);
          }
        };
        if (!n) side('n');
        if (!s) side('s');
        if (!e) side('e');
        if (!w) side('w');
        const corner = (sx: number, sz: number) => g.box(sx < 0 ? -h : h - SIDEWALK, 0, sz < 0 ? -h : h - SIDEWALK, sx < 0 ? -h + SIDEWALK : h, 0.16, sz < 0 ? -h + SIDEWALK : h, sw);
        if (n && w && !road(i - 1, j - 1)) corner(-1, -1);
        if (n && e && !road(i + 1, j - 1)) corner(1, -1);
        if (s && w && !road(i - 1, j + 1)) corner(-1, 1);
        if (s && e && !road(i + 1, j + 1)) corner(1, 1);

        const links = [n, s, e, w].filter(Boolean).length;
        const horizontal = (e || w) && !n && !s;
        const vertical = (n || s) && !e && !w;
        if (kind === 'arterial') {
          if (horizontal) {
            if (j === ARTERIAL_ROW) {
              g.box(-h, 0.041, -1.25, h, 0.046, 1.25, 0x8a4434); // dedicated bus lanes
              g.box(-h, 0.047, -0.06, h, 0.05, 0.06, 0xf2c230);
            } else {
              g.box(-h, 0.041, -0.14, h, 0.046, -0.04, 0xf2c230);
              g.box(-h, 0.041, 0.04, h, 0.046, 0.14, 0xf2c230);
            }
            for (const off of [-1.3, 1.3]) {
              if (j === ARTERIAL_ROW) g.box(-h, 0.047, off - 0.05, h, 0.05, off + 0.05, 0xf0f0f0);
              else for (let k = 0; k < 2; k++) g.box(-h + 0.5 + k * 3.5, 0.041, off - 0.05, -h + 2.3 + k * 3.5, 0.046, off + 0.05, 0xe8e8e8);
            }
          } else if (vertical) {
            g.box(-0.14, 0.041, -h, -0.04, 0.046, h, 0xf2c230);
            g.box(0.04, 0.041, -h, 0.14, 0.046, h, 0xf2c230);
            for (const off of [-1.3, 1.3]) for (let k = 0; k < 2; k++) g.box(off - 0.05, 0.041, -h + 0.5 + k * 3.5, off + 0.05, 0.046, -h + 2.3 + k * 3.5, 0xe8e8e8);
          } else if (links >= 3) {
            // zebra crossings on approaches
            const zebra = (dir: 'n' | 's' | 'e' | 'w') => {
              for (let k = -2; k <= 2; k++) {
                const a = k * 0.9;
                if (dir === 'n') g.box(a - 0.3, 0.041, -h + 0.2, a + 0.3, 0.047, -h + 1.4, 0xf2f2f2);
                if (dir === 's') g.box(a - 0.3, 0.041, h - 1.4, a + 0.3, 0.047, h - 0.2, 0xf2f2f2);
                if (dir === 'e') g.box(h - 1.4, 0.041, a - 0.3, h - 0.2, 0.047, a + 0.3, 0xf2f2f2);
                if (dir === 'w') g.box(-h + 0.2, 0.041, a - 0.3, -h + 1.4, 0.047, a + 0.3, 0xf2f2f2);
              }
            };
            if (n) zebra('n');
            if (s) zebra('s');
            if (e) zebra('e');
            if (w) zebra('w');
          }
        }
        // potholes and patches grow as condition falls
        // Wear shows as subtle patches and small potholes, toned to the road so they don't read as gaps.
        const base = new THREE.Color(color);
        const holes = Math.floor((1 - cond) * 2.5 * h01(i * 131 + j * 17));
        for (let k = 0; k < holes; k++) {
          const px = (h01(i * 7 + j * 13 + k * 3) - 0.5) * 3.6;
          const pz = (h01(i * 11 + j * 5 + k * 7) - 0.5) * 3.6;
          const r = 0.18 + 0.22 * h01(i + j + k);
          g.box(px - r, 0.041, pz - r * 0.8, px + r, 0.043, pz + r * 0.8, base.clone().multiplyScalar(0.72).getHex());
        }
        if (cond < 0.55 && h01(i * 3 + j * 29) > 0.6) g.box(-1.6, 0.041, -1.1, 0.4, 0.042, 0.6, base.clone().multiplyScalar(0.9).getHex());
      });
    }
  }

  // Quay edges where land cells meet the lagoon.
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const k = cellAt(grid, i, j);
      if (k === 'water' || k === 'canal') continue;
      const [cx, cz] = cellCenter(i, j);
      const wet = (a: number, b: number) => cellAt(grid, a, b) === 'water';
      const quay = district(i, j) === 'ebute' ? 0x7a6a55 : 0xa29c90;
      if (wet(i, j + 1)) g.box(cx - h, -1.6, cz + h - 0.4, cx + h, Y + 0.12, cz + h, quay);
      if (wet(i + 1, j)) g.box(cx + h - 0.4, -1.6, cz - h, cx + h, Y + 0.12, cz + h, quay);
      if (wet(i - 1, j)) g.box(cx - h, -1.6, cz - h, cx - h + 0.4, Y + 0.12, cz + h, quay);
      if (wet(i, j - 1)) g.box(cx - h, -1.6, cz - h, cx + h, Y + 0.12, cz - h + 0.4, quay);
    }
  }

  // Drainage canal: concrete channel with dark water, footbridges at street crossings.
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      if (cellAt(grid, i, j) !== 'canal') continue;
      const [cx, cz] = cellCenter(i, j);
      const cond = state.districts[districtAt(i, j)].drainageCondition;
      const water = new THREE.Color(0x2f4a3a).lerp(new THREE.Color(0x5a5236), Math.max(0, 0.7 - cond)).getHex();
      g.box(cx - h, Y - 1.4, cz - h, cx - h + 0.8, Y + 0.25, cz + h, 0x9d978b);
      g.box(cx + h - 0.8, Y - 1.4, cz - h, cx + h, Y + 0.25, cz + h, 0x9d978b);
      g.box(cx - h + 0.8, Y - 1.4, cz - h, cx + h - 0.8, Y - 1.1, cz + h, 0x5d584e);
      g.box(cx - h + 0.8, Y - 1.1, cz - h, cx + h - 0.8, Y - 0.75 + (1 - cond) * 0.35, cz + h, water);
      // refuse builds up when drainage is poorly maintained
      const junk = Math.floor((1 - cond) * 5);
      for (let k = 0; k < junk; k++) {
        const px = cx + (h01(i * 3 + j * 7 + k) - 0.5) * 3.6;
        const pz = cz + (h01(i * 5 + j * 11 + k) - 0.5) * 5.5;
        g.box(px - 0.3, Y - 0.8, pz - 0.25, px + 0.3, Y - 0.45 + (1 - cond) * 0.3, pz + 0.25, [0x3a7ab0, 0xd8d0c0, 0x2b2b2b, 0xc8372d][k % 4]);
      }
      const roadN = isRoad(cellAt(grid, i - 1, j)) || isRoad(cellAt(grid, i + 1, j));
      if (roadN) g.box(cx - h, Y, cz - 1.6, cx + h, Y + 0.18, cz + 1.6, 0x8d877d);
    }
  }

  // Parks and the community football field.
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      if (cellAt(grid, i, j) !== 'park') continue;
      const [cx, cz] = cellCenter(i, j);
      const field = i < 10;
      g.box(cx - h, Y, cz - h, cx + h, Y + 0.08, cz + h, field ? 0x6fa040 : 0x7aac4c);
      if (field && (i === 2 || i === 4)) g.box(cx + (i === 2 ? -h + 0.8 : h - 0.9), Y + 0.08, cz - h, cx + (i === 2 ? -h + 0.9 : h - 0.8), Y + 0.1, cz + h, 0xf2f2f2);
      if (field && i === 3) g.box(cx - 0.05, Y + 0.08, cz - h, cx + 0.05, Y + 0.1, cz + h, 0xf2f2f2);
      if (!field && (i + j) % 2 === 0) g.box(cx - h, Y + 0.08, cz - 0.5, cx + h, Y + 0.1, cz + 0.5, 0xc9b98f);
    }
  }
  return g.toGeometry();
}

function district(i: number, j: number) {
  return districtAt(i, j);
}

