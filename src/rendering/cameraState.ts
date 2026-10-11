import * as THREE from 'three';

/** Camera rig state shared with UI (focus buttons, minimap). Mutated in place. */
export const cameraState = {
  target: new THREE.Vector3(55, 0, 5),
  goal: new THREE.Vector3(55, 0, 5),
  distance: 360,
  goalDistance: 360,
  yaw: -0.9,
  goalYaw: -0.9,
  tilt: -0.14,
};

export function focusOn(x: number, z: number, distance?: number) {
  cameraState.goal.set(x, 0, z);
  if (distance) cameraState.goalDistance = distance;
}
