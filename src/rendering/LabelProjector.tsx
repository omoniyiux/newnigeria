import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DISTRICTS } from '../game/content/districts';
import type { DistrictId } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { CELL, HALF } from '../game/world/grid';
import { cameraState } from './cameraState';

export const labelElements = new Map<DistrictId, HTMLElement>();
export const placeElements = new Map<string, { el: HTMLElement; x: number; y: number; z: number }>();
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
    const placeOpacity = Math.min(1, Math.max(0, (cameraState.distance - 110) / 90));
    for (const p of placeElements.values()) {
      v.set(p.x, p.y, p.z).project(camera);
      const on = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      p.el.style.opacity = on ? String(placeOpacity) : '0';
      p.el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
    }
  });
  return null;
}
