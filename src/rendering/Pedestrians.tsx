import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Building } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { GRID, GROUND_Y, cellAt, cellCenter, isRoad } from '../game/world/grid';
import { Rng } from '../game/simulation/rng';
import { Geo } from './geo';
import { buildingCenter } from './BuildingLayer';
import { sharedUniforms } from './materials';

// Parts: 1 top clothing, 2 lower clothing / wrapper, 3 skin, 0 fixed. aLimb: -1 left, +1 right, 2 arms.
function personGeo(female: boolean): THREE.BufferGeometry {
  const g = new Geo();
  const limb: number[] = [];
  const mark = (v: number, before: number) => {
    const added = g.vertexCount - before;
    for (let k = 0; k < added; k++) limb.push(v);
  };
  let n = g.vertexCount;
  if (female) {
    g.box(-0.16, 0.08, -0.1, 0.16, 0.46, 0.1, 0xffffff, 2); // wrapper
    mark(0, n);
    n = g.vertexCount;
    g.box(-0.12, 0, -0.06, -0.02, 0.1, 0.06, 0x3a2a20, 3);
    mark(-1, n);
    n = g.vertexCount;
    g.box(0.02, 0, -0.06, 0.12, 0.1, 0.06, 0x3a2a20, 3);
    mark(1, n);
  } else {
    g.box(-0.13, 0, -0.07, -0.02, 0.44, 0.07, 0xffffff, 2);
    mark(-1, n);
    n = g.vertexCount;
    g.box(0.02, 0, -0.07, 0.13, 0.44, 0.07, 0xffffff, 2);
    mark(1, n);
  }
  n = g.vertexCount;
  g.box(-0.15, 0.44, -0.09, 0.15, 0.76, 0.09, 0xffffff, 1);
  mark(0, n);
  n = g.vertexCount;
  g.box(-0.21, 0.46, -0.05, -0.15, 0.74, 0.05, 0xffffff, 3);
  g.box(0.15, 0.46, -0.05, 0.21, 0.74, 0.05, 0xffffff, 3);
  mark(2, n);
  n = g.vertexCount;
  g.box(-0.035, 0.76, -0.035, 0.035, 0.8, 0.035, 0xffffff, 3);
  g.box(-0.08, 0.8, -0.08, 0.08, 0.96, 0.09, 0xffffff, 3);
  if (female) {
    g.box(-0.11, 0.92, -0.11, 0.11, 1.06, 0.1, 0xffffff, 1); // gele
    g.box(-0.05, 1.02, -0.13, 0.13, 1.1, 0.06, 0xffffff, 1);
  } else {
    g.box(-0.09, 0.95, -0.09, 0.09, 1.0, 0.09, 0xffffff, 2); // cap
  }
  mark(0, n);
  const geo = g.toGeometry();
  geo.setAttribute('aLimb', new THREE.Float32BufferAttribute(limb, 1));
  return geo;
}

function makePersonMaterial(animate: boolean) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
attribute float aPart;
attribute float aLimb;
attribute vec3 iTop;
attribute vec3 iLow;
attribute vec3 iSkin;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
${animate ? `vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
float ph = uTime * 9.0 + ip.x * 3.1 + ip.z * 1.7;
float sw = sin(ph);
if (aLimb > -1.5 && aLimb < -0.5) transformed.z += sw * 0.14 * (1.0 - position.y / 0.46);
if (aLimb > 0.5 && aLimb < 1.5) transformed.z -= sw * 0.14 * (1.0 - position.y / 0.46);
if (aLimb > 1.5) transformed.z += (position.x > 0.0 ? sw : -sw) * 0.08;
transformed.y += abs(cos(ph)) * 0.03;` : ''}`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
if (aPart > 0.5 && aPart < 1.5) vColor.rgb *= iTop;
else if (aPart > 1.5 && aPart < 2.5) vColor.rgb *= iLow;
else if (aPart > 2.5 && aPart < 3.5) vColor.rgb *= iSkin;`,
      );
  };
  m.customProgramCacheKey = () => `person-${animate}`;
  return m;
}

const TOPS = [0xc8372d, 0x2a66b3, 0xf2c230, 0x1f8a55, 0xffffff, 0x7b3fa0, 0xe36a2e, 0x1c1c1c, 0xe07aa5, 0x14857a, 0xf2f0ea, 0x3b4a8a];
const LOWS = [0x2b2b2b, 0x3a4a6a, 0x8a6a45, 0xc8372d, 0x1f6fb3, 0xe8b322, 0x5a2a6a, 0x1f8a55, 0xf2f0ea];
const SKINS = [0x5a3a26, 0x6e4630, 0x7e5236, 0x4a2e1e, 0x8a5c3c, 0x623e2a];

