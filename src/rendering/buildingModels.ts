import type { BuildingKind } from '../game/domain/types';
import { civicSignUV, patternUV, shopSignUV } from './atlas';
import { Geo, PART, h01 } from './geo';

// Fixed palette (sRGB hex).
const C = {
  concrete: 0xb9b3a8,
  concreteDark: 0x8f8a82,
  plinth: 0x7d776f,
  paving: 0x9a8d78,
  dirt: 0x9d7a55,
  laterite: 0xa8683f,
  grass: 0x6b9a45,
  lawn: 0x78a84c,
  door: 0x5b3a22,
  metalDoor: 0x2c4f6e,
  louvre: 0x3a3f45,
  frame: 0xd9d4ca,
  glass: 0x46697a,
  glassBlue: 0x3d6f8f,
  winDark: 0x3c5260,
  tankBlack: 0x1d1f22,
  tankBlue: 0x2e6fb5,
  white: 0xf2f0ea,
  wood: 0x7a5233,
  woodDark: 0x5a3b22,
  zinc: 0x9aa0a6,
  rust: 0x8a4b2c,
  steel: 0x6d7378,
  darkSteel: 0x44494e,
  green: 0x1f8a55,
  naijaGreen: 0x008751,
  yellow: 0xf2c230,
  black: 0x1c1c1c,
  red: 0xc8372d,
  blue: 0x2a66b3,
  orange: 0xe36a2e,
  pink: 0xe07aa5,
};

const F = 1.6; // storey height

const SHUTTER_COLORS = [0x2a66b3, 0x1f8a55, 0x9aa0a6, 0xc8372d, 0x3b3f6b, 0x7a8f4a];
const AWNING_COLORS = [0xc8372d, 0x1f6fb3, 0x1f8a55, 0xf2b33d, 0x7b3fa0, 0xe36a2e];
const UMBRELLA_COLORS = [0xc8372d, 0xf2c230, 0x1f6fb3, 0x1f8a55, 0xe36a2e, 0xffffff];
const CONTAINER_COLORS = [0xb8352a, 0x2a5fa8, 0x2f8a55, 0xe07a2a, 0x8a8f94, 0xe9e5dc, 0x1f8a8a, 0x6b3f8a];
const GOODS = [0xc9302c, 0xe8a33a, 0x5c8a2e, 0x7a5233, 0xf2d24a, 0xa83a7a, 0x3a7ab0];

type Builder = (g: Geo, lw: number, ld: number, v: number) => void;

/** Paved lot surface. Most lots leave the textured terrain (grass and earth) visible instead. */
function pave(g: Geo, lw: number, ld: number, color: number, y = 0.05) {
  g.box(-lw / 2 + 0.05, 0, -ld / 2 + 0.05, lw / 2 - 0.05, y, ld / 2 - 0.05, color, PART.fixed);
}
function ground(_g: Geo, _lw: number, _ld: number, _color: number, _y = 0.05) {}

function compoundWall(g: Geo, lw: number, ld: number, h: number, color = 0xd9d1c1, gate = C.metalDoor, inset = 0.25, gateW = 2.2) {
  const x0 = -lw / 2 + inset, x1 = lw / 2 - inset, z0 = -ld / 2 + inset, z1 = ld / 2 - inset, t = 0.18;
  g.box(x0, 0, z0, x1, h, z0 + t, color);
  g.box(x0, 0, z0, x0 + t, h, z1, color);
  g.box(x1 - t, 0, z0, x1, h, z1, color);
  const gl = -gateW / 2, gr = gateW / 2;
  g.box(x0, 0, z1 - t, gl, h, z1, color);
  g.box(gr, 0, z1 - t, x1, h, z1, color);
  g.box(gl, 0, z1 - t * 0.6, gr, h * 1.05, z1 - t * 0.3, gate);
  // coping
  g.box(x0 - 0.03, h, z0 - 0.03, x1 + 0.03, h + 0.06, z0 + t + 0.03, 0xeeeae2);
}

function tank(g: Geo, x: number, z: number, y: number, color = C.tankBlack, r = 0.42, h = 0.8) {
  g.cyl(x, y, z, r, h, 8, color, PART.fixed, r * 0.92);
}

function tankStand(g: Geo, x: number, z: number, legH: number, color = C.tankBlue) {
  for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]]) g.cbox(x + dx, 0, z + dz, 0.08, legH, 0.08, C.steel);
  g.cbox(x, legH, z, 0.95, 0.06, 0.95, C.steel);
  tank(g, x, z, legH + 0.06, color, 0.45, 0.9);
}

function sign(g: Geo, x: number, y: number, z: number, w: number, h: number, uv: [number, number, number, number], ry = 0) {
  g.with(x, y, z, ry, () => {
    g.box(-w / 2 - 0.05, -0.05, -0.08, w / 2 + 0.05, h + 0.05, -0.02, 0x2b2b2b);
    g.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], 0xffffff, PART.sign, uv);
  });
}

function flag(g: Geo, x: number, z: number, h: number) {
  g.cbox(x, 0, z, 0.08, h, 0.08, 0xdddddd);
  const fw = 0.55;
  g.box(x + 0.05, h - 1.0, z - 0.02, x + 0.05 + fw, h - 0.1, z + 0.02, C.naijaGreen);
  g.box(x + 0.05 + fw, h - 1.0, z - 0.02, x + 0.05 + fw * 2, h - 0.1, z + 0.02, 0xffffff);
  g.box(x + 0.05 + fw * 2, h - 1.0, z - 0.02, x + 0.05 + fw * 3, h - 0.1, z + 0.02, C.naijaGreen);
}

function railing(g: Geo, x0: number, x1: number, z: number, y: number, color = C.frame) {
  g.box(x0, y + 0.5, z - 0.04, x1, y + 0.56, z + 0.04, color);
  const n = Math.max(2, Math.round((x1 - x0) / 0.5));
  for (let k = 0; k <= n; k++) g.cbox(x0 + ((x1 - x0) * k) / n, y, z, 0.05, 0.5, 0.05, color);
}

function umbrella(g: Geo, x: number, z: number, r: number, h: number, c1: number, c2: number) {
  g.cbox(x, 0, z, 0.06, h, 0.06, 0xdddddd);
  const seg = 8;
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2;
    const a1 = ((k + 1) / seg) * Math.PI * 2;
    g.tri([x + Math.cos(a1) * r, h - 0.3, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, h - 0.3, z + Math.sin(a0) * r], [x, h + 0.15, z], k % 2 ? c1 : c2, PART.fixed);
    g.tri([x, h - 0.32, z], [x + Math.cos(a0) * r, h - 0.32, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, h - 0.32, z + Math.sin(a1) * r], 0x555555, PART.fixed);
  }
}

function plasticChairs(g: Geo, x: number, z: number, n: number, seed: number) {
  for (let k = 0; k < n; k++) {
    const c = [0xd23b2f, 0x2a66b3, 0xf2f0ea, 0x1f8a55][Math.floor(h01(seed + k) * 4)];
    g.cbox(x + k * 0.6, 0, z, 0.4, 0.42, 0.4, c);
    g.cbox(x + k * 0.6, 0.42, z - 0.17, 0.4, 0.4, 0.06, c);
  }
}

function minibus(g: Geo, x: number, z: number, ry: number) {
  g.with(x, 0, z, ry, () => {
    g.cbox(0, 0.25, 0, 1.15, 0.85, 2.6, C.yellow);
    g.cbox(0, 1.1, -0.1, 1.1, 0.3, 2.3, C.yellow);
    g.cbox(0, 0.85, 0, 1.18, 0.38, 2.45, C.winDark, PART.glass, { top: false });
    g.cbox(0, 0.55, 0, 1.18, 0.07, 2.62, C.black);
    for (const [dx, dz] of [[-0.55, 0.8], [0.55, 0.8], [-0.55, -0.85], [0.55, -0.85]]) g.cbox(dx, 0, dz, 0.15, 0.5, 0.5, C.black);
  });
}

// ---------------------------------------------------------------- residential

const bungalow: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, 0xa77b52);
  compoundWall(g, lw, ld, 0.95);
  const x0 = -2.2, x1 = 2.2, z0 = -2.6, z1 = 0.9, h = 2.1;
  g.box(x0 - 0.08, 0, z0 - 0.08, x1 + 0.08, 0.3, z1 + 0.08, C.plinth);
  g.box(x0, 0.3, z0, x1, h, z1, 0xffffff, PART.wall);
  g.facadeQuad(0, x0, z0, x1, z1, -0.4, 0.3, 0.4, 1.75, C.door, PART.fixed);
  g.windows(x0, z0, x1, z1, 0.3, 1, h - 0.3, 1.5, 0.75, 0.75, C.louvre, PART.fixed, [0, 1, 2, 3], C.frame);
  if (v === 0) g.gable(x0, z0, x1, z1, h, 1.05, 0xffffff, PART.roof, 'x', 0.4, 0xffffff);
  else if (v === 1) g.hip(x0, z0, x1, z1, h, 1.1, 0xffffff, PART.roof, 0.4);
  else {
    g.gable(x0, z0, x1, z1, h, 1.0, 0xffffff, PART.roof, 'x', 0.35, 0xffffff);
    g.box(0.6, 0.3, z1, x1, h, z1 + 1.6, 0xffffff, PART.wall);
    g.gable(0.6, z1, x1, z1 + 1.6, h, 0.8, 0xffffff, PART.roof, 'z', 0.3, 0xffffff);
    g.windows(0.6, z1, x1, z1 + 1.6, 0.3, 1, h - 0.3, 1.4, 0.7, 0.7, C.louvre, PART.fixed, [0], C.frame);
  }
  if (v !== 2) {
    g.box(x0 + 0.3, 0, z1, x1 - 0.3, 0.25, z1 + 1.3, C.concreteDark);
    g.cbox(x0 + 0.5, 0.25, z1 + 1.15, 0.2, 1.65, 0.2, C.frame);
    g.cbox(x1 - 0.5, 0.25, z1 + 1.15, 0.2, 1.65, 0.2, C.frame);
    g.leanTo(x0 + 0.2, z1, x1 - 0.2, z1 + 1.45, h - 0.05, 1.85, 0xffffff, PART.roof);
  }
  g.cbox(x1 + 0.55, 0, z0 + 0.5, 0.15, 1.2, 0.15, C.steel);
  tank(g, x1 + 0.55, z0 + 0.5, 1.2);
};

