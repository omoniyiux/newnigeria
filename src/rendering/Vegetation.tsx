import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUILDINGS } from '../game/content/buildings';
import type { Building } from '../game/domain/types';
import { CELL, GRID, GROUND_Y, HALF, cellAt, cellCenter, districtAt, isRoad } from '../game/world/grid';
import { AIRPORT, onIslands, type TerrainData } from '../game/world/terrain';
import { Rng } from '../game/simulation/rng';
import { createNoise2D } from '../game/world/noise';
import { Geo, PART, h01 } from './geo';
import { corridorDistance } from './corridors';
import { inFarm } from './Farms';
import { makeFoliageMaterial } from './materials';
import { buildingCenter, localSize, renderFacing } from './BuildingLayer';

/** Soft, lumpy foliage blob with smooth normals and clumped colour variation. */
function icosa(g: Geo, cx: number, cy: number, cz: number, r: number, sy: number, color: number, jitter: number, seed: number, detail = 1) {
  const ico = new THREE.IcosahedronGeometry(1, detail).toNonIndexed();
  const p = ico.getAttribute('position');
  const shade = new THREE.Color(color);
  const lump = (x: number, y: number, z: number) => 1 + 0.16 * Math.sin(x * 5.1 + seed) * Math.sin(y * 4.3 + seed * 0.7) * Math.sin(z * 4.7 + seed * 1.3);
  for (let k = 0; k < p.count; k += 3) {
    const pts: [number, number, number][] = [];
    const nrm: [number, number, number][] = [];
    const cols: number[] = [];
    for (let q = 0; q < 3; q++) {
      const x = p.getX(k + q), y = p.getY(k + q), z = p.getZ(k + q);
      const l = lump(x, y, z);
      pts.push([cx + x * r * l, cy + y * r * sy * l, cz + z * r * l]);
      const n = new THREE.Vector3(x, y / sy, z).normalize();
      nrm.push([n.x, n.y, n.z]);
      // Lighter on top, darker underneath, with clumps.
      const v = (y * 0.5 + 0.5) * 0.18 - 0.08 + (Math.sin(x * 7 + seed) * Math.cos(z * 6 - seed)) * jitter;
      cols.push(shade.clone().offsetHSL(0.01 * y, 0, v).getHex());
    }
    g.triSmooth(pts, nrm, cols, PART.fixed);
  }
}

function palmGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  const segs = 4;
  const height = 7;
  let px = 0, pz = 0;
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs, t1 = (s + 1) / segs;
    const x0 = Math.pow(t0, 2) * 1.4, x1 = Math.pow(t1, 2) * 1.4;
    const r0 = 0.2 - t0 * 0.07, r1 = 0.2 - t1 * 0.07;
    g.with(0, 0, 0, 0, () => {
      for (let k = 0; k < 5; k++) {
        const a0 = (k / 5) * Math.PI * 2, a1 = ((k + 1) / 5) * Math.PI * 2;
        const col = s % 2 ? 0x7a6448 : 0x8a7354;
        g.quad(
          [x0 + Math.cos(a1) * r0, t0 * height, Math.sin(a1) * r0],
          [x0 + Math.cos(a0) * r0, t0 * height, Math.sin(a0) * r0],
          [x1 + Math.cos(a0) * r1, t1 * height, Math.sin(a0) * r1],
          [x1 + Math.cos(a1) * r1, t1 * height, Math.sin(a1) * r1],
          col,
          PART.fixed,
        );
      }
    });
    px = x1;
    pz = 0;
  }
  const topY = height;
  const fronds = 8;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + (f % 2) * 0.2;
    const len = 3.1 + (f % 3) * 0.3;
    const dx = Math.cos(a), dz = Math.sin(a);
    const nx = -dz, nz = dx;
    const pts: [number, number, number][] = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      pts.push([px + dx * len * t, topY + 0.35 - t * t * 2.2 + t * 0.6, pz + dz * len * t]);
    }
    const col = f % 2 ? 0x3f7d2c : 0x4f8f33;
    for (let k = 0; k < 4; k++) {
      const w0 = 0.55 * Math.sin(((k + 0.5) / 4) * Math.PI) + 0.05;
      const w1 = 0.55 * Math.sin(((k + 1.5) / 4) * Math.PI) + 0.05;
      const a0 = pts[k], a1 = pts[k + 1];
      const l0: [number, number, number] = [a0[0] + nx * w0, a0[1] - 0.12, a0[2] + nz * w0];
      const r0: [number, number, number] = [a0[0] - nx * w0, a0[1] - 0.12, a0[2] - nz * w0];
      const l1: [number, number, number] = [a1[0] + nx * w1, a1[1] - 0.12, a1[2] + nz * w1];
      const r1: [number, number, number] = [a1[0] - nx * w1, a1[1] - 0.12, a1[2] - nz * w1];
      g.quad(r0, l0, l1, r1, col, PART.fixed);
      g.quad(l0, r0, r1, l1, 0x2f5e22, PART.fixed);
      g.tri(a0, l0, l1, col, PART.fixed);
    }
  }
  return g.toGeometry();
}

function tuftGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const cx = Math.cos(a) * 0.55, cz = Math.sin(a) * 0.55;
    const col = [0x5f8a34, 0x7a9c3e, 0x4f7a2c][k];
    g.quad([-cx, 0, -cz], [cx, 0, cz], [cx * 0.6, 0.55, cz * 0.6], [-cx * 0.6, 0.55, -cz * 0.6], col, PART.fixed);
    g.quad([cx, 0, cz], [-cx, 0, -cz], [-cx * 0.6, 0.55, -cz * 0.6], [cx * 0.6, 0.55, cz * 0.6], col, PART.fixed);
  }
  icosa(g, 0.2, 0.5, 0.1, 0.09, 1, 0xf2d24a, 0, 1, 0);
  return g.toGeometry();
}

function treeGeometry(seed: number): THREE.BufferGeometry {
  const g = new Geo();
  g.cyl(0, 0, 0, 0.22, 2.6, 5, 0x6b4a32, PART.fixed, 0.16);
  const rng = new Rng(seed);
  icosa(g, 0, 3.4, 0, 1.9, 0.8, 0x3a6a2a, 0.12, seed);
  for (let k = 0; k < 2; k++) {
    const a = rng.range(0, Math.PI * 2);
    icosa(g, Math.cos(a) * 1.2, 3.0 + rng.range(-0.3, 0.6), Math.sin(a) * 1.2, 1.3, 0.85, 0x46782f, 0.14, seed + k + 1);
  }
  return g.toGeometry();
}

function treeLowGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  g.cyl(0, 0, 0, 0.25, 2.4, 3, 0x5f4330, PART.fixed, 0.18);
  icosa(g, 0, 3.6, 0, 2.2, 0.85, 0x36662b, 0.16, 5, 0);
  return g.toGeometry();
}

function bushGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  icosa(g, 0, 0.5, 0, 0.9, 0.65, 0x4d7d2f, 0.15, 3);
  icosa(g, 0.6, 0.4, 0.3, 0.6, 0.7, 0x5b8f38, 0.15, 4);
  return g.toGeometry();
}

function mangroveGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    g.cyl(Math.cos(a) * 0.9, -0.6, Math.sin(a) * 0.9, 0.07, 1.4, 4, 0x5a4632, PART.fixed, 0.05);
  }
  icosa(g, 0, 1.6, 0, 1.6, 0.6, 0x2f5f2a, 0.1, 9, 0);
  icosa(g, 0.9, 1.4, 0.4, 1.0, 0.7, 0x356a2c, 0.1, 10, 0);
  return g.toGeometry();
}

interface Placement {
  x: number;
  y: number;
  z: number;
  s: number;
  r: number;
  tint: number;
}

