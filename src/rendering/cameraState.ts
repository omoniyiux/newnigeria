import * as THREE from 'three';

/** Camera rig state shared with UI (focus buttons, minimap). Mutated in place. */
export const cameraState = {
  target: new THREE.Vector3(40, 0, 20),
  goal: new THREE.Vector3(40, 0, 20),
  distance: 250,
  goalDistance: 250,
  yaw: -0.75,
  goalYaw: -0.75,
  tilt: 0,
};

export function focusOn(x: number, z: number, distance?: number) {
  cameraState.goal.set(x, 0, z);
  if (distance) cameraState.goalDistance = distance;
}