const faceMe: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, 0xa06d45);
  const x0 = -lw / 2 + 0.8, x1 = lw / 2 - 0.8, z0 = -ld / 2 + 1.0, z1 = ld / 2 - 2.0, h = 2.3;
  g.box(x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, 0.28, z1 + 0.1, C.plinth);
  g.box(x0, 0.28, z0, x1, h, z1, 0xffffff, PART.wall);
  const n = Math.floor((x1 - x0) / 1.6);
  for (let k = 0; k < n; k++) {
    const cx = x0 + (x1 - x0) * ((k + 0.5) / n);
    const doorC = [C.door, C.metalDoor, 0x2f6b4a, C.woodDark][(k + v) % 4];
    if (k % 2 === 0) g.facadeQuad(0, x0, z0, x1, z1, cx - 0.35, 0.28, cx + 0.35, 1.75, doorC, PART.fixed);
    else g.facadeQuad(0, x0, z0, x1, z1, cx - 0.35, 1.0, cx + 0.35, 1.6, C.louvre, PART.fixed);
  }
  g.windows(x0, z0, x1, z1, 0.28, 1, h - 0.28, 1.6, 0.6, 0.6, C.louvre, PART.fixed, [2, 1, 3]);
  g.gable(x0, z0, x1, z1, h, 0.75, 0xffffff, PART.roof, 'x', 0.35, 0xffffff);
  g.box(x0, 0, z1, x1, 0.18, z1 + 1.2, C.concreteDark);
  plasticChairs(g, x0 + 0.6, z1 + 0.9, 3, v * 13 + 1);
  // clothesline
  g.cbox(x1 - 0.4, 0, z1 + 1.6, 0.06, 1.6, 0.06, C.steel);
  g.cbox(x0 + 2.5, 0, z1 + 1.6, 0.06, 1.6, 0.06, C.steel);
  for (let k = 0; k < 5; k++) {
    const c = GOODS[(k + v * 2) % GOODS.length];
    g.box(x0 + 2.8 + k * 1.1, 1.0, z1 + 1.58, x0 + 3.4 + k * 1.1, 1.5, z1 + 1.62, c);
  }
  if (v === 1) {
    g.box(x1 - 1.6, 0, z0 - 0.8, x1, 1.8, z0 - 0.1, 0xd8d0c0);
    g.leanTo(x1 - 1.7, z0 - 0.9, x1 + 0.1, z0, 1.9, 1.8, C.zinc, PART.fixed);
  }
};

const duplex: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, 0x7f9a50);
  g.box(-1.3, 0.05, 0.5, 1.3, 0.07, ld / 2 - 0.4, C.paving);
  compoundWall(g, lw, ld, 1.5, 0xe8e2d6, C.black, 0.25, 2.6);
  const x0 = -2.4, x1 = 2.1, z0 = -2.6, z1 = 1.1, h = 2 * 1.7;
  g.box(x0, 0, z0, x1, h, z1, 0xffffff, PART.wall);
  g.box(x0 - 0.06, 1.62, z0 - 0.06, x1 + 0.06, 1.75, z1 + 0.06, C.white);
  g.facadeQuad(0, x0, z0, x1, z1, -0.5, 0, 0.5, 1.4, C.woodDark, PART.fixed);
  g.windows(x0, z0, x1, z1, 0, 2, 1.7, 1.4, 0.8, 0.9, C.glass, PART.glass, [0, 1, 2, 3], C.frame);
  // balcony and portico
  g.box(x0 + 0.6, 1.65, z1, x1 - 0.6, 1.78, z1 + 1.0, C.white);
  railing(g, x0 + 0.6, x1 - 0.6, z1 + 0.98, 1.78);
  g.cbox(x0 + 0.75, 0, z1 + 0.85, 0.22, 1.65, 0.22, C.white);
  g.cbox(x1 - 0.75, 0, z1 + 0.85, 0.22, 1.65, 0.22, C.white);
  if (v === 0) g.hip(x0, z0, x1, z1, h, 1.45, 0xffffff, PART.roof, 0.45);
  else if (v === 1) g.gable(x0, z0, x1, z1, h, 1.4, 0xffffff, PART.roof, 'z', 0.45, 0xffffff);
  else {
    g.box(x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.35, z1 + 0.1, 0xffffff, PART.wall);
    g.box(x0 + 0.6, h, z0 + 0.4, 0.4, h + 1.3, -0.6, 0xffffff, PART.wall);
    g.hip(x0 + 0.6, z0 + 0.4, 0.4, -0.6, h + 1.3, 0.6, 0xffffff, PART.roof, 0.25);
  }
  tankStand(g, x1 + 0.6, z0 + 0.45, 2.6);
  g.cbox(x1 + 0.6, 0, z1 - 0.5, 0.9, 0.85, 1.0, C.concreteDark);
};

function walkupBody(g: Geo, floors: number, x0: number, z0: number, x1: number, z1: number, balconies = true) {
  const h = floors * F;
  g.box(x0, 0, z0, x1, h, z1, 0xffffff, PART.wall);
  for (let f = 1; f < floors; f++) g.box(x0 - 0.05, f * F - 0.06, z0 - 0.05, x1 + 0.05, f * F + 0.04, z1 + 0.05, C.white);
  g.windows(x0, z0, x1, z1, 0, floors, F, 1.35, 0.75, 0.85, C.winDark, PART.glass, [1, 2, 3], C.frame);
  g.windows(x0, z0, x1, z1, 0, 1, F, 1.35, 0.75, 0.85, C.winDark, PART.glass, [0], C.frame);
  if (balconies) {
    for (let f = 1; f < floors; f++) {
      g.box(x0 + 0.2, f * F - 0.08, z1, x1 - 0.2, f * F + 0.04, z1 + 0.8, C.white);
      railing(g, x0 + 0.2, x1 - 0.2, z1 + 0.78, f * F + 0.04, 0xcfc8bb);
      g.windows(x0, z0, x1, z1, f * F, 1, F, 1.4, 0.8, 1.05, C.winDark, PART.glass, [0]);
      // laundry and plants on balconies
      g.cbox(x0 + 0.6, f * F + 0.04, z1 + 0.6, 0.35, 0.35, 0.25, 0x3f8a3a);
    }
  }
  g.box(x0 - 0.05, h, z0 - 0.05, x1 + 0.05, h + 0.4, z1 + 0.05, 0xffffff, PART.wall, { topColor: 0xa08f78, topPart: PART.fixed });
  g.box(x0 + 0.15, h, z0 + 0.15, x1 - 0.15, h + 0.05, z1 - 0.15, 0x9c8b72);
}

const walkup: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.paving);
  const floors = [3, 4, 4][v] ?? 3;
  const x0 = -2.8, x1 = 2.8, z0 = -2.7, z1 = 2.0;
  walkupBody(g, floors, x0, z0, x1, z1);
  const h = floors * F;
  g.facadeQuad(0, x0, z0, x1, z1, -0.45, 0, 0.45, 1.4, C.metalDoor, PART.fixed);
  if (v === 1) {
    g.hip(x0, z0, x1, z1, h + 0.4, 1.3, 0xffffff, PART.roof, 0.3);
    return;
  }
  g.leanTo(x0 + 0.3, z0 + 2.2, x1 - 0.3, z1 - 0.3, h + 1.5, h + 1.1, 0xffffff, PART.roof);
  for (const [px, pz] of [[x0 + 0.4, z0 + 2.3], [x1 - 0.4, z0 + 2.3], [x0 + 0.4, z1 - 0.4], [x1 - 0.4, z1 - 0.4]]) g.cbox(px, h, pz, 0.12, 1.3, 0.12, C.steel);
  g.box(x1 - 1.6, h, z0 + 0.2, x1 - 0.2, h + 1.5, z0 + 1.6, 0xffffff, PART.wall);
  tank(g, x0 + 0.8, z0 + 0.8, h + 0.05, C.tankBlack, 0.5, 1.0);
  tank(g, x0 + 2.0, z0 + 0.8, h + 0.05, C.tankBlue, 0.5, 1.0);
  if (v !== 1) tank(g, x0 + 0.8, z0 + 2.0, h + 0.05, C.tankBlack, 0.45, 0.9);
  g.cyl(x1 - 0.6, h + 0.4, z1 - 0.6, 0.35, 0.05, 8, 0xdddddd);
  g.cbox(x1 + 0.12, 2.2, -1, 0.3, 0.35, 0.55, 0xd0d0d0);
  g.cbox(x0 - 0.12, 3.8, 0.5, 0.3, 0.35, 0.55, 0xd0d0d0);
  g.box(-lw / 2 + 0.3, 0, ld / 2 - 0.5, -0.8, 0.9, ld / 2 - 0.3, 0xd9d1c1);
  g.box(0.8, 0, ld / 2 - 0.5, lw / 2 - 0.3, 0.9, ld / 2 - 0.3, 0xd9d1c1);
};

const mixedUse: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.paving);
  const floors = 2 + (v % 3 === 2 ? 2 : 1);
  const x0 = -2.9, x1 = 2.9, z0 = -2.7, z1 = 1.6;
  const shopH = 2.0;
  g.box(x0, 0, z0, x1, shopH, z1, 0xd9d4ca);
  for (let k = 0; k < 2; k++) {
    const sx0 = x0 + 0.3 + k * 2.9, sx1 = sx0 + 2.3;
    g.facadeQuad(0, x0, z0, x1, z1, sx0, 0, sx1, 1.7, SHUTTER_COLORS[(v + k * 3) % SHUTTER_COLORS.length], PART.fixed);
  }
  g.leanTo(x0, z1, x1, z1 + 1.4, shopH + 0.05, shopH - 0.4, AWNING_COLORS[v % AWNING_COLORS.length], PART.fixed);
  sign(g, -1.45, shopH + 0.15, z1 + 0.1, 2.6, 0.62, shopSignUV(v * 2));
  sign(g, 1.45, shopH + 0.15, z1 + 0.1, 2.6, 0.62, shopSignUV(v * 2 + 1));
  g.with(0, shopH, 0, 0, () => walkupBody(g, floors, x0, z0, x1, z1 - 0.2, v % 2 === 0));
  const h = shopH + floors * F;
  if (v % 2 === 1) g.hip(x0, z0, x1, z1 - 0.2, h + 0.4, 1.2, 0xffffff, PART.roof, 0.3);
  else g.leanTo(x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.6, h + 1.3, h + 0.9, 0xffffff, PART.roof);
  tank(g, x0 + 0.8, z0 + 0.8, h + 0.05, C.tankBlack, 0.5, 1.0);
  tank(g, x0 + 1.9, z0 + 0.8, h + 0.05, C.tankBlack, 0.5, 1.0);
  for (let k = 0; k < 4; k++) g.cbox(x0 + 0.6 + k * 1.4, 0, z1 + 1.1, 0.7, 0.55, 0.5, GOODS[(k + v) % GOODS.length]);
};

