import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { HALF } from '../game/world/grid';
import { AIRPORT, onIslands, type TerrainData } from '../game/world/terrain';
import { Rng } from '../game/simulation/rng';
import { corridorDistance } from './corridors';
import { Geo, PART } from './geo';
import { humanGeometry, makeHumanMaterial, setHumanColors } from './humans';
import { makeFoliageMaterial, sharedUniforms } from './materials';

export type Crop = 'maize' | 'cassava' | 'yam' | 'plantain' | 'tilled';

export interface FarmSite {
  x: number;
  z: number;
  w: number;
  d: number;
  ang: number;
  plots: Crop[];
}

const CROPS: Crop[] = ['maize', 'cassava', 'yam', 'plantain', 'tilled'];

let siteCache: { terrain: TerrainData; sites: FarmSite[] } | null = null;

/** Farms on gentle land around the city: Ikorodu road, the north-west and the Badagry side. */
export function farmSites(terrain: TerrainData): FarmSite[] {
  if (siteCache?.terrain === terrain) return siteCache.sites;
  const rng = new Rng(9090);
  const sites: FarmSite[] = [];
  for (let n = 0; n < 12000 && sites.length < 26; n++) {
    const x = rng.range(-720, 720), z = rng.range(-720, 720);
    const dCity = Math.max(Math.abs(x) - HALF, Math.abs(z) - HALF);
    if (dCity < 55 || dCity > 520) continue;
    if (onIslands(x, z) || (x > AIRPORT.x0 - 40 && x < AIRPORT.x1 + 40 && z > AIRPORT.z0 - 40 && z < AIRPORT.z1 + 40)) continue;
    const w = rng.range(44, 74), d = rng.range(34, 54);
    const ang = rng.range(-0.4, 0.4);
    // Every corner and the centre must be dry, gentle land away from roads.
    const c = Math.cos(ang), s = Math.sin(ang);
    const pts = [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [0, d / 2], [0, -d / 2]].map(([lx, lz]) => [x + lx * c + lz * s, z - lx * s + lz * c]);
    let ok = true;
    let hMin = Infinity, hMax = -Infinity;
    for (const [px, pz] of pts) {
      if (terrain.sdfAt(px, pz) < 10 || corridorDistance(terrain, px, pz) < 12) {
        ok = false;
        break;
      }
      const h = terrain.sample(px, pz);
      hMin = Math.min(hMin, h);
      hMax = Math.max(hMax, h);
    }
    if (!ok || hMax - hMin > 11) continue;
    if (sites.some((f) => Math.hypot(f.x - x, f.z - z) < (f.w + w) / 2 + 12)) continue;
    const k = Math.floor(rng.range(2, 4.99));
    const plots = Array.from({ length: k }, () => CROPS[Math.floor(rng.next() * CROPS.length)]);
    sites.push({ x, z, w, d, ang, plots });
  }
  siteCache = { terrain, sites };
  return sites;
}

/** True when a point lies inside a farm (with a margin), so other scenery can avoid it. */
export function inFarm(terrain: TerrainData, x: number, z: number, margin = 4): boolean {
  for (const f of farmSites(terrain)) {
    const dx = x - f.x, dz = z - f.z;
    const c = Math.cos(f.ang), s = Math.sin(f.ang);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < f.w / 2 + margin + 12 && Math.abs(lz) < f.d / 2 + margin) return true;
  }
  return false;
}

function maizeGeo() {
  const g = new Geo();
  g.cyl(0, 0, 0, 0.06, 2.1, 4, 0x7a9a3a, PART.fixed, 0.03);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7, y = 0.6 + k * 0.35;
    g.tri([0, y, 0], [Math.cos(a) * 0.8, y + 0.25, Math.sin(a) * 0.8], [Math.cos(a + 0.3) * 0.5, y + 0.45, Math.sin(a + 0.3) * 0.5], k % 2 ? 0x8aae42 : 0x6e9434, PART.fixed);
    g.tri([0, y, 0], [Math.cos(a + 0.3) * 0.5, y + 0.45, Math.sin(a + 0.3) * 0.5], [Math.cos(a) * 0.8, y + 0.25, Math.sin(a) * 0.8], 0x5e8030, PART.fixed);
  }
  g.cone(0, 2.0, 0, 0.12, 0.45, 4, 0xd8c070);
  g.cbox(0.1, 1.2, 0.05, 0.12, 0.35, 0.12, 0xe8d27a);
  return g.toGeometry();
}