export function Vegetation({ terrain, buildings, grid }: { terrain: TerrainData; buildings: Building[]; grid: string }) {
  const material = useMemo(() => makeFoliageMaterial(), []);
  const geos = useMemo(() => ({ palm: palmGeometry(), tree: treeGeometry(11), tree2: treeGeometry(23), bush: bushGeometry(), mangrove: mangroveGeometry(), tuft: tuftGeometry(), treeLow: treeLowGeometry() }), []);

  const sets = useMemo(() => {
    const rng = new Rng(4242);
    const { noise } = createNoise2D(555);
    const out: Record<keyof typeof geos, Placement[]> = { palm: [], tree: [], tree2: [], bush: [], mangrove: [], tuft: [], treeLow: [] };
    const add = (k: keyof typeof geos, x: number, y: number, z: number, s = 1) =>
      out[k].push({ x, y, z, s: s * rng.range(0.8, 1.25), r: rng.range(0, Math.PI * 2), tint: rng.range(-0.08, 0.08) });

    // Natural landscape outside the district
    for (let n = 0; n < 52000; n++) {
      const x = rng.range(-740, 740);
      const z = rng.range(-740, 740);
      if (Math.abs(x) < HALF + 6 && Math.abs(z) < HALF + 6) continue;
      const s = terrain.sdfAt(x, z);
      const h = terrain.sample(x, z);
      if (s > 0) {
        const onIsland = onIslands(x, z) || (x > AIRPORT.x0 - 10 && x < AIRPORT.x1 + 10 && z > AIRPORT.z0 - 10 && z < AIRPORT.z1 + 10);
        if (onIsland) continue;
        const forest = noise(x * 0.008, z * 0.008) * 0.5 + 0.5;
        const roadGap = Math.abs(x + 52) < 10 && z < -HALF;
        if (roadGap || corridorDistance(terrain, x, z) < 5 || inFarm(terrain, x, z, 2)) continue;
        const near = Math.max(Math.abs(x), Math.abs(z)) < 520;
        if (near && rng.chance(0.9)) add('tuft', x, h, z, 1.3);
        if (s < 26 && h < 1.8) {
          if (rng.chance(0.35)) add('palm', x, h, z, 1.05);
        } else if (forest > 0.62 && h > 1.5) {
          if (rng.chance(0.9)) add(Math.max(Math.abs(x), Math.abs(z)) > HALF + 150 ? 'treeLow' : 'tree', x, h, z, rng.range(0.9, 1.5));
          if (rng.chance(0.4)) add('treeLow', x + rng.range(-3, 3), terrain.sample(x + 2, z + 2), z + rng.range(-3, 3), 1.1);
        } else if (rng.chance(0.1 + forest * 0.4)) {
          const pick = rng.next();
          if (pick < 0.22) add('palm', x, h, z);
          else if (pick < 0.62) add('tree', x, h, z, 1 + h * 0.01);
          else if (pick < 0.9) add('tree2', x, h, z, 1.1);
          else add('bush', x, h, z, 1.4);
        }
      } else if (s > -14 && s < -2 && z < 360 && h > -2.5 && rng.chance(0.55)) {
        { if (corridorDistance(terrain, x, z) > 6) add('mangrove', x, 0, z, 1.2); }
      }
    }

    // Trees inside compounds, estates, civic grounds and vacant plots
    for (const b of buildings) {
      const def = BUILDINGS[b.kind];
      const want =
        b.kind === 'estateHouse' ? 2 : b.kind === 'duplex' || b.kind === 'bungalow' || b.kind === 'walkup' ? 1 + (b.colorSeed % 2) :
        b.kind === 'faceMe' || b.kind === 'mixedUse' || b.kind === 'apartment' ? (b.colorSeed % 3 === 0 ? 1 : 0) :
        def.category === 'civic' || def.category === 'community' ? 2 : b.kind === 'vacant' ? 3 : b.kind === 'affordableHousing' ? 3 :
        def.category === 'industrial' ? 1 : 0;
      const [bcx, bcz] = buildingCenter(b);
      // Grass, weeds and flowers at the edges of most lots.
      if (def.category !== 'industrial' && b.kind !== 'market' && b.kind !== 'motorPark') {
        for (let t = 0; t < 3; t++) {
          const ox = (h01(b.colorSeed + t * 7) - 0.5) * (b.w * CELL - 1.5);
          const oz = (h01(b.colorSeed * 3 + t * 11) - 0.5) * (b.d * CELL - 1.5);
          if (Math.abs(ox) < b.w * CELL * 0.3 && Math.abs(oz) < b.d * CELL * 0.3) continue;
          add('tuft', bcx + ox, GROUND_Y, bcz + oz, 1.2);
        }
      }
      if (!want) continue;
      const [cx, cz] = buildingCenter(b);
      const [lw, ld] = localSize(b);
      const rot = (renderFacing(b) * Math.PI) / 2;
      const c = Math.cos(rot), s = Math.sin(rot);
      for (let k = 0; k < want; k++) {
        const lx = (k % 2 ? 1 : -1) * (lw / 2 - 0.9);
        const lz = -ld / 2 + 0.9 + (k > 1 ? ld * 0.5 : 0);
        const x = cx + lx * c + lz * s;
        const z = cz - lx * s + lz * c;
        if (rng.chance(0.7)) add('tuft', x + 0.6, GROUND_Y, z - 0.4, 1.1);
        if (b.kind === 'estateHouse' || b.kind === 'affordableHousing') add(k % 2 ? 'palm' : 'tree2', x, GROUND_Y, z, 0.75);
        else if (b.kind === 'vacant') add('bush', x, GROUND_Y, z, 0.9);
        else add(k % 2 ? 'tree' : 'palm', x, GROUND_Y, z, 0.7);
      }
    }

    // Street palms in the planned estate, park trees and waterfront palms
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const k = cellAt(grid, i, j);
        const [cx, cz] = cellCenter(i, j);
        if (k === 'park') {
          if ((i + j) % 2 === 0) add('tree', cx + 2.5, GROUND_Y, cz - 2.5, 0.85);
          if (i > 30) add('palm', cx - 2.6, GROUND_Y, cz + 2.4, 0.8);
        }
        const dId = districtAt(i, j);
        if (k === 'road' && dId !== 'estate' && (i * 7 + j * 3) % 2 === 0) {
          if (!isRoad(cellAt(grid, i, j + 1))) add(dId === 'ebute' ? 'palm' : 'tree2', cx + 1.2, GROUND_Y + 0.16, cz + CELL / 2 - 0.5, 0.55);
          else if (!isRoad(cellAt(grid, i + 1, j))) add('tree', cx + CELL / 2 - 0.5, GROUND_Y + 0.16, cz - 1.2, 0.55);
        }
        if (isRoad(k) && dId === 'estate' && (i + j) % 2 === 0) {
          if (!isRoad(cellAt(grid, i, j - 1))) add('palm', cx, GROUND_Y + 0.16, cz - CELL / 2 + 0.55, 0.65);
          else if (!isRoad(cellAt(grid, i - 1, j))) add('palm', cx - CELL / 2 + 0.55, GROUND_Y + 0.16, cz, 0.65);
        }
        if (k === 'arterial' && j === 24 && i % 3 === 0 && i < 44) add('palm', cx, GROUND_Y + 0.16, cz + CELL / 2 - 0.5, 0.75);
      }
    return out;
  }, [terrain, buildings, grid]);

  // Spatial chunks let the renderer cull vegetation that is off screen or outside the shadow frustum.
  const meshes = useMemo(() => {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const col = new THREE.Color();
    const CHUNK = 190;
    const out: THREE.InstancedMesh[] = [];
    for (const k of Object.keys(sets) as (keyof typeof geos)[]) {
      const buckets = new Map<string, Placement[]>();
      for (const p of sets[k]) {
        const key = `${Math.floor(p.x / CHUNK)},${Math.floor(p.z / CHUNK)}`;
        let b = buckets.get(key);
        if (!b) buckets.set(key, (b = []));
        b.push(p);
      }
      for (const list of buckets.values()) {
        const mesh = new THREE.InstancedMesh(geos[k], material, list.length);
        let near = false;
        list.forEach((p, idx) => {
          q.setFromAxisAngle(up, p.r);
          m4.compose(v.set(p.x, p.y, p.z), q, sc.set(p.s, p.s, p.s));
          mesh.setMatrixAt(idx, m4);
          mesh.setColorAt(idx, col.setRGB(1, 1, 1).offsetHSL(p.tint * 0.3, 0, p.tint));
          if (Math.abs(p.x) < HALF + 90 && Math.abs(p.z) < HALF + 90) near = true;
        });
        mesh.castShadow = near && k !== 'tuft';
        mesh.receiveShadow = near;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
        out.push(mesh);
      }
    }
    return out;
  }, [sets, geos, material]);

  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);

  return (
    <group>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}