const estateHouse: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.lawn);
  g.box(-1, 0.05, 0, 1, 0.08, ld / 2 - 0.2, C.paving);
  compoundWall(g, lw, ld, 1.7, 0xf0ede6, 0x2b2b2b, 0.2, 2.4);
  const tall = v === 2 ? 3 : 2;
  g.box(-2.6, 0, -2.8, 0.8, tall * F, 0.4, 0xffffff, PART.wall);
  g.box(0.8, 0, -2.2, 2.6, F, 1.0, 0xffffff, PART.wall);
  g.windows(-2.6, -2.8, 0.8, 0.4, 0, tall, F, 1.6, 1.1, 1.1, C.glassBlue, PART.glass, [0, 3, 2]);
  g.facadeQuad(0, 0.8, -2.2, 2.6, 1.0, 1.0, 0.1, 2.4, 1.3, C.glassBlue, PART.glass);
  g.box(-2.75, tall * F, -2.95, 0.95, tall * F + 0.25, 0.55, 0xffffff, PART.roof);
  g.box(0.7, F, -2.3, 2.75, F + 0.2, 1.15, 0xffffff, PART.roof);
  if (v === 1) g.hip(-2.6, -2.8, 0.8, 0.4, tall * F + 0.25, 1.0, 0xffffff, PART.roof, 0.2);
  g.box(-2.4, F - 0.05, 0.4, 0.6, F + 0.08, 1.4, C.white);
  railing(g, -2.4, 0.6, 1.38, F + 0.08, 0x2b2b2b);
  if (v === 0) g.box(1.0, 0.04, 1.6, 2.6, 0.1, 2.8, 0x4fb6d0, PART.glass);
  g.cbox(-2.0, 0, 2.2, 1.0, 1.0, 0.9, C.concreteDark);
};

const apartment: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.paving);
  const floors = 5 + v;
  const x0 = -2.9, x1 = 2.9, z0 = -2.8, z1 = 1.8, h = floors * F;
  g.box(x0, 0, z0, x1, h, z1, 0xffffff, PART.wall);
  for (let f = 1; f <= floors; f++) g.box(x0 - 0.06, f * F - 0.1, z0 - 0.06, x1 + 0.06, f * F, z1 + 0.06, 0xe8e6e0);
  g.windows(x0, z0, x1, z1, 0, floors, F, 1.2, 0.9, 1.1, C.glassBlue, PART.glass, [1, 2, 3]);
  for (let f = 0; f < floors; f++) {
    g.facadeQuad(0, x0, z0, x1, z1, x0 + 0.3, f * F + 0.2, x1 - 0.3, f * F + 1.35, C.glassBlue, PART.glass);
    if (f > 0) g.box(x0 + 0.2, f * F - 0.08, z1, x1 - 0.2, f * F + 0.02, z1 + 0.9, 0xeeeeee);
    if (f > 0) g.box(x0 + 0.2, f * F + 0.02, z1 + 0.85, x1 - 0.2, f * F + 0.5, z1 + 0.9, 0x9fc6d8, PART.glass);
  }
  g.box(x0 - 0.05, h, z0 - 0.05, x1 + 0.05, h + 0.4, z1 + 0.05, 0xffffff, PART.wall);
  g.box(-1, h, -2, 1.2, h + 1.6, 0, 0xffffff, PART.wall);
  for (let k = 0; k < 3; k++) g.cbox(-2.2 + k * 0.9, 0, 2.8, 0.8, 0.02, 1.6, 0xf0f0f0);
};

const tower: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.paving);
  g.box(-lw / 2 + 0.6, 0, -ld / 2 + 0.6, lw / 2 - 0.6, 3.2, ld / 2 - 0.6, 0xffffff, PART.wall);
  g.windows(-lw / 2 + 0.6, -ld / 2 + 0.6, lw / 2 - 0.6, ld / 2 - 0.6, 0, 2, F, 1.8, 1.5, 1.3, C.glassBlue, PART.glass);
  const floors = v === 0 ? 20 : 15;
  const s = v === 0 ? 4.6 : 5.2;
  const h0 = 3.2;
  g.box(-s, h0, -s, s, h0 + floors * F, s, C.glass, PART.glass);
  for (let f = 0; f <= floors; f++) g.box(-s - 0.08, h0 + f * F - 0.12, -s - 0.08, s + 0.08, h0 + f * F + 0.05, s + 0.08, 0xffffff, PART.wall);
  for (const x of [-s, 0, s]) for (const z of [-s, s]) g.cbox(x, h0, z, 0.25, floors * F, 0.25, 0xffffff, PART.wall);
  for (const z of [-s, 0, s]) for (const x of [-s, s]) g.cbox(x, h0, z, 0.25, floors * F, 0.25, 0xffffff, PART.wall);
  const top = h0 + floors * F;
  if (v === 0) {
    g.box(-s + 1, top, -s + 1, s - 1, top + 2.2, s - 1, 0xffffff, PART.wall);
    g.cbox(0, top + 2.2, 0, 0.2, 4, 0.2, 0xdddddd);
  } else {
    g.box(-s, top, -s, s, top + 0.6, s, 0xffffff, PART.wall);
    g.box(-s + 1.5, top, -s + 1.5, 0.5, top + 3.4, s - 2.5, C.glass, PART.glass);
  }
};

const stilt: Builder = (g, _lw, _ld, v) => {
  const deckY = 1.0;
  for (const [x, z] of [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.6], [1.8, 1.6], [0, -1.6], [0, 1.6], [-1.8, 0], [1.8, 0]]) g.cbox(x, -1.6, z, 0.16, deckY + 1.6, 0.16, C.woodDark);
  g.box(-2.1, deckY, -1.9, 2.1, deckY + 0.14, 2.3, C.wood);
  g.box(-1.6, deckY + 0.14, -1.5, 1.6, deckY + 2.0, 1.2, 0xffffff, PART.wall);
  g.facadeQuad(0, -1.6, -1.5, 1.6, 1.2, -0.35, deckY + 0.14, 0.35, deckY + 1.55, C.woodDark, PART.fixed);
  g.windows(-1.6, -1.5, 1.6, 1.2, deckY + 0.14, 1, 1.8, 1.5, 0.55, 0.5, C.louvre, PART.fixed, [1, 3]);
  g.gable(-1.6, -1.5, 1.6, 1.2, deckY + 2.0, 0.85, 0xffffff, PART.roof, 'x', 0.35, 0xffffff);
  // walkway plank towards shore
  g.box(-0.35, deckY - 0.05, -4.2, 0.35, deckY + 0.05, -1.9, C.wood);
  for (const z of [-3.2, -4.0]) g.cbox(0, -1.4, z, 0.12, deckY + 1.4, 0.12, C.woodDark);
  // canoe
  g.with(v === 0 ? 2.8 : -2.8, 0, 0.4, 0.2, () => {
    g.box(-0.35, -0.05, -1.6, 0.35, 0.32, 1.6, 0x6b4426);
    g.box(-0.22, 0.32, -1.5, 0.22, 0.34, 1.5, 0x3e2a18);
    g.tri([-0.35, -0.05, 1.6], [0.35, -0.05, 1.6], [0, 0.32, 2.3], 0x6b4426, PART.fixed);
    g.tri([0.35, 0.32, 1.6], [-0.35, 0.32, 1.6], [0, 0.32, 2.3], 0x6b4426, PART.fixed);
  });
  // drying nets / laundry
  g.box(1.8, deckY + 0.14, 1.9, 1.85, deckY + 1.4, 1.95, C.steel);
  g.box(-1.4, deckY + 1.0, 1.92, 1.8, deckY + 1.5, 1.94, v ? 0x2a7ab0 : 0xd8a03a);
};

// ---------------------------------------------------------------- commercial

const shopRow: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.paving);
  const x0 = -lw / 2 + 0.6, x1 = lw / 2 - 0.6, z0 = -ld / 2 + 0.8, z1 = ld / 2 - 2.2, h = 2.7;
  g.box(x0, 0, z0, x1, h, z1, 0xffffff, PART.wall);
  g.box(x0 - 0.05, h, z0 - 0.05, x1 + 0.05, h + 0.85, z1 + 0.05, 0xffffff, PART.wall, { topColor: 0x7d786f, topPart: PART.fixed });
  const n = 4;
  const uw = (x1 - x0) / n;
  for (let k = 0; k < n; k++) {
    const sx = x0 + uw * k;
    g.facadeQuad(0, x0, z0, x1, z1, sx + 0.25, 0, sx + uw - 0.25, 2.1, SHUTTER_COLORS[(k * 2 + v) % SHUTTER_COLORS.length], PART.fixed);
    sign(g, sx + uw / 2, h + 0.08, z1 + 0.07, uw - 0.35, 0.7, shopSignUV(v * 4 + k));
    for (let q = 0; q < 2; q++) g.cbox(sx + 0.7 + q * 1.3, 0, z1 + 1.1, 0.8, 0.5 + 0.25 * h01(v * 31 + k * 7 + q), 0.55, GOODS[(k + q + v) % GOODS.length]);
  }
  g.leanTo(x0, z1, x1, z1 + 1.9, h - 0.05, h - 0.55, C.zinc, PART.fixed);
  for (let k = 0; k <= n; k++) g.cbox(x0 + uw * k, 0, z1 + 1.8, 0.1, h - 0.55, 0.1, C.steel);
  plasticChairs(g, x1 - 2, z1 + 1.4, 2, v + 5);
  tank(g, x0 + 1, z0 + 0.8, h + 0.1, C.tankBlack, 0.5, 1);
};

