import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../game/state/gameStore';
import { ARTERIAL_ROW, CELL, GRID, GROUND_Y, HALF, cellAt, cellCenter } from '../game/world/grid';
import { AIRPORT, LAGOS_ISLAND, type TerrainData } from '../game/world/terrain';
import { Geo, PART } from './geo';
import { civicSignUV, getAtlas } from './atlas';

const RAIL_X = 32 * CELL - HALF + CELL / 2; // Murtala Muhammed Way
const DECK = 7.5;

/** Rail alignment: from the north (towards Ikeja) down Murtala Muhammed Way, then across to Lagos Island. */
export function railPath(terrain: TerrainData): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let z = -700; z <= 150; z += 10) {
    const x = z < -HALF ? RAIL_X - Math.pow((-HALF - z) / 530, 1.5) * 120 : RAIL_X;
    pts.push(new THREE.Vector3(x, Math.max(terrain.sample(x, z), GROUND_Y) + DECK, z));
  }
  const end = new THREE.Vector3(LAGOS_ISLAND.cx - 30, 0, LAGOS_ISLAND.cz - 20);
  for (let k = 1; k <= 14; k++) {
    const t = k / 14;
    const x = RAIL_X + (end.x - RAIL_X) * t;
    const z = 150 + (end.z - 150) * t;
    pts.push(new THREE.Vector3(x, Math.max(terrain.sample(x, z), GROUND_Y) + DECK, z));
  }
  return pts;
}

export const STATIONS = [
  { name: 'Yaba station', j: 10 },
  { name: 'Ebute Metta Junction station', j: 33 },
];