interface Walker {
  ci: number; cj: number; ni: number; nj: number; t: number; side: number; speed: number; x: number; z: number; yaw: number;
}

const MAX_WALK = 520;
const MAX_IDLE = 360;

function instAttrs(mesh: THREE.InstancedMesh, n: number, rng: Rng) {
  const top = new Float32Array(n * 3), low = new Float32Array(n * 3), skin = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let k = 0; k < n; k++) {
    c.setHex(TOPS[Math.floor(rng.next() * TOPS.length)]);
    top.set([c.r, c.g, c.b], k * 3);
    c.setHex(LOWS[Math.floor(rng.next() * LOWS.length)]);
    low.set([c.r, c.g, c.b], k * 3);
    c.setHex(SKINS[Math.floor(rng.next() * SKINS.length)]);
    skin.set([c.r, c.g, c.b], k * 3);
  }
  mesh.geometry.setAttribute('iTop', new THREE.InstancedBufferAttribute(top, 3));
  mesh.geometry.setAttribute('iLow', new THREE.InstancedBufferAttribute(low, 3));
  mesh.geometry.setAttribute('iSkin', new THREE.InstancedBufferAttribute(skin, 3));
}

export function Pedestrians({ buildings }: { buildings: Building[] }) {
  const grid = useGame((s) => s.game!.grid);
  const meshes = useMemo(() => {
    const rng = new Rng(5);
    const walkMat = makePersonMaterial(true);
    const idleMat = makePersonMaterial(false);
    const out: THREE.InstancedMesh[] = [];
    for (const female of [false, true]) {
      for (const idle of [false, true]) {
        const base = personGeo(female);
        const mesh = new THREE.InstancedMesh(base, idle ? idleMat : walkMat, idle ? MAX_IDLE : MAX_WALK);
        instAttrs(mesh, idle ? MAX_IDLE : MAX_WALK, rng);
        mesh.count = 0;
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        out.push(mesh);
      }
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
  const scl = useMemo(() => new THREE.Vector3(1, 1, 1), []);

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
    const target = Math.round(Math.min(MAX_WALK * 2 - 20, (game.metrics.city.population / 55) * q2));
    const list = walkers.current;
    while (list.length < target) {
      const [i, j] = nodes[Math.floor(rng.current.next() * nodes.length)];
      const nb = neighbours(i, j);
      const [ni, nj] = nb[0] ?? [i, j];
      list.push({ ci: i, cj: j, ni, nj, t: rng.current.next(), side: rng.current.chance(0.5) ? 1 : -1, speed: rng.current.range(0.7, 1.15), x: 0, z: 0, yaw: 0 });
    }
    if (list.length > target) list.length = target;
    const flow = st.speed === 0 ? 0.5 : 1;
    let c0 = 0, c1 = 0;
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
      const mesh = k % 2 ? meshes[2] : meshes[0];
      const idx = k % 2 ? c1++ : c0++;
      if (idx >= MAX_WALK) continue;
      q.setFromAxisAngle(up, w.yaw);
      m4.compose(pos.set(w.x, GROUND_Y + 0.16, w.z), q, scl);
      mesh.setMatrixAt(idx, m4);
    }
    meshes[0].count = Math.min(MAX_WALK, c0);
    meshes[2].count = Math.min(MAX_WALK, c1);
    meshes[0].instanceMatrix.needsUpdate = true;
    meshes[2].instanceMatrix.needsUpdate = true;
  });

  // Idle crowds only change when buildings or market health change.
  const health = useGame((s) => Math.round((s.game?.metrics.districts.oja.businessHealth ?? 0.5) * 10));
  useEffect(() => {
    let a = 0, b = 0;
    const t = 0.5 + health / 20;
    idleSpots.forEach((sp, k) => {
      if (sp.weight === 'market' && (k % 10) / 10 > t) return;
      const mesh = k % 2 ? meshes[3] : meshes[1];
      const idx = k % 2 ? b++ : a++;
      if (idx >= MAX_IDLE) return;
      q.setFromAxisAngle(up, sp.yaw);
      m4.compose(pos.set(sp.x, GROUND_Y + 0.06, sp.z), q, scl);
      mesh.setMatrixAt(idx, m4);
    });
    meshes[1].count = Math.min(MAX_IDLE, a);
    meshes[3].count = Math.min(MAX_IDLE, b);
    meshes[1].instanceMatrix.needsUpdate = true;
    meshes[3].instanceMatrix.needsUpdate = true;
  }, [idleSpots, meshes, health, m4, q, up, pos, scl]);

  return (
    <group>
      {meshes.map((m, k) => (
        <primitive key={k} object={m} />
      ))}
    </group>
  );
}
