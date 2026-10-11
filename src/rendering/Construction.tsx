import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PROJECT_BY_ID } from '../game/content/projects';
import type { DistrictId, GameState } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { projectProgress } from '../game/simulation/projects';
import { CELL, GRID, GROUND_Y, cellAt, cellCenter, districtAt, isRoad } from '../game/world/grid';
import { Geo, PART, h01 } from './geo';
import { buildingCenter, visualVariant } from './BuildingLayer';
import { modelHeight } from './buildingModels';
import { civicSignUV } from './atlas';
import { getAtlas } from './atlas';

interface Site {
  key: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  crane: boolean;
  stage: 'procurement' | 'construction';
}

interface Works {
  key: string;
  cells: [number, number][];
}

function sitesFor(game: GameState): { sites: Site[]; works: Works[] } {
  const sites: Site[] = [];
  const works: Works[] = [];
  for (const p of game.projects) {
    if (p.stage !== 'procurement' && p.stage !== 'construction') continue;
    const def = PROJECT_BY_ID[p.defId];
    const bid = p.createdBuildingId ?? p.targetBuildingId;
    const b = bid ? game.buildings.find((x) => x.id === bid) : undefined;
    if (b) {
      const [x, z] = buildingCenter(b);
      const full = modelHeight(b.kind, visualVariant(b)) + 0.6;
      const h = p.createdBuildingId ? Math.max(0.8, full * projectProgress(p) + 1) : full;
      sites.push({ key: p.id, x, z, w: b.w * CELL, d: b.d * CELL, h, crane: b.w * b.d >= 2 || full > 6, stage: p.stage });
    } else if (p.cells?.length) {
      works.push({ key: p.id, cells: p.cells });
    } else if (def.mode === 'program' && p.stage === 'construction') {
      const cells: [number, number][] = [];
      const want = def.category === 'resilience' || def.category === 'housing' ? 5 : 4;
      for (let k = 0; k < 400 && cells.length < want; k++) {
        const i = Math.floor(h01(k * 13 + p.id.length * 7 + p.startedTick) * GRID);
        const j = Math.floor(h01(k * 29 + p.startedTick * 3) * GRID);
        if (isRoad(cellAt(game.grid, i, j)) && districtAt(i, j) === (p.district as DistrictId)) cells.push([i, j]);
      }
      works.push({ key: p.id, cells });
    }
  }
  return { sites, works };
}

function scaffold(g: Geo, w: number, d: number, h: number) {
  const x0 = -w / 2 + 0.2, x1 = w / 2 - 0.2, z0 = -d / 2 + 0.2, z1 = d / 2 - 0.2;
  const pole = 0x9aa0a6;
  const plank = 0x8a6a45;
  const nx = Math.max(2, Math.round((x1 - x0) / 2));
  const nz = Math.max(2, Math.round((z1 - z0) / 2));
  for (let k = 0; k <= nx; k++) {
    const x = x0 + ((x1 - x0) * k) / nx;
    g.cbox(x, 0, z0, 0.08, h, 0.08, pole);
    g.cbox(x, 0, z1, 0.08, h, 0.08, pole);
  }
  for (let k = 1; k < nz; k++) {
    const z = z0 + ((z1 - z0) * k) / nz;
    g.cbox(x0, 0, z, 0.08, h, 0.08, pole);
    g.cbox(x1, 0, z, 0.08, h, 0.08, pole);
  }
  for (let y = 1.6; y < h; y += 1.6) {
    g.box(x0, y, z0 - 0.3, x1, y + 0.06, z0 + 0.1, plank);
    g.box(x0, y, z1 - 0.1, x1, y + 0.06, z1 + 0.3, plank);
    g.box(x0 - 0.3, y, z0, x0 + 0.1, y + 0.06, z1, plank);
    g.box(x1 - 0.1, y, z0, x1 + 0.3, y + 0.06, z1, plank);
  }
  // safety netting on one face
  g.box(x0, 0.2, z1 + 0.32, x1, h - 0.2, z1 + 0.35, 0x2f9e6a, PART.glass);
}

function hoarding(g: Geo, w: number, d: number) {
  const x0 = -w / 2 - 0.1, x1 = w / 2 + 0.1, z0 = -d / 2 - 0.1, z1 = d / 2 + 0.1;
  const c = 0x2a66b3;
  g.box(x0, 0, z0, x1, 1.5, z0 + 0.08, c);
  g.box(x0, 0, z1 - 0.08, -0.8, 1.5, z1, c);
  g.box(0.8, 0, z1 - 0.08, x1, 1.5, z1, c);
  g.box(x0, 0, z0, x0 + 0.08, 1.5, z1, c);
  g.box(x1 - 0.08, 0, z0, x1, 1.5, z1, c);
  g.box(-0.9, 0.2, z1 + 0.02, 0.9, 1.3, z1 + 0.06, 0xf2f0ea);
}

