import { useMemo } from 'react';
import * as THREE from 'three';
import { HALF } from '../game/world/grid';
import { createNoise2D } from '../game/world/noise';
import { WORLD, type TerrainData } from '../game/world/terrain';

const SEGS = 400;

export function Terrain({ terrain }: { terrain: TerrainData }) {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(WORLD, WORLD, SEGS, SEGS);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const { noise } = createNoise2D(99);
    const c = new THREE.Color();
    const sand = new THREE.Color(0xe2cf9c);
    const wetSand = new THREE.Color(0xb59e70);
    const seabed = new THREE.Color(0x9c8a62);
    const deep = new THREE.Color(0x5d5a48);
    const grassA = new THREE.Color(0x6e9a3c);
    const grassB = new THREE.Color(0x8aae4c);
    const forest = new THREE.Color(0x3f6b2a);
    const rock = new THREE.Color(0x8b8470);
    const laterite = new THREE.Color(0x9c7552);
    const tmp = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k);
      const z = pos.getZ(k);
      const h = terrain.sample(x, z);
      pos.setY(k, h);
      const s = terrain.sdfAt(x, z);
      const inCity = Math.abs(x) < HALF + 2 && Math.abs(z) < HALF + 2;
      const n = noise(x * 0.02, z * 0.02) * 0.5 + 0.5;
      const n2 = noise(x * 0.08 + 7, z * 0.08) * 0.5 + 0.5;
      if (s <= 0) {
        c.copy(wetSand).lerp(seabed, Math.min(1, -s / 20)).lerp(deep, Math.min(1, Math.max(0, (-h - 3) / 8)));
      } else if (inCity) {
        c.copy(laterite).lerp(grassA, n * 0.4);
      } else if (s < 14 && h < 1.6) {
        c.copy(sand).lerp(wetSand, Math.max(0, 1 - s / 4));
      } else {
        c.copy(grassA).lerp(grassB, n2 * 0.6);
        const forestT = Math.min(1, Math.max(0, (h - 3) / 14)) * (0.5 + 0.5 * n);
        c.lerp(forest, forestT);
        // steep slopes read as rock
        const dx = terrain.sample(x + 3, z) - terrain.sample(x - 3, z);
        const dz = terrain.sample(x, z + 3) - terrain.sample(x, z - 3);
        const slope = Math.hypot(dx, dz) / 6;
        if (slope > 0.55) c.lerp(rock, Math.min(1, (slope - 0.55) * 2));
        if (s < 22) c.lerp(tmp.copy(sand), Math.max(0, 1 - (s - 14) / 8) * 0.6);
      }
      colors[k * 3] = c.r;
      colors[k * 3 + 1] = c.g;
      colors[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [terrain]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.96} metalness={0} />
    </mesh>
  );
}
