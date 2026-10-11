import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { TER_N, TER_RES, WORLD, type TerrainData } from '../game/world/terrain';
import { SUN_DIR } from './Environment';
import { sharedUniforms } from './materials';

const vertex = /* glsl */ `
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const fragment = /* glsl */ `
uniform sampler2D uHeight;
uniform float uN;
uniform float uRes;
uniform float uWorld;
uniform float uTime;
uniform vec3 uSun;
uniform vec3 uSky;
uniform float uRain;
uniform float uNight;
uniform float uDusk;
varying vec3 vWorld;
#include <common>
#include <fog_pars_fragment>

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float waves(vec2 p, float t) {
  float h = 0.0;
  h += sin(dot(p, vec2(0.11, 0.07)) + t * 0.9) * 0.5;
  h += sin(dot(p, vec2(-0.06, 0.13)) + t * 1.2) * 0.35;
  h += sin(dot(p, vec2(0.23, -0.19)) + t * 1.9) * 0.18;
  h += (vnoise(p * 0.35 + t * 0.25) - 0.5) * 0.6;
  h += (vnoise(p * 1.1 - t * 0.4) - 0.5) * 0.25;
  return h;
}

void main() {
  vec2 uv = ((vWorld.xz + uWorld * 0.5) / uRes + 0.5) / uN;
  float h = texture2D(uHeight, uv).r * 20.0 - 16.0;
  float depth = max(0.0, -h);
  float t = uTime;
  vec2 p = vWorld.xz;
  float e = 0.6;
  float hc = waves(p, t);
  vec3 n = normalize(vec3(-(waves(p + vec2(e, 0.0), t) - hc) / e * 0.35, 1.0, -(waves(p + vec2(0.0, e), t) - hc) / e * 0.35));

  float lagoon = 1.0 - smoothstep(380.0, 470.0, vWorld.z);
  vec3 shallow = mix(vec3(0.22, 0.78, 0.74), vec3(0.24, 0.62, 0.52), lagoon * 0.6);
  vec3 mid = mix(vec3(0.02, 0.45, 0.62), vec3(0.06, 0.42, 0.50), lagoon * 0.6);
  vec3 deepC = mix(vec3(0.01, 0.13, 0.30), vec3(0.03, 0.22, 0.30), lagoon);
  vec3 col = mix(shallow, mid, smoothstep(0.0, 2.2, depth));
  col = mix(col, deepC, smoothstep(2.2, 11.0, depth));

  vec3 viewDir = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 4.0);
  col = mix(col, uSky * 0.9, clamp(fres * 0.65, 0.0, 0.8));
  vec3 hv = normalize(uSun + viewDir);
  float spec = pow(max(dot(n, hv), 0.0), 220.0) * 2.4 * (1.0 - uRain * 0.8);
  col += vec3(1.0, 0.94, 0.82) * spec;
  col += vec3(0.02, 0.05, 0.05) * (hc * 0.5 + 0.5);

  float shore = smoothstep(0.55, 0.0, depth);
  float foamLine = shore * (0.55 + 0.45 * sin(depth * 18.0 - t * 1.8 + vnoise(p * 0.25) * 6.0));
  foamLine *= smoothstep(0.2, 0.7, vnoise(p * 0.6 + t * 0.2));
  col = mix(col, vec3(0.92, 0.95, 0.94), clamp(foamLine, 0.0, 1.0) * 0.7);
  float alpha = mix(0.28, 0.93, smoothstep(0.0, 3.2, depth)) + foamLine * 0.35;
  col = mix(col, col * vec3(1.05, 0.78, 0.62) + vec3(0.12, 0.05, 0.02) * fres, uDusk * 0.6);
  col = mix(col, col * vec3(0.12, 0.16, 0.26) + vec3(0.01, 0.02, 0.05), uNight);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function Water({ terrain, rain }: { terrain: TerrainData; rain: number }) {
  const material = useMemo(() => {
    const data = new Uint8Array(TER_N * TER_N);
    for (let k = 0; k < data.length; k++) data[k] = Math.max(0, Math.min(255, Math.round(((terrain.heights[k] + 16) / 20) * 255)));
    const tex = new THREE.DataTexture(data, TER_N, TER_N, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uHeight: { value: tex },
        uN: { value: TER_N },
        uRes: { value: TER_RES },
        uWorld: { value: WORLD },
        uTime: sharedUniforms.uTime,
        uSun: { value: SUN_DIR.clone() },
        uSky: { value: new THREE.Color(0xa9d4e6) },
        uRain: { value: 0 },
        uNight: sharedUniforms.uNight,
        uDusk: sharedUniforms.uDusk,
      },
    });
  }, [terrain]);

  useFrame(() => {
    const u = material.uniforms.uRain;
    u.value += ((rain > 0 ? 1 : 0) - u.value) * 0.02;
  });

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} material={material} renderOrder={2}>
      <planeGeometry args={[WORLD, WORLD, 1, 1]} />
    </mesh>
  );
}