function cassavaGeo() {
  const g = new Geo();
  for (const [dx, dz] of [[0, 0], [0.12, 0.08]]) g.cyl(dx, 0, dz, 0.04, 1.3, 4, 0x8a6a4a, PART.fixed, 0.03);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const tip: [number, number, number] = [Math.cos(a) * 0.75, 1.15 + (k % 2) * 0.15, Math.sin(a) * 0.75];
    g.tri([0, 1.3, 0], [tip[0] + Math.sin(a) * 0.18, tip[1], tip[2] - Math.cos(a) * 0.18], [tip[0] - Math.sin(a) * 0.18, tip[1], tip[2] + Math.cos(a) * 0.18], 0x4f8a34, PART.fixed);
    g.tri([0, 1.3, 0], [tip[0] - Math.sin(a) * 0.18, tip[1], tip[2] + Math.cos(a) * 0.18], [tip[0] + Math.sin(a) * 0.18, tip[1], tip[2] - Math.cos(a) * 0.18], 0x3f7228, PART.fixed);
  }
  return g.toGeometry();
}

function yamGeo() {
  const g = new Geo();
  g.dome(0, -0.15, 0, 0.75, 0x86603e, PART.fixed, 8, 3);
  g.cyl(0.1, 0.5, 0, 0.03, 1.5, 3, 0x6a4a2a);
  for (let k = 0; k < 5; k++) g.cbox(0.1 + Math.cos(k * 1.3) * 0.12, 0.9 + k * 0.22, Math.sin(k * 1.3) * 0.12, 0.22, 0.12, 0.22, 0x4f8a34);
  return g.toGeometry();
}

function plantainGeo() {
  const g = new Geo();
  g.cyl(0, 0, 0, 0.2, 2.6, 6, 0x7a8a4a, PART.fixed, 0.16);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const dx = Math.cos(a), dz = Math.sin(a), nx = -dz, nz = dx;
    const base: [number, number, number] = [0, 2.5, 0];
    const mid: [number, number, number] = [dx * 1.2, 3.2, dz * 1.2];
    const tip: [number, number, number] = [dx * 2.3, 2.6, dz * 2.3];
    const w = 0.45;
    g.quad(base, [mid[0] + nx * w, mid[1], mid[2] + nz * w], tip, [mid[0] - nx * w, mid[1], mid[2] - nz * w], k % 2 ? 0x5a9a3a : 0x4a8a30, PART.fixed);
    g.quad([mid[0] - nx * w, mid[1] - 0.05, mid[2] - nz * w], tip, [mid[0] + nx * w, mid[1] - 0.05, mid[2] + nz * w], base, 0x3a7228, PART.fixed);
  }
  g.cbox(0.25, 1.9, 0, 0.3, 0.5, 0.3, 0x8aa63a);
  return g.toGeometry();
}

function farmsteadGeo(seed: number) {
  const g = new Geo();
  // Round mud-walled hut with a thatched cone roof.
  g.cyl(0, 0, 0, 2.2, 2.0, 12, 0xb0784a, PART.fixed, 2.2);
  g.cone(0, 2.0, 0, 2.9, 2.3, 12, 0xc8a85a);
  g.facadeQuad(0, -2.2, -2.2, 2.2, 2.2, -0.4, 0, 0.4, 1.5, 0x5a3b22, PART.fixed, 0.02);
  // Zinc-roofed store on poles with bags of produce.
  g.with(5, 0, -0.5, 0, () => {
    for (const [x, z] of [[-1.8, -1.4], [1.8, -1.4], [-1.8, 1.4], [1.8, 1.4]]) g.cbox(x, 0, z, 0.15, 2.2, 0.15, 0x6a4a2a);
    g.leanTo(-2.1, -1.7, 2.1, 1.7, 2.4, 2.1, 0x9aa1a6);
    for (let k = 0; k < 6; k++) g.cbox(-1.2 + (k % 3) * 1.1, Math.floor(k / 3) * 0.45, 0.2, 0.9, 0.45, 0.7, k % 2 ? 0xd9c9a0 : 0xe8dcb8);
  });
  // Wheelbarrow, hoe rack and cooking fire.
  g.with(-4, 0, 2, 0.6, () => {
    g.box(-0.5, 0.4, -0.7, 0.5, 0.8, 0.5, 0x2a66b3);
    g.cyl(0, 0, 0.7, 0.25, 0.08, 8, 0x222222);
    g.box(-0.45, 0.4, -1.5, -0.35, 0.5, -0.7, 0x6a4a2a);
    g.box(0.35, 0.4, -1.5, 0.45, 0.5, -0.7, 0x6a4a2a);
  });
  g.cone(-1.5, 0, 4, 0.6, 0.35, 6, 0x3a3530);
  if (seed % 2) g.cyl(2, 0, 4, 0.5, 1.0, 8, 0x2e6fb5); // water drum
  return g.toGeometry();
}

