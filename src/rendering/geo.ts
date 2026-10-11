import * as THREE from 'three';

/**
 * Small procedural mesh builder. Produces flat-shaded geometry with vertex colours,
 * atlas UVs and a per-vertex "part" tag the building shader uses for tinting:
 *   0 fixed colour, 1 wall tint, 2 roof tint, 3 glass, 4 textured sign, 5 emissive lamp.
 */
export const PART = { fixed: 0, wall: 1, roof: 2, glass: 3, sign: 4, lamp: 5 } as const;

const colorCache = new Map<number, THREE.Color>();
export function lin(hex: number): THREE.Color {
  let c = colorCache.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    colorCache.set(hex, c);
  }
  return c;
}

export type UVRect = [number, number, number, number];
export const WHITE_UV: UVRect = [0.004, 0.996, 0.01, 0.99];

type V3 = [number, number, number];

export class Geo {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  part: number[] = [];
  private stack: { x: number; y: number; z: number; r: number }[] = [];
  private t = { x: 0, y: 0, z: 0, r: 0 };

  push(x: number, y: number, z: number, ry = 0) {
    this.stack.push({ ...this.t });
    const c = Math.cos(this.t.r);
    const s = Math.sin(this.t.r);
    this.t = { x: this.t.x + x * c + z * s, y: this.t.y + y, z: this.t.z - x * s + z * c, r: this.t.r + ry };
  }
  pop() {
    this.t = this.stack.pop()!;
  }
  with(x: number, y: number, z: number, ry: number, fn: () => void) {
    this.push(x, y, z, ry);
    fn();
    this.pop();
  }

  private tp(p: V3): V3 {
    const c = Math.cos(this.t.r);
    const s = Math.sin(this.t.r);
    return [this.t.x + p[0] * c + p[2] * s, this.t.y + p[1], this.t.z - p[0] * s + p[2] * c];
  }

  tri(a: V3, b: V3, c: V3, color: number, part: number, uvs?: [number, number][]) {
    const ta = this.tp(a), tb = this.tp(b), tc = this.tp(c);
    const e1 = [tb[0] - ta[0], tb[1] - ta[1], tb[2] - ta[2]];
    const e2 = [tc[0] - ta[0], tc[1] - ta[1], tc[2] - ta[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1];
    let ny = e1[2] * e2[0] - e1[0] * e2[2];
    let nz = e1[0] * e2[1] - e1[1] * e2[0];
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const col = lin(color);
    const pts = [ta, tb, tc];
    for (let k = 0; k < 3; k++) {
      this.pos.push(pts[k][0], pts[k][1], pts[k][2]);
      this.nor.push(nx, ny, nz);
      this.col.push(col.r, col.g, col.b);
      const uv = uvs ? uvs[k] : [WHITE_UV[0] + 0.002, WHITE_UV[1] - 0.002];
      this.uv.push(uv[0], uv[1]);
      this.part.push(part);
    }
  }

  /** Triangle with explicit per-vertex normals and colours (smooth shading). */
  triSmooth(pts: V3[], normals: V3[], colors: number[], part: number) {
    for (let k = 0; k < 3; k++) {
      const p = this.tp(pts[k]);
      const c = Math.cos(this.t.r), s = Math.sin(this.t.r);
      const n = normals[k];
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c);
      const col = lin(colors[k]);
      this.col.push(col.r, col.g, col.b);
      this.uv.push(WHITE_UV[0] + 0.002, WHITE_UV[1] - 0.002);
      this.part.push(part);
    }
  }

  /** Quad from four corners in CCW order seen from outside. */
  quad(a: V3, b: V3, c: V3, d: V3, color: number, part: number = PART.fixed, uvRect?: UVRect) {
    if (uvRect) {
      const [u0, v0, u1, v1] = uvRect;
      this.tri(a, b, c, color, part, [[u0, v0], [u1, v0], [u1, v1]]);
      this.tri(a, c, d, color, part, [[u0, v0], [u1, v1], [u0, v1]]);
    } else {
      this.tri(a, b, c, color, part);
      this.tri(a, c, d, color, part);
    }
  }

