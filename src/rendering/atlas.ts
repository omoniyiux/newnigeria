import * as THREE from 'three';
import type { UVRect } from './geo';

// Atlas layout: 1024 x 1024. Top-left 32x32 is pure white for untextured geometry.
const W = 1024;
const H = 1024;
const SIGN_W = 256;
const SIGN_H = 64;
const COLS = 4;

export const SHOP_SIGNS = [
  ['MAMA BISI', 'PROVISIONS', '#1f7a4d', '#fff'],
  ['DIVINE GRACE', 'PHARMACY', '#0f6aa8', '#fff'],
  ['ỌLÁ', 'ELECTRONICS', '#c8372d', '#fff'],
  ['CHOP & GO', 'KITCHEN', '#f2b33d', '#3a1d0a'],
  ['FAITH', 'TAILORING', '#7b3fa0', '#fff'],
  ['ẸKỌ PHONES', 'ACCESSORIES', '#151515', '#f7d64a'],
  ['BUKỌLÁ', 'HAIR SALON', '#e0508a', '#fff'],
  ['UNITY', 'POS • TRANSFERS', '#ffffff', '#1f7a4d'],
  ['MALLAM SULE', 'SUYA SPOT', '#8a2a12', '#ffd27a'],
  ['CHUKWUMA', 'HARDWARE', '#2d4a8a', '#fff'],
  ['GOLDEN CRUST', 'BAKERY', '#f6e3b0', '#8a4b12'],
  ['NGOZI', 'FABRICS', '#14857a', '#fff'],
  ['ÀṢẸ', 'SPARE PARTS', '#3b3b3b', '#ff9b3d'],
  ['ÌRÈTÍ', 'BOOKSHOP', '#f5f0e6', '#1d4f8f'],
  ['PEACE', 'BARBING SALON', '#1e5fbf', '#fff'],
  ['FRESH CATCH', 'FISH DEPOT', '#0e8fb0', '#fff'],
] as const;

export const CIVIC_SIGNS = {
  school: ['PRIMARY SCHOOL', 'PUBLIC • FREE', '#1f7a4d', '#fff'],
  clinic: ['HEALTH CENTRE', 'OPEN 24 HRS', '#ffffff', '#178a55'],
  healthPost: ['HEALTH POST', 'PRIMARY CARE', '#ffffff', '#178a55'],
  secretariat: ['LOCAL GOVERNMENT', 'SECRETARIAT', '#f4efe2', '#1f4e3a'],
  market: ['OYINGBO', 'MARKET', '#c8372d', '#ffe9a8'],
  police: ['POLICE', 'DIVISION', '#16233f', '#fff'],
  bankA: ['LAGOON TRUST', 'BANK', '#5a2a82', '#fff'],
  fuel: ['ỌNÀ FUEL', 'PMS • AGO', '#1b8f4a', '#fff'],
  motorPark: ['MOTOR PARK', 'ALL ROUTES', '#f2c230', '#151515'],
  housing: ['LAGOON HOMES', 'AFFORDABLE RENT', '#1f7a4d', '#fff'],
  bus: ['BUS STOP', 'LAGOON ROAD', '#1d5fb0', '#fff'],
  solar: ['SOLAR MINI-GRID', 'COMMUNITY POWER', '#0e3b5c', '#ffd34a'],
  danger: ['DANGER', 'HIGH VOLTAGE', '#f2c230', '#b01818'],
  church: ['GRACE', 'ASSEMBLY', '#ffffff', '#3a2a6a'],
  plot: ['PLOT', 'AVAILABLE', '#ffffff', '#b0361e'],
  bankB: ['COASTLINE', 'BANK', '#e56a12', '#fff'],
  buka: ['IYA OYO BUKA', 'AMALA • JOLLOF', '#c8372d', '#ffe9a8'],
  bar: ['CHILL SPOT', 'LOUNGE • SUYA', '#1c1c1c', '#f2c230'],
  hotel: ['EKO HAVEN', 'HOTEL & SUITES', '#1f3a5f', '#f2d478'],
  mall: ['LAGOS MALL', 'SHOP • EAT • CINEMA', '#7b2f86', '#fff'],
  rail: ['RAIL STATION', 'RED LINE', '#c8372d', '#fff'],
  brt: ['BRT', 'BUS RAPID TRANSIT', '#1d5fb0', '#fff'],
  airport: ['MURTALA MUHAMMED', 'INTERNATIONAL AIRPORT', '#1f8a55', '#fff'],
} as const;