interface Placed {
  x: number;
  y: number;
  z: number;
  r: number;
  s: number;
}

export function Farms({ terrain }: { terrain: TerrainData }) {
  const sites = useMemo(() => farmSites(terrain), [terrain]);

  const built = useMemo(() => {
    const rng = new Rng(4545);
    const soil = new Geo();
    const crops: Record<Exclude<Crop, 'tilled'>, Placed[]> = { maize: [], cassava: [], yam: [], plantain: [] };
    const steads: { geo: THREE.BufferGeometry; x: number; y: number; z: number; r: number }[] = [];
    const workers: Placed[] = [];
    const walkers: { x0: number; z0: number; x1: number; z1: number; phase: number; r: number }[] = [];
    sites.forEach((f, fi) => {
      const c = Math.cos(f.ang), s = Math.sin(f.ang);
      const world = (lx: number, lz: number): [number, number] => [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
      const plotW = f.w / f.plots.length;
      f.plots.forEach((crop, pi) => {
        const x0 = -f.w / 2 + pi * plotW + 0.6, x1 = x0 + plotW - 1.2;
        const rowGap = crop === 'plantain' ? 4 : crop === 'yam' ? 2.2 : 1.8;
        // Draped ridge-and-furrow field surface that follows the ground exactly.
        {
          const ridgeC = new THREE.Color(crop === 'tilled' ? 0x9a7048 : 0x8e6844);
          const furrowC = new THREE.Color(0x6a4a30);
          const nx = Math.max(2, Math.ceil((x1 - x0) / 3));
          const nz = Math.max(2, Math.ceil(f.d / 0.45));
          const P = (ix: number, iz: number): [number, number, number] => {
            const lx = x0 + ((x1 - x0) * ix) / nx;
            const lz = -f.d / 2 + (f.d * iz) / nz;
            const [wx, wz] = world(lx, lz);
            const ph = Math.cos(((lz + f.d / 2) / rowGap) * Math.PI * 2);
            return [wx, terrain.sample(wx, wz) + 0.14 + ph * 0.1, wz];
          };
          const colAt = (iz: number) => {
            const lz = -f.d / 2 + (f.d * iz) / nz;
            const ph = Math.cos(((lz + f.d / 2) / rowGap) * Math.PI * 2) * 0.5 + 0.5;
            return furrowC.clone().lerp(ridgeC, ph).getHex();
          };
          for (let iz = 0; iz < nz; iz++)
            for (let ix = 0; ix < nx; ix++) {
              const a0 = P(ix, iz), a1 = P(ix + 1, iz), a2 = P(ix + 1, iz + 1), a3 = P(ix, iz + 1);
              const c0 = colAt(iz), c1 = colAt(iz + 1);
              soil.triSmooth([a0, a3, a2], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], [c0, c1, c1], PART.fixed);
              soil.triSmooth([a0, a2, a1], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], [c0, c1, c0], PART.fixed);
            }
        }
        for (let lz = -f.d / 2 + 1; lz < f.d / 2 - 0.5; lz += rowGap) {
          if (crop === 'tilled') continue;
          const step = crop === 'plantain' ? 3.6 : crop === 'yam' ? 1.9 : 0.9;
          for (let lx = x0 + 0.6; lx < x1 - 0.4; lx += step) {
            if (rng.chance(0.06)) continue;
            const [px, pz] = world(lx + rng.range(-0.15, 0.15), lz);
            crops[crop].push({ x: px, z: pz, y: terrain.sample(px, pz) + 0.15, r: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.15) * (crop === 'maize' ? 1.25 : 1) });
          }
        }
        // Farmers at work in this plot: bent over hoeing, and one walking the rows.
        for (let k = 0; k < (crop === 'plantain' ? 1 : 2); k++) {
          const [px, pz] = world(rng.range(x0 + 2, x1 - 2), rng.range(-f.d / 2 + 3, f.d / 2 - 3));
          workers.push({ x: px, z: pz, y: terrain.sample(px, pz) + 0.1, r: rng.range(0, Math.PI * 2), s: 1.15 });
        }
        const [ax, az] = world(x0 + 1, -f.d / 2 + 2);
        const [bx, bz] = world(x0 + 1, f.d / 2 - 2);
        walkers.push({ x0: ax, z0: az, x1: bx, z1: bz, phase: rng.next(), r: 0 });
      });
      const [hx, hz] = world(f.w / 2 + 9, 0);
      if (terrain.sdfAt(hx, hz) > 8 && corridorDistance(terrain, hx, hz) > 10) steads.push({ geo: farmsteadGeo(fi), x: hx, z: hz, y: terrain.sample(hx, hz), r: f.ang });
      // Boundary posts.
      for (let lx = -f.w / 2; lx <= f.w / 2; lx += 6)
        for (const lz of [-f.d / 2 - 0.8, f.d / 2 + 0.8]) {
          const [px, pz] = world(lx, lz);
          soil.cbox(px, terrain.sample(px, pz), pz, 0.14, 1.1, 0.14, 0x6a4a2a, PART.fixed);
        }
    });
    return { soil: soil.toGeometry(), crops, steads, workers, walkers };
  }, [sites, terrain]);

  const foliage = useMemo(() => makeFoliageMaterial(), []);
  const plain = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), []);
  const cropMeshes = useMemo(() => {
    const geos = { maize: maizeGeo(), cassava: cassavaGeo(), yam: yamGeo(), plantain: plantainGeo() };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    return (Object.keys(geos) as (keyof typeof geos)[]).map((k) => {
      const list = built.crops[k];
      const mesh = new THREE.InstancedMesh(geos[k], k === 'yam' ? plain : foliage, Math.max(1, list.length));
      list.forEach((p, i) => {
        q.setFromAxisAngle(up, p.r);
        m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
        mesh.setMatrixAt(i, m);
      });
      mesh.count = list.length;
      mesh.castShadow = k === 'plantain';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      return mesh;
    });
  }, [built, foliage, plain]);

  const people = useMemo(() => {
    const mat = makeHumanMaterial(false, sharedUniforms.uTime);
    const walkMat = makeHumanMaterial(true, sharedUniforms.uTime);
    const bent = new THREE.InstancedMesh(humanGeometry('shirt', false), mat, Math.max(1, built.workers.length));
    setHumanColors(bent, built.workers.length, 77);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    built.workers.forEach((p, i) => {
      // Bent forward at the waist, hoe in hand.
      q.setFromEuler(new THREE.Euler(0.55, p.r, 0, 'YXZ'));
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(1.15, 1.15, 1.15));
      bent.setMatrixAt(i, m);
    });
    bent.count = built.workers.length;
    bent.castShadow = false;
    const walk = new THREE.InstancedMesh(humanGeometry('buba', true), walkMat, Math.max(1, built.walkers.length));
    setHumanColors(walk, built.walkers.length, 91);
    walk.count = built.walkers.length;
    walk.castShadow = false;
    walk.frustumCulled = false;
    const hoe = new Geo();
    hoe.cbox(0, 0, 0.45, 0.04, 0.04, 1.1, 0x6a4a2a);
    hoe.box(-0.12, -0.05, 0.95, 0.12, 0.08, 1.05, 0x8a8f94);
    const hoes = new THREE.InstancedMesh(hoe.toGeometry(), plain, Math.max(1, built.workers.length));
    built.workers.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(0.9, p.r, 0, 'YXZ'));
      m.compose(new THREE.Vector3(p.x + Math.sin(p.r) * 0.25, p.y + 0.55, p.z + Math.cos(p.r) * 0.25), q, new THREE.Vector3(1, 1, 1));
      hoes.setMatrixAt(i, m);
    });
    hoes.count = built.workers.length;
    return { bent, walk, hoes };
  }, [built, plain]);

  useEffect(() => () => {
    cropMeshes.forEach((m) => m.dispose());
    Object.values(people).forEach((m) => m.dispose());
  }, [cropMeshes, people]);

  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(1.15, 1.15, 1.15), []);
  const last = useRef(0);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (t - last.current < 0.05) return;
    last.current = t;
    built.walkers.forEach((w, i) => {
      // Walk up and down the row.
      const p = ((t * 0.02 + w.phase) % 2);
      const k = p < 1 ? p : 2 - p;
      const x = w.x0 + (w.x1 - w.x0) * k, z = w.z0 + (w.z1 - w.z0) * k;
      q.setFromAxisAngle(up, Math.atan2(w.x1 - w.x0, w.z1 - w.z0) + (p < 1 ? 0 : Math.PI));
      m4.compose(v.set(x, terrain.sample(x, z) + 0.12, z), q, sc);
      people.walk.setMatrixAt(i, m4);
    });
    people.walk.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <mesh geometry={built.soil} material={plain} receiveShadow />
      {cropMeshes.map((m, k) => (
        <primitive key={k} object={m} />
      ))}
      {built.steads.map((s, k) => (
        <mesh key={k} geometry={s.geo} material={plain} position={[s.x, s.y, s.z]} rotation-y={s.r} castShadow receiveShadow />
      ))}
      <primitive object={people.bent} />
      <primitive object={people.hoes} />
      <primitive object={people.walk} />
    </group>
  );
}
