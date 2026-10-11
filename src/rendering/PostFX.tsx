import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { useGame } from '../game/state/gameStore';
import { cameraState } from './cameraState';
import { sharedUniforms } from './materials';

/** Original grade: gentle tilt-shift focus band, warm humid tint, vignette. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uBlur: { value: 1 },
    uNight: { value: 0 },
    uDusk: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uBlur; uniform float uNight; uniform float uDusk; varying vec2 vUv;
void main(){
  float band = smoothstep(0.18, 0.5, abs(vUv.y - 0.55));
  float r = band * uBlur * 2.2;
  vec4 c = texture2D(tDiffuse, vUv);
  if (r > 0.05) {
    vec2 px = r / uRes;
    vec4 acc = c * 2.0;
    acc += texture2D(tDiffuse, vUv + vec2(px.x, 0.0));
    acc += texture2D(tDiffuse, vUv - vec2(px.x, 0.0));
    acc += texture2D(tDiffuse, vUv + vec2(0.0, px.y));
    acc += texture2D(tDiffuse, vUv - vec2(0.0, px.y));
    acc += texture2D(tDiffuse, vUv + px * 0.7);
    acc += texture2D(tDiffuse, vUv - px * 0.7);
    acc += texture2D(tDiffuse, vUv + vec2(px.x, -px.y) * 0.7);
    acc += texture2D(tDiffuse, vUv + vec2(-px.x, px.y) * 0.7);
    c = acc / 10.0;
  }
  vec3 col = c.rgb;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  // Warm, sunlit grade with a soft filmic toe and lifted shadows.
  col = mix(vec3(l), col, 1.12);
  col = (col - 0.5) * 1.05 + 0.5;
  col *= vec3(1.06, 1.02, 0.92);
  col = max(col, vec3(0.035, 0.04, 0.05));
  // Aerial haze towards the top of the frame, where the view reaches the horizon.
  float haze = smoothstep(0.5, 1.0, vUv.y);
  col = mix(col, mix(vec3(0.86, 0.9, 0.92), vec3(0.08, 0.1, 0.16), uNight), haze * haze * 0.22);
  col *= vec3(1.0 - uNight * 0.08, 1.0 - uNight * 0.02, 1.0 + uNight * 0.1);
  col = mix(col, col * 1.25 + vec3(0.02, 0.025, 0.04), uNight * 0.6);
  // Golden hour: warm highlights, rosy haze.
  col *= mix(vec3(1.0), vec3(1.14, 0.97, 0.8), uDusk * 0.75);
  col = mix(col, vec3(1.0, 0.72, 0.5), haze * uDusk * 0.18);
  vec2 d = vUv - 0.5;
  col *= 1.0 - dot(d, d) * 0.55;
  gl_FragColor = vec4(col, c.a);
}`,
};

export function PostFX() {
  const { gl, scene, camera, size } = useThree();
  const quality = useGame((s) => s.settings.quality);
  const composer = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === 'low' ? 0 : 4 });
    const c = new EffectComposer(gl, rt);
    c.addPass(new RenderPass(scene, camera));
    if (quality === 'high') {
      const ao = new GTAOPass(scene, camera, 1, 1);
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.85;
      ao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.4, thickness: 2.5, scale: 1.0, samples: 8 });
      // Ambient occlusion at half resolution keeps the cost manageable.
      const setSize = ao.setSize.bind(ao);
      ao.setSize = (w: number, h: number) => setSize(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      c.addPass(ao);
    }
    if (quality !== 'low') {
      // Gentle glow on sunlit roofs, water highlights and white walls.
      const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.12, 0.5, 0.97);
      const setSize = bloom.setSize.bind(bloom);
      bloom.setSize = (w: number, h: number) => setSize(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      c.addPass(bloom);
    }
    c.addPass(new ShaderPass(GradeShader));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera, quality]);

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
    const grade = composer.passes.find((p) => p instanceof ShaderPass) as ShaderPass | undefined;
    if (grade) grade.uniforms.uRes.value.set(size.width, size.height);
  }, [composer, size, gl]);
  useEffect(() => () => composer.dispose(), [composer]);

  useFrame(() => {
    const grade = composer.passes.find((p) => p instanceof ShaderPass) as ShaderPass | undefined;
    if (grade) {
      grade.uniforms.uBlur.value = Math.max(0, Math.min(1, (200 - cameraState.distance) / 140));
      grade.uniforms.uNight.value = sharedUniforms.uNight.value;
      grade.uniforms.uDusk.value = sharedUniforms.uDusk.value;
    }
    composer.render();
  }, 1);
  return null;
}
