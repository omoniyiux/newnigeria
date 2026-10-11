import { useMemo } from 'react';
import * as THREE from 'three';
import { HALF } from '../game/world/grid';
import { createNoise2D } from '../game/world/noise';
import { WORLD, type TerrainData } from '../game/world/terrain';
import { groundTextures } from './textures';

const SEGS = 420;

/** Terrain with world-space texture splatting: grass, rock, sand and laterite earth. */
function makeTerrainMaterial() {
  const tex = groundTextures();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tGrass = { value: tex.grass };
    shader.uniforms.tRock = { value: tex.rock };
    shader.uniforms.tSand = { value: tex.sand };
    shader.uniforms.tDirt = { value: tex.dirt };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aMix;
varying vec4 vMix;
varying vec2 vWxz;
varying float vWy;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vMix = aMix;
vec4 wpT = modelMatrix * vec4(position, 1.0);
vWxz = wpT.xz;
vWy = wpT.y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tGrass;
uniform sampler2D tRock;
uniform sampler2D tSand;
uniform sampler2D tDirt;
varying vec4 vMix;
varying vec2 vWxz;
varying float vWy;`)
      .replace('#include <map_fragment>', `
vec2 tuv = vWxz / 14.0;
vec2 tuv2 = vWxz / 61.0;
vec3 g = texture2D(tGrass, tuv).rgb * 0.6 + texture2D(tGrass, tuv2).rgb * 0.4;
// Rock is projected from the side so cliff faces show horizontal strata.
vec2 ruv = vec2((vWxz.x + vWxz.y) / 16.0, vWy / 6.0);
vec3 r = texture2D(tRock, ruv).rgb * vec3(1.12, 1.02, 0.9);
r *= 0.9 + 0.1 * sin(vWy * 1.3 + sin(vWxz.x * 0.05) * 3.0);
vec3 s = texture2D(tSand, tuv).rgb;
vec3 d = texture2D(tDirt, tuv).rgb;
vec4 w = vMix / max(0.001, vMix.x + vMix.y + vMix.z + vMix.w);
vec3 splat = g * w.x + r * w.y + s * w.z + d * w.w;
diffuseColor.rgb *= splat * 1.12;`);
  };
  m.customProgramCacheKey = () => 'terrain-v3';
  return m;
}

export function Terrain({ terrain }: { terrain: TerrainData }) {
  const material = useMemo(() => makeTerrainMaterial(), []);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(WORLD, WORLD, SEGS, SEGS);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const mix = new Float32Array(pos.count * 4);
    const { noise } = createNoise2D(99);
    const c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k);
      const z = pos.getZ(k);
      const h = terrain.sample(x, z);
      pos.setY(k, h);
      const s = terrain.sdfAt(x, z);
      const inCity = Math.abs(x) < HALF + 2 && Math.abs(z) < HALF + 2;
      const n = noise(x * 0.02, z * 0.02) * 0.5 + 0.5;
      const n2 = noise(x * 0.07 + 7, z * 0.07) * 0.5 + 0.5;
      const dx = terrain.sample(x + 2, z) - terrain.sample(x - 2, z);
      const dz = terrain.sample(x, z + 2) - terrain.sample(x, z - 2);
      const slope = Math.hypot(dx, dz) / 4;
      let wg = 1, wr = 0, ws = 0, wd = 0;
      c.setRGB(1, 1, 1);
      if (s <= 0) {
        wg = 0; ws = 1;
        c.setRGB(0.82, 0.78, 0.7).lerp(new THREE.Color(0.45, 0.45, 0.4), Math.min(1, -h / 8));
      } else if (inCity) {
        const makoko = x > 60 && z > 20;
        wd = makoko ? 0.7 : 0.12 + n2 * 0.25;
        wg = 1 - wd;
        c.setRGB(0.92 + n * 0.1, 0.94 + n * 0.08, 0.86);
      } else if (s < 20 && h < 1.9) {
        wg = 0; ws = 1;
      } else {
        wd = n2 > 0.72 ? (n2 - 0.72) * 3 : 0;
        if (s < 30) ws = Math.max(0, 1 - (s - 20) / 10) * 0.8;
        wr = Math.min(1, Math.max(0, (slope - 0.85) * 2.2));
        // Steep faces are bare rock; grass and sand only cover gentle ground.
        ws *= 1 - wr;
        wd *= 1 - wr;
        wg = Math.max(0, 1 - wr * 1.15);
        // Macro patches: dry yellow grass, lush dark grass.
        const dry = Math.max(0, noise(x * 0.006 + 40, z * 0.006) * 0.5 + 0.5 - 0.45);
        c.setRGB(0.9 + n * 0.12 + dry * 0.35, 0.95 + n * 0.08 + dry * 0.15, 0.85 - dry * 0.3);
        if (h > 12) c.multiplyScalar(0.92);
      }
      colors[k * 3] = c.r;
      colors[k * 3 + 1] = c.g;
      colors[k * 3 + 2] = c.b;
      mix.set([wg, wr, ws, wd], k * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aMix', new THREE.BufferAttribute(mix, 4));
    g.computeVertexNormals();
    return g;
  }, [terrain]);

  return <mesh geometry={geometry} material={material} receiveShadow />;
}