const kiosk: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, v ? C.dirt : C.paving);
  const kc = [0xf2c230, 0x1f8a55, 0xc8372d, 0x2a66b3, 0xe36a2e];
  g.with(-1.6, 0, -1.2, 0, () => {
    g.cbox(0, 0, 0, 2.4, 2.1, 1.7, kc[v % kc.length]);
    g.facadeQuad(0, -1.2, -0.85, 1.2, 0.85, -0.9, 0.9, 0.9, 1.7, C.winDark, PART.fixed);
    g.leanTo(-1.4, 0.85, 1.4, 1.7, 2.1, 1.8, C.zinc, PART.fixed);
    sign(g, 0, 2.12, 0.86, 2.2, 0.5, shopSignUV(v * 3 + 7));
  });
  g.with(1.5, 0, -1.6, 0, () => {
    g.cbox(0, 0, 0, 2.0, 2.0, 1.5, kc[(v + 2) % kc.length]);
    g.facadeQuad(0, -1, -0.75, 1, 0.75, -0.7, 0.9, 0.7, 1.6, C.winDark, PART.fixed);
  });
  umbrella(g, -1.5, 1.6, 1.25, 2.1, UMBRELLA_COLORS[v % 6], 0xffffff);
  umbrella(g, 1.5, 1.2, 1.15, 2.0, UMBRELLA_COLORS[(v + 3) % 6], UMBRELLA_COLORS[(v + 1) % 6]);
  g.cbox(-1.5, 0, 1.6, 1.2, 0.75, 0.8, 0x8a6a45);
  g.cbox(1.5, 0, 1.2, 1.0, 0.75, 0.7, 0x8a6a45);
  for (let k = 0; k < 4; k++) g.cbox(-1.9 + k * 0.3, 0.75, 1.6, 0.22, 0.2, 0.4, GOODS[(k + v) % GOODS.length]);
  plasticChairs(g, 0.6, 2.6, 3, v * 3);
};

const office: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.paving);
  const floors = [7, 10, 13][v] ?? 8;
  const x0 = -2.9, x1 = 2.9, z0 = -2.9, z1 = 2.6;
  g.box(x0, 0, z0, x1, 2.4, z1, C.glassBlue, PART.glass);
  g.box(x0 - 0.3, 2.4, z0 - 0.3, x1 + 0.3, 2.65, z1 + 0.3, 0xffffff, PART.wall);
  const h0 = 2.65;
  const h = h0 + (floors - 1) * F;
  if (v === 1) {
    g.box(x0, h0, z0, x1, h, z1, 0xffffff, PART.wall);
    for (let f = 0; f < floors - 1; f++) {
      for (const side of [0, 1, 2, 3]) g.facadeQuad(side, x0, z0, x1, z1, (side % 2 === 0 ? x0 : z0) + 0.2, h0 + f * F + 0.35, (side % 2 === 0 ? x1 : z1) - 0.2, h0 + f * F + 1.25, C.glass, PART.glass);
    }
  } else {
    g.box(x0, h0, z0, x1, h, z1, C.glass, PART.glass);
    for (let f = 0; f < floors; f++) g.box(x0 - 0.05, h0 + f * F - 0.1, z0 - 0.05, x1 + 0.05, h0 + f * F + 0.05, z1 + 0.05, 0xffffff, PART.wall);
    if (v === 2) for (let k = 0; k <= 6; k++) g.cbox(x0 + ((x1 - x0) * k) / 6, h0, z1 + 0.1, 0.18, h - h0, 0.3, 0xffffff, PART.wall);
  }
  g.box(x0 - 0.05, h, z0 - 0.05, x1 + 0.05, h + 0.5, z1 + 0.05, 0xffffff, PART.wall);
  g.cbox(-1, h, -1, 1.8, 1.2, 1.4, 0x9a9a9a);
  g.cbox(1.2, h, 1, 1.0, 0.8, 1.0, 0x9a9a9a);
  if (v === 2) g.cbox(1.6, h, -1.6, 0.12, 4, 0.12, 0xcccccc);
};

const bank: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, C.paving);
  const x0 = -2.8, x1 = 2.8, z0 = -2.8, z1 = 1.6;
  g.box(x0, 0, z0, x1, 3 * F, z1, 0xffffff, PART.wall);
  g.facadeQuad(0, x0, z0, x1, z1, x0 + 0.4, 0.1, x1 - 0.4, 2.2, C.glassBlue, PART.glass);
  g.windows(x0, z0, x1, z1, F, 2, F, 1.4, 1.0, 1.0, C.glassBlue, PART.glass, [0, 1, 3]);
  g.box(x0 - 0.4, 2.3, z1, x1 + 0.4, 2.5, z1 + 1.6, v ? 0xe56a12 : 0x5a2a82);
  sign(g, 0, 3 * F + 0.05, z1 + 0.06, 3.8, 0.85, civicSignUV(v ? 'bankB' : 'bankA'));
  g.cbox(x1 - 0.5, 0, z1 + 0.6, 0.8, 1.6, 0.5, 0x777777);
  g.box(x0 - 0.05, 3 * F, z0 - 0.05, x1 + 0.05, 3 * F + 0.3, z1 + 0.05, 0xffffff, PART.wall);
};

const petrol: Builder = (g, lw, ld) => {
  pave(g, lw, ld, 0x8e8b86);
  const cx0 = -4.6, cx1 = 3.0, cz0 = -1.0, cz1 = 2.6;
  for (const x of [cx0 + 0.5, cx1 - 0.5]) for (const z of [cz0 + 0.5, cz1 - 0.5]) g.cbox(x, 0, z, 0.3, 3.3, 0.3, C.white);
  g.box(cx0, 3.3, cz0, cx1, 3.75, cz1, C.white);
  g.box(cx0 - 0.02, 3.35, cz0 - 0.02, cx1 + 0.02, 3.65, cz1 + 0.02, 0x1b8f4a, PART.fixed, { top: false });
  for (let k = 0; k < 3; k++) {
    g.cbox(cx0 + 1.4 + k * 2.4, 0, 0.8, 0.9, 0.25, 1.6, C.concreteDark);
    g.cbox(cx0 + 1.4 + k * 2.4, 0.25, 0.8, 0.5, 1.3, 0.5, 0xeeeeee);
    g.cbox(cx0 + 1.4 + k * 2.4, 1.0, 0.8, 0.52, 0.25, 0.52, 0x1b8f4a);
  }
  g.box(-lw / 2 + 0.6, 0, -ld / 2 + 0.5, 0.8, 2.8, -1.4, 0xffffff, PART.wall);
  g.facadeQuad(0, -lw / 2 + 0.6, -ld / 2 + 0.5, 0.8, -1.4, -4.5, 0.1, -1.5, 2.1, C.glassBlue, PART.glass);
  sign(g, -2.2, 2.85, -1.32, 3, 0.6, civicSignUV('fuel'));
  g.cbox(lw / 2 - 1.0, 0, ld / 2 - 0.8, 0.25, 4.6, 0.25, C.steel);
  sign(g, lw / 2 - 1.0, 4.0, ld / 2 - 0.6, 1.8, 1.0, civicSignUV('fuel'));
  // generator customers' jerrycans queue
  for (let k = 0; k < 5; k++) g.cbox(cx1 + 0.6 + k * 0.45, 0, 2.2, 0.3, 0.45, 0.2, k % 2 ? 0xf2c230 : 0x1f6fb3);
};

// ---------------------------------------------------------------- market & industry

const market: Builder = (g, lw, ld) => {
  pave(g, lw, ld, 0xa08a6c);
  // aisles
  for (let k = 0; k < 4; k++) g.box(-lw / 2 + 1, 0.05, -ld / 2 + 3 + k * 6.5, lw / 2 - 1, 0.07, -ld / 2 + 4.2 + k * 6.5, 0x8d7f6c);
  // Central covered hall
  const hx0 = -7, hx1 = 7, hz0 = -5, hz1 = 4;
  for (let x = hx0; x <= hx1; x += 3.5) for (const z of [hz0, hz1]) g.cbox(x, 0, z, 0.3, 4.6, 0.3, 0x6d7378);
  g.gable(hx0, hz0, hx1, hz1, 4.6, 2.2, 0x2f62a3, PART.fixed, 'x', 0.6, 0x24508a, PART.fixed);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 5; c++) {
      const x = hx0 + 1.6 + c * 2.7;
      const z = hz0 + 1.6 + r * 2.8;
      g.cbox(x, 0, z, 2.1, 0.8, 1.2, 0x8a6a45);
      for (let q = 0; q < 3; q++) g.cbox(x - 0.6 + q * 0.6, 0.8, z, 0.45, 0.2 + 0.2 * h01(r * 11 + c * 3 + q), 0.8, GOODS[(r + c + q) % GOODS.length]);
    }
  // Open stalls in rows around the hall
  const roofColors = [0x9aa0a6, 0x2f62a3, 0xa8362a, 0x8a4b2c, 0x3d7a4c, 0xd9d4ca];
  let n = 0;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 9; c++) {
      const x = -lw / 2 + 2.6 + c * 3.75;
      const z = -ld / 2 + 1.8 + r * 6.5;
      if (x > hx0 - 1.5 && x < hx1 + 1.5 && z > hz0 - 1.5 && z < hz1 + 1.5) continue;
      n++;
      const rc = roofColors[(r * 3 + c) % roofColors.length];
      for (const dx of [-1.4, 1.4]) for (const dz of [-0.9, 0.9]) g.cbox(x + dx, 0, z + dz, 0.1, 2.1, 0.1, 0x5a4a3a);
      g.leanTo(x - 1.6, z - 1.1, x + 1.6, z + 1.2, 2.3, 1.95, rc, PART.fixed);
      g.cbox(x, 0, z + 0.4, 2.6, 0.75, 0.9, 0x7a5a3a);
      for (let q = 0; q < 4; q++) g.cbox(x - 0.95 + q * 0.63, 0.75, z + 0.4, 0.5, 0.18 + 0.25 * h01(n * 7 + q), 0.7, GOODS[(n + q) % GOODS.length]);
      if ((r + c) % 3 === 0) {
        g.quad([x - 1.2, 0.8, z - 0.85], [x + 1.2, 0.8, z - 0.85], [x + 1.2, 1.9, z - 0.85], [x - 1.2, 1.9, z - 0.85], 0xffffff, PART.sign, patternUV(n));
      }
    }
  }
  for (let k = 0; k < 10; k++) {
    const x = -lw / 2 + 3 + h01(k * 5) * (lw - 6);
    const z = -ld / 2 + 3.6 + Math.floor(h01(k * 9) * 4) * 6.5;
    if (x > hx0 - 1 && x < hx1 + 1 && z > hz0 - 1 && z < hz1 + 1) continue;
    umbrella(g, x, z, 1.1, 2.2, UMBRELLA_COLORS[k % 6], 0xffffff);
  }
  // Gate arch with sign
  const gz = ld / 2 - 0.6;
  g.cbox(-3.2, 0, gz, 0.6, 4.6, 0.6, 0xe8e2d6);
  g.cbox(3.2, 0, gz, 0.6, 4.6, 0.6, 0xe8e2d6);
  g.box(-3.5, 4.6, gz - 0.3, 3.5, 5.6, gz + 0.3, 0xe8e2d6);
  sign(g, 0, 4.7, gz + 0.32, 5.6, 0.8, civicSignUV('market'));
};