  /** Axis-aligned box from min to max corner (local frame). */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number, part: number = PART.fixed, opts: { bottom?: boolean; top?: boolean; topColor?: number; topPart?: number } = {}) {
    const top = opts.top ?? true;
    const tc = opts.topColor ?? color;
    const tpart = opts.topPart ?? part;
    // +z front
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color, part);
    // -z back
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color, part);
    // +x
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color, part);
    // -x
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, part);
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tc, tpart);
    if (opts.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, part);
  }

  /** Centred box helper: centre x/z, base y, size. */
  cbox(cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, color: number, part: number = PART.fixed, opts?: { top?: boolean; topColor?: number; topPart?: number }) {
    this.box(cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, color, part, opts);
  }

  cyl(cx: number, y0: number, cz: number, r: number, h: number, seg: number, color: number, part: number = PART.fixed, rTop = r, capColor?: number) {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2;
      const a1 = ((k + 1) / seg) * Math.PI * 2;
      const p0: V3 = [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r];
      const p1: V3 = [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r];
      const p2: V3 = [cx + Math.cos(a1) * rTop, y0 + h, cz + Math.sin(a1) * rTop];
      const p3: V3 = [cx + Math.cos(a0) * rTop, y0 + h, cz + Math.sin(a0) * rTop];
      this.quad(p1, p0, p3, p2, color, part);
      if (rTop > 0.001) this.tri([cx, y0 + h, cz], p2, p3, capColor ?? color, part);
    }
  }

  cone(cx: number, y0: number, cz: number, r: number, h: number, seg: number, color: number, part: number = PART.fixed) {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2;
      const a1 = ((k + 1) / seg) * Math.PI * 2;
      this.tri([cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r], [cx, y0 + h, cz], color, part);
    }
  }

  dome(cx: number, y0: number, cz: number, r: number, color: number, part: number = PART.fixed, seg = 10, rings = 4) {
    for (let ri = 0; ri < rings; ri++) {
      const t0 = (ri / rings) * Math.PI / 2;
      const t1 = ((ri + 1) / rings) * Math.PI / 2;
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2;
        const a1 = ((k + 1) / seg) * Math.PI * 2;
        const p = (t: number, a: number): V3 => [cx + Math.cos(a) * Math.cos(t) * r, y0 + Math.sin(t) * r, cz + Math.sin(a) * Math.cos(t) * r];
        if (ri === rings - 1) this.tri(p(t0, a1), p(t0, a0), p(t1, a0), color, part);
        else this.quad(p(t0, a1), p(t0, a0), p(t1, a0), p(t1, a1), color, part);
      }
    }
  }

  /** Gable roof with the ridge running along X (axis 'x') or Z. */
  gable(x0: number, z0: number, x1: number, z1: number, y: number, h: number, color: number, part: number = PART.roof, axis: 'x' | 'z' = 'x', over = 0.35, gableColor?: number, gablePart: number = PART.wall) {
    x0 -= over; x1 += over; z0 -= over; z1 += over;
    if (axis === 'x') {
      const zm = (z0 + z1) / 2;
      this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, zm], [x0, y + h, zm], color, part);
      this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, zm], [x1, y + h, zm], color, part);
      const gc = gableColor ?? color;
      this.tri([x1 - over, y, z1 - over], [x1 - over, y, z0 + over], [x1 - over, y + h, zm], gc, gableColor ? gablePart : part);
      this.tri([x0 + over, y, z0 + over], [x0 + over, y, z1 - over], [x0 + over, y + h, zm], gc, gableColor ? gablePart : part);
      // underside
      this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 0x3a3530, PART.fixed);
    } else {
      const xm = (x0 + x1) / 2;
      this.quad([x1, y, z1], [x1, y, z0], [xm, y + h, z0], [xm, y + h, z1], color, part);
      this.quad([x0, y, z0], [x0, y, z1], [xm, y + h, z1], [xm, y + h, z0], color, part);
      const gc = gableColor ?? color;
      this.tri([x0 + over, y, z1 - over], [x1 - over, y, z1 - over], [xm, y + h, z1 - over], gc, gableColor ? gablePart : part);
      this.tri([x1 - over, y, z0 + over], [x0 + over, y, z0 + over], [xm, y + h, z0 + over], gc, gableColor ? gablePart : part);
      this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 0x3a3530, PART.fixed);
    }
  }

  /** Hip roof. */
  hip(x0: number, z0: number, x1: number, z1: number, y: number, h: number, color: number, part: number = PART.roof, over = 0.35) {
    x0 -= over; x1 += over; z0 -= over; z1 += over;
    const w = x1 - x0;
    const d = z1 - z0;
    const inset = Math.min(w, d) / 2;
    if (w >= d) {
      const zm = (z0 + z1) / 2;
      const ra: V3 = [x0 + inset, y + h, zm];
      const rb: V3 = [x1 - inset, y + h, zm];
      this.quad([x0, y, z1], [x1, y, z1], rb, ra, color, part);
      this.quad([x1, y, z0], [x0, y, z0], ra, rb, color, part);
      this.tri([x1, y, z1], [x1, y, z0], rb, color, part);
      this.tri([x0, y, z0], [x0, y, z1], ra, color, part);
    } else {
      const xm = (x0 + x1) / 2;
      const ra: V3 = [xm, y + h, z0 + inset];
      const rb: V3 = [xm, y + h, z1 - inset];
      this.quad([x1, y, z1], [x1, y, z0], ra, rb, color, part);
      this.quad([x0, y, z0], [x0, y, z1], rb, ra, color, part);
      this.tri([x0, y, z1], [x1, y, z1], rb, color, part);
      this.tri([x1, y, z0], [x0, y, z0], ra, color, part);
    }
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 0x3a3530, PART.fixed);
  }

  /** Lean-to (mono-pitch) roof sloping down toward +z. */
  leanTo(x0: number, z0: number, x1: number, z1: number, yBack: number, yFront: number, color: number, part: number = PART.roof, thick = 0.08) {
    this.quad([x0, yFront, z1], [x1, yFront, z1], [x1, yBack, z0], [x0, yBack, z0], color, part);
    this.quad([x0, yBack - thick, z0], [x1, yBack - thick, z0], [x1, yFront - thick, z1], [x0, yFront - thick, z1], 0x4a443e, PART.fixed);
    this.quad([x0, yFront - thick, z1], [x1, yFront - thick, z1], [x1, yFront, z1], [x0, yFront, z1], color, part);
  }

  /** Window/door quads on a face of a box. side: 0 +z, 1 +x, 2 -z, 3 -x. */
  facadeQuad(side: number, x0: number, z0: number, x1: number, z1: number, u0: number, v0: number, u1: number, v1: number, color: number, part: number, inset = 0.03, uv?: UVRect) {
    // u along the face, v vertical; coordinates are absolute local positions on the face.
    switch (side) {
      case 0:
        this.quad([u0, v0, z1 + inset], [u1, v0, z1 + inset], [u1, v1, z1 + inset], [u0, v1, z1 + inset], color, part, uv);
        break;
      case 2:
        this.quad([u1, v0, z0 - inset], [u0, v0, z0 - inset], [u0, v1, z0 - inset], [u1, v1, z0 - inset], color, part, uv);
        break;
      case 1:
        this.quad([x1 + inset, v0, u1], [x1 + inset, v0, u0], [x1 + inset, v1, u0], [x1 + inset, v1, u1], color, part, uv);
        break;
      case 3:
        this.quad([x0 - inset, v0, u0], [x0 - inset, v0, u1], [x0 - inset, v1, u1], [x0 - inset, v1, u0], color, part, uv);
        break;
    }
  }

  /** Grid of windows on the sides of a box. */
  windows(x0: number, z0: number, x1: number, z1: number, yStart: number, floors: number, floorH: number, spacing: number, winW: number, winH: number, color: number, part: number, sides = [0, 1, 2, 3], frame?: number) {
    for (const side of sides) {
      const along0 = side === 0 || side === 2 ? x0 : z0;
      const along1 = side === 0 || side === 2 ? x1 : z1;
      const len = along1 - along0;
      const n = Math.max(1, Math.floor(len / spacing));
      const gap = len / n;
      for (let f = 0; f < floors; f++) {
        const vy = yStart + f * floorH + (floorH - winH) * 0.55;
        for (let k = 0; k < n; k++) {
          const c = along0 + gap * (k + 0.5);
          if (frame !== undefined) this.facadeQuad(side, x0, z0, x1, z1, c - winW / 2 - 0.08, vy - 0.08, c + winW / 2 + 0.08, vy + winH + 0.08, frame, PART.fixed, 0.02);
          this.facadeQuad(side, x0, z0, x1, z1, c - winW / 2, vy, c + winW / 2, vy + winH, color, part, 0.04);
        }
      }
    }
  }

  merge(other: Geo) {
    this.pos.push(...other.pos);
    this.nor.push(...other.nor);
    this.col.push(...other.col);
    this.uv.push(...other.uv);
    this.part.push(...other.part);
  }

  get vertexCount() {
    return this.pos.length / 3;
  }

  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Deterministic hash → [0,1). */
export function h01(n: number): number {
  let t = (n * 2654435761) >>> 0;
  t ^= t >>> 15;
  t = Math.imul(t, 2246822519) >>> 0;
  t ^= t >>> 13;
  return (t >>> 0) / 4294967296;
}
