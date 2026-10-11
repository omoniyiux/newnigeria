import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { DistrictId } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { GRID, GROUND_Y, cellAt, cellCenter, districtAt, isRoad } from '../game/world/grid';
import type { TerrainData } from '../game/world/terrain';
import { Rng } from '../game/simulation/rng';
import { Geo, PART } from './geo';
import { externalRoutes, type ExternalRoute } from './Scenery';
import { roadActorState } from './RoadActors';

type VType = 0 | 1 | 2 | 3 | 4 | 5; // car, danfo, bus, keke, okada, truck
const SPEED = [9, 8, 7, 5.5, 10, 6];

function carGeo() {
  const g = new Geo();
  g.box(-0.5, 0.22, -1.1, 0.5, 0.72, 1.1, 0xffffff, PART.fixed);
  g.box(-0.44, 0.72, -0.6, 0.44, 1.08, 0.45, 0x2a3138, PART.fixed);
  g.box(-0.42, 1.08, -0.55, 0.42, 1.1, 0.4, 0xffffff, PART.fixed);
  for (const [x, z] of [[-0.48, 0.7], [0.48, 0.7], [-0.48, -0.7], [0.48, -0.7]]) g.cbox(x, 0, z, 0.14, 0.42, 0.42, 0x1c1c1c);
  g.box(-0.4, 0.45, 1.1, -0.2, 0.6, 1.12, 0xfff3c0);
  g.box(0.2, 0.45, 1.1, 0.4, 0.6, 1.12, 0xfff3c0);
  return g.toGeometry();
}
function danfoGeo() {
  const g = new Geo();
  g.box(-0.58, 0.25, -1.3, 0.58, 1.1, 1.3, 0xf2c230);
  g.box(-0.55, 1.1, -1.2, 0.55, 1.42, 1.15, 0xf2c230);
  g.box(-0.6, 0.85, -1.2, 0.6, 1.25, 1.1, 0x2a3138, PART.fixed, { top: false });
  g.box(-0.6, 0.55, -1.32, 0.6, 0.63, 1.32, 0x1c1c1c);
  g.box(-0.6, 0.72, -1.32, 0.6, 0.78, 1.32, 0x1c1c1c);
  g.box(-0.45, 1.42, -0.8, 0.45, 1.6, 0.6, 0x5a4a3a); // roof luggage
  for (const [x, z] of [[-0.55, 0.85], [0.55, 0.85], [-0.55, -0.85], [0.55, -0.85]]) g.cbox(x, 0, z, 0.15, 0.48, 0.48, 0x1c1c1c);
  return g.toGeometry();
}
function busGeo() {
  const g = new Geo();
  g.box(-0.7, 0.3, -2.9, 0.7, 1.9, 2.9, 0x1d5fb0);
  g.box(-0.72, 1.0, -2.8, 0.72, 1.65, 2.8, 0x22303a, PART.fixed, { top: false });
  g.box(-0.72, 0.62, -2.9, 0.72, 0.8, 2.9, 0xf2f0ea);
  g.box(-0.6, 1.9, -2.4, 0.6, 2.05, 2.4, 0xd8d8d8);
  for (const z of [-2, 2]) for (const x of [-0.66, 0.66]) g.cbox(x, 0, z, 0.16, 0.55, 0.6, 0x1c1c1c);
  return g.toGeometry();
}
function kekeGeo() {
  const g = new Geo();
  g.box(-0.42, 0.2, -0.7, 0.42, 0.75, 0.55, 0xf2c230);
  g.box(-0.25, 0.2, 0.55, 0.25, 0.9, 0.8, 0x1f8a55);
  g.box(-0.45, 1.3, -0.75, 0.45, 1.36, 0.75, 0x1c3d2c);
  for (const x of [-0.4, 0.4]) g.cbox(x, 0.75, -0.7, 0.05, 0.55, 0.05, 0x333333);
  g.cbox(0, 0.75, 0.75, 0.05, 0.55, 0.05, 0x333333);
  for (const x of [-0.42, 0.42]) g.cbox(x, 0, -0.45, 0.1, 0.36, 0.36, 0x1c1c1c);
  g.cbox(0, 0, 0.75, 0.1, 0.34, 0.34, 0x1c1c1c);
  return g.toGeometry();
}
function okadaGeo() {
  const g = new Geo();
  g.box(-0.1, 0.3, -0.55, 0.1, 0.55, 0.55, 0xc8372d);
  g.cbox(0, 0, 0.5, 0.08, 0.4, 0.4, 0x1c1c1c);
  g.cbox(0, 0, -0.5, 0.08, 0.4, 0.4, 0x1c1c1c);
  g.box(-0.16, 0.55, -0.2, 0.16, 1.0, 0.1, 0x2a66b3);
  g.cbox(0, 1.0, -0.05, 0.2, 0.22, 0.2, 0x5a3a22);
  g.cbox(0, 1.18, -0.05, 0.24, 0.12, 0.24, 0xf2c230);
  return g.toGeometry();
}
function truckGeo() {
  const g = new Geo();
  g.box(-0.62, 0.3, 1.4, 0.62, 1.55, 2.5, 0xe8e2d6);
  g.box(-0.64, 0.95, 2.0, 0.64, 1.4, 2.52, 0x2a3138);
  g.box(-0.66, 0.4, -2.6, 0.66, 1.75, 1.3, 0xffffff);
  for (const z of [-2.0, -1.2, 1.9]) for (const x of [-0.6, 0.6]) g.cbox(x, 0, z, 0.15, 0.5, 0.5, 0x1c1c1c);
  return g.toGeometry();
}

