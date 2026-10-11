import { useMemo } from 'react';
import * as THREE from 'three';
import { IKOYI, LAGOS_ISLAND, LEKKI, VI, type TerrainData } from '../game/world/terrain';
import { Rng } from '../game/simulation/rng';
import { Geo, PART } from './geo';
import { corridorDistance } from './corridors';
import { civicSignUV, getAtlas, shopSignUV } from './atlas';

export interface PlaceLabel {
  name: string;
  sub?: string;
  x: number;
  y: number;
  z: number;
  big?: boolean;
}

/** Real Lagos places around the playable district. Positions are a compressed, stylised map. */
export function placeLabels(terrain: TerrainData): PlaceLabel[] {
  const at = (name: string, x: number, z: number, sub?: string, big = false): PlaceLabel => ({ name, sub, x, z, y: Math.max(0, terrain.sample(x, z)) + 30, big });
  return [
    at('Lagos Island', LAGOS_ISLAND.cx, LAGOS_ISLAND.cz, 'Balogun · Marina · Idumota', true),
    at('Ikoyi', IKOYI.cx, IKOYI.cz, undefined, true),
    at('Victoria Island', VI.cx, VI.cz, 'Malls · banks · Bar Beach', true),
    at('Lekki', (LEKKI.x0 + LEKKI.x1) / 2, (LEKKI.north + LEKKI.south) / 2, 'Phase 1 · Ajah', true),
    at('Eko Atlantic', 250, 415),
    at('Lekki–Ikoyi Link Bridge', (IKOYI.cx + 56 + LEKKI.x0 + 40) / 2, (IKOYI.cz + 18 + LEKKI.north + 14) / 2),
    at('Third Mainland Bridge', 212, 60),
    at('Oworonshoki', 120, -360),
    at('Ikeja', -150, -470, 'Allen Avenue · Computer Village', true),
    at('Murtala Muhammed Airport', -320, -600),
    at('Yaba station', 59, -98),
    at('Ebute Metta Junction', 59, 66),
    at('Maryland', -150, -300),
    at('Ikorodu', 470, -560, 'across the lagoon', true),
    at('Oshodi', -330, -220, 'Market · motor park'),
    at('Mushin', -380, 30),
    at('National Stadium', -250, -60, 'Surulere'),
    at('National Theatre', -255, 120, 'Iganmu'),
    at('Lagos Lagoon', 330, -120, undefined, true),
    at('Lagos Harbour', 40, 230),
    at('Eko Bridge', 60, 222),
    at('Atlantic Ocean', 0, 560),
    at('Bar Beach', VI.cx + 30, VI.cz + 52),
  ];
}

function stadium(g: Geo, x: number, y: number, z: number) {
  g.with(x, y, z, 0.3, () => {
    const rx = 34, rz = 24;
    const seg = 28;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const p = (a: number, s: number, h: number): [number, number, number] => [Math.cos(a) * rx * s, h, Math.sin(a) * rz * s];
      // Raked stands
      g.quad(p(a1, 0.72, 0.4), p(a0, 0.72, 0.4), p(a0, 1, 9), p(a1, 1, 9), k % 2 ? 0x2f8a55 : 0xe8e2d6, PART.fixed);
      // Outer wall
      g.quad(p(a0, 1, 0), p(a1, 1, 0), p(a1, 1, 9), p(a0, 1, 9), 0xd9d1c0, PART.fixed);
      g.quad(p(a1, 1, 0), p(a0, 1, 0), p(a0, 1, 9), p(a1, 1, 9), 0xd9d1c0, PART.fixed);
      if (k % 7 === 0) {
        const [fx, , fz] = p(a0, 1.06, 0);
        g.cbox(fx, 0, fz, 0.7, 22, 0.7, 0xb8bcc0);
        g.cbox(fx, 21, fz, 4, 2, 1, 0xf2f0ea);
      }
    }
    g.box(-rx * 0.62, 0.05, -rz * 0.55, rx * 0.62, 0.35, rz * 0.55, 0x4f9a3a);
    g.box(-rx * 0.55, 0.36, -0.12, rx * 0.55, 0.4, 0.12, 0xf2f2f2);
    g.box(-rx * 0.66, 0.05, -rz * 0.62, rx * 0.66, 0.3, rz * 0.62, 0xb05a3a);
  });
}

function theatre(g: Geo, x: number, y: number, z: number) {
  // A broad, low drum with a pleated cap-like roof, in the spirit of the Iganmu landmark.
  g.with(x, y, z, 0, () => {
    g.cyl(0, 0, 0, 26, 7, 24, 0xe8e2d6, PART.fixed, 26);
    g.cyl(0, 7, 0, 28, 1.2, 24, 0x6d7378, PART.fixed, 28);
    const seg = 24;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const up = k % 2 ? 11.5 : 10;
      g.tri([Math.cos(a1) * 28, 8.2, Math.sin(a1) * 28], [Math.cos(a0) * 28, 8.2, Math.sin(a0) * 28], [0, 8.2 + up * 0.6, 0], k % 2 ? 0x8a9096 : 0xa8adb2, PART.fixed);
    }
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      g.cbox(Math.cos(a) * 26.4, 1.2, Math.sin(a) * 26.4, 2.4, 4.2, 2.4, 0x3d5a6a, PART.glass);
    }
    g.box(-40, 0.02, -40, 40, 0.12, 40, 0x9a8d78);
  });
}

