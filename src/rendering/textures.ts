import * as THREE from 'three';
import { Rng } from '../game/simulation/rng';

/** Procedurally painted ground textures (original), tileable. */
function paint(size: number, draw: (ctx: CanvasRenderingContext2D, rng: Rng) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, new Rng(size * 13 + 7));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, size: number) {
  for (const dx of [-size, 0, size])
    for (const dy of [-size, 0, size]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
}

let cache: { grass: THREE.Texture; rock: THREE.Texture; sand: THREE.Texture; dirt: THREE.Texture } | null = null;

export function groundTextures() {
  if (cache) return cache;
  const S = 512;
  const grass = paint(S, (ctx, rng) => {
    ctx.fillStyle = '#6c8436';
    ctx.fillRect(0, 0, S, S);
    const tones = ['#6f8c3c', '#8ca552', '#93a95a', '#6a8436', '#a0ad62', '#5f7a32', '#8a9a48'];
    for (let k = 0; k < 900; k++) blob(ctx, rng.next() * S, rng.next() * S, 4 + rng.next() * 26, tones[k % tones.length] + '55', S);
    for (let k = 0; k < 9000; k++) {
      const x = rng.next() * S, y = rng.next() * S;
      ctx.strokeStyle = rng.chance(0.5) ? 'rgba(70,100,35,0.5)' : 'rgba(170,185,95,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rng.range(-2, 2), y - rng.range(3, 7));
      ctx.stroke();
    }
    for (let k = 0; k < 140; k++) blob(ctx, rng.next() * S, rng.next() * S, 1.6, rng.chance(0.5) ? '#e8d35a' : '#f2f0e0', S);
    for (let k = 0; k < 60; k++) blob(ctx, rng.next() * S, rng.next() * S, 3 + rng.next() * 7, 'rgba(150,120,70,0.35)', S);
  });
  const rock = paint(S, (ctx, rng) => {
    ctx.fillStyle = '#6e5f50';
    ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < 700; k++) blob(ctx, rng.next() * S, rng.next() * S, 6 + rng.next() * 30, ['#4a4038', '#6e6256', '#3d342e', '#7a6d60'][k % 4] + '66', S);
    ctx.strokeStyle = 'rgba(30,24,20,0.55)';
    for (let k = 0; k < 220; k++) {
      ctx.lineWidth = 1 + rng.next() * 2;
      ctx.beginPath();
      let x = rng.next() * S, y = rng.next() * S;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += rng.range(-18, 18);
        y += rng.range(-10, 22);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
  const sand = paint(S, (ctx, rng) => {
    ctx.fillStyle = '#f1e7c8';
    ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < 400; k++) blob(ctx, rng.next() * S, rng.next() * S, 8 + rng.next() * 30, ['#efe0b8', '#dccb9a', '#f3e8c8'][k % 3] + '55', S);
    for (let k = 0; k < 14000; k++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(170,140,90,0.35)' : 'rgba(255,250,235,0.5)';
      ctx.fillRect(rng.next() * S, rng.next() * S, 1, 1);
    }
  });
  const dirt = paint(S, (ctx, rng) => {
    ctx.fillStyle = '#a77a50';
    ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < 600; k++) blob(ctx, rng.next() * S, rng.next() * S, 5 + rng.next() * 24, ['#9a6d45', '#b5895c', '#8f6440', '#c09a6c'][k % 4] + '55', S);
    for (let k = 0; k < 9000; k++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(90,60,35,0.4)' : 'rgba(220,190,150,0.4)';
      ctx.fillRect(rng.next() * S, rng.next() * S, 1.5, 1.5);
    }
  });
  cache = { grass, rock, sand, dirt };
  return cache;
}
