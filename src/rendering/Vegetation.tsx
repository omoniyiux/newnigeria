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
import { broadleafGeometry, clumpGeometry, makeCardFoliageMaterial, palmGeometry as cardPalm } from './foliage';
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
  const cardMaterial = useMemo(() => makeCardFoliageMaterial(), []);
  const geos = useMemo(
    () => ({
      palm: cardPalm(5, 7),
      tree: broadleafGeometry(11, { height: 3.0, spread: 2.2 }),
      tree2: broadleafGeometry(23, { height: 2.6, spread: 1.9, dark: true }),
      bush: clumpGeometry('shrub', 1.1),
      mangrove: mangroveGeometry(),
      tuft: clumpGeometry('grass', 1.1),
      treeLow: broadleafGeometry(37, { height: 2.4, spread: 2.5, dark: true }),
      flowers: clumpGeometry('flowers', 1),
    }),
    [],
  );

  const sets = useMemo(() => {
    const rng = new Rng(4242);
    const { noise } = createNoise2D(555);
    const out: Record<keyof typeof geos, Placement[]> = { palm: [], tree: [], tree2: [], bush: [], mangrove: [], tuft: [], treeLow: [], flowers: [] };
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
        if (near && rng.chance(0.9)) add(rng.chance(0.18) ? 'flowers' : 'tuft', x, h, z, 1.3);
        if (near && rng.chance(0.25)) add('bush', x + rng.range(-3, 3), h, z + rng.range(-3, 3), rng.range(0.8, 1.5));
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
      // Lagos compounds are leafy: mango, almond and plantain in back yards, palms at the gate.
      const want =
        b.kind === 'estateHouse' ? 3 : b.kind === 'duplex' || b.kind === 'bungalow' ? 2 + (b.colorSeed % 2) : b.kind === 'walkup' ? 1 + (b.colorSeed % 2) :
        b.kind === 'faceMe' || b.kind === 'stilt' ? 1 : b.kind === 'mixedUse' || b.kind === 'apartment' ? (b.colorSeed % 2) :
        def.category === 'civic' || def.category === 'community' ? 3 : b.kind === 'vacant' ? 4 : b.kind === 'affordableHousing' ? 4 :
        def.category === 'industrial' ? 1 : b.kind === 'restaurant' || b.kind === 'bar' ? 1 : 0;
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
        // Corners of the back yard first, then along the sides.
        const lx = (k % 2 ? 1 : -1) * (lw / 2 - 1.1);
        const lz = -ld / 2 + 1.1 + (k > 1 ? ld * 0.45 : 0) + (k > 3 ? ld * 0.2 : 0);
        const x = cx + lx * c + lz * s;
        const z = cz - lx * s + lz * c;
        if (rng.chance(0.7)) add('tuft', x + 0.6, GROUND_Y, z - 0.4, 1.1);
        const pick = h01(b.colorSeed * 13 + k * 5);
        if (b.kind === 'estateHouse' || b.kind === 'affordableHousing') add(k % 2 ? 'palm' : 'tree2', x, GROUND_Y, z, 0.8);
        else if (b.kind === 'vacant') add(k < 2 ? 'treeLow' : 'bush', x, GROUND_Y, z, k < 2 ? 0.8 : 1);
        else add(pick < 0.4 ? 'tree' : pick < 0.7 ? 'tree2' : 'palm', x, GROUND_Y, z, 0.75 + pick * 0.25);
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
        if (k === 'road' && dId !== 'estate' && (i * 7 + j * 3) % 3 !== 0) {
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
        const mesh = new THREE.InstancedMesh(geos[k], k === 'mangrove' ? material : cardMaterial, list.length);
        let near = false;
        list.forEach((p, idx) => {
          q.setFromAxisAngle(up, p.r);
          m4.compose(v.set(p.x, p.y, p.z), q, sc.set(p.s, p.s, p.s));
          mesh.setMatrixAt(idx, m4);
          mesh.setColorAt(idx, col.setRGB(1, 1, 1).offsetHSL(p.tint * 0.3, 0, p.tint));
          if (Math.abs(p.x) < HALF + 90 && Math.abs(p.z) < HALF + 90) near = true;
        });
        mesh.castShadow = near && k !== 'tuft' && k !== 'flowers';
        mesh.receiveShadow = near && (k === 'tuft' || k === 'flowers' || k === 'bush');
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