const warehouse: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, 0x8e8b86);
  if (v === 0) {
    const x0 = -lw / 2 + 0.8, x1 = lw / 2 - 0.8, z0 = -ld / 2 + 0.8, z1 = ld / 2 - 3.5;
    g.box(x0, 0, z0, x1, 4.6, z1, 0xffffff, PART.wall);
    for (let k = 0; k < 3; k++) {
      const cx = x0 + 2.2 + k * 3.8;
      g.facadeQuad(0, x0, z0, x1, z1, cx - 1.3, 0, cx + 1.3, 3.2, 0x5f6670, PART.fixed);
    }
    g.box(x0, 0, z1, x1, 0.9, z1 + 1.4, C.concreteDark);
    g.gable(x0, z0, x1, z1, 4.6, 1.3, 0xffffff, PART.roof, 'x', 0.35, 0xffffff);
    g.windows(x0, z0, x1, z1, 3.2, 1, 1.4, 2.4, 1.6, 0.5, C.glass, PART.glass, [1, 3, 2]);
  } else {
    for (const zc of [-3, 2.5]) {
      g.box(-5.8, 0, zc - 2.0, 5.8, 3.6, zc + 1.8, 0xffffff, PART.wall);
      g.gable(-5.8, zc - 2.0, 5.8, zc + 1.8, 3.6, 0.9, 0xffffff, PART.roof, 'x', 0.3, 0xffffff);
      for (let k = 0; k < 3; k++) g.facadeQuad(0, -5.8, zc - 2, 5.8, zc + 1.8, -4.6 + k * 3.6, 0, -2.6 + k * 3.6, 2.6, 0x5f6670, PART.fixed);
    }
  }
  for (let k = 0; k < 3; k++) g.cbox(lw / 2 - 1.4, 0, -ld / 2 + 1.5 + k * 0.9, 1.2, 0.8, 0.8, 0x9b7b52);
};

const factory: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, 0x8a8781);
  const x0 = -lw / 2 + 0.8, x1 = lw / 2 - 3.2, z0 = -ld / 2 + 0.8, z1 = ld / 2 - 2.2;
  g.box(x0, 0, z0, x1, 4.0, z1, 0xffffff, PART.wall);
  const teeth = 4;
  const tw = (z1 - z0) / teeth;
  for (let k = 0; k < teeth; k++) {
    const za = z0 + k * tw;
    g.quad([x0, 4.0, za + tw], [x1, 4.0, za + tw], [x1, 5.6, za], [x0, 5.6, za], 0xffffff, PART.roof);
    g.quad([x1, 4.0, za], [x0, 4.0, za], [x0, 5.6, za], [x1, 5.6, za], C.glass, PART.glass);
    g.tri([x1, 4.0, za], [x1, 5.6, za], [x1, 4.0, za + tw], 0xffffff, PART.wall);
    g.tri([x0, 4.0, za + tw], [x0, 5.6, za], [x0, 4.0, za], 0xffffff, PART.wall);
  }
  g.facadeQuad(0, x0, z0, x1, z1, -2, 0, 1, 3, 0x5f6670, PART.fixed);
  const cx = lw / 2 - 1.8;
  g.cyl(cx, 0, -2.5, 0.75, 13, 10, 0xb04030, PART.fixed, 0.6);
  g.cyl(cx, 9, -2.5, 0.78, 1.2, 10, 0xf0f0f0, PART.fixed, 0.75);
  g.cyl(cx, 0, 2.5, 1.2, 3.8, 10, v ? 0xd0d4d8 : 0x7da0b8, PART.fixed);
  g.cyl(cx, 0, 0, 1.0, 3.0, 10, 0xd0d4d8, PART.fixed);
};

const port: Builder = (g, lw, ld) => {
  g.box(-lw / 2, -1.2, -ld / 2, lw / 2, 0.12, ld / 2 + 0.6, 0xa7a49d);
  g.box(-lw / 2, 0.12, ld / 2 + 0.1, lw / 2, 0.35, ld / 2 + 0.6, 0xd8b23a);
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 7; col++) {
      const stack = 1 + Math.floor(h01(row * 17 + col * 5) * 3);
      for (let s = 0; s < stack; s++) {
        const c = CONTAINER_COLORS[Math.floor(h01(row * 31 + col * 7 + s * 3) * CONTAINER_COLORS.length)];
        const x = -lw / 2 + 2.2 + col * 3.4;
        const z = -ld / 2 + 1.8 + row * 1.5;
        g.box(x - 1.5, 0.12 + s * 1.3, z - 0.62, x + 1.5, 0.12 + s * 1.3 + 1.25, z + 0.62, c);
      }
    }
  for (const cx of [-6, 6]) {
    const z0 = ld / 2 - 5, z1 = ld / 2 + 0.3;
    for (const x of [cx - 2.4, cx + 2.4]) for (const z of [z0, z1]) g.cbox(x, 0, z, 0.5, 11, 0.5, 0xc8372d);
    g.box(cx - 2.6, 11, z0 - 0.3, cx + 2.6, 11.8, z1 + 0.3, 0xc8372d);
    g.box(cx - 0.5, 11.2, z0 - 3, cx + 0.5, 12.0, z1 + 9, 0xe8e2d6);
    g.cbox(cx, 10.2, z1 + 3, 1.4, 1.0, 1.4, 0x333333);
    g.cbox(cx, 7.5, z1 + 3, 0.06, 2.7, 0.06, 0x222222);
    g.cbox(cx, 6.8, z1 + 3, 2.8, 0.6, 1.2, CONTAINER_COLORS[cx > 0 ? 1 : 3]);
  }
};

// ---------------------------------------------------------------- civic

const school: Builder = (g, lw, ld) => {
  ground(g, lw, ld, 0xab8a60);
  compoundWall(g, lw, ld, 1.3, 0xe6dfcf, C.naijaGreen, 0.25, 3);
  const wingRoof = 0xffffff;
  const blocks: [number, number, number, number][] = [
    [-9.2, -6.2, 9.2, -2.6],
    [-9.2, -2.6, -5.8, 3.2],
    [5.8, -2.6, 9.2, 3.2],
  ];
  for (const [x0, z0, x1, z1] of blocks) {
    g.box(x0, 0, z0, x1, 2 * F, z1, 0xfff6dc, PART.fixed);
    g.box(x0 - 0.05, F - 0.08, z0 - 0.05, x1 + 0.05, F + 0.06, z1 + 0.05, 0x1f8a55);
    g.windows(x0, z0, x1, z1, 0, 2, F, 1.5, 0.95, 0.85, C.louvre, PART.fixed, [0, 1, 2, 3], C.frame);
    g.gable(x0, z0, x1, z1, 2 * F, 1.1, wingRoof, PART.roof, x1 - x0 > z1 - z0 ? 'x' : 'z', 0.5, 0xfff6dc, PART.fixed);
  }
  for (let x = -8.6; x <= 8.6; x += 2.15) g.cbox(x, 0, -2.0, 0.22, 2 * F, 0.22, C.white);
  g.box(-9.2, F - 0.05, -2.6, 9.2, F + 0.08, -1.7, C.white);
  flag(g, 0, 3.6, 6.5);
  g.box(-2, 0.05, 1.5, 2, 0.08, 5.5, C.paving);
  sign(g, -4.5, 1.4, ld / 2 - 0.25, 3.6, 0.8, civicSignUV('school'));
  // play area goal posts
  g.cbox(-3.5, 0, 0, 0.1, 1.2, 0.1, 0xffffff);
  g.cbox(-3.5, 0, 1.8, 0.1, 1.2, 0.1, 0xffffff);
  g.box(-3.55, 1.15, 0, -3.45, 1.25, 1.8, 0xffffff);
};

const clinic: Builder = (g, lw, ld) => {
  ground(g, lw, ld, C.paving);
  g.box(-lw / 2 + 0.4, 0.05, 2, lw / 2 - 0.4, 0.08, ld / 2 - 0.4, C.lawn);
  compoundWall(g, lw, ld, 1.2, 0xf0ede6, 0x2b2b2b, 0.2, 3);
  const x0 = -5.6, x1 = 5.6, z0 = -5.6, z1 = 1.2;
  g.box(x0, 0, z0, x1, 2 * F + 0.4, z1, 0xf3f1ea);
  g.box(x0 - 0.05, 1.1, z0 - 0.05, x1 + 0.05, 1.4, z1 + 0.05, 0x2f9e6a);
  g.windows(x0, z0, x1, z1, 0, 2, F + 0.2, 1.6, 1.0, 0.9, C.glass, PART.glass, [0, 1, 2, 3], 0x2f9e6a);
  g.box(-2.2, 2.4, z1, 2.2, 2.6, z1 + 2.4, 0xf3f1ea);
  g.cbox(-2.0, 0, z1 + 2.2, 0.25, 2.4, 0.25, 0xf3f1ea);
  g.cbox(2.0, 0, z1 + 2.2, 0.25, 2.4, 0.25, 0xf3f1ea);
  sign(g, 0, 2.62, z1 + 2.42, 4, 0.8, civicSignUV('clinic'));
  const top = 2 * F + 0.4;
  g.box(x0 - 0.05, top, z0 - 0.05, x1 + 0.05, top + 0.4, z1 + 0.05, 0xf3f1ea);
  g.cbox(0, top + 0.4, z1 - 0.4, 1.8, 0.5, 0.2, 0x2f9e6a);
  g.cbox(0, top + 0.05, z1 - 0.4, 0.5, 1.4, 0.2, 0x2f9e6a);
  for (let k = 0; k < 4; k++) g.quad([x0 + 1 + k * 1.6, top + 0.5, z0 + 2.2], [x0 + 2.4 + k * 1.6, top + 0.5, z0 + 2.2], [x0 + 2.4 + k * 1.6, top + 1.0, z0 + 0.8], [x0 + 1 + k * 1.6, top + 1.0, z0 + 0.8], 0x1d3a5c, PART.glass);
  tank(g, x1 - 1, z0 + 1, top + 0.05, C.tankBlue, 0.6, 1.1);
};

