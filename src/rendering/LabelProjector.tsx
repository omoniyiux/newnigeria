import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DISTRICTS } from '../game/content/districts';
import type { DistrictId } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { CELL, HALF } from '../game/world/grid';
import { cameraState } from './cameraState';

export const labelElements = new Map<DistrictId, HTMLElement>();
const v = new THREE.Vector3();

/** Projects district anchor points to screen space each frame without React re-renders. */
export function LabelProjector() {
  const { camera, size } = useThree();
  useFrame(() => {
    const overlay = useGame.getState().overlay !== 'none';
    const far = cameraState.distance > 150;
    const opacity = overlay ? 1 : far ? Math.min(1, (cameraState.distance - 150) / 80) : 0;
    for (const [id, el] of labelElements) {
      const [i0, j0, i1, j1] = DISTRICTS[id].rect;
      const jm = Math.min(j1, id === 'ebute' ? 38 : id === 'oja' || id === 'ironworks' ? 42 : j1);
      v.set(((i0 + i1) / 2) * CELL - HALF, 14, ((j0 + jm) / 2) * CELL - HALF);
      v.project(camera);
      const visible = v.z < 1 && opacity > 0.02;
      el.style.opacity = visible ? String(opacity) : '0';
      el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
    }
  });
  return null;
}
