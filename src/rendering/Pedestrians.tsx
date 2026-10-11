import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Building } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { GRID, GROUND_Y, cellAt, cellCenter, isRoad } from '../game/world/grid';
import { Rng } from '../game/simulation/rng';
import { buildingCenter } from './BuildingLayer';
import { sharedUniforms } from './materials';
import { humanGeometry, makeHumanMaterial, setHumanColors, type Outfit } from './humans';

const OUTFITS: { outfit: Outfit; female: boolean }[] = [
  { outfit: 'shirt', female: false },
  { outfit: 'buba', female: true },
  { outfit: 'jeans', female: true },
  { outfit: 'agbada', female: false },
];

interface Walker {
  ci: number; cj: number; ni: number; nj: number; t: number; side: number; speed: number; x: number; z: number; yaw: number;
}

const MAX_WALK = 300;
const MAX_IDLE = 200;
const SCALE = 1.15;


export function Pedestrians({ buildings }: { buildings: Building[] }) {
  const grid = useGame((s) => s.game!.grid);
  // Meshes 0..3 walk, 4..7 stand. One mesh per outfit so each has its own instance colours.
  const meshes = useMemo(() => {
    const walkMat = makeHumanMaterial(true, sharedUniforms.uTime);
    const idleMat = makeHumanMaterial(false, sharedUniforms.uTime);
    const out: THREE.InstancedMesh[] = [];
    for (const idle of [false, true]) {
      OUTFITS.forEach((o, k) => {
        const n = idle ? MAX_IDLE : MAX_WALK;
        const mesh = new THREE.InstancedMesh(humanGeometry(o.outfit, o.female), idle ? idleMat : walkMat, n);
        setHumanColors(mesh, n, 101 + k * 7 + (idle ? 50 : 0));
        mesh.count = 0;
        mesh.castShadow = false; // tiny figures: shadows cost more than they add
        mesh.frustumCulled = false;
        out.push(mesh);
      });
    }
    return out;
  }, []);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);

  const nodes = useMemo(() => {
    const list: [number, number][] = [];
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (isRoad(cellAt(grid, i, j))) list.push([i, j]);
    return list;
  }, [grid]);

  // Idle crowds gather at markets, stops, motor parks, kiosks and shops.
  const idleSpots = useMemo(() => {
    const rng = new Rng(17);
    const spots: { x: number; z: number; yaw: number; weight: string }[] = [];
    for (const b of buildings) {
      const [cx, cz] = buildingCenter(b);
      let n = 0;
      let spread = 2.5;
      if (b.kind === 'market') { n = 140; spread = 15; }
      else if (b.kind === 'motorPark') { n = 26; spread = 8; }
      else if (b.kind === 'busStop') { n = 7; spread = 2.2; }
      else if (b.kind === 'kiosk') n = 3;
      else if (b.kind === 'shopRow') { n = 3; spread = 5; }
      else if (b.kind === 'school') { n = 14; spread = 6; }
      else if (b.kind === 'clinic' || b.kind === 'healthPost') { n = 6; spread = 3; }
      else if (b.kind === 'church' || b.kind === 'mosque') n = 4;
      for (let k = 0; k < n; k++) spots.push({ x: cx + rng.range(-spread, spread), z: cz + rng.range(-spread, spread), yaw: rng.range(0, Math.PI * 2), weight: b.kind });
    }
    return spots;
  }, [buildings]);

  const walkers = useRef<Walker[]>([]);
  const rng = useRef(new Rng(31));
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const scl = useMemo(() => new THREE.Vector3(SCALE, SCALE, SCALE), []);

  const neighbours = (i: number, j: number) => {
    const out: [number, number][] = [];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isRoad(cellAt(grid, i + di, j + dj))) out.push([i + di, j + dj]);
    return out;
  };

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const st = useGame.getState();
    const game = st.game;
    if (!game) return;
    const q2 = st.settings.quality === 'low' ? 0.4 : st.settings.quality === 'medium' ? 0.7 : 1;
    const target = Math.round(Math.min(MAX_WALK * 4 - 20, (game.metrics.city.population / 55) * q2));
    const list = walkers.current;
    while (list.length < target) {
      const [i, j] = nodes[Math.floor(rng.current.next() * nodes.length)];
      const nb = neighbours(i, j);
      const [ni, nj] = nb[0] ?? [i, j];
      list.push({ ci: i, cj: j, ni, nj, t: rng.current.next(), side: rng.current.chance(0.5) ? 1 : -1, speed: rng.current.range(0.7, 1.15), x: 0, z: 0, yaw: 0 });
    }
    if (list.length > target) list.length = target;
    const flow = st.speed === 0 ? 0.5 : 1;
    const counts = [0, 0, 0, 0];
    for (let k = 0; k < list.length; k++) {
      const w = list[k];
      w.t += (w.speed * dt * flow) / 7;
      if (w.t >= 1) {
        const nb = neighbours(w.ni, w.nj).filter(([x, y]) => !(x === w.ci && y === w.cj));
        const next = nb.length ? nb[Math.floor(rng.current.next() * nb.length)] : [w.ci, w.cj];
        w.ci = w.ni; w.cj = w.nj; w.ni = next[0]; w.nj = next[1]; w.t = 0;
      }
      const [x0, z0] = cellCenter(w.ci, w.cj);
      const [x1, z1] = cellCenter(w.ni, w.nj);
      const dx = x1 - x0, dz = z1 - z0;
      const l = Math.hypot(dx, dz) || 1;
      w.x = x0 + dx * w.t + (-dz / l) * 2.9 * w.side;
      w.z = z0 + dz * w.t + (dx / l) * 2.9 * w.side;
      w.yaw = Math.atan2(dx, dz);
      const v = k % 4;
      const mesh = meshes[v];
      const idx = counts[v]++;
      if (idx >= MAX_WALK) continue;
      q.setFromAxisAngle(up, w.yaw);
      m4.compose(pos.set(w.x, GROUND_Y + 0.16, w.z), q, scl);
      mesh.setMatrixAt(idx, m4);
    }
    for (let v = 0; v < 4; v++) {
      meshes[v].count = Math.min(MAX_WALK, counts[v]);
      meshes[v].instanceMatrix.needsUpdate = true;
    }
  });

  // Idle crowds only change when buildings or market health change.
  const health = useGame((s) => Math.round((s.game?.metrics.districts.oja.businessHealth ?? 0.5) * 10));
  useEffect(() => {
    const counts = [0, 0, 0, 0];
    const t = 0.5 + health / 20;
    idleSpots.forEach((sp, k) => {
      if (sp.weight === 'market' && (k % 10) / 10 > t) return;
      const v = k % 4;
      const mesh = meshes[4 + v];
      const idx = counts[v]++;
      if (idx >= MAX_IDLE) return;
      q.setFromAxisAngle(up, sp.yaw);
      m4.compose(pos.set(sp.x, GROUND_Y + 0.06, sp.z), q, scl);
      mesh.setMatrixAt(idx, m4);
    });
    for (let v = 0; v < 4; v++) {
      meshes[4 + v].count = Math.min(MAX_IDLE, counts[v]);
      meshes[4 + v].instanceMatrix.needsUpdate = true;
    }
  }, [idleSpots, meshes, health, m4, q, up, pos, scl]);

  return (
    <group>
      {meshes.map((m, k) => (
        <primitive key={k} object={m} />
      ))}
    </group>
  );
}
