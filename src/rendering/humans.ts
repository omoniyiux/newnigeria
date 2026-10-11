import * as THREE from 'three';

/**
 * Human figure kit. Figures are about 1.0 world unit tall (≈1.8 m) and built from smooth
 * primitives so they read as people, not blocks. Vertex attributes:
 *   aPart  0 fixed colour, 1 top/robe (iTop), 2 bottom/wrapper (iLow), 3 skin (iSkin)
 *   aLimb  0 static, -1 left leg, 1 right leg, 2 left arm, 3 right arm
 */
export type Outfit = 'shirt' | 'agbada' | 'buba' | 'jeans' | 'uniform' | 'police' | 'agbero' | 'child';

class Builder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  part: number[] = [];
  limb: number[] = [];

  add(src: THREE.BufferGeometry, m: THREE.Matrix4, part: number, limb: number, color = 0xffffff) {
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(m);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const c = new THREE.Color(color);
    for (let k = 0; k < p.count; k++) {
      this.pos.push(p.getX(k), p.getY(k), p.getZ(k));
      this.nor.push(n.getX(k), n.getY(k), n.getZ(k));
      this.col.push(c.r, c.g, c.b);
      this.part.push(part);
      this.limb.push(limb);
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aLimb', new THREE.Float32BufferAttribute(this.limb, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const M = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));

// Low segment counts: figures are small on screen, so ~450 triangles per person is plenty.
const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 1, 5);
const sph = (r: number) => new THREE.SphereGeometry(r, 7, 5);
const cyl = (rt: number, rb: number, h: number, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, false);

const HAIR = 0x1a1410;
const SHOE = 0x2a2420;

export function humanGeometry(outfit: Outfit, female: boolean): THREE.BufferGeometry {
  const b = new Builder();
  const s = outfit === 'child' ? 0.68 : 1;
  const hip = 0.47 * s;
  const shoulder = 0.78 * s;
  const legPart = outfit === 'jeans' || outfit === 'shirt' || outfit === 'police' || outfit === 'agbero' || outfit === 'uniform' || outfit === 'child' ? 2 : 3;

  // Legs and shoes (swing from the hip).
  for (const [side, limb] of [[-1, -1], [1, 1]] as const) {
    b.add(cap(0.052 * s, 0.34 * s), M(side * 0.065 * s, hip - 0.21 * s, 0), legPart, limb);
    b.add(new THREE.BoxGeometry(0.075 * s, 0.05 * s, 0.15 * s), M(side * 0.065 * s, 0.025 * s, 0.03 * s), 0, limb, SHOE);
  }

  // Lower garment.
  if (outfit === 'buba') b.add(cyl(0.13 * s, 0.17 * s, hip - 0.04 * s, 8), M(0, (hip - 0.04 * s) / 2 + 0.05 * s, 0), 2, 0);
  else if (outfit === 'agbada') b.add(cyl(0.16 * s, 0.25 * s, 0.62 * s, 8), M(0, 0.36 * s, 0), 1, 0);
  else b.add(cap(0.115 * s, 0.06 * s), M(0, hip, 0, 1.15, 1, 0.85), 2, 0);

  // Torso and shoulders.
  if (outfit === 'agbada') {
    b.add(cyl(0.2 * s, 0.24 * s, 0.34 * s, 8), M(0, hip + 0.2 * s, 0, 1.25, 1, 0.8), 1, 0);
  } else {
    b.add(cap(0.115 * s, 0.17 * s), M(0, hip + 0.18 * s, 0, 1.2, 1, 0.78), outfit === 'agbero' ? 1 : 1, 0);
    if (female) b.add(sph(0.06 * s), M(0, hip + 0.24 * s, 0.06 * s, 1.6, 0.8, 0.8), 1, 0);
  }

  // Arms: sleeve (top colour) and forearm/hand (skin), swinging from the shoulder.
  for (const [side, limb] of [[-1, 2], [1, 3]] as const) {
    const ax = side * (outfit === 'agbada' ? 0.24 : 0.17) * s;
    const sleeve = outfit === 'agbero' ? 3 : 1;
    b.add(cap(0.04 * s, 0.16 * s), M(ax, shoulder - 0.11 * s, 0, 1, 1, 1, 0, side * 0.12), sleeve, limb);
    b.add(cap(0.034 * s, 0.14 * s), M(ax + side * 0.02 * s, shoulder - 0.32 * s, 0.01, 1, 1, 1, 0, side * 0.06), 3, limb);
    b.add(sph(0.035 * s), M(ax + side * 0.025 * s, shoulder - 0.43 * s, 0.015), 3, limb);
  }

  // Neck and head.
  b.add(cyl(0.035 * s, 0.04 * s, 0.07 * s, 8), M(0, shoulder + 0.03 * s, 0), 3, 0);
  b.add(sph(0.075 * s), M(0, shoulder + 0.13 * s, 0, 0.92, 1.12, 0.98), 3, 0);
  
  // Hair and headwear.
  const top = shoulder + 0.13 * s;
  if (outfit === 'police') {
    b.add(cyl(0.085 * s, 0.08 * s, 0.05 * s, 12), M(0, top + 0.065 * s, 0), 0, 0, 0x111418);
    b.add(cyl(0.1 * s, 0.1 * s, 0.012 * s, 12), M(0, top + 0.04 * s, 0.02 * s), 0, 0, 0x111418);
  } else if (female && outfit === 'buba') {
    b.add(new THREE.TorusGeometry(0.075 * s, 0.035 * s, 4, 8), M(0, top + 0.07 * s, 0, 1, 1, 1, Math.PI / 2 - 0.3), 1, 0);
    b.add(new THREE.ConeGeometry(0.07 * s, 0.1 * s, 6), M(0.02 * s, top + 0.12 * s, -0.02 * s, 1.4, 1, 1, 0, -0.5), 1, 0);
  } else if (outfit === 'agbada' || outfit === 'agbero' || (!female && outfit === 'shirt')) {
    b.add(cyl(0.07 * s, 0.078 * s, 0.07 * s, 10), M(0, top + 0.07 * s, 0, 1, 1, 1, 0, outfit === 'agbada' ? -0.25 : 0), outfit === 'agbada' ? 1 : 2, 0);
  } else if (female) {
    b.add(sph(0.08 * s), M(0, top + 0.02 * s, -0.01 * s, 1, 0.9, 1), 0, 0, HAIR);
    b.add(new THREE.BoxGeometry(0.12 * s, 0.18 * s, 0.03 * s), M(0, top - 0.1 * s, -0.065 * s), 0, 0, HAIR);
  } else {
    b.add(sph(0.077 * s), M(0, top + 0.02 * s, -0.005 * s, 1, 0.75, 1), 0, 0, HAIR);
  }
  return b.geometry();
}

/** Material with limb swing for walkers and colour slots per instance. */
export function makeHumanMaterial(animate: boolean, uTime: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
attribute float aPart;
attribute float aLimb;
attribute vec3 iTop;
attribute vec3 iLow;
attribute vec3 iSkin;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
${animate ? `vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
float ph = uTime * 7.5 + ip.x * 3.1 + ip.z * 1.7;
float sw = sin(ph);
float legW = clamp((0.5 - position.y) / 0.5, 0.0, 1.0);
float armW = clamp((0.8 - position.y) / 0.45, 0.0, 1.0);
if (aLimb > -1.5 && aLimb < -0.5) transformed.z += sw * 0.16 * legW;
if (aLimb > 0.5 && aLimb < 1.5) transformed.z -= sw * 0.16 * legW;
if (aLimb > 1.5 && aLimb < 2.5) transformed.z -= sw * 0.1 * armW;
if (aLimb > 2.5) transformed.z += sw * 0.1 * armW;
transformed.y += abs(cos(ph)) * 0.025;` : `vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
float idle = sin(uTime * 1.6 + ip.x * 2.3 + ip.z);
if (aLimb > 1.5) transformed.z += idle * 0.03 * clamp((0.8 - position.y) / 0.45, 0.0, 1.0);
transformed.x += idle * 0.01 * position.y;`}`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
if (aPart > 0.5 && aPart < 1.5) vColor.rgb *= iTop;
else if (aPart > 1.5 && aPart < 2.5) vColor.rgb *= iLow;
else if (aPart > 2.5 && aPart < 3.5) vColor.rgb *= iSkin;`,
      );
  };
  m.customProgramCacheKey = () => `human-${animate}`;
  return m;
}

