import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { HALF } from '../game/world/grid';
import { createNoise2D } from '../game/world/noise';
import { AIRPORT, onIslands, type TerrainData } from '../game/world/terrain';
import { Rng } from '../game/simulation/rng';
import { Geo, PART } from './geo';
import { corridorDistance } from './corridors';
import { externalRoutes } from './Scenery';

function distToRoutes(x: number, z: number, routes: THREE.Vector3[][]): number {
  let best = Infinity;
  for (const pts of routes) {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      const abx = b.x - a.x, abz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1)));
      const d = Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t));
      if (d < best) best = d;
    }
  }
  return best;
}

function cityDist(x: number, z: number) {
  return Math.max(Math.abs(x) - HALF, Math.abs(z) - HALF);
}

function onIslandCore(x: number, z: number) {
  return onIslands(x, z) || (x > AIRPORT.x0 - 15 && x < AIRPORT.x1 + 15 && z > AIRPORT.z0 - 15 && z < AIRPORT.z1 + 15);
}

function boulderGeo(seed: number): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(1, 1);
  const p = g.getAttribute('position');
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const n = 1 + 0.22 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed) + 0.12 * Math.sin(y * 5 + seed * 2);
    p.setXYZ(k, x * n * 1.25, Math.max(-0.3, y * n * 0.72), z * n);
  }
  g.computeVertexNormals();
  return g;
}

function houseGeo(kind: number): { walls: THREE.BufferGeometry; roof: THREE.BufferGeometry } {
  const w = new Geo();
  const r = new Geo();
  if (kind === 0) {
    w.box(-2, 0, -1.6, 2, 2.0, 1.6, 0xffffff);
    w.facadeQuad(0, -2, -1.6, 2, 1.6, -0.3, 0, 0.3, 1.5, 0x5b3a22, PART.fixed);
    w.windows(-2, -1.6, 2, 1.6, 0, 1, 2, 1.4, 0.6, 0.6, 0x3a3f45, PART.fixed, [0, 1, 3]);
    r.gable(-2, -1.6, 2, 1.6, 2.0, 0.9, 0xffffff, PART.fixed, 'x', 0.3);
  } else if (kind === 1) {
    w.box(-2.6, 0, -2.4, 2.6, 3.2, 2.0, 0xffffff);
    w.windows(-2.6, -2.4, 2.6, 2.0, 0, 2, 1.6, 1.3, 0.7, 0.8, 0x3c5260, PART.fixed);
    r.hip(-2.6, -2.4, 2.6, 2.0, 3.2, 1.2, 0xffffff, PART.fixed, 0.35);
  } else {
    w.box(-3.5, 0, -1.8, 3.5, 2.2, 1.8, 0xffffff);
    for (let k = 0; k < 4; k++) w.facadeQuad(0, -3.5, -1.8, 3.5, 1.8, -3 + k * 1.8, 0, -2.4 + k * 1.8, 1.6, 0x4a5a6a, PART.fixed);
    r.gable(-3.5, -1.8, 3.5, 1.8, 2.2, 0.7, 0xffffff, PART.fixed, 'x', 0.3);
  }
  return { walls: w.toGeometry(), roof: r.toGeometry() };
}

const WALLS = [0xf0d49a, 0xe6a86e, 0xc5dca8, 0xf1ece0, 0xe49a82, 0x9cc4e2, 0xd8bc90, 0xc8c8c0];
const ROOFS = [0x8a4b2c, 0xb03224, 0x9aa1a6, 0x2f5fa8, 0x6e3d26, 0x2f7a45, 0xbf5a36];

