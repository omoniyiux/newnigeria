import * as THREE from 'three';
import { Rng } from '../game/simulation/rng';
import { sharedUniforms } from './materials';

/**
 * Card-based vegetation, built the way strategy games do it: painted leaf clusters, palm fronds and
 * grass on alpha-tested cards. Atlas regions (u0, v0, u1, v1), v measured from the bottom.
 */
const W = 1024;
const H = 1024;
export const REGION = {
  leaves: [0, 0.5, 0.5, 1] as const,
  leavesDark: [0.5, 0.5, 1, 1] as const,
  frond: [0, 0.375, 1, 0.5] as const,
  grass: [0, 0, 0.25, 0.25] as const,
  flowers: [0.25, 0, 0.5, 0.25] as const,
  shrub: [0.5, 0, 0.75, 0.25] as const,
  bark: [0.75, 0, 1, 0.25] as const,
};

let atlas: THREE.Texture | null = null;

function leafCluster(ctx: CanvasRenderingContext2D, x0: number, y0: number, size: number, rng: Rng, greens: string[], highlight: string) {
  const cx = x0 + size / 2, cy = y0 + size / 2;
  for (let k = 0; k < 900; k++) {
    const a = rng.next() * Math.PI * 2;
    const r = Math.sqrt(rng.next()) * size * 0.46 * (0.82 + 0.18 * Math.sin(a * 5 + 1));
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.92;
    const len = size * (0.022 + rng.next() * 0.02);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng.next() * Math.PI * 2);
    // Upper leaves catch the light.
    const lit = (cy - y) / size + 0.5;
    ctx.fillStyle = rng.next() < 0.18 + lit * 0.22 ? highlight : greens[Math.floor(rng.next() * greens.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, len, len * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function foliageAtlas(): THREE.Texture {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);
  const rng = new Rng(31337);

  // Broadleaf clusters (top half of canvas = high v).
  leafCluster(ctx, 0, 0, 512, rng, ['#3f6e22', '#4d7d28', '#5a8a2e', '#36601e', '#6a9636'], '#9cbc4a');
  leafCluster(ctx, 512, 0, 512, rng, ['#2f5a1e', '#3a6824', '#456f28', '#2a4f1a', '#527a2c'], '#7da040');

  // Palm frond: rib along x, leaflets angled towards the tip.
  {
    const y0 = 512, h = 128;
    const cy = y0 + h / 2;
    for (let x = 20; x < W - 10; x += 5) {
      const t = x / W;
      const len = h * 0.46 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.6;
      for (const side of [-1, 1]) {
        ctx.strokeStyle = rng.next() < 0.25 ? '#8aa83e' : rng.next() < 0.5 ? '#4f7f2a' : '#5f8f30';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x, cy);
        ctx.quadraticCurveTo(x + len * 0.5, cy + side * len * 0.55, x + len * 0.9, cy + side * len * 0.92);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#a8a060';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.stroke();
  }

  // Grass clump, flowering clump, shrub and bark (bottom row).
  const tile = 256;
  const by = H - tile;
  for (let k = 0; k < 140; k++) {
    const x = 20 + rng.next() * (tile - 40);
    const lean = (rng.next() - 0.5) * 60;
    const hgt = tile * (0.45 + rng.next() * 0.5);
    ctx.strokeStyle = ['#5f8a2e', '#76a03a', '#4f7a26', '#9ab24c', '#6e8f34'][k % 5];
    ctx.lineWidth = 2.5 + rng.next() * 2;
    ctx.beginPath();
    ctx.moveTo(x, by + tile);
    ctx.quadraticCurveTo(x + lean * 0.3, by + tile - hgt * 0.6, x + lean, by + tile - hgt);
    ctx.stroke();
  }
  for (let k = 0; k < 90; k++) {
    const x = tile + 20 + rng.next() * (tile - 40);
    const hgt = tile * (0.3 + rng.next() * 0.45);
    ctx.strokeStyle = '#5a8a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, by + tile);
    ctx.lineTo(x + (rng.next() - 0.5) * 30, by + tile - hgt);
    ctx.stroke();
    if (k % 3 === 0) {
      ctx.fillStyle = ['#f2d24a', '#e86a8a', '#ffffff', '#f2994a', '#c86ad8'][k % 5];
      ctx.beginPath();
      ctx.arc(x + (rng.next() - 0.5) * 30, by + tile - hgt, 6 + rng.next() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  leafCluster(ctx, tile * 2, by, tile, rng, ['#3f6e22', '#4d7d28', '#36601e', '#5a8a2e'], '#86a83e');
  {
    const x0 = tile * 3;
    ctx.fillStyle = '#6a5a48';
    ctx.fillRect(x0, by, tile, tile);
    for (let k = 0; k < 60; k++) {
      ctx.strokeStyle = k % 2 ? '#4f4234' : '#857360';
      ctx.lineWidth = 2 + rng.next() * 3;
      const x = x0 + rng.next() * tile;
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x + (rng.next() - 0.5) * 10, by + tile);
      ctx.stroke();
    }
  }

  // Fill fully transparent pixels with foliage green (alpha stays 0) so that mipmaps don't bleed
  // black into leaf edges at a distance. Canvas would discard that colour, so build a DataTexture.
  const img = ctx.getImageData(0, 0, W, H);
  const src = img.data;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const row = H - 1 - y; // flip so v=1 is the canvas top
    for (let x = 0; x < W; x++) {
      const si = (y * W + x) * 4, di = (row * W + x) * 4;
      const a = src[si + 3];
      if (a < 8) {
        const bark = x >= 768 && y >= 768;
        data[di] = bark ? 106 : 72;
        data[di + 1] = bark ? 90 : 110;
        data[di + 2] = bark ? 72 : 40;
        data[di + 3] = 0;
      } else {
        // Un-premultiply soft edges.
        const k = 255 / a;
        data[di] = Math.min(255, src[si] * (a < 255 ? k * (a / 255) : 1));
        data[di + 1] = Math.min(255, src[si + 1] * (a < 255 ? k * (a / 255) : 1));
        data[di + 2] = Math.min(255, src[si + 2] * (a < 255 ? k * (a / 255) : 1));
        data[di + 3] = a;
      }
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.flipY = false;
  tex.needsUpdate = true;
  atlas = tex;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  return atlas;
}

/** Geometry builder with explicit normals and UVs. */
class FB {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  vert(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, u: number, v: number) {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(c.r, c.g, c.b);
    this.uv.push(u, v);
  }
  /** Quad from corners a,b,c,d with UV rect and per-corner normals. */
  quad(pts: THREE.Vector3[], ns: THREE.Vector3[], c: THREE.Color, r: readonly [number, number, number, number], cs?: THREE.Color[]) {
    const [u0, v0, u1, v1] = r;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) this.vert(pts[k], ns[k], cs ? cs[k] : c, uv[k][0], uv[k][1]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

const inset = (r: readonly [number, number, number, number], e = 0.004): [number, number, number, number] => [r[0] + e, r[1] + e, r[2] - e, r[3] - e];

function trunk(b: FB, h: number, r0: number, r1: number, lean: [number, number], seg = 6) {
  const rows = 4;
  const bark = inset(REGION.bark);
  for (let y = 0; y < rows; y++) {
    const t0 = y / rows, t1 = (y + 1) / rows;
    const o0 = new THREE.Vector3(lean[0] * t0 * t0, h * t0, lean[1] * t0 * t0);
    const o1 = new THREE.Vector3(lean[0] * t1 * t1, h * t1, lean[1] * t1 * t1);
    const ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const n0 = new THREE.Vector3(Math.cos(a0), 0, Math.sin(a0)), n1 = new THREE.Vector3(Math.cos(a1), 0, Math.sin(a1));
      b.quad(
        [o0.clone().addScaledVector(n1, ra), o0.clone().addScaledVector(n0, ra), o1.clone().addScaledVector(n0, rb), o1.clone().addScaledVector(n1, rb)],
        [n1, n0, n0, n1],
        new THREE.Color(0.9, 0.86, 0.8),
        [bark[0] + (k / seg) * 0.24, bark[1] + t0 * 0.24, bark[0] + ((k + 1) / seg) * 0.24, bark[1] + t1 * 0.24],
      );
    }
  }
}

/** Broadleaf tree: trunk, a few limbs and ~20 leaf-cluster cards around an ellipsoid canopy. */
export function broadleafGeometry(seed: number, opts: { height?: number; spread?: number; dark?: boolean } = {}): THREE.BufferGeometry {
  const b = new FB();
  const rng = new Rng(seed);
  const h = opts.height ?? 3.0;
  const spread = opts.spread ?? 2.2;
  const lean: [number, number] = [rng.range(-0.3, 0.3), rng.range(-0.3, 0.3)];
  trunk(b, h, 0.24, 0.13, lean);
  const centre = new THREE.Vector3(lean[0], h + spread * 0.45, lean[1]);
  const region = inset(opts.dark ? REGION.leavesDark : REGION.leaves);
  const cards = 22;
  for (let k = 0; k < cards; k++) {
    // Points on an ellipsoid shell, denser on the top half.
    const u = rng.next(), v = rng.next();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(1 - v * 1.6);
    const dir = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi) * 0.75, Math.sin(phi) * Math.sin(theta));
    const p = centre.clone().addScaledVector(dir, spread * rng.range(0.45, 0.85));
    const size = spread * rng.range(0.85, 1.25);
    // Card faces roughly outward with random roll.
    const n = dir.clone().normalize();
    const tA = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0.01)).normalize();
    const tB = new THREE.Vector3().crossVectors(n, tA).normalize();
    const roll = rng.range(0, Math.PI * 2);
    const ax = tA.clone().multiplyScalar(Math.cos(roll)).addScaledVector(tB, Math.sin(roll)).multiplyScalar(size / 2);
    const ay = tA.clone().multiplyScalar(-Math.sin(roll)).addScaledVector(tB, Math.cos(roll)).multiplyScalar(size / 2);
    const corners = [p.clone().sub(ax).sub(ay), p.clone().add(ax).sub(ay), p.clone().add(ax).add(ay), p.clone().sub(ax).add(ay)];
    // Spherical normals: the whole canopy shades like one soft volume.
    const ns = corners.map((c) => c.clone().sub(centre).normalize().lerp(new THREE.Vector3(0, 1, 0), 0.25).normalize());
    const cs = corners.map((c) => {
      const lift = THREE.MathUtils.clamp((c.y - centre.y) / spread + 0.6, 0.35, 1.1);
      return new THREE.Color(lift, lift, lift * 0.95);
    });
    b.quad(corners, ns, new THREE.Color(1, 1, 1), region, cs);
  }
  return b.geometry();
}

/** Coconut palm: curved trunk and ~14 arching fronds with leaflets. */
export function palmGeometry(seed: number, height = 7): THREE.BufferGeometry {
  const b = new FB();
  const rng = new Rng(seed);
  const lean: [number, number] = [rng.range(0.8, 1.8), rng.range(-0.5, 0.5)];
  trunk(b, height, 0.2, 0.14, lean, 6);
  const top = new THREE.Vector3(lean[0], height, lean[1]);
  const fronds = 14;
  const fr = REGION.frond;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const droop = rng.range(0.95, 1.6);
    const len = rng.range(3.0, 3.8);
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const segs = 6;
    let prev: THREE.Vector3 | null = null;
    let prevT = 0;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const p = top.clone().addScaledVector(dir, len * t);
      p.y += 0.7 * t - droop * 2.2 * t * t;
      if (prev) {
        const w0 = 0.62 * Math.sin(Math.min(1, prevT * 1.15) * Math.PI) ** 0.5 + 0.04;
        const w1 = 0.62 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.5 + 0.04;
        // Leaflets hang down from the rib in a V on both sides.
        const sag0 = new THREE.Vector3(0, -0.55 * w0, 0), sag1 = new THREE.Vector3(0, -0.55 * w1, 0);
        const up = new THREE.Vector3(0, 1, 0).addScaledVector(dir, 0.2).normalize();
        const shade = 0.78 + 0.28 * (1 - t);
        const col = new THREE.Color(shade, shade, shade * 0.95);
        const mid = (fr[1] + fr[3]) / 2;
        const ua = fr[0] + prevT * 0.98, ub = fr[0] + t * 0.98;
        for (const sgn of [-1, 1]) {
          const nrm = up.clone().addScaledVector(side, sgn * 0.5).normalize();
          const corners = [prev.clone(), prev.clone().addScaledVector(side, sgn * w0).add(sag0), p.clone().addScaledVector(side, sgn * w1).add(sag1), p.clone()];
          const vEdge = sgn < 0 ? fr[1] + 0.004 : fr[3] - 0.004;
          b.quad(corners, [nrm, nrm, nrm, nrm], col, [ua, mid, ub, mid]);
          // Override the edge UVs so the leaflets map from rib (mid) to edge.
          const n = b.uv.length;
          b.uv[n - 12 + 3] = vEdge; // vertex 1 (edge at prev)
          b.uv[n - 12 + 5] = vEdge; // vertex 2 (edge at p)
          b.uv[n - 12 + 9] = vEdge; // vertex 2 again in the second triangle
        }
      }
      prev = p;
      prevT = t;
    }
  }
  // Coconuts.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6;
    const c = top.clone().add(new THREE.Vector3(Math.cos(a) * 0.28, -0.25, Math.sin(a) * 0.28));
    const s = 0.16;
    const n = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    b.quad(
      [c.clone().add(new THREE.Vector3(-s, -s, 0)), c.clone().add(new THREE.Vector3(s, -s, 0)), c.clone().add(new THREE.Vector3(s, s, 0)), c.clone().add(new THREE.Vector3(-s, s, 0))],
      [n, n, n, n],
      new THREE.Color(0.45, 0.5, 0.25),
      inset(REGION.bark),
    );
  }
  return b.geometry();
}