const CAR_COLORS = [0xf2f2f2, 0x1c1c1c, 0x8a9096, 0xb8352a, 0x2a5fa8, 0xd8d0c0, 0x3a5a40, 0x6a6e72, 0xc9c9c9, 0x7a2a2a];
const TRUCK_COLORS = [0xb8352a, 0x2a5fa8, 0x2f8a55, 0xe07a2a, 0xe9e5dc];

interface Agent {
  type: VType;
  // grid mode
  ci: number;
  cj: number;
  ni: number;
  nj: number;
  t: number;
  // route mode
  route: number;
  seg: number;
  dir: 1 | -1;
  speed: number;
  color: number;
  wait: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const MAX = 760;
// Visual scale per type so danfos, kekes and okadas read clearly from the strategy camera.
const SCALE = [1.15, 1.3, 1.2, 1.4, 1.55, 1.15];
const LENGTH = [2.6, 3.4, 7.0, 2.0, 1.6, 6.0];

export function Traffic({ terrain }: { terrain: TerrainData }) {
  const grid = useGame((s) => s.game!.grid);
  const routes = useMemo<ExternalRoute[]>(() => externalRoutes(terrain), [terrain]);
  const geos = useMemo(() => [carGeo(), danfoGeo(), busGeo(), kekeGeo(), okadaGeo(), truckGeo()], []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), []);
  const meshes = useMemo(
    () =>
      geos.map((g) => {
        const m = new THREE.InstancedMesh(g, material, MAX);
        m.count = 0;
        m.castShadow = true;
        m.frustumCulled = false;
        m.setColorAt(0, new THREE.Color(1, 1, 1));
        return m;
      }),
    [geos, material],
  );
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);

  const nodes = useMemo(() => {
    const list: [number, number][] = [];
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (isRoad(cellAt(grid, i, j))) list.push([i, j]);
    return list;
  }, [grid]);

  const agents = useRef<Agent[]>([]);
  const rng = useRef(new Rng(99));
  const occupancy = useRef(new Map<string, number>());

  const neighbours = (i: number, j: number): [number, number][] => {
    const out: [number, number][] = [];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isRoad(cellAt(grid, i + di, j + dj))) out.push([i + di, j + dj]);
    return out;
  };
  const routeAt = (i: number, j: number) => {
    const options = routes.map((r, k) => (r.cell[0] === i && r.cell[1] === j ? k : -1)).filter((k) => k >= 0);
    return options.length ? options[Math.floor(rng.current.next() * options.length)] : -1;
  };

  const pickType = (d: DistrictId): VType => {
    const r = rng.current.next();
    const st = useGame.getState().game;
    const ts = st ? st.metrics.districts[d].transitShare : 0.4;
    if (d === 'ironworks' && r < 0.22) return 5;
    if ((d === 'ebute' || d === 'oja') && r < 0.2) return 3;
    if ((d === 'ebute' || d === 'oja' || d === 'isale') && r < 0.3 && !st?.policies.okadaBan) return 4;
    if (r < 0.3 + ts * 0.35) return 1;
    if (r < 0.34 + ts * 0.35 && d !== 'ebute') return 2;
    return 0;
  };

  const arterialNodes = useMemo(() => nodes.filter(([i, j]) => cellAt(grid, i, j) === 'arterial'), [nodes, grid]);
  const spawn = (): Agent => {
    const pool = rng.current.chance(0.6) && arterialNodes.length ? arterialNodes : nodes;
    const [i, j] = pool[Math.floor(rng.current.next() * pool.length)];
    const nb = neighbours(i, j);
    const [ni, nj] = nb.length ? nb[Math.floor(rng.current.next() * nb.length)] : [i, j];
    const type = pickType(districtAt(i, j));
    return {
      type, ci: i, cj: j, ni, nj, t: rng.current.next(), route: -1, seg: 0, dir: 1,
      speed: SPEED[type] * rng.current.range(0.8, 1.15),
      color: type === 5 ? TRUCK_COLORS[Math.floor(rng.current.next() * TRUCK_COLORS.length)] : CAR_COLORS[Math.floor(rng.current.next() * CAR_COLORS.length)],
      wait: 0, x: 0, y: 0, z: 0, yaw: 0,
    };
  };

  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const col = useMemo(() => new THREE.Color(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const st = useGame.getState();
    const game = st.game;
    if (!game) return;
    const quality = st.settings.quality;
    let demand = 0;
    for (const d of Object.values(game.metrics.districts)) demand += d.roadDemand;
    const target = Math.round(Math.max(120, Math.min(MAX - 20, demand / 34)) * (quality === 'low' ? 0.45 : quality === 'medium' ? 0.8 : 1));
    const list = agents.current;
    if (list.length < target) for (let k = 0; k < Math.min(6, target - list.length); k++) list.push(spawn());
    else if (list.length > target + 5) list.splice(0, 2);
    const paused = st.speed === 0;
    const occ = occupancy.current;
    occ.clear();
    // Car following: on each directed edge a vehicle may not close within a car length of the one ahead.
    const lanes = new Map<string, Agent[]>();
    for (const a of list) if (a.route < 0) {
      const key = `${a.ci},${a.cj}>${a.ni},${a.nj}`;
      occ.set(key, (occ.get(key) ?? 0) + 1);
      let l = lanes.get(key);
      if (!l) lanes.set(key, (l = []));
      l.push(a);
    }
    const limit = new Map<Agent, number>();
    for (const l of lanes.values()) {
      l.sort((x, y) => y.t - x.t);
      for (let k = 1; k < l.length; k++) limit.set(l[k], l[k - 1].t - (LENGTH[l[k - 1].type] * 0.5 + LENGTH[l[k].type] * 0.5 + 0.5) / 7);
    }
    const counts = [0, 0, 0, 0, 0, 0];
    const ban = game.policies.okadaBan;
    for (const a of list) {
      if (ban && a.type === 4) {
        a.type = 0;
        a.speed = SPEED[0];
      }
      const flow = paused ? 0.25 : 1;
      if (a.route >= 0) {
        const pts = routes[a.route].points;
        const p0 = pts[a.seg], p1 = pts[a.seg + a.dir];
        if (!p1) {
          a.dir = a.dir === 1 ? -1 : 1;
          continue;
        }
        const len = p0.distanceTo(p1) || 1;
        a.t += (a.speed * dt * flow * 1.3) / len;
        if (a.t >= 1) {
          a.t = 0;
          a.seg += a.dir;
          if (a.seg + a.dir < 0 || a.seg + a.dir >= pts.length) {
            if (a.dir === 1) a.dir = -1;
            else {
              const r = routes[a.route];
              a.route = -1;
              a.ci = r.cell[0];
              a.cj = r.cell[1];
              const nb = neighbours(a.ci, a.cj);
              [a.ni, a.nj] = nb[0] ?? [a.ci, a.cj];
              a.t = 0;
            }
          }
          continue;
        }
        const dx = p1.x - p0.x, dz = p1.z - p0.z;
        const l = Math.hypot(dx, dz) || 1;
        const off = 1.7;
        a.x = p0.x + dx * a.t + (-dz / l) * off;
        a.z = p0.z + dz * a.t + (dx / l) * off;
        a.y = p0.y + (p1.y - p0.y) * a.t;
        a.yaw = Math.atan2(dx, dz);
      } else {
        const d = districtAt(a.ci, a.cj);
        const tti = game.metrics.districts[d].travelTimeIndex;
        const congestion = 1 / Math.pow(Math.max(1, tti), 2.2);
        const len = 7;
        if (a.wait > 0) a.wait -= dt;
        else a.t += (a.speed * dt * congestion * flow) / len;
        const lim = limit.get(a);
        if (lim !== undefined && a.t > lim) a.t = Math.max(a.t - 0.001, Math.min(a.t, lim));
        if (a.t >= 1) {
          const nb = neighbours(a.ni, a.nj).filter(([x, y]) => !(x === a.ci && y === a.cj));
          const exit = routeAt(a.ni, a.nj);
          if (exit >= 0 && rng.current.chance(0.35)) {
            a.route = exit;
            a.seg = 0;
            a.dir = 1;
            a.t = 0;
            continue;
          }
          let next: [number, number];
          if (nb.length === 0) next = [a.ci, a.cj];
          else {
            const straight = nb.find(([x, y]) => x - a.ni === a.ni - a.ci && y - a.nj === a.nj - a.cj);
            next = straight && rng.current.chance(0.6) ? straight : nb[Math.floor(rng.current.next() * nb.length)];
          }
          const key = `${a.ni},${a.nj}>${next[0]},${next[1]}`;
          const cap = cellAt(grid, a.ni, a.nj) === 'arterial' ? 3 : 2;
          const junction = neighbours(a.ni, a.nj).length >= 3;
          // Go-slow: when the district is congested, junctions hold traffic and queues back up.
          const hold = junction && tti > 1.2 && rng.current.chance(Math.min(0.85, (tti - 1.1) * 1.4));
          if ((occ.get(key) ?? 0) >= cap || hold) {
            a.t = 1;
            a.wait = hold ? 0.6 + rng.current.next() * 2.4 * (tti - 1) : 0.3 + rng.current.next() * 0.6 * tti;
          } else {
            a.ci = a.ni;
            a.cj = a.nj;
            [a.ni, a.nj] = next;
            a.t = 0;
            occ.set(key, (occ.get(key) ?? 0) + 1);
            if (a.type === 1 && rng.current.chance(0.12)) a.wait = 1.2; // danfo picks up passengers
            // Police checkpoint: most commercial vehicles are stopped and "settle" before moving on.
            if (roadActorState.checkpoints.has(`${a.ci},${a.cj}`) && rng.current.chance(a.type === 0 ? 0.4 : 0.85)) a.wait = 1.2 + rng.current.next() * 2.5;
          }
        }
        const [x0, z0] = cellCenter(a.ci, a.cj);
        const [x1, z1] = cellCenter(a.ni, a.nj);
        const dx = x1 - x0, dz = z1 - z0;
        const l = Math.hypot(dx, dz) || 1;
        const art = cellAt(grid, a.ci, a.cj) === 'arterial' && cellAt(grid, a.ni, a.nj) === 'arterial';
        const off = art ? (a.type === 2 ? 1.0 : 2.15) : 1.05;
        a.x = x0 + dx * a.t + (-dz / l) * off;
        a.z = z0 + dz * a.t + (dx / l) * off;
        a.y = GROUND_Y + 0.04;
        const target = Math.atan2(dx, dz);
        let diff = target - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, dt * 10);
      }
      const mesh = meshes[a.type];
      const idx = counts[a.type]++;
      q.setFromAxisAngle(up, a.yaw);
      const sc = SCALE[a.type];
      m4.compose(pos.set(a.x, a.y, a.z), q, one.set(sc, sc, sc));
      mesh.setMatrixAt(idx, m4);
      mesh.setColorAt(idx, a.type === 0 || a.type === 5 ? col.setHex(a.color) : col.setRGB(1, 1, 1));
    }
    meshes.forEach((m, k) => {
      m.count = counts[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  });

  return (
    <group>
      {meshes.map((m, k) => (
        <primitive key={k} object={m} />
      ))}
    </group>
  );
}
