import * as THREE from 'three';
import type { Archetype, Building } from '../game/domain/types';
import { BUILDINGS } from '../game/content/buildings';
import { DISTRICTS } from '../game/content/districts';

const WALLS: Record<Archetype, number[]> = {
  established: [0xf0d49a, 0xe6a86e, 0xc5dca8, 0xf1ece0, 0xe49a82, 0x9cc4e2, 0xf2c650, 0xd8b8e0],
  mixedUse: [0xf0c878, 0xe08c5c, 0xa8c8e8, 0xf0ece0, 0xc8a8dc, 0x98d0ac, 0xf09c80, 0xf2d878],
  planned: [0xf5f4f0, 0xe9e4da, 0xdcd8d0, 0xcfd4d8, 0xf0e6d4, 0xe2d7c6],
  industrial: [0xc4c9cc, 0xb8c4cf, 0xd9d3c4, 0x9fb3c2, 0xc9b49a, 0xd1d6c6],
  market: [0xf2c45a, 0xe5804a, 0x88c4a4, 0xf2ece0, 0xd98cc0, 0x90b8e8, 0xf4d880],
  underserved: [0xd8bc90, 0xa4bccc, 0xe0a870, 0xb8d0a0, 0xc8c8c0, 0x98b4d6, 0xd89878],
};

const ROOFS: Record<Archetype, number[]> = {
  established: [0x8a4b2c, 0xb03224, 0xbf5a36, 0x2f7a45, 0x7a4a2e, 0x2f5fa8, 0x9a4a2a],
  mixedUse: [0xb03224, 0x2f5fa8, 0x2f7a45, 0x8a9096, 0x8a4b2c, 0xa04020],
  planned: [0x4b5560, 0xb5583a, 0x8e9499, 0x5d4b3e, 0xa8362a],
  industrial: [0x9aa1a6, 0x7f8a92, 0x8a4b2c, 0x2f62a3],
  market: [0x9aa1a6, 0x8a4b2c, 0xa8362a, 0x2f62a3],
  underserved: [0x8a4b2c, 0x6e3d26, 0x9aa1a6, 0x7c5a44, 0x8a4b2c, 0xa06a48],
};

const tmp = new THREE.Color();
const grime = new THREE.Color(0x6a6052);

export function buildingColors(b: Building, out: { wall: THREE.Color; roof: THREE.Color }) {
  const arch = DISTRICTS[b.district].archetype;
  const def = BUILDINGS[b.kind];
  let walls = WALLS[arch];
  if (b.kind === 'stilt') walls = [0x8a6a4a, 0x9a7a55, 0x6f8fa8, 0xa88a62, 0x7f9a7a];
  if (b.kind === 'warehouse' || b.kind === 'factory') walls = WALLS.industrial;
  if (def.category === 'community') walls = [0xf6f3ea, 0xf2ead6, 0xeef0f2];
  const roofs = ROOFS[arch];
  out.wall.setHex(walls[b.colorSeed % walls.length]);
  out.roof.setHex(roofs[Math.floor(b.colorSeed / 7) % roofs.length]);
  // Neglect shows as grime and faded paint.
  out.wall.lerp(tmp.setHex(0xd8cfc0), 0.18);
  // Sun-faded roofing: pure paint colours weather towards dusty terracotta and grey.
  out.roof.lerp(tmp.setHex(0x9a8270), 0.22);
  const wear = Math.max(0, 0.75 - b.condition) * 0.55;
  out.wall.lerp(grime, wear);
  out.roof.lerp(tmp.setHex(0x5b4a3c), wear * 0.6);
}