const healthPost: Builder = (g, lw, ld) => {
  ground(g, lw, ld, 0x9c9586);
  const x0 = -2.6, x1 = 2.6, z0 = -2.4, z1 = 1.2;
  g.box(x0, 0, z0, x1, 2.4, z1, 0xf3f1ea);
  g.box(x0 - 0.04, 0.9, z0 - 0.04, x1 + 0.04, 1.1, z1 + 0.04, 0x2f9e6a);
  g.facadeQuad(0, x0, z0, x1, z1, -0.45, 0, 0.45, 1.8, 0x2f6b4a, PART.fixed);
  g.windows(x0, z0, x1, z1, 0, 1, 2.4, 1.6, 0.7, 0.7, C.louvre, PART.fixed, [0, 1, 3], C.frame);
  g.hip(x0, z0, x1, z1, 2.4, 0.9, 0x3d7a4c, PART.fixed, 0.35);
  sign(g, 0, 2.5, z1 + 0.4, 2.6, 0.55, civicSignUV('healthPost'));
  g.cbox(0, 0, z1 + 1.4, 2.0, 0.42, 0.4, C.wood);
};

const church: Builder = (g, lw, ld) => {
  ground(g, lw, ld, C.paving);
  const x0 = -2.6, x1 = 2.6, z0 = -ld / 2 + 0.8, z1 = ld / 2 - 3.2;
  g.box(x0, 0, z0, x1, 4.2, z1, 0xffffff, PART.wall);
  for (let z = z0 + 1.2; z < z1 - 0.5; z += 1.8) {
    g.facadeQuad(1, x0, z0, x1, z1, z - 0.3, 1.0, z + 0.3, 3.4, 0x3d5fa8, PART.glass);
    g.facadeQuad(3, x0, z0, x1, z1, z - 0.3, 1.0, z + 0.3, 3.4, 0x3d5fa8, PART.glass);
  }
  g.gable(x0, z0, x1, z1, 4.2, 2.6, 0xffffff, PART.roof, 'z', 0.4, 0xffffff);
  const tz0 = z1, tz1 = z1 + 2.2;
  g.box(-1.2, 0, tz0, 1.2, 7.8, tz1, 0xffffff, PART.wall);
  g.facadeQuad(0, -1.2, tz0, 1.2, tz1, -0.6, 0, 0.6, 2.2, C.woodDark, PART.fixed);
  g.facadeQuad(0, -1.2, tz0, 1.2, tz1, -0.3, 5.6, 0.3, 6.8, C.louvre, PART.fixed);
  g.cone(0, 7.8, (tz0 + tz1) / 2, 1.6, 2.6, 4, 0xffffff, PART.roof);
  g.cbox(0, 10.2, (tz0 + tz1) / 2, 0.12, 1.4, 0.12, 0xf2f0ea);
  g.cbox(0, 10.9, (tz0 + tz1) / 2, 0.7, 0.12, 0.12, 0xf2f0ea);
};

const mosque: Builder = (g, lw, ld) => {
  ground(g, lw, ld, 0xd9d1c0);
  compoundWall(g, lw, ld, 1.4, 0xf2efe6, 0x1f6b4a, 0.2, 3);
  const x0 = -5, x1 = 5, z0 = -5.4, z1 = 2.0;
  g.box(x0, 0, z0, x1, 4.2, z1, 0xffffff, PART.wall);
  for (let x = x0 + 1.2; x < x1; x += 1.9) g.facadeQuad(0, x0, z0, x1, z1, x - 0.35, 0.8, x + 0.35, 3.0, 0x2a5e48, PART.glass);
  g.windows(x0, z0, x1, z1, 0.6, 1, 3, 1.9, 0.7, 2.0, 0x2a5e48, PART.glass, [1, 3]);
  g.box(x0 - 0.05, 4.2, z0 - 0.05, x1 + 0.05, 4.6, z1 + 0.05, 0x1f8a55);
  g.cyl(0, 4.6, -1.7, 2.6, 0.8, 14, 0xffffff, PART.wall);
  g.dome(0, 5.4, -1.7, 2.6, 0x1f8a55, PART.fixed, 14, 5);
  g.cbox(0, 7.9, -1.7, 0.1, 0.9, 0.1, 0xd8b23a);
  for (const [x, z] of [[x0 + 1, z0 + 1], [x1 - 1, z0 + 1]]) g.dome(x, 4.6, z, 0.8, 0x1f8a55, PART.fixed, 8, 3);
  const mx = x1 + 1.4, mz = z1 + 1.4;
  g.cyl(mx, 0, mz, 0.7, 12, 10, 0xffffff, PART.wall, 0.6);
  g.cyl(mx, 9.6, mz, 1.0, 0.35, 10, 0xffffff, PART.wall);
  g.cyl(mx, 12, mz, 0.62, 0.6, 10, 0x1f8a55, PART.fixed, 0.62);
  g.cone(mx, 12.6, mz, 0.62, 1.4, 10, 0x1f8a55, PART.fixed);
  g.box(-1.8, 0, z1, 1.8, 3.2, z1 + 1.2, 0xffffff, PART.wall);
  g.facadeQuad(0, -1.8, z1, 1.8, z1 + 1.2, -0.8, 0, 0.8, 2.6, 0x5a3b22, PART.fixed);
};

const secretariat: Builder = (g, lw, ld) => {
  ground(g, lw, ld, C.lawn);
  g.box(-2, 0.05, -1, 2, 0.08, ld / 2, C.paving);
  const x0 = -6.2, x1 = 6.2, z0 = -5.8, z1 = 0.8;
  const h = 3 * F + 0.4;
  g.box(x0, 0, z0, x1, h, z1, 0xf4efe2);
  g.windows(x0, z0, x1, z1, 0, 3, F + 0.13, 1.3, 0.8, 1.05, C.glass, PART.glass, [0, 1, 2, 3], 0xffffff);
  g.box(x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.5, z1 + 0.1, 0xe8e0cc);
  // portico
  g.box(-3.4, 0, z1, 3.4, 0.4, z1 + 2.4, 0xd9d1c0);
  for (let k = 0; k < 6; k++) g.cyl(-2.9 + k * 1.16, 0.4, z1 + 2.0, 0.26, h - 0.4, 8, 0xffffff);
  g.box(-3.5, h, z1, 3.5, h + 0.45, z1 + 2.5, 0xf4efe2);
  g.quad([-3.5, h + 0.45, z1 + 2.5], [3.5, h + 0.45, z1 + 2.5], [0, h + 2.0, z1 + 2.5], [0, h + 2.0, z1 + 2.5], 0xf4efe2, PART.fixed);
  g.quad([3.5, h + 0.45, z1 + 2.5], [3.5, h + 0.45, z1], [0, h + 2.0, z1], [0, h + 2.0, z1 + 2.5], 0x2f62a3, PART.fixed);
  g.quad([-3.5, h + 0.45, z1], [-3.5, h + 0.45, z1 + 2.5], [0, h + 2.0, z1 + 2.5], [0, h + 2.0, z1], 0x2f62a3, PART.fixed);
  sign(g, 0, h - 0.95, z1 + 2.52, 4.4, 0.8, civicSignUV('secretariat'));
  for (const x of [-4.5, 0, 4.5]) flag(g, x, ld / 2 - 1.2, 6.5);
};

const police: Builder = (g, lw, ld) => {
  ground(g, lw, ld, C.paving);
  compoundWall(g, lw, ld, 1.4, 0xdcd8d0, 0x16233f, 0.2, 2.6);
  const x0 = -2.6, x1 = 2.6, z0 = -2.6, z1 = 1.2;
  g.box(x0, 0, z0, x1, 2 * F, z1, 0xe9e6df);
  g.box(x0 - 0.05, 0, z0 - 0.05, x1 + 0.05, 0.9, z1 + 0.05, 0x16233f);
  g.windows(x0, z0, x1, z1, 0, 2, F, 1.3, 0.7, 0.8, C.glass, PART.glass, [0, 1, 2, 3], 0xffffff);
  g.box(x0 - 0.05, 2 * F, z0 - 0.05, x1 + 0.05, 2 * F + 0.35, z1 + 0.05, 0x16233f);
  sign(g, 0, 2 * F + 0.4, z1 + 0.06, 3.4, 0.7, civicSignUV('police'));
  g.cbox(x0 + 0.6, 2 * F, z0 + 0.6, 0.12, 5, 0.12, 0xcccccc);
};

// ---------------------------------------------------------------- utilities & transport

function fence(g: Geo, lw: number, ld: number, h: number, inset: number, color = 0x5c6266) {
  const x0 = -lw / 2 + inset, x1 = lw / 2 - inset, z0 = -ld / 2 + inset, z1 = ld / 2 - inset;
  const posts = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 1.6));
    for (let k = 0; k <= n; k++) g.cbox(ax + ((bx - ax) * k) / n, 0, az + ((bz - az) * k) / n, 0.08, h, 0.08, color);
  };
  posts(x0, z0, x1, z0); posts(x0, z1, x1, z1); posts(x0, z0, x0, z1); posts(x1, z0, x1, z1);
  for (const y of [h * 0.35, h * 0.95]) {
    g.box(x0, y, z0 - 0.02, x1, y + 0.05, z0 + 0.02, color);
    g.box(x0, y, z1 - 0.02, x1, y + 0.05, z1 + 0.02, color);
    g.box(x0 - 0.02, y, z0, x0 + 0.02, y + 0.05, z1, color);
    g.box(x1 - 0.02, y, z0, x1 + 0.02, y + 0.05, z1, color);
  }
}