export function Outskirts({ terrain }: { terrain: TerrainData }) {
  const data = useMemo(() => {
    const { noise, fbm } = createNoise2D(808);
    const routes = externalRoutes(terrain).map((r) => r.points);
    const forest = (x: number, z: number) => {
      const s = terrain.sdfAt(x, z);
      if (s < 22) return 0;
      if (cityDist(x, z) < 34) return 0;
      if (onIslandCore(x, z)) return 0;
      if (z > 330) return 0;
      const f = fbm(x * 0.0055 + 3, z * 0.0055, 4) * 0.5 + 0.5 + terrain.sample(x, z) * 0.012;
      const road = distToRoutes(x, z, routes);
      if (road < 22) return 0;
      return f > 0.5 ? Math.min(1, (f - 0.5) * 5) : 0;
    };

    // Peri-urban sprawl and fishing villages.
    const rng = new Rng(2024);
    const houses: { x: number; y: number; z: number; r: number; k: number; wall: number; roof: number }[] = [];
    for (let n = 0; n < 9000 && houses.length < 1700; n++) {
      const x = rng.range(-720, 720);
      const z = rng.range(-720, 720);
      const cd = cityDist(x, z);
      if (cd < 8) continue;
      const s = terrain.sdfAt(x, z);
      if (s < 6) continue;
      if (onIslandCore(x, z)) continue;
      if (forest(x, z) > 0.2) continue;
      const road = distToRoutes(x, z, routes);
      if (road < 7 || corridorDistance(terrain, x, z) < 12) continue;
      const nearCity = Math.max(0, 1 - cd / 260);
      const nearRoad = Math.max(0, 1 - road / 70);
      const cluster = noise(x * 0.012, z * 0.012) * 0.5 + 0.5;
      const p = 0.04 + nearCity * 0.55 + nearRoad * 0.4 * cluster + (cluster > 0.7 ? 0.3 : 0);
      if (!rng.chance(Math.min(0.95, p))) continue;
      const slope = Math.abs(terrain.sample(x + 3, z) - terrain.sample(x - 3, z)) + Math.abs(terrain.sample(x, z + 3) - terrain.sample(x, z - 3));
      if (slope > 2.2) continue;
      houses.push({
        x, z, y: terrain.sample(x, z) - 0.05,
        r: Math.round(rng.range(0, 4)) * (Math.PI / 2) + rng.range(-0.15, 0.15),
        k: rng.chance(0.55) ? 0 : rng.chance(0.6) ? 1 : 2,
        wall: WALLS[rng.int(0, WALLS.length - 1)],
        roof: ROOFS[rng.int(0, ROOFS.length - 1)],
      });
    }

    // Farm plots on gentle land north-west of the district.
    const farm = new Geo();
    for (let n = 0; n < 60; n++) {
      const x = rng.range(-700, -220);
      const z = rng.range(-700, 120);
      if (forest(x, z) > 0 || terrain.sdfAt(x, z) < 20 || distToRoutes(x, z, routes) < 12 || corridorDistance(terrain, x, z) < 16) continue;
      const w = rng.range(18, 40), d = rng.range(14, 30);
      const ang = rng.range(0, Math.PI);
      const rows = Math.floor(d / 2.2);
      const colors = [0x6f8f2f, 0x8aa63a, 0xa88a4a, 0x5d7f2a, 0xb6a35a];
      const base = colors[n % colors.length];
      farm.with(x, 0, z, ang, () => {
        for (let r = 0; r < rows; r++) {
          const lz = -d / 2 + r * 2.2;
          const y = terrain.sample(x, z) + 0.12;
          farm.box(-w / 2, y, lz, w / 2, y + 0.18, lz + 1.4, r % 2 ? base : 0x7a5a3a, PART.fixed);
        }
      });
    }

    // Boulders on cliff tops, slopes and rocky shores.
    const rocks: { x: number; y: number; z: number; s: number; r: number }[] = [];
    for (let n = 0; n < 16000 && rocks.length < 1400; n++) {
      const x = rng.range(-740, 740), z = rng.range(-740, 740);
      if (cityDist(x, z) < 30 || onIslandCore(x, z)) continue;
      const s = terrain.sdfAt(x, z);
      if (s < -3) continue;
      const slope = Math.abs(terrain.sample(x + 2, z) - terrain.sample(x - 2, z)) + Math.abs(terrain.sample(x, z + 2) - terrain.sample(x, z - 2));
      const shore = s < 8;
      if (!(slope > 2.2 || (shore && rng.chance(0.08)) || rng.chance(0.012))) continue;
      if (distToRoutes(x, z, routes) < 8 || corridorDistance(terrain, x, z) < 8) continue;
      rocks.push({ x, z, y: terrain.sample(x, z) - 0.4, s: rng.range(0.8, slope > 2.2 ? 4.5 : 2.4), r: rng.range(0, Math.PI * 2) });
    }

    return { houses, farm: farm.toGeometry(), rocks };
  }, [terrain]);

  const houseMeshes = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const out: THREE.InstancedMesh[] = [];
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    for (let k = 0; k < 3; k++) {
      const geo = houseGeo(k);
      const list = data.houses.filter((h) => h.k === k);
      if (!list.length) continue;
      const walls = new THREE.InstancedMesh(geo.walls, mat, list.length);
      const roofs = new THREE.InstancedMesh(geo.roof, mat, list.length);
      list.forEach((h, i) => {
        m.makeRotationY(h.r);
        m.setPosition(h.x, h.y, h.z);
        walls.setMatrixAt(i, m);
        roofs.setMatrixAt(i, m);
        walls.setColorAt(i, col.setHex(h.wall));
        roofs.setColorAt(i, col.setHex(h.roof));
      });
      for (const mesh of [walls, roofs]) {
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        out.push(mesh);
      }
    }
    return out;
  }, [data]);

  const rockMesh = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.95, flatShading: true });
    const mesh = new THREE.InstancedMesh(boulderGeo(3), mat, Math.max(1, data.rocks.length));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    data.rocks.forEach((r, k) => {
      q.setFromEuler(new THREE.Euler(0, r.r, (k % 5) * 0.08));
      m.compose(new THREE.Vector3(r.x, r.y, r.z), q, new THREE.Vector3(r.s, r.s * (0.7 + (k % 3) * 0.2), r.s * 0.9));
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, col.setHSL(0.08 + (k % 4) * 0.01, 0.12 + (k % 3) * 0.04, 0.42 + (k % 5) * 0.04));
    });
    mesh.count = data.rocks.length;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  }, [data]);

  useEffect(() => () => {
    houseMeshes.forEach((m) => m.dispose());
  }, [data, houseMeshes]);

  return (
    <group>
      {houseMeshes.map((m, k) => (
        <primitive key={k} object={m} />
      ))}
      <primitive object={rockMesh} />
      <mesh geometry={data.farm} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} />
      </mesh>
    </group>
  );
}