function mall(g: Geo, x: number, y: number, z: number, sign: number) {
  g.with(x, y, z, 0.1, () => {
    g.box(-30, 0.02, -24, 30, 0.12, 24, 0x4a4a4c);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) g.box(-26 + c * 5.2, 0.12, 6 + r * 3.4, -25.8 + c * 5.2, 0.14, 8.6 + r * 3.4, 0xf0f0f0);
    g.box(-24, 0, -20, 24, 9, 4, 0xf0ebe0);
    g.box(-24.05, 1, 3.9, 24.05, 7.5, 4.1, 0x5f8fa8, PART.glass);
    g.box(-8, 9, -12, 8, 13, 0, 0x6f9fb8, PART.glass);
    g.box(-24.3, 8.6, -20.3, 24.3, 9.6, 4.3, 0xc8372d);
    g.with(0, 9.7, 4.35, 0, () => g.quad([-9, 0, 0], [9, 0, 0], [9, 2.4, 0], [-9, 2.4, 0], 0xffffff, PART.sign, shopSignUV(sign)));
    g.cbox(-16, 0, 6, 6, 3.2, 3, 0xf2c230);
  });
}

function cableBridge(g: Geo, ax: number, az: number, bx: number, bz: number, terrain: TerrainData) {
  const n = 24;
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  const nx = -dz / len, nz = dx / len;
  const w = 4;
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n;
    const y0 = 3 + Math.sin(t0 * Math.PI) * 5, y1 = 3 + Math.sin(t1 * Math.PI) * 5;
    const p0x = ax + dx * t0, p0z = az + dz * t0, p1x = ax + dx * t1, p1z = az + dz * t1;
    g.quad([p0x - nx * w, y0, p0z - nz * w], [p0x + nx * w, y0, p0z + nz * w], [p1x + nx * w, y1, p1z + nz * w], [p1x - nx * w, y1, p1z - nz * w], 0x3a3d40, PART.fixed);
    g.quad([p0x + nx * w, y0 - 0.9, p0z + nz * w], [p0x - nx * w, y0 - 0.9, p0z - nz * w], [p1x - nx * w, y1 - 0.9, p1z - nz * w], [p1x + nx * w, y1 - 0.9, p1z + nz * w], 0xb8b2a6, PART.fixed);
    if (k % 3 === 0 && k > 0) g.cbox(p0x, -4, p0z, 2, y0 - 0.9 + 4, 2, 0xc8c2b6);
  }
  // Central pylon with fanned stays.
  const mx = ax + dx * 0.5, mz = az + dz * 0.5;
  const top = 46;
  g.cbox(mx, 0, mz, 2.2, top, 2.2, 0xf2f0ea);
  for (let k = 1; k <= 10; k++) {
    for (const s of [-1, 1]) {
      const t = 0.5 + s * k * 0.045;
      const px = ax + dx * t, pz = az + dz * t;
      const py = 3 + Math.sin(t * Math.PI) * 5;
      const h = top - k * 1.6;
      g.quad([mx, h, mz], [mx, h - 0.25, mz], [px, py, pz], [px, py + 0.25, pz], 0xf2f0ea, PART.fixed);
      g.quad([px, py + 0.25, pz], [px, py, pz], [mx, h - 0.25, mz], [mx, h, mz], 0xf2f0ea, PART.fixed);
    }
  }
  void terrain;
}

function balogun(g: Geo, cx: number, cz: number, terrain: TerrainData) {
  const rng = new Rng(55);
  const cols = [0xc8372d, 0xf2c230, 0x2a66b3, 0x1f8a55, 0xe36a2e, 0xffffff];
  for (let k = 0; k < 140; k++) {
    const x = cx + rng.range(-34, 34), z = cz + rng.range(-24, 24);
    if (terrain.sdfAt(x, z) < 4 || corridorDistance(terrain, x, z) < 6) continue;
    const y = terrain.sample(x, z);
    g.cbox(x, y, z, 2.2, 1.6, 1.8, cols[k % cols.length]);
    if (k % 3 === 0) g.cone(x + 1.2, y + 1.6, z, 1.3, 0.6, 7, cols[(k + 2) % cols.length]);
  }
}

export function Landmarks({ terrain }: { terrain: TerrainData }) {
  const geometry = useMemo(() => {
    const g = new Geo();
    const s = (x: number, z: number) => terrain.sample(x, z);
    stadium(g, -250, s(-250, -60), -60);
    theatre(g, -255, s(-255, 120), 120);
    mall(g, VI.cx + 50, s(VI.cx + 50, VI.cz + 14), VI.cz + 14, 7);
    mall(g, 560, s(560, 372), 372, 11);
    balogun(g, LAGOS_ISLAND.cx - 30, LAGOS_ISLAND.cz - 5, terrain);
    // Lekki–Ikoyi Link Bridge: from Ikoyi's east shore across the lagoon to Lekki Phase 1.
    cableBridge(g, IKOYI.cx + 56, IKOYI.cz + 18, LEKKI.x0 + 40, LEKKI.north + 14, terrain);
    void civicSignUV;
    return g.toGeometry();
  }, [terrain]);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, map: getAtlas(), roughness: 0.8 }), []);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}