function transformerUnit(g: Geo, x: number, z: number, s = 1) {
  g.cbox(x, 0, z, 2.0 * s, 0.3, 1.6 * s, C.concreteDark);
  g.cbox(x, 0.3, z, 1.5 * s, 1.6 * s, 1.1 * s, 0x6f7d6a);
  for (let k = -2; k <= 2; k++) g.cbox(x + k * 0.3 * s, 0.4, z + 0.62 * s, 0.06, 1.3 * s, 0.25, 0x5f6b5a);
  for (let k = -1; k <= 1; k++) g.cyl(x + k * 0.45 * s, 0.3 + 1.6 * s, z, 0.09, 0.55, 6, 0x8a5a3a);
}

function pole(g: Geo, x: number, z: number, h: number) {
  g.cyl(x, 0, z, 0.14, h, 6, 0x8f8a82);
  g.cbox(x, h - 0.5, z, 2.2, 0.12, 0.12, 0x6d7378);
  for (const dx of [-0.9, 0, 0.9]) g.cyl(x + dx, h - 0.38, z, 0.07, 0.3, 5, 0x3c6e4a);
}

const transformer: Builder = (g, lw, ld) => {
  pave(g, lw, ld, 0x8d8a83);
  g.box(-2.6, 0.05, -2.6, 2.6, 0.09, 2.2, 0x9e9a92);
  fence(g, lw, ld, 2.0, 0.8);
  transformerUnit(g, -0.8, -0.6);
  transformerUnit(g, 1.4, 0.8, 0.75);
  pole(g, -2.6, 2.4, 6.5);
  pole(g, 2.6, -2.6, 6.5);
  g.box(-2.62, 5.9, 2.39, 2.62, 5.92, 2.41, 0x222222);
  sign(g, 0, 0.8, ld / 2 - 0.75, 1.6, 0.5, civicSignUV('danger'));
};

const substation: Builder = (g, lw, ld) => {
  pave(g, lw, ld, 0x8d8a83);
  fence(g, lw, ld, 2.4, 0.5);
  for (let k = 0; k < 3; k++) transformerUnit(g, -4 + k * 4, -2.5, 1.2);
  for (const x of [-5.5, 0, 5.5]) {
    g.cbox(x, 0, 1.2, 0.3, 6.5, 0.3, 0x9aa0a6);
    g.cbox(x, 0, 3.2, 0.3, 6.5, 0.3, 0x9aa0a6);
  }
  g.box(-5.6, 6.2, 1.1, 5.6, 6.5, 1.35, 0x9aa0a6);
  g.box(-5.6, 6.2, 3.05, 5.6, 6.5, 3.35, 0x9aa0a6);
  g.box(-6.0, 0, 4.2, -1.5, 3.0, 6.2, 0xe2ddd2);
  g.windows(-6.0, 4.2, -1.5, 6.2, 0, 1, 3, 1.4, 0.8, 0.8, C.glass, PART.glass, [0]);
  g.box(-6.05, 3.0, 4.15, -1.45, 3.25, 6.25, 0x2f62a3);
  sign(g, 3.2, 0.9, ld / 2 - 0.45, 1.8, 0.55, civicSignUV('danger'));
};

const solarGrid: Builder = (g, lw, ld) => {
  ground(g, lw, ld, 0x8f9a6e);
  fence(g, lw, ld, 1.8, 0.4);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++) {
      const x = -4.4 + c * 3.3;
      const z = -5 + r * 2.6;
      g.cbox(x - 1.2, 0, z, 0.1, 0.7, 0.1, C.steel);
      g.cbox(x + 1.2, 0, z, 0.1, 0.7, 0.1, C.steel);
      g.quad([x - 1.5, 0.6, z + 0.8], [x + 1.5, 0.6, z + 0.8], [x + 1.5, 1.4, z - 0.6], [x - 1.5, 1.4, z - 0.6], 0x1d3a5c, PART.glass);
      g.quad([x + 1.5, 0.58, z + 0.8], [x - 1.5, 0.58, z + 0.8], [x - 1.5, 1.38, z - 0.6], [x + 1.5, 1.38, z - 0.6], 0x777777, PART.fixed);
    }
  g.cbox(4.8, 0, 4.4, 2.6, 2.2, 1.2, 0xf0f0f0);
  g.cbox(4.8, 0, 2.6, 2.6, 2.2, 1.2, 0xf0f0f0);
  sign(g, -2, 0.7, ld / 2 - 0.35, 2.6, 0.6, civicSignUV('solar'));
};

const busStop: Builder = (g, lw, ld) => {
  pave(g, lw, ld, C.paving);
  const z = ld / 2 - 1.6;
  for (const x of [-2.1, 2.1]) for (const dz of [-0.7, 0.7]) g.cbox(x, 0, z + dz, 0.14, 2.5, 0.14, 0x3a3f45);
  g.box(-2.6, 2.5, z - 1.0, 2.6, 2.7, z + 1.1, 0x1d5fb0);
  g.box(-2.2, 0.4, z - 0.8, 2.2, 2.3, z - 0.74, 0x9fc6d8, PART.glass);
  g.cbox(0, 0, z - 0.3, 3.4, 0.45, 0.45, 0x8a6a45);
  g.cbox(3.0, 0, z + 0.6, 0.1, 2.9, 0.1, 0xdddddd);
  sign(g, 3.0, 2.3, z + 0.66, 1.4, 0.55, civicSignUV('bus'));
  g.cbox(-2.2, 0, -1.6, 1.8, 2, 1.4, 0xf2c230);
  umbrella(g, 1.5, -1.6, 1.0, 2.0, 0xc8372d, 0xffffff);
};

const motorPark: Builder = (g, lw, ld) => {
  pave(g, lw, ld, 0x4a4a4c, 0.06);
  for (let k = 0; k < 7; k++) g.box(-lw / 2 + 2 + k * 2.6, 0.06, -1.5, -lw / 2 + 2.12 + k * 2.6, 0.08, 1.8, 0xe8e8e8);
  g.leanTo(-lw / 2 + 0.5, -ld / 2 + 0.5, lw / 2 - 0.5, -ld / 2 + 3.6, 3.0, 2.6, 0x9aa0a6, PART.fixed);
  for (let k = 0; k <= 6; k++) g.cbox(-lw / 2 + 0.7 + k * ((lw - 1.4) / 6), 0, -ld / 2 + 3.4, 0.14, 2.6, 0.14, C.steel);
  for (let k = 0; k < 6; k++) minibus(g, -lw / 2 + 3.3 + k * 2.6, 0.2, 0.05 * (k % 2 ? 1 : -1));
  for (let k = 0; k < 3; k++) g.cbox(-lw / 2 + 2 + k * 2.4, 0, -ld / 2 + 1.6, 1.4, 2.0, 1.2, [0xf2c230, 0x1f8a55, 0xc8372d][k]);
  g.cbox(-4.5, 0, ld / 2 - 0.5, 0.5, 4.2, 0.5, 0xe8e2d6);
  g.cbox(4.5, 0, ld / 2 - 0.5, 0.5, 4.2, 0.5, 0xe8e2d6);
  g.box(-4.8, 4.2, ld / 2 - 0.8, 4.8, 5.0, ld / 2 - 0.2, 0xe8e2d6);
  sign(g, 0, 4.25, ld / 2 - 0.18, 5, 0.7, civicSignUV('motorPark'));
  umbrella(g, lw / 2 - 2, ld / 2 - 2.5, 1.2, 2.1, 0xf2c230, 0x1f6fb3);
};

const waterTower: Builder = (g, lw, ld) => {
  ground(g, lw, ld, 0x9c9586);
  const s = 1.5;
  for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) g.cbox(x, 0, z, 0.25, 9, 0.25, 0x9aa0a6);
  for (const y of [3, 6]) {
    g.box(-s, y, -s - 0.05, s, y + 0.15, -s + 0.05, 0x9aa0a6);
    g.box(-s, y, s - 0.05, s, y + 0.15, s + 0.05, 0x9aa0a6);
    g.box(-s - 0.05, y, -s, -s + 0.05, y + 0.15, s, 0x9aa0a6);
    g.box(s - 0.05, y, -s, s + 0.05, y + 0.15, s, 0x9aa0a6);
  }
  g.cyl(0, 9, 0, 2.3, 2.8, 14, 0xd9e6ee, PART.fixed);
  g.cyl(0, 10.0, 0, 2.32, 0.4, 14, 0x2a66b3, PART.fixed);
  g.cone(0, 11.8, 0, 2.4, 1.0, 14, 0xb8c6d0, PART.fixed);
};

const affordableHousing: Builder = (g, lw, ld) => {
  ground(g, lw, ld, C.paving);
  g.box(-lw / 2 + 0.6, 0.05, 2.2, lw / 2 - 0.6, 0.08, ld / 2 - 0.6, C.lawn);
  const floors = 5;
  for (const [x0, x1] of [[-6.2, -0.6], [0.6, 6.2]]) {
    const z0 = -6, z1 = 1.6, h = floors * F;
    g.box(x0, 0, z0, x1, h, z1, 0xf3ead8);
    for (let f = 0; f < floors; f++) g.box(x0 - 0.05, f * F + F - 0.08, z0 - 0.05, x1 + 0.05, f * F + F + 0.04, z1 + 0.05, 0xffffff);
    g.windows(x0, z0, x1, z1, 0, floors, F, 1.3, 0.8, 0.9, C.glass, PART.glass, [0, 1, 2, 3], 0x1f8a55);
    g.box(x0 + 1.6, 0, z1, x1 - 1.6, h, z1 + 0.15, 0x1f8a55);
    g.box(x0 - 0.05, h, z0 - 0.05, x1 + 0.05, h + 0.4, z1 + 0.05, 0x1f8a55);
    for (let k = 0; k < 3; k++) g.quad([x0 + 0.5 + k * 1.7, h + 0.5, z0 + 3], [x0 + 2 + k * 1.7, h + 0.5, z0 + 3], [x0 + 2 + k * 1.7, h + 1.0, z0 + 1.2], [x0 + 0.5 + k * 1.7, h + 1.0, z0 + 1.2], 0x1d3a5c, PART.glass);
  }
  sign(g, 0, 0.9, ld / 2 - 0.5, 3.6, 0.7, civicSignUV('housing'));
  g.cbox(-3, 0, 4.6, 0.12, 1.6, 0.12, 0xc8372d);
  g.cbox(-1.4, 0, 4.6, 0.12, 1.6, 0.12, 0xc8372d);
  g.box(-3.05, 1.55, 4.55, -1.35, 1.65, 4.65, 0xc8372d);
  g.box(2, 0.05, 4, 3.6, 0.35, 5.4, 0xe0c890);
};