function siteGeometry(s: Site): THREE.BufferGeometry {
  const g = new Geo();
  hoarding(g, s.w, s.d);
  if (s.stage === 'construction') scaffold(g, s.w, s.d, s.h);
  else {
    g.cbox(-s.w / 2 + 1.2, 0, s.d / 2 - 1.2, 0.1, 2.4, 0.1, 0x5a3b22);
    g.with(-s.w / 2 + 1.2, 1.7, s.d / 2 - 1.15, 0, () => g.quad([-0.8, 0, 0], [0.8, 0, 0], [0.8, 0.6, 0], [-0.8, 0.6, 0], 0xffffff, PART.sign, civicSignUV('housing')));
  }
  // materials stockpile
  for (let k = 0; k < 3; k++) g.box(s.w / 2 - 2.2, k * 0.3, -s.d / 2 + 0.8, s.w / 2 - 0.9, k * 0.3 + 0.28, -s.d / 2 + 1.6, 0xa9a59c);
  g.cone(-s.w / 2 + 1.4, 0, -s.d / 2 + 1.4, 0.9, 0.7, 7, 0xd8bb88);
  return g.toGeometry();
}

function craneParts() {
  const mast = new Geo();
  mast.cbox(0, 0, 0, 0.7, 16, 0.7, 0xf2c230);
  for (let y = 1; y < 16; y += 1.4) mast.cbox(0, y, 0, 0.78, 0.08, 0.78, 0xd4a020);
  const jib = new Geo();
  jib.box(-3.5, 0, -0.3, 13, 0.7, 0.3, 0xf2c230);
  jib.box(-3.5, -0.4, -0.6, -1.5, 0.4, 0.6, 0x666666);
  jib.cbox(0, 0, 0, 1.2, 1.4, 1.2, 0xe8e2d6);
  jib.cbox(0, 0.7, 0, 0.12, 3, 0.12, 0xd4a020);
  jib.cbox(9, -6, 0, 0.04, 6, 0.04, 0x222222);
  jib.cbox(9, -6.6, 0, 0.9, 0.6, 0.9, 0x8a6a45);
  return { mast: mast.toGeometry(), jib: jib.toGeometry() };
}

function worksGeometry(): THREE.BufferGeometry {
  const g = new Geo();
  for (let k = 0; k < 5; k++) g.cone(-2.4 + k * 1.2, 0, 1.6, 0.22, 0.6, 6, k % 2 ? 0xf2f2f2 : 0xe36a2e);
  g.box(-2.8, 0, -0.2, 2.8, 0.9, 0.0, 0xe36a2e);
  g.box(-2.8, 0.3, -0.21, 2.8, 0.55, 0.01, 0xf2f2f2);
  // excavator
  g.box(-1.0, 0.3, -2.4, 0.6, 1.2, -1.0, 0xf2c230);
  g.box(-1.1, 0, -2.6, 0.7, 0.35, -0.8, 0x333333);
  g.box(-0.9, 1.2, -2.3, -0.1, 2.0, -1.5, 0x2a3138, PART.glass);
  g.box(0.5, 1.0, -1.9, 2.8, 1.3, -1.6, 0xf2c230);
  g.box(2.6, 0.1, -2.0, 3.2, 1.2, -1.5, 0x444444);
  // dug trench
  g.box(-2.5, 0.0, 2.3, 2.5, 0.06, 3.1, 0x5a3e28);
  return g.toGeometry();
}

export function Construction() {
  const game = useGame((s) => s.game);
  const data = useMemo(() => (game ? sitesFor(game) : { sites: [], works: [] }), [game]);
  const geos = useMemo(() => data.sites.map((s) => ({ s, geo: siteGeometry(s) })), [data]);
  const crane = useMemo(() => craneParts(), []);
  const works = useMemo(() => worksGeometry(), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, map: getAtlas(), roughness: 0.8 }), []);
  const jibs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    jibs.current.forEach((m, k) => {
      if (m) m.rotation.y = Math.sin(clock.elapsedTime * 0.15 + k * 2) * 1.6;
    });
  });

  return (
    <group>
      {geos.map(({ s, geo }, k) => (
        <group key={s.key} position={[s.x, GROUND_Y, s.z]}>
          <mesh geometry={geo} material={material} castShadow receiveShadow />
          {s.crane && s.stage === 'construction' && (
            <group position={[-s.w / 2 - 1.2, 0, -s.d / 2 - 1.2]}>
              <mesh geometry={crane.mast} material={material} castShadow />
              <mesh ref={(m) => (jibs.current[k] = m)} geometry={crane.jib} material={material} position={[0, 16, 0]} castShadow />
            </group>
          )}
        </group>
      ))}
      {data.works.flatMap((w) =>
        w.cells.map(([i, j], k) => {
          const [x, z] = cellCenter(i, j);
          const vertical = isRoad(cellAt(game!.grid, i, j - 1)) || isRoad(cellAt(game!.grid, i, j + 1));
          return <mesh key={`${w.key}-${k}`} geometry={works} material={material} position={[x, GROUND_Y + 0.04, z]} rotation-y={vertical ? Math.PI / 2 : 0} castShadow />;
        }),
      )}
    </group>
  );
}
