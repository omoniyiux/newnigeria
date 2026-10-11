import * as THREE from 'three';

/** Camera rig state shared with UI (focus buttons, minimap). Mutated in place. */
export const cameraState = {
  target: new THREE.Vector3(70, 0, 60),
  goal: new THREE.Vector3(70, 0, 60),
  distance: 300,
  goalDistance: 300,
  yaw: -0.62,
  goalYaw: -0.62,
  tilt: -0.36,
};

export function focusOn(x: number, z: number, distance?: number) {
  cameraState.goal.set(x, 0, z);
  if (distance) cameraState.goalDistance = distance;
}
