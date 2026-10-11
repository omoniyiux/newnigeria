import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { PROJECT_BY_ID } from '../game/content/projects';
import { useGame, type Selection } from '../game/state/gameStore';
import { GRID, GROUND_Y, cellAt, districtAt, isRoad, worldToCell } from '../game/world/grid';
import type { BuildingLayer } from './BuildingLayer';
import { dragState } from './CameraRig';

export const pointerInfo = { x: 0, y: 0 };

export function Interaction({ layer }: { layer: BuildingLayer }) {
  const { camera, gl } = useThree();

  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_Y);
    const hit = new THREE.Vector3();
    const ndc = new THREE.Vector2();

    const resolve = (e: PointerEvent | MouseEvent): { sel: Selection; cell: [number, number] | null } => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const ground = ray.ray.intersectPlane(plane, hit);
      const cell = ground ? worldToCell(hit.x, hit.z) : null;
      const inGrid = cell && cell[0] >= 0 && cell[1] >= 0 && cell[0] < GRID && cell[1] < GRID;
      const id = layer.pick(ray.ray);
      if (id) return { sel: { type: 'building', id }, cell: inGrid ? cell : null };
      if (inGrid && cell) {
        const state = useGame.getState().game;
        if (state && isRoad(cellAt(state.grid, cell[0], cell[1]))) {
          return { sel: { type: 'road', i: cell[0], j: cell[1], district: districtAt(cell[0], cell[1]) }, cell };
        }
        return { sel: null, cell };
      }
      return { sel: null, cell: null };
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointerInfo.x = e.clientX - r.left;
      pointerInfo.y = e.clientY - r.top;
      if (dragState.down && dragState.moved) return;
      const st = useGame.getState();
      const { sel, cell } = resolve(e);
      if (st.placement?.defId === 'new_road') {
        if (st.placement.start && cell) st.setRoadDrag(st.placement.start, { i: cell[0], j: cell[1] });
        else st.setPlacementCell(cell ? { i: cell[0], j: cell[1] } : null);
        st.setHover(null);
        return;
      }
      if (st.placement) {
        const def = PROJECT_BY_ID[st.placement.defId];
        const [w, d] = def.footprint ?? [1, 1];
        st.setPlacementCell(cell ? { i: cell[0] - Math.floor((w - 1) / 2), j: cell[1] - Math.floor((d - 1) / 2) } : null);
        st.setHover(null);
        return;
      }
      st.setHover(sel);
    };
    const onDown = (e: PointerEvent) => {
      const st = useGame.getState();
      if (st.placement?.defId !== 'new_road' || e.button !== 0) return;
      const { cell } = resolve(e);
      if (cell) st.setRoadDrag({ i: cell[0], j: cell[1] }, { i: cell[0], j: cell[1] });
    };
    const onUp = (e: PointerEvent) => {
      const st0 = useGame.getState();
      if (st0.placement?.defId === 'new_road' && e.button === 0) {
        if (st0.placement.path?.length) st0.confirmRoad();
        return;
      }
      if (dragState.moved) return;
      const st = useGame.getState();
      if (e.button === 2) {
        if (st.placement) st.cancelPlacement();
        return;
      }
      if (e.button !== 0) return;
      if (st.placement) {
        st.confirmPlacement();
        return;
      }
      const { sel } = resolve(e);
      st.select(sel);
    };
    const onLeave = () => useGame.getState().setHover(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const st = useGame.getState();
        if (st.placement) st.cancelPlacement();
        else if (st.selection) st.select(null);
        else if (st.panel) st.setPanel(st.panel);
      }
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointerleave', onLeave);
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('keydown', onKey);
    };
  }, [camera, gl, layer]);

  return null;
}