function railGeometry(path: THREE.Vector3[]): THREE.BufferGeometry {
  const g = new Geo();
  for (let k = 0; k < path.length - 1; k++) {
    const a = path[k], b = path[k + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    const w = 2.0;
    const q = (o0: number, o1: number, y0: number, y1: number, c: number) =>
      g.quad([a.x + nx * o0, a.y + y0, a.z + nz * o0], [a.x + nx * o1, a.y + y1, a.z + nz * o1], [b.x + nx * o1, b.y + y1, b.z + nz * o1], [b.x + nx * o0, b.y + y0, b.z + nz * o0], c, PART.fixed);
    q(-w, w, 0, 0, 0xb9b3a8); // deck top
    q(w, -w, -0.9, -0.9, 0x8f8a82); // underside
    q(w, w, -0.9, 0, 0xc9c3b8);
    q(-w, -w, 0, -0.9, 0xc9c3b8);
    for (const o of [-0.75, 0.75]) q(o - 0.06, o + 0.06, 0.12, 0.12, 0x5a5550); // rails
    if (k % 2 === 0) {
      const groundY = a.y - DECK;
      g.cbox(a.x, groundY - 2, a.z, 1.0, DECK + 1.1, 1.0, 0xc9c3b8);
      g.cbox(a.x, a.y - 1.3, a.z, 4.2, 0.5, 1.0, 0xb9b3a8);
    }
  }
  // Marina terminus on Lagos Island: the line ends inside a station hall, not in a building.
  {
    const e = path[path.length - 1], p = path[path.length - 2];
    const ang = Math.atan2(e.x - p.x, e.z - p.z);
    g.with(e.x, 0, e.z, ang, () => {
      const y = e.y;
      g.box(-6, y - 0.9, -2, 6, y + 0.3, 20, 0xd9d4ca);
      for (const zz of [0, 6, 12, 18]) for (const xx of [-5.5, 5.5]) g.cbox(xx, y - DECK, zz, 0.6, DECK + 4.4, 0.6, 0xe8e2d6);
      g.box(-6.5, y + 4, -2.5, 6.5, y + 4.6, 20.5, 0xc8372d);
      g.box(-6.6, y + 4.1, -2.6, 6.6, y + 4.4, 20.6, 0x8a9a92);
      g.box(-4, y - DECK, 20, 4, y + 0.3, 24, 0xe8e2d6);
      g.with(0, y + 1.2, 24.05, 0, () => g.quad([-3, 0, 0], [3, 0, 0], [3, 1.4, 0], [-3, 1.4, 0], 0xffffff, PART.sign, civicSignUV('rail')));
    });
  }
  // Stations on the viaduct.
  for (const st of STATIONS) {
    const [, z] = cellCenter(32, st.j);
    const y = GROUND_Y + DECK;
    g.box(RAIL_X - 4.6, y - 0.2, z - 12, RAIL_X - 2.1, y + 0.4, z + 12, 0xd9d4ca);
    g.box(RAIL_X + 2.1, y - 0.2, z - 12, RAIL_X + 4.6, y + 0.4, z + 12, 0xd9d4ca);
    for (const zz of [-10, -3.5, 3.5, 10]) for (const xx of [-4.2, 4.2]) g.cbox(RAIL_X + xx, y + 0.4, z + zz, 0.25, 3.2, 0.25, 0xf2f0ea);
    g.box(RAIL_X - 5, y + 3.6, z - 12.5, RAIL_X + 5, y + 4.0, z + 12.5, 0x8a9a92);
    g.box(RAIL_X - 5.05, y + 3.7, z - 12.55, RAIL_X + 5.05, y + 3.95, z + 12.55, 0xc8372d);
    // Stair tower down to the street.
    g.box(RAIL_X + 4.6, GROUND_Y, z + 8, RAIL_X + 7, y + 0.4, z + 12, 0xe8e2d6);
    g.with(RAIL_X + 5.2, y + 1.0, z - 12.3, Math.PI, () => g.quad([-2.5, 0, 0], [2.5, 0, 0], [2.5, 1.2, 0], [-2.5, 1.2, 0], 0xffffff, PART.sign, civicSignUV('rail')));
  }
  return g.toGeometry();
}

function trainCar(lead: boolean): THREE.BufferGeometry {
  const g = new Geo();
  g.box(-1.4, 0.3, -4.6, 1.4, 3.0, 4.6, 0xf2f0ea);
  g.box(-1.42, 0.5, -4.62, 1.42, 1.0, 4.62, 0xc8372d);
  g.box(-1.43, 1.4, -4.2, 1.43, 2.4, 4.2, 0x2f4652, PART.glass);
  g.box(-1.3, 3.0, -4.4, 1.3, 3.25, 4.4, 0x9aa0a6);
  if (lead) {
    g.box(-1.4, 0.3, 4.6, 1.4, 2.6, 5.6, 0xc8372d);
    g.box(-1.2, 1.5, 5.4, 1.2, 2.4, 5.62, 0x2f4652, PART.glass);
  }
  for (const z of [-3.2, 3.2]) g.cbox(0, 0, z, 2.4, 0.35, 1.6, 0x2b2b2b);
  return g.toGeometry();
}

function brtGeometry(grid: string): THREE.BufferGeometry {
  const g = new Geo();
  let n = 0;
  for (let i = 3; i < GRID - 2; i += 7) {
    if (cellAt(grid, i, ARTERIAL_ROW) !== 'arterial' || cellAt(grid, i, ARTERIAL_ROW - 1) === 'arterial' || cellAt(grid, i, ARTERIAL_ROW + 1) === 'arterial') continue;
    const [cx, cz] = cellCenter(i, ARTERIAL_ROW);
    const y = GROUND_Y + 0.05;
    // Median platform between the bus lanes.
    g.box(cx - 3.4, y, cz - 0.38, cx + 3.4, y + 0.32, cz + 0.38, 0xd9d4ca);
    for (const x of [-3, 0, 3]) g.cbox(cx + x, y + 0.32, cz, 0.12, 2.3, 0.12, 0x9aa0a6);
    g.box(cx - 3.6, y + 2.6, cz - 0.6, cx + 3.6, y + 2.8, cz + 0.6, 0x1d5fb0);
    g.box(cx - 3.2, y + 0.6, cz - 0.05, cx + 3.2, y + 2.3, cz + 0.05, 0x9fc6d8, PART.glass);
    g.with(cx, y + 2.85, cz, 0, () => {
      g.quad([-1.4, 0, 0.62], [1.4, 0, 0.62], [1.4, 0.7, 0.62], [-1.4, 0.7, 0.62], 0xffffff, PART.sign, civicSignUV('brt'));
      g.quad([1.4, 0, -0.62], [-1.4, 0, -0.62], [-1.4, 0.7, -0.62], [1.4, 0.7, -0.62], 0xffffff, PART.sign, civicSignUV('brt'));
    });
    // Pedestrian footbridge from the median to both pavements.
    const by = y + 5.2;
    g.box(cx + 3.6, by, cz - 3.6, cx + 5.0, by + 0.25, cz + 3.6, 0xc9c3b8);
    g.box(cx + 3.6, by + 0.25, cz - 3.6, cx + 3.7, by + 1.2, cz + 3.6, 0x1d5fb0);
    g.box(cx + 4.9, by + 0.25, cz - 3.6, cx + 5.0, by + 1.2, cz + 3.6, 0x1d5fb0);
    for (const s of [-1, 1]) {
      g.box(cx + 3.6, y, cz + s * 3.6 - 0.8, cx + 5.0, by, cz + s * 3.6 + 0.8, 0xb9b3a8);
    }
    g.box(cx + 3.4, y + 0.32, cz - 0.38, cx + 3.6, by, cz + 0.38, 0xb9b3a8);
    n++;
  }
  void n;
  return g.toGeometry();
}

function airportGeometry(terrain: TerrainData): THREE.BufferGeometry {
  const g = new Geo();
  const cx = (AIRPORT.x0 + AIRPORT.x1) / 2, cz = (AIRPORT.z0 + AIRPORT.z1) / 2;
  const y = terrain.sample(cx, cz) + 0.08;
  // Runway with markings and a parallel taxiway.
  g.box(AIRPORT.x0 + 10, y, cz - 6, AIRPORT.x1 - 10, y + 0.1, cz + 6, 0x4a4c4f);
  for (let x = AIRPORT.x0 + 20; x < AIRPORT.x1 - 20; x += 12) g.box(x, y + 0.1, cz - 0.25, x + 6, y + 0.12, cz + 0.25, 0xf2f2f2);
  for (const e of [AIRPORT.x0 + 14, AIRPORT.x1 - 24]) for (let k = -4; k <= 4; k++) g.box(e, y + 0.1, cz + k * 1.2 - 0.3, e + 8, y + 0.12, cz + k * 1.2 + 0.3, 0xf2f2f2);
  g.box(AIRPORT.x0 + 30, y, cz + 18, AIRPORT.x1 - 30, y + 0.1, cz + 24, 0x55585b);
  // Apron and terminal.
  g.box(cx - 70, y, cz + 30, cx + 70, y + 0.1, cz + 58, 0x6a6c6e);
  g.box(cx - 60, y, cz + 58, cx + 60, y + 9, cz + 70, 0xe8e4dc);
  g.box(cx - 60.1, y + 2, cz + 57.9, cx + 60.1, y + 7.5, cz + 58.1, 0x5f8fa8, PART.glass);
  g.box(cx - 62, y + 9, cz + 56, cx + 62, y + 10, cz + 72, 0x1f8a55);
  g.with(cx, y + 10.2, cz + 57.8, Math.PI, () => g.quad([-14, 0, 0], [14, 0, 0], [14, 2.6, 0], [-14, 2.6, 0], 0xffffff, PART.sign, civicSignUV('airport')));
  // Control tower.
  g.cyl(cx + 80, y, cz + 60, 2.2, 24, 12, 0xe8e4dc, PART.fixed, 1.8);
  g.cyl(cx + 80, y + 24, cz + 60, 4.2, 4, 12, 0x5f8fa8, PART.glass, 4.6);
  g.cyl(cx + 80, y + 28, cz + 60, 4.8, 0.8, 12, 0xe8e4dc, PART.fixed, 3);
  return g.toGeometry();
}

function planeGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  g.cyl(0, 0, 0, 1.6, 26, 12, 0xf2f2f2, PART.fixed, 1.6);
  g.cone(0, 26, 0, 1.6, 4, 12, 0xf2f2f2);
  g.cone(0, 0, 0, 1.6, -3, 12, 0xf2f2f2);
  g.box(-15, 11, -0.3, 15, 15, 0.3, 0xe8e8e8);
  g.box(-6, 0.5, -0.2, 6, 3, 0.2, 0xe8e8e8);
  g.box(-0.2, 0, -5.5, 0.2, 4, 0.2, 0x1f8a55);
  g.box(-1.62, 4, -0.6, 1.62, 22, 0.6, 0x1f8a55);
  const geo = g.toGeometry();
  geo.rotateX(Math.PI / 2); // nose along +z
  geo.translate(0, 2, -13);
  return geo;
}

