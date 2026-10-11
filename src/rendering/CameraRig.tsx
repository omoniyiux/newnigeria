import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../game/state/gameStore';
import { GROUND_Y } from '../game/world/grid';
import { cameraState } from './cameraState';

export const dragState = { moved: false, down: false };

const MIN_D = 24;
const MAX_D = 560;
const BOUND = 430;

export function CameraRig() {
  const { camera, gl, size } = useThree();
  const keys = useRef(new Set<string>());
  const mouse = useRef({ x: 0, y: 0, inside: false });

  useEffect(() => {
    const el = gl.domElement;
    let button = -1;
    let lx = 0, ly = 0, sx = 0, sy = 0;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_Y);
    const hit = new THREE.Vector3();

    const groundAt = (cx: number, cy: number): THREE.Vector3 | null => {
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null;
    };

    const onDown = (e: PointerEvent) => {
      button = e.button;
      lx = sx = e.clientX;
      ly = sy = e.clientY;
      dragState.moved = false;
      dragState.down = true;
      el.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.current = { x: e.clientX - r.left, y: e.clientY - r.top, inside: true };
      if (button < 0) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 5) dragState.moved = true;
      if (!dragState.moved) return;
      if (button === 0 && useGame.getState().placement?.defId === 'new_road') return;
      if (button === 0) {
        const k = cameraState.distance * 0.0021;
        const c = Math.cos(cameraState.goalYaw), s = Math.sin(cameraState.goalYaw);
        cameraState.goal.x -= (dx * c + dy * s) * k;
        cameraState.goal.z -= (-dx * s + dy * c) * k;
      } else if (button === 2 || button === 1) {
        cameraState.goalYaw -= dx * 0.006;
        cameraState.tilt = Math.max(-0.35, Math.min(0.3, cameraState.tilt + dy * 0.003));
      }
    };
    const onUp = (e: PointerEvent) => {
      button = -1;
      dragState.down = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = Math.exp(e.deltaY * 0.0012);
      const before = cameraState.goalDistance;
      cameraState.goalDistance = Math.max(MIN_D, Math.min(MAX_D, before * f));
      const real = cameraState.goalDistance / before;
      const p = groundAt(e.clientX, e.clientY);
      if (p && real < 1) {
        cameraState.goal.x += (p.x - cameraState.goal.x) * (1 - real) * 0.9;
        cameraState.goal.z += (p.z - cameraState.goal.z) * (1 - real) * 0.9;
      }
    };
    const onContext = (e: Event) => e.preventDefault();
    const onLeave = () => (mouse.current.inside = false);
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.type === 'keydown') keys.current.add(e.key.toLowerCase());
      else keys.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => keys.current.clear();
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('contextmenu', onContext);
    el.addEventListener('pointerleave', onLeave);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onContext);
      el.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [camera, gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const k = keys.current;
    const speed = cameraState.distance * 1.1 * dt;
    let fx = 0, fz = 0;
    if (k.has('w') || k.has('arrowup')) fz -= 1;
    if (k.has('s') || k.has('arrowdown')) fz += 1;
    if (k.has('a') || k.has('arrowleft')) fx -= 1;
    if (k.has('d') || k.has('arrowright')) fx += 1;
    const edge = useGame.getState().settings.edgePan;
    if (edge && mouse.current.inside) {
      const m = 14;
      if (mouse.current.x < m) fx -= 1;
      if (mouse.current.x > size.width - m) fx += 1;
      if (mouse.current.y < m) fz -= 1;
      if (mouse.current.y > size.height - m) fz += 1;
    }
    if (fx || fz) {
      const c = Math.cos(cameraState.goalYaw), s = Math.sin(cameraState.goalYaw);
      cameraState.goal.x += (fx * c + fz * s) * speed;
      cameraState.goal.z += (-fx * s + fz * c) * speed;
    }
    if (k.has('q')) cameraState.goalYaw += dt * 1.4;
    if (k.has('e')) cameraState.goalYaw -= dt * 1.4;
    if (k.has('=') || k.has('+') || k.has('r')) cameraState.goalDistance = Math.max(MIN_D, cameraState.goalDistance * (1 - dt * 1.5));
    if (k.has('-') || k.has('f')) cameraState.goalDistance = Math.min(MAX_D, cameraState.goalDistance * (1 + dt * 1.5));
    cameraState.goal.x = Math.max(-BOUND, Math.min(BOUND + 120, cameraState.goal.x));
    cameraState.goal.z = Math.max(-BOUND, Math.min(BOUND, cameraState.goal.z));

    const a = 1 - Math.exp(-dt * 7);
    cameraState.target.lerp(cameraState.goal, a);
    cameraState.distance += (cameraState.goalDistance - cameraState.distance) * a;
    cameraState.yaw += (cameraState.goalYaw - cameraState.yaw) * a;
    const zoomT = (cameraState.distance - MIN_D) / (MAX_D - MIN_D);
    const pitch = Math.max(0.32, Math.min(1.3, 0.5 + Math.pow(zoomT, 0.7) * 0.55 + cameraState.tilt));
    const d = cameraState.distance;
    const t = cameraState.target;
    camera.position.set(t.x + Math.sin(cameraState.yaw) * Math.cos(pitch) * d, t.y + GROUND_Y + Math.sin(pitch) * d, t.z + Math.cos(cameraState.yaw) * Math.cos(pitch) * d);
    camera.lookAt(t.x, GROUND_Y, t.z);
  });

  return null;
}
