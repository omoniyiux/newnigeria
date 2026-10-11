import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUILDINGS } from '../game/content/buildings';
import type { Building, DistrictId } from '../game/domain/types';
import { DISTRICT_IDS } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { CELL, GRID, GROUND_Y, cellAt, cellCenter, districtAt, isRoad } from '../game/world/grid';
import { Geo, PART, h01 } from './geo';
import { buildingCenter } from './BuildingLayer';
import { humanGeometry, makeHumanMaterial, setHumanColors } from './humans';
import { sharedUniforms } from './materials';

/** Cells with an active police checkpoint; traffic stops there. Shared with Traffic. */
export const roadActorState = { checkpoints: new Set<string>() };

function barrierGeo(): THREE.BufferGeometry {
  const g = new Geo();
  for (const x of [-1.5, 1.5]) {
    g.cyl(x, 0, 0, 0.32, 0.9, 10, 0x2a5fa8, PART.fixed);
    g.cyl(x, 0.3, 0, 0.33, 0.08, 10, 0xf2f2f2, PART.fixed);
  }
  g.box(-1.9, 0.82, -0.05, 1.9, 0.95, 0.05, 0xd8c070);
  for (let k = 0; k < 4; k++) g.box(-1.6 + k * 0.9, 0.84, -0.06, -1.2 + k * 0.9, 0.93, 0.06, 0xc8372d);
  for (const x of [-0.6, 0.4]) g.cyl(x, 0, 0.9, 0.38, 0.22, 10, 0x1c1c1c, PART.fixed, 0.38);
  // Patrol van parked by the roadside.
  g.with(0, 0, -2.6, Math.PI / 2, () => {
    g.box(-0.6, 0.25, -1.4, 0.6, 1.2, 1.4, 0x1c2a4a);
    g.box(-0.62, 0.8, -0.2, 0.62, 1.15, 1.2, 0x3c5260, PART.glass);
    g.box(-0.55, 1.2, -0.3, 0.55, 1.28, 0.3, 0x2a66b3);
    for (const [x, z] of [[-0.55, 0.9], [0.55, 0.9], [-0.55, -0.9], [0.55, -0.9]]) g.cbox(x, 0, z, 0.15, 0.45, 0.45, 0x111111);
  });
  return g.toGeometry();
}

const MAX_POLICE = 90;
const MAX_AGBERO = 140;
const MAX_BARRIERS = 30;