export type CivicSign = keyof typeof CIVIC_SIGNS;

const civicKeys = Object.keys(CIVIC_SIGNS) as CivicSign[];

function signRect(index: number): UVRect {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const x = col * SIGN_W;
  const y = 64 + row * SIGN_H;
  const pad = 2;
  return [(x + pad) / W, 1 - (y + SIGN_H - pad) / H, (x + SIGN_W - pad) / W, 1 - (y + pad) / H];
}

export function shopSignUV(n: number): UVRect {
  return signRect(n % SHOP_SIGNS.length);
}

export function civicSignUV(key: CivicSign): UVRect {
  return signRect(SHOP_SIGNS.length + civicKeys.indexOf(key));
}

/** Fabric/pattern tiles used on market canopies and clothing accents (original geometric motifs). */
export function patternUV(n: number): UVRect {
  const k = n % 6;
  const x = k * 128;
  const y = 64 + 8 * SIGN_H;
  return [(x + 2) / W, 1 - (y + 126) / H, (x + 126) / W, 1 - (y + 2) / H];
}

let texture: THREE.CanvasTexture | null = null;

export function getAtlas(): THREE.Texture {
  if (texture) return texture;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const all = [...SHOP_SIGNS, ...civicKeys.map((k) => CIVIC_SIGNS[k])];
  all.forEach(([title, sub, bg, fg], i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const x = col * SIGN_W;
    const y = 64 + row * SIGN_H;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, SIGN_W, SIGN_H);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, SIGN_W - 4, SIGN_H - 4);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 25px Inter, Arial, sans-serif';
    ctx.fillText(title, x + SIGN_W / 2, y + 23, SIGN_W - 16);
    ctx.font = '600 15px Inter, Arial, sans-serif';
    ctx.fillText(sub, x + SIGN_W / 2, y + 47, SIGN_W - 16);
  });

  // Pattern tiles: bold geometric fabric-inspired motifs in original colourways.
  const palettes = [
    ['#e8b322', '#1e3f8a', '#c8372d'],
    ['#1f8a5b', '#f5e6c8', '#e0662b'],
    ['#7b2f86', '#f2c230', '#1b7f8f'],
    ['#c43b2c', '#f7f0e0', '#1d1d1d'],
    ['#2766b0', '#f7c948', '#2f9e5b'],
    ['#e36a2e', '#3b1f5c', '#f1d48a'],
  ];
  palettes.forEach((p, k) => {
    const x = k * 128;
    const y = 64 + 8 * SIGN_H;
    ctx.fillStyle = p[0];
    ctx.fillRect(x, y, 128, 128);
    for (let a = 0; a < 4; a++)
      for (let b = 0; b < 4; b++) {
        const cx = x + 16 + a * 32;
        const cy = y + 16 + b * 32;
        ctx.fillStyle = p[(a + b) % 2 === 0 ? 1 : 2];
        if (k % 2 === 0) {
          ctx.beginPath();
          ctx.arc(cx, cy, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = p[0];
          ctx.beginPath();
          ctx.arc(cx, cy, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx, cy - 13);
          ctx.lineTo(cx + 13, cy);
          ctx.lineTo(cx, cy + 13);
          ctx.lineTo(cx - 13, cy);
          ctx.closePath();
          ctx.fill();
        }
      }
  });

  texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}
