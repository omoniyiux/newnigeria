import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BUILDINGS } from '../game/content/buildings';
import { PROJECT_BY_ID } from '../game/content/projects';
import { useGame } from '../game/state/gameStore';
import { validatePlacement, validateRoad } from '../game/simulation/projects';
import { CELL, GROUND_Y, HALF } from '../game/world/grid';
import type { BuildingLayer } from './BuildingLayer';
import { buildingGeometry } from './buildingModels';
import { buildRoadGeometry, roadConditionKey } from './roadGeometry';

export function RoadsView() {
  const key = useGame((s) => (s.game ? roadConditionKey(s.game) : ''));
  const geometry = useMemo(() => {
    const g = useGame.getState().game;
    return g ? buildRoadGeometry(g) : new THREE.BufferGeometry();
  }, [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} receiveShadow castShadow>
      <meshStandardMaterial vertexColors roughness={0.92} metalness={0} />
    </mesh>
  );
}

export function BuildingsView({ layer }: { layer: BuildingLayer }) {
  const worldVersion = useGame((s) => s.worldVersion);
  const prevSel = useRef<{ sel: string | null; hov: string | null }>({ sel: null, hov: null });

  useLayoutEffect(() => {
    const st = useGame.getState();
    if (!st.game) return;
    layer.rebuild(st.game.buildings);
    layer.refresh(st.game, st.overlay, st.selection, st.hover);
    prevSel.current = { sel: st.selection?.type === 'building' ? st.selection.id : null, hov: st.hover?.type === 'building' ? st.hover.id : null };
  }, [worldVersion, layer]);

  useEffect(() => {
    return useGame.subscribe((s, p) => {
      if (!s.game) return;
      if (s.game !== p.game || s.overlay !== p.overlay) {
        layer.refresh(s.game, s.overlay, s.selection, s.hover);
        prevSel.current = { sel: s.selection?.type === 'building' ? s.selection.id : null, hov: s.hover?.type === 'building' ? s.hover.id : null };
      } else if (s.selection !== p.selection || s.hover !== p.hover) {
        prevSel.current = layer.setSelection(s.selection, s.hover, prevSel.current);
      }
    });
  }, [layer]);

  return <primitive object={layer.group} />;
}

const ghostOk = new THREE.MeshBasicMaterial({ color: 0x3ad17a, transparent: true, opacity: 0.45, depthWrite: false });
const ghostBad = new THREE.MeshBasicMaterial({ color: 0xe0503a, transparent: true, opacity: 0.5, depthWrite: false });
const ghostModel = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.6 });

function RoadGhost() {
  const placement = useGame((s) => s.placement);
  const game = useGame((s) => s.game);
  const info = useMemo(() => {
    if (!game || !placement) return null;
    const path = placement.path?.length ? placement.path : placement.cell ? [[placement.cell.i, placement.cell.j] as [number, number]] : [];
    if (!path.length) return null;
    return { path, ok: validateRoad(game, path).errors.length === 0 };
  }, [placement, game]);
  if (!info) return null;
  return (
    <group>
      {info.path.map(([i, j]) => (
        <mesh key={`${i},${j}`} rotation-x={-Math.PI / 2} position={[i * CELL - HALF + CELL / 2, GROUND_Y + 0.3, j * CELL - HALF + CELL / 2]} material={info.ok ? ghostOk : ghostBad} renderOrder={5}>
          <planeGeometry args={[CELL - 0.4, CELL - 0.4]} />
        </mesh>
      ))}
    </group>
  );
}

export function PlacementGhost() {
  const placement = useGame((s) => s.placement);
  if (placement?.defId === 'new_road') return <RoadGhost />;
  return <BuildingGhost />;
}

function BuildingGhost() {
  const placement = useGame((s) => s.placement);
  const game = useGame((s) => s.game);
  const info = useMemo(() => {
    if (!placement?.cell || !game) return null;
    const def = PROJECT_BY_ID[placement.defId];
    const [w, d] = def.footprint ?? [1, 1];
    const errors = validatePlacement(game, def, placement.cell.i, placement.cell.j);
    return { def, w, d, ok: errors.length === 0, i: placement.cell.i, j: placement.cell.j };
  }, [placement, game]);
  const geo = useMemo(() => {
    if (!info?.def.placeKind) return null;
    return buildingGeometry(info.def.placeKind, 0, info.w * CELL, info.d * CELL);
  }, [info?.def.placeKind, info?.w, info?.d]);
  if (!info) return null;
  const cx = info.i * CELL - HALF + (info.w * CELL) / 2;
  const cz = info.j * CELL - HALF + (info.d * CELL) / 2;
  void BUILDINGS;
  return (
    <group position={[cx, GROUND_Y, cz]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.25} material={info.ok ? ghostOk : ghostBad} renderOrder={5}>
        <planeGeometry args={[info.w * CELL - 0.2, info.d * CELL - 0.2]} />
      </mesh>
      {geo && info.ok && <mesh geometry={geo} material={ghostModel} />}
    </group>
  );
}