export function RoadActors({ buildings }: { buildings: Building[] }) {
  const grid = useGame((s) => s.game!.grid);
  // Re-place actors when the district levels move by a meaningful step.
  const levels = useGame((s) =>
    s.game ? DISTRICT_IDS.map((d) => `${Math.round(s.game!.metrics.districts[d].harassment * 10)}:${Math.round(s.game!.metrics.districts[d].extortion * 10)}`).join(',') : '',
  );

  const meshes = useMemo(() => {
    const mat = makeHumanMaterial(false, sharedUniforms.uTime);
    const police = new THREE.InstancedMesh(humanGeometry('police', false), mat, MAX_POLICE);
    setHumanColors(police, MAX_POLICE, 5, { top: 0x1a1f2a, low: 0x1a1f2a });
    const agbero = new THREE.InstancedMesh(humanGeometry('agbero', false), mat, MAX_AGBERO);
    setHumanColors(agbero, MAX_AGBERO, 9);
    const barrier = new THREE.InstancedMesh(barrierGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), MAX_BARRIERS);
    for (const m of [police, agbero, barrier]) {
      m.count = 0;
      m.castShadow = m === barrier;
      m.frustumCulled = false;
    }
    return { police, agbero, barrier };
  }, []);
  useEffect(() => () => Object.values(meshes).forEach((m) => m.dispose()), [meshes]);

  useEffect(() => {
    const game = useGame.getState().game;
    if (!game) return;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const s = new THREE.Vector3(1.15, 1.15, 1.15);
    const one = new THREE.Vector3(1, 1, 1);
    const checkpoints = new Set<string>();
    let np = 0, nb = 0, na = 0;

    // Police checkpoints on main roads, more where harassment is high.
    for (const d of DISTRICT_IDS) {
      const har = game.metrics.districts[d].harassment;
      const n = Math.round(har * 5);
      const cells: [number, number][] = [];
      for (let j = 0; j < GRID; j++)
        for (let i = 0; i < GRID; i++) {
          if (districtAt(i, j) !== d || !isRoad(cellAt(grid, i, j))) continue;
          const horiz = isRoad(cellAt(grid, i - 1, j)) && isRoad(cellAt(grid, i + 1, j)) && !isRoad(cellAt(grid, i, j - 1)) && !isRoad(cellAt(grid, i, j + 1));
          const vert = isRoad(cellAt(grid, i, j - 1)) && isRoad(cellAt(grid, i, j + 1)) && !isRoad(cellAt(grid, i - 1, j)) && !isRoad(cellAt(grid, i + 1, j));
          if (horiz || vert) cells.push([i, j]);
        }
      cells.sort((a, b) => (cellAt(grid, b[0], b[1]) === 'arterial' ? 1 : 0) - (cellAt(grid, a[0], a[1]) === 'arterial' ? 1 : 0) || h01(a[0] * 31 + a[1] * 17) - h01(b[0] * 31 + b[1] * 17));
      for (const [i, j] of cells.slice(0, n)) {
        if (nb >= MAX_BARRIERS) break;
        checkpoints.add(`${i},${j}`);
        const [cx, cz] = cellCenter(i, j);
        const horiz = isRoad(cellAt(grid, i - 1, j));
        const rot = horiz ? Math.PI / 2 : 0;
        q.setFromAxisAngle(up, rot);
        // Barrier half across the right-hand lane.
        const ox = horiz ? 0 : 1.4, oz = horiz ? 1.4 : 0;
        m4.compose(p.set(cx + ox, GROUND_Y + 0.04, cz + oz), q, one);
        meshes.barrier.setMatrixAt(nb++, m4);
        for (let k = 0; k < 3 && np < MAX_POLICE; k++) {
          const lx = (k - 1) * 1.1;
          q.setFromAxisAngle(up, rot + (k === 1 ? Math.PI : 0) + h01(i + j + k) * 0.6);
          m4.compose(p.set(cx + (horiz ? lx : 2.6), GROUND_Y + 0.04, cz + (horiz ? 2.6 : lx)), q, s);
          meshes.police.setMatrixAt(np++, m4);
        }
      }
    }
    roadActorState.checkpoints = checkpoints;

    // Agberos crowd parks, stops and markets in proportion to tout extortion.
    for (const b of buildings) {
      const def = BUILDINGS[b.kind];
      if (!(b.kind === 'busStop' || b.kind === 'motorPark' || b.kind === 'market')) continue;
      const ext = game.metrics.districts[b.district as DistrictId].extortion;
      const n = Math.round(ext * (b.kind === 'busStop' ? 5 : 9));
      const [cx, cz] = buildingCenter(b);
      const dir = [[0, 1], [1, 0], [0, -1], [-1, 0]][b.facing];
      const edge = (b.facing % 2 === 0 ? b.d : b.w) * CELL * 0.5 + 0.6;
      for (let k = 0; k < n && na < MAX_AGBERO; k++) {
        const spread = (k - n / 2) * 0.9;
        const x = cx + dir[0] * edge + dir[1] * spread;
        const z = cz + dir[1] * edge + dir[0] * spread;
        q.setFromAxisAngle(up, Math.atan2(dir[0], dir[1]) + (h01(k * 13 + b.colorSeed) - 0.5) * 1.6);
        m4.compose(p.set(x, GROUND_Y + 0.16, z), q, s);
        meshes.agbero.setMatrixAt(na++, m4);
      }
      void def;
    }
    meshes.police.count = np;
    meshes.agbero.count = na;
    meshes.barrier.count = nb;
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
  }, [levels, grid, buildings, meshes]);

  return (
    <group>
      <primitive object={meshes.barrier} />
      <primitive object={meshes.police} />
      <primitive object={meshes.agbero} />
    </group>
  );
}