export const SKINS = [0x4a2e1e, 0x5a3a26, 0x6e4630, 0x7e5236, 0x623e2a, 0x8a5c3c, 0x3d2618];
export const TOPS = [0xc8372d, 0x2a66b3, 0xf2c230, 0x1f8a55, 0xffffff, 0x7b3fa0, 0xe36a2e, 0x1c1c1c, 0xe07aa5, 0x14857a, 0xf2f0ea, 0x3b4a8a, 0xd8b23a];
export const LOWS = [0x2b2b2b, 0x3a4a6a, 0x8a6a45, 0xc8372d, 0x1f6fb3, 0xe8b322, 0x5a2a6a, 0x1f8a55, 0xf2f0ea, 0x2f3f5f];

/** Fill per-instance colour attributes. Fixed palettes give uniforms (police, schools). */
export function setHumanColors(mesh: THREE.InstancedMesh, n: number, seed: number, fixed?: { top: number; low: number }) {
  const top = new Float32Array(n * 3), low = new Float32Array(n * 3), skin = new Float32Array(n * 3);
  const c = new THREE.Color();
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let k = 0; k < n; k++) {
    c.setHex(fixed ? fixed.top : TOPS[Math.floor(rnd() * TOPS.length)]);
    top.set([c.r, c.g, c.b], k * 3);
    c.setHex(fixed ? fixed.low : LOWS[Math.floor(rnd() * LOWS.length)]);
    low.set([c.r, c.g, c.b], k * 3);
    c.setHex(SKINS[Math.floor(rnd() * SKINS.length)]);
    skin.set([c.r, c.g, c.b], k * 3);
  }
  mesh.geometry.setAttribute('iTop', new THREE.InstancedBufferAttribute(top, 3));
  mesh.geometry.setAttribute('iLow', new THREE.InstancedBufferAttribute(low, 3));
  mesh.geometry.setAttribute('iSkin', new THREE.InstancedBufferAttribute(skin, 3));
}
