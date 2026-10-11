import * as THREE from 'three';

/** Camera rig state shared with UI (focus buttons, minimap). Mutated in place. */
export const cameraState = {
  target: new THREE.Vector3(30, 0, 30),
  goal: new THREE.Vector3(30, 0, 30),
  distance: 210,
  goalDistance: 210,
  yaw: Math.PI * 0.22,
  goalYaw: Math.PI * 0.22,
  tilt: 0,
};

export function focusOn(x: number, z: number, distance?: number) {
  cameraState.goal.set(x, 0, z);
  if (distance) cameraState.goalDistance = distance;
}
