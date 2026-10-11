import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { cameraState } from './cameraState';

export const SUN_DIR = new THREE.Vector3(-0.68, 0.56, 0.3).normalize();
const FOG_DAY = new THREE.Color(0xc6dde3);
const FOG_RAIN = new THREE.Color(0x8e9ca3);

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
  useFrame(() => {
    rainT.current += ((rain > 0 ? 1 : 0) - rainT.current) * 0.02;
    const r = rainT.current;
    const t = cameraState.target;
    if (sun.current) {
      sun.current.position.set(t.x + SUN_DIR.x * 400, SUN_DIR.y * 400, t.z + SUN_DIR.z * 400);
      sun.current.target.position.set(t.x, 0, t.z);
      sun.current.target.updateMatrixWorld();
      sun.current.intensity = 3.0 * (1 - r * 0.6);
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
    if (hemi.current) hemi.current.intensity = 0.55 * (1 - r * 0.25);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(FOG_DAY).lerp(FOG_RAIN, r);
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
