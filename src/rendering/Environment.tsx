import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { cameraState } from './cameraState';
import { useGame } from '../game/state/gameStore';
import { sharedUniforms } from './materials';

export const SUN_DIR = new THREE.Vector3(-0.68, 0.56, 0.3).normalize();
const FOG_DAY = new THREE.Color(0xc6dde3);
const FOG_RAIN = new THREE.Color(0x8e9ca3);
const FOG_DUSK = new THREE.Color(0xe0a878);
const FOG_NIGHT = new THREE.Color(0x1a2433);
const SUN_DAY = new THREE.Color(0xffe2b8);
const SUN_DUSK = new THREE.Color(0xff8034);
const MOON = new THREE.Color(0x9fb8e8);
const HEMI_SKY_DAY = new THREE.Color(0xcfe8ff);
const HEMI_SKY_NIGHT = new THREE.Color(0x4a6aa8);

/** Phase in [0, 1): 0 noon, 0.25 dusk, 0.5 midnight, 0.75 dawn. */
export const dayState = { phase: 0, target: 0 };
const CYCLE_SECONDS = 360;

export function Environment({ rain, shadowSize }: { rain: number; shadowSize: number }) {
  const { scene, gl } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);

  const sky = useMemo(() => {
    const s = new Sky();
    s.scale.setScalar(3500);
    const u = s.material.uniforms;
    u.turbidity.value = 5.5;
    u.rayleigh.value = 1.4;
    u.mieCoefficient.value = 0.004;
    u.mieDirectionalG.value = 0.82;
    u.sunPosition.value.copy(SUN_DIR).multiplyScalar(1000);
    return s;
  }, []);

  useEffect(() => {
    scene.fog = new THREE.Fog(FOG_DAY.clone(), 380, 2000);
    const pm = new THREE.PMREMGenerator(gl);
    const envScene = new THREE.Scene();
    const s2 = new Sky();
    s2.scale.setScalar(1000);
    Object.assign(s2.material.uniforms.sunPosition.value, SUN_DIR.clone().multiplyScalar(1000));
    s2.material.uniforms.turbidity.value = 5;
    s2.material.uniforms.rayleigh.value = 1.5;
    envScene.add(s2);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ color: 0x5f6b4a, side: THREE.DoubleSide }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -10;
    envScene.add(ground);
    const rt = pm.fromScene(envScene, 0.02);
    scene.environment = rt.texture;
    // The physical sky is very bright; keep image-based fill low so cast shadows read clearly.
    scene.environmentIntensity = 0.05;
    return () => {
      rt.dispose();
      pm.dispose();
    };
  }, [scene, gl]);

  const rainT = useRef(0);
  const timeOfDay = useGame((s) => s.settings.timeOfDay);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const tmpC = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    rainT.current += ((rain > 0 ? 1 : 0) - rainT.current) * 0.02;
    const r = rainT.current;
    const t = cameraState.target;
    // Time of day: fixed presets ease towards their phase; the cycle advances continuously.
    if (timeOfDay === 'cycle') dayState.phase = (dayState.phase + Math.min(dt, 0.1) / CYCLE_SECONDS) % 1;
    else {
      const goal = timeOfDay === 'day' ? 0 : timeOfDay === 'dusk' ? 0.24 : 0.5;
      let d = goal - dayState.phase;
      if (d > 0.5) d -= 1;
      if (d < -0.5) d += 1;
      dayState.phase = (dayState.phase + d * Math.min(1, dt * 1.5) + 1) % 1;
    }
    const ph = dayState.phase;
    // Sun elevation: high at noon, at the horizon at 0.25/0.75, below at midnight.
    const elev = Math.cos(ph * Math.PI * 2);
    const night = THREE.MathUtils.smoothstep(-elev, -0.05, 0.35);
    const dusk = Math.max(0, 1 - Math.abs(elev) / 0.45) * (1 - night * 0.6);
    sharedUniforms.uNight.value = night;
    sharedUniforms.uDusk.value = dusk;
    // The sun swings low from the west at dusk; at night the moon lights the scene from the east.
    const az = Math.atan2(SUN_DIR.z, SUN_DIR.x) + ph * 0.6;
    const sunY = Math.max(0.12, SUN_DIR.y * Math.max(0, elev) + 0.1);
    dir.set(Math.cos(az), sunY, Math.sin(az)).normalize();
    if (night > 0.5) dir.set(-dir.x, 0.75, -dir.z).normalize();
    sky.material.uniforms.sunPosition.value.set(Math.cos(az), elev * 0.6, Math.sin(az)).multiplyScalar(1000);
    sky.material.uniforms.rayleigh.value = 1.4 + dusk * 1.8;
    sky.material.uniforms.turbidity.value = 5.5 + dusk * 4;
    scene.environmentIntensity = 0.05 * (1 - night * 0.8);
    if (sun.current) {
      sun.current.position.set(t.x + dir.x * 400, dir.y * 400, t.z + dir.z * 400);
      sun.current.target.position.set(t.x, 0, t.z);
      sun.current.target.updateMatrixWorld();
      sun.current.color.copy(SUN_DAY).lerp(SUN_DUSK, dusk).lerp(MOON, night);
      sun.current.intensity = (3.0 * (1 - night) * (1 - dusk * 0.2) + 1.25 * night) * (1 - r * 0.6);
      const cam = sun.current.shadow.camera;
      const ext = Math.min(320, Math.max(90, cameraState.distance * 1.15));
      if (Math.abs(cam.right - ext) > 2) {
        cam.left = -ext;
        cam.right = ext;
        cam.top = ext;
        cam.bottom = -ext;
        cam.updateProjectionMatrix();
      }
    }
    if (hemi.current) {
      hemi.current.intensity = (0.55 - night * 0.05) * (1 - r * 0.25);
      hemi.current.color.copy(HEMI_SKY_DAY).lerp(tmpC.copy(SUN_DUSK), dusk * 0.55).lerp(HEMI_SKY_NIGHT, night);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(FOG_DAY).lerp(FOG_DUSK, dusk * 0.7).lerp(FOG_NIGHT, night).lerp(FOG_RAIN, r * (1 - night));
      scene.fog.near = 380 - r * 250;
      scene.fog.far = 2000 - r * 1300;
    }
  });

  return (
    <>
      <primitive object={sky} />
      <hemisphereLight ref={hemi} args={[0xcfe8ff, 0x6a5a3c, 0.55]} />
      <directionalLight
        ref={sun}
        color={0xffe2b8}
        intensity={2.75}
        castShadow={shadowSize > 0}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-bias={-0.0003}
        shadow-normalBias={0.5}
        shadow-radius={3}
        shadow-camera-near={10}
        shadow-camera-far={1000}
      />
    </>
  );
}
