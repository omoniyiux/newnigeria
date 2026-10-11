import * as THREE from 'three';
import { getAtlas } from './atlas';

/** Uniforms shared by all custom materials, updated once per frame. */
export const sharedUniforms = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  /** 0 = full day, 1 = full night. */
  uNight: { value: 0 },
  /** 0..1 golden hour around sunset and sunrise. */
  uDusk: { value: 0 },
};

/**
 * Building material: standard PBR with per-instance wall/roof tint, overlay colour,
 * hover/selection glow and a construction cut height (floors appear as work progresses).
 */
export function makeBuildingMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: getAtlas(), roughness: 0.84, metalness: 0.02 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uNight = sharedUniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vInst;
attribute float aPart;
attribute vec3 iWall;
attribute vec3 iRoof;
attribute vec4 iFx;
attribute vec2 iMisc;
varying float vPart;
varying vec4 vFx;
varying float vSel;
varying float vCutDelta;
varying vec3 vLocal;`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
vPart = aPart;
vFx = iFx;
vSel = iMisc.x;
vInst = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
vCutDelta = position.y - iMisc.y;
vLocal = position;
if (aPart > 0.5 && aPart < 1.5) vColor.rgb *= iWall;
else if (aPart > 1.5 && aPart < 2.5) vColor.rgb *= iRoof;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uNight;
varying vec3 vInst;
varying float vPart;
varying vec4 vFx;
varying float vSel;
varying float vCutDelta;
varying vec3 vLocal;`,
      )
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (vCutDelta > 0.0) discard;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
// Contact darkening near the ground and gentle weathering bands.
float baseAO = mix(0.66, 1.0, smoothstep(0.0, 2.2, vLocal.y));
diffuseColor.rgb *= baseAO;
if (vPart > 1.5 && vPart < 2.5) {
  // Corrugated roofing sheets.
  float rib = sin((vLocal.x + vLocal.z * 0.02) * 9.0);
  diffuseColor.rgb *= 0.9 + 0.1 * rib;
}
if (vPart > 0.5 && vPart < 1.5) {
  // Plaster: mottled render with rain streaks below windows.
  vec3 q = vLocal * vec3(1.7, 2.3, 1.7);
  float mottle = fract(sin(dot(floor(q), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float streak = sin(vLocal.x * 5.1 + vLocal.z * 4.3) * smoothstep(0.0, 1.0, fract(vLocal.y / 1.6));
  diffuseColor.rgb *= 0.93 + 0.06 * mottle + 0.03 * streak;
}`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (vPart > 2.5 && vPart < 3.5) roughnessFactor = 0.22;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (vPart > 2.5 && vPart < 3.5) metalnessFactor = 0.35;`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float selPulse = 0.5 + 0.5 * sin(uTime * 4.0);
totalEmissiveRadiance += vec3(1.0, 0.8, 0.35) * (vSel > 1.5 ? 0.16 + 0.16 * selPulse : (vSel > 0.5 ? 0.13 : 0.0));
// Night: about two thirds of windows glow warm (generator, lamp or grid light); signs and lamps light up.
if (uNight > 0.01) {
  vec3 cell = floor(vLocal * vec3(0.9, 0.62, 0.9) + vInst * 0.37);
  float lit = step(0.58, fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453));
  float flicker = 0.85 + 0.15 * sin(uTime * 3.0 + dot(cell, vec3(1.3, 2.1, 0.7)));
  if (vPart > 2.5 && vPart < 3.5) totalEmissiveRadiance += vec3(1.0, 0.6, 0.26) * lit * flicker * uNight * 0.8;
  if (vPart > 3.5 && vPart < 4.5) totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.55;
  if (vPart > 4.5) totalEmissiveRadiance += vec3(1.0, 0.85, 0.5) * uNight * 2.0;
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float ovLum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
outgoingLight = mix(outgoingLight, vFx.rgb * (0.35 + 1.1 * ovLum), vFx.a);
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'building-v4';
  return m;
}

/** Vegetation material with wind sway driven by height above the base. */
export function makeFoliageMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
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
float sway = sin(uTime * 1.3 + instPos.x * 0.21 + instPos.z * 0.17) * 0.5 + sin(uTime * 2.7 + instPos.x * 0.5) * 0.18;
float bend = max(0.0, position.y) * max(0.0, position.y) * 0.0035 * uWind;
transformed.x += sway * bend;
transformed.z += sway * bend * 0.6;`,
      );
  };
  m.customProgramCacheKey = () => 'foliage-v1';
  return m;
}