const vacant: Builder = (g, lw, ld, v) => {
  ground(g, lw, ld, v ? 0x9a7a52 : C.laterite);
  for (let k = 0; k < 6; k++) {
    const x = -lw / 2 + 1 + h01(k * 13 + v) * (lw - 2);
    const z = -ld / 2 + 1 + h01(k * 29 + v) * (ld - 2);
    g.box(x - 0.6, 0.05, z - 0.5, x + 0.6, 0.09, z + 0.5, C.grass);
  }
  if (v === 0) {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) g.box(-2 + c * 0.9, r * 0.3, -1.6, -1.2 + c * 0.9, r * 0.3 + 0.28, -0.8, 0xa9a59c);
    g.cone(1.5, 0, 1.2, 1.1, 0.8, 7, 0xd8bb88);
  } else {
    g.box(-3, 0, -2.6, 0.5, 1.2, -2.4, 0xc9c3b6);
  }
  g.cbox(2.2, 0, -2, 0.1, 1.5, 0.1, 0x5a3b22);
  sign(g, 2.2, 1.0, -1.94, 1.6, 0.6, civicSignUV('plot'));
};

const restaurant: Builder = (g, lw, ld, v) => {
  pave(g, lw, ld, 0x9a8d78);
  const x0 = -2.8, x1 = 2.8, z0 = -2.8, z1 = 0.6;
  g.box(x0, 0, z0, x1, 2.6, z1, 0xffffff, PART.wall);
  g.facadeQuad(0, x0, z0, x1, z1, -2.2, 0, 0.6, 2.0, C.winDark, PART.fixed);
  g.facadeQuad(0, x0, z0, x1, z1, 1.2, 0.9, 2.4, 1.8, C.glass, PART.glass);
  g.leanTo(x0 - 0.2, z1, x1 + 0.2, z1 + 2.2, 2.6, 2.1, v ? 0x1f8a55 : 0xc8372d, PART.fixed);
  for (const x of [x0, 0, x1]) g.cbox(x, 0, z1 + 2.1, 0.1, 2.1, 0.1, C.steel);
  sign(g, 0, 2.62, z1 + 0.06, 4.2, 0.8, civicSignUV('buka'));
  for (let k = 0; k < 3; k++) {
    const tx = -2 + k * 2;
    g.cbox(tx, 0, z1 + 1.2, 1.0, 0.75, 0.7, 0xe8e2d6);
    plasticChairs(g, tx - 0.55, z1 + 1.9, 2, k + v);
  }
  // cooking pots and smoke-blackened hearth at the side
  g.cbox(x1 + 0.9, 0, -1.2, 1.2, 0.5, 1.2, 0x3a3530);
  g.cyl(x1 + 0.9, 0.5, -1.2, 0.45, 0.5, 8, 0x8a8f94);
  g.hip(x0, z0, x1, z1, 2.6, 0.9, 0xffffff, PART.roof, 0.3);
};

const bar: Builder = (g, lw, ld, v) => {
  pave(g, lw, ld, 0x8e8b86);
  const x0 = -2.6, x1 = 2.6, z0 = -2.8, z1 = 0.2;
  g.box(x0, 0, z0, x1, 2.8, z1, v ? 0x2b2b3a : 0x3a2a2a);
  g.box(x0 - 0.05, 2.3, z1 - 0.02, x1 + 0.05, 2.45, z1 + 0.05, 0xf2c230, PART.lamp);
  g.facadeQuad(0, x0, z0, x1, z1, -1.8, 0, 1.8, 2.0, 0x6a3a7a, PART.glass);
  sign(g, 0, 2.85, z1 + 0.06, 4, 0.8, civicSignUV('bar'));
  g.box(x0, 2.8, z0, x1, 3.0, z1, 0x444444);
  // outdoor seating, umbrellas and a big screen for football
  for (let k = 0; k < 2; k++) {
    umbrella(g, -1.6 + k * 3.2, 1.8, 1.2, 2.2, k ? 0xc8372d : 0xf2c230, 0xffffff);
    g.cbox(-1.6 + k * 3.2, 0, 1.8, 0.9, 0.72, 0.9, 0xe8e2d6);
    plasticChairs(g, -2.2 + k * 3.2, 2.6, 2, k + 3);
  }
  g.cbox(2.8, 0, -1.0, 0.12, 2.4, 0.12, C.steel);
  g.box(2.6, 1.6, -2.2, 2.75, 2.8, 0.2, 0x111111);
  g.box(2.56, 1.7, -2.1, 2.6, 2.7, 0.1, 0x2f6fa8, PART.glass);
};

const hotel: Builder = (g, lw, ld) => {
  pave(g, lw, ld, C.paving);
  const x0 = -lw / 2 + 0.8, x1 = lw / 2 - 0.8, z0 = -ld / 2 + 0.6, z1 = ld / 2 - 2.0;
  const floors = 6;
  const h = floors * F + 0.6;
  g.box(x0, 0, z0, x1, h, z1, 0xf4efe2);
  for (let f = 1; f < floors; f++) {
    g.box(x0 + 0.3, f * F + 0.6 - 0.08, z1, x1 - 0.3, f * F + 0.6 + 0.04, z1 + 0.7, 0xffffff);
    railing(g, x0 + 0.3, x1 - 0.3, z1 + 0.68, f * F + 0.64, 0x9fc6d8);
  }
  g.windows(x0, z0, x1, z1, 0.6, floors, F, 1.3, 0.9, 1.0, C.glassBlue, PART.glass);
  g.box(-2.4, 0, z1, 2.4, 2.6, z1 + 1.8, C.glassBlue, PART.glass);
  g.box(-2.8, 2.6, z1, 2.8, 2.8, z1 + 2.4, 0x1f3a5f);
  sign(g, 0, h + 0.1, z1 + 0.06, 5, 1.0, civicSignUV('hotel'));
  g.box(x0 - 0.05, h, z0 - 0.05, x1 + 0.05, h + 0.4, z1 + 0.05, 0x1f3a5f);
  for (const x of [-4, 4]) flag(g, x, ld / 2 - 0.6, 5.5);
};

const mall: Builder = (g, lw, ld) => {
  pave(g, lw, ld, 0x4a4a4c, 0.06);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) g.box(-lw / 2 + 1.5 + c * 2.4, 0.06, ld / 2 - 5 + r * 2.4, -lw / 2 + 1.6 + c * 2.4, 0.08, ld / 2 - 3.2 + r * 2.4, 0xf0f0f0);
  const x0 = -lw / 2 + 1, x1 = lw / 2 - 1, z0 = -ld / 2 + 1, z1 = ld / 2 - 7;
  g.box(x0, 0, z0, x1, 7.5, z1, 0xf0ebe0);
  g.facadeQuad(0, x0, z0, x1, z1, x0 + 1, 0.4, x1 - 1, 6.4, C.glassBlue, PART.glass);
  g.box(x0 - 0.3, 7.2, z0 - 0.3, x1 + 0.3, 8.2, z1 + 0.3, 0x7b2f86);
  g.box(-4, 7.5, -4, 4, 11, 2, 0x8fb8d0, PART.glass);
  sign(g, 0, 8.3, z1 + 0.32, 9, 1.8, civicSignUV('mall'));
  g.box(-3, 0, z1, 3, 4.2, z1 + 2.4, 0xf0ebe0);
  for (let k = 0; k < 4; k++) g.cbox(x0 + 2 + k * 2.6, 7.5, z0 + 2, 1.6, 0.9, 1.6, 0x9a9a9a);
  for (let k = 0; k < 6; k++) minibus(g, -lw / 2 + 3 + k * 3, ld / 2 - 1.6, Math.PI / 2);
};

export const MODEL_BUILDERS: Record<BuildingKind, Builder> = {
  restaurant, bar, hotel, mall,
  bungalow, faceMe, duplex, walkup, mixedUse, estateHouse, apartment, tower, stilt,
  shopRow, kiosk, office, bank, petrol, market, warehouse, factory, port,
  school, clinic, healthPost, church, mosque, secretariat, police,
  transformer, substation, solarGrid, busStop, motorPark, waterTower, affordableHousing, vacant,
};

/** Kinds with extra visual variants beyond the gameplay variant count. */
export const VISUAL_VARIANTS: Partial<Record<BuildingKind, number>> = { shopRow: 4, mixedUse: 6, kiosk: 5, bank: 2 };

const cache = new Map<string, import('three').BufferGeometry>();

export function buildingGeometry(kind: BuildingKind, variant: number, lw: number, ld: number) {
  const key = `${kind}:${variant}:${lw}x${ld}`;
  let geo = cache.get(key);
  if (!geo) {
    const g = new Geo();
    MODEL_BUILDERS[kind](g, lw, ld, variant);
    geo = g.toGeometry();
    cache.set(key, geo);
  }
  return geo;
}

/** Approximate model height, used for picking and labels. */
export function modelHeight(kind: BuildingKind, variant: number): number {
  switch (kind) {
    case 'tower': return variant === 0 ? 3.2 + 20 * F + 4 : 3.2 + 15 * F + 3.4;
    case 'office': return 2.65 + ([7, 10, 13][variant] ?? 8) * F;
    case 'apartment': return (5 + variant) * F + 1.6;
    case 'walkup': return ([3, 4, 4][variant] ?? 3) * F + 1.5;
    case 'mixedUse': return 2 + (variant % 3 === 2 ? 3 : 2) * F + 1;
    case 'duplex': return 4.8;
    case 'estateHouse': return variant === 2 ? 5.2 : 3.6;
    case 'factory': return 13;
    case 'port': return 12;
    case 'church': return 11;
    case 'mosque': return 14;
    case 'waterTower': return 12.8;
    case 'secretariat': return 7.5;
    case 'affordableHousing': return 9;
    case 'school': return 4.3;
    case 'clinic': return 4.6;
    case 'market': return 6.8;
    case 'warehouse': return 5.9;
    case 'transformer': case 'substation': return 6.5;
    case 'vacant': return 1.2;
    case 'hotel': return 11;
    case 'mall': return 11;
    case 'restaurant': case 'bar': return 3.6;
    case 'stilt': return 3.9;
    default: return 3;
  }
}