/** Grass or flower clump: three crossed cards. */
export function clumpGeometry(kind: 'grass' | 'flowers' | 'shrub', size = 1): THREE.BufferGeometry {
  const b = new FB();
  const r = inset(kind === 'grass' ? REGION.grass : kind === 'flowers' ? REGION.flowers : REGION.shrub);
  const h = (kind === 'shrub' ? 1.3 : 0.75) * size;
  const w = (kind === 'shrub' ? 1.6 : 1.1) * size;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
    const up = new THREE.Vector3(0, 1, 0);
    b.quad([new THREE.Vector3(-dx, 0, -dz), new THREE.Vector3(dx, 0, dz), new THREE.Vector3(dx, h, dz), new THREE.Vector3(-dx, h, -dz)], [up, up, up, up], new THREE.Color(1, 1, 1), r, [
      new THREE.Color(0.7, 0.7, 0.7), new THREE.Color(0.7, 0.7, 0.7), new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1),
    ]);
  }
  return b.geometry();
}

/** Alpha-tested, double-sided foliage material with wind sway. */
export function makeCardFoliageMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: foliageAtlas(),
    vertexColors: true,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uWind = sharedUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uTime;
uniform float uWind;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#else
vec3 instPos = vec3(0.0);
#endif
float sway = sin(uTime * 1.3 + instPos.x * 0.21 + instPos.z * 0.17) * 0.5 + sin(uTime * 2.9 + position.x * 2.0 + instPos.x) * 0.12;
float bend = max(0.0, position.y) * max(0.0, position.y) * 0.0032 * uWind;
transformed.x += sway * bend;
transformed.z += sway * bend * 0.6;`,
      )
      // Light passing through leaves: back-lit cards stay bright instead of going black.
      .replace('#include <normal_vertex>', `#include <normal_vertex>`);
    shader.fragmentShader = shader.fragmentShader
      // Keep the canopy normal on both faces: leaves seen from behind should not turn black.
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal = normalize( vNormal );
nonPerturbedNormal = normal;`)
      .replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
// Light through and between leaves keeps canopy interiors from going black.
reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.22;`,
    );
  };
  m.customProgramCacheKey = () => 'card-foliage-v2';
  return m;
}