export function Transit({ terrain }: { terrain: TerrainData }) {
  const grid = useGame((s) => s.game!.grid);
  const path = useMemo(() => railPath(terrain), [terrain]);
  const rail = useMemo(() => railGeometry(path), [path]);
  const brt = useMemo(() => brtGeometry(grid), [grid]);
  const airport = useMemo(() => airportGeometry(terrain), [terrain]);
  const plane = useMemo(() => planeGeometry(), []);
  const cars = useMemo(() => [trainCar(true), trainCar(false), trainCar(false), trainCar(true)], []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, map: getAtlas(), roughness: 0.75 }), []);
  const carRefs = useRef<(THREE.Mesh | null)[]>([]);
  const planeRefs = useRef<(THREE.Mesh | null)[]>([]);

  const cum = useMemo(() => {
    const out = [0];
    for (let k = 1; k < path.length; k++) out.push(out[k - 1] + path[k].distanceTo(path[k - 1]));
    return out;
  }, [path]);
  const total = cum[cum.length - 1];
  const at = (d: number, v: THREE.Vector3) => {
    d = Math.max(0, Math.min(total, d));
    let k = 1;
    while (k < cum.length - 1 && cum[k] < d) k++;
    const t = (d - cum[k - 1]) / Math.max(0.001, cum[k] - cum[k - 1]);
    return v.copy(path[k - 1]).lerp(path[k], t);
  };

  const v1 = useMemo(() => new THREE.Vector3(), []);
  const v2 = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // Trains shuttle along the line, pausing at the ends.
    for (const [train, offset] of [[0, 0], [1, 0.5]] as const) {
      const phase = ((t / 70 + offset) % 1) * 2;
      const forward = phase < 1;
      const s = forward ? phase : 2 - phase;
      const ease = s < 0.05 ? 0 : s > 0.95 ? 1 : (s - 0.05) / 0.9;
      const head = ease * (total - 50) + 45;
      for (let c = 0; c < 4; c++) {
        const m = carRefs.current[train * 4 + c];
        if (!m) continue;
        const d = forward ? head - c * 10 : total - head + c * 10;
        at(d, v1);
        at(d + (forward ? 2 : -2), v2);
        m.position.set(v1.x + (train ? 0.9 : -0.9), v1.y + 0.1, v1.z);
        m.lookAt(v2.x + (train ? 0.9 : -0.9), v2.y + 0.1, v2.z);
      }
    }
    // Planes take off and land on the runway.
    const cz = (AIRPORT.z0 + AIRPORT.z1) / 2;
    const ry = terrain.sample((AIRPORT.x0 + AIRPORT.x1) / 2, cz);
    planeRefs.current.forEach((m, k) => {
      if (!m) return;
      const p = ((t / 40 + k * 0.5) % 1);
      const x = AIRPORT.x0 + 20 + p * 700;
      const climb = Math.max(0, x - (AIRPORT.x0 + 160));
      const y = ry + 0.5 + climb * 0.18;
      m.position.set(x, y, cz);
      m.rotation.set(-Math.min(0.25, climb * 0.004), Math.PI / 2, 0);
      m.visible = x < AIRPORT.x1 + 400;
    });
  });

  return (
    <group>
      <mesh geometry={rail} material={material} castShadow receiveShadow />
      <mesh geometry={brt} material={material} castShadow receiveShadow />
      <mesh geometry={airport} material={material} receiveShadow />
      {cars.flatMap((_, train) => [0, 1, 2, 3].map((c) => (
        <mesh key={`${train}-${c}`} ref={(m) => (carRefs.current[train * 4 + c] = m)} geometry={cars[c]} material={material} castShadow />
      ))).slice(0, 8)}
      {[0, 1].map((k) => (
        <mesh key={k} ref={(m) => (planeRefs.current[k] = m)} geometry={plane} material={material} castShadow />
      ))}
      {/* Parked aircraft on the apron. */}
      {[-40, -10, 20].map((x, k) => (
        <mesh key={`p${k}`} geometry={plane} material={material} position={[(AIRPORT.x0 + AIRPORT.x1) / 2 + x, terrain.sample(-320, -570) + 0.2, (AIRPORT.z0 + AIRPORT.z1) / 2 + 44]} rotation-y={Math.PI} />
      ))}
    </group>
  );
}
