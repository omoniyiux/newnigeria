import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DISTRICT_IDS } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { CELL, GRID, GROUND_Y, cellAt, cellCenter, districtAt } from '../game/world/grid';
import { coastRow } from '../game/world/worldGen';
import { cameraState } from './cameraState';

const RAIN = 4000;

/** Rain streaks around the camera target and floodwater in low-lying streets. */
export function Weather() {
  const raining = useGame((s) => s.game?.raining ?? 0);
  const floods = useGame((s) => (s.game ? DISTRICT_IDS.map((d) => Math.round(s.game!.districts[d].floodLevel * 20) / 20).join(',') : ''));
  const rainRef = useRef<THREE.LineSegments>(null);
  const opacity = useRef(0);

  const rainGeo = useMemo(() => {
    const pos = new Float32Array(RAIN * 6);
    for (let k = 0; k < RAIN; k++) {
      const x = (Math.random() - 0.5) * 300;
      const y = Math.random() * 120;
      const z = (Math.random() - 0.5) * 300;
      pos.set([x, y, z, x + 0.3, y - 2.2, z + 0.15], k * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  const rainMat = useMemo(() => new THREE.LineBasicMaterial({ color: 0xcfe0ea, transparent: true, opacity: 0, depthWrite: false }), []);

  const floodGeo = useMemo(() => {
    const game = useGame.getState().game;
    if (!game || !floods) return null;
    const pos: number[] = [];
    const levels = floods.split(',').map(Number);
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const k = cellAt(game.grid, i, j);
        if (k === 'water') continue;
        const d = districtAt(i, j);
        const lvl = levels[DISTRICT_IDS.indexOf(d)];
        if (lvl <= 0) continue;
        const nearCoast = coastRow(i) - j;
        const nearCanal = Math.abs(i - 40) <= 2 && j > 25;
        const reach = 3 + lvl * 9 * game.districts[d].floodExposure;
        if (nearCoast > reach && !nearCanal) continue;
        const [cx, cz] = cellCenter(i, j);
        const h = CELL / 2 + 0.05;
        const y = GROUND_Y + 0.2 + lvl * 0.7;
        pos.push(cx - h, y, cz - h, cx + h, y, cz + h, cx + h, y, cz - h, cx - h, y, cz - h, cx - h, y, cz + h, cx + h, y, cz + h);
      }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }, [floods]);

  useFrame((_, dt) => {
    opacity.current += ((raining > 0 ? 0.42 : 0) - opacity.current) * Math.min(1, dt * 1.5);
    rainMat.opacity = opacity.current;
    if (rainRef.current) {
      rainRef.current.visible = opacity.current > 0.01;
      const t = cameraState.target;
      rainRef.current.position.set(t.x, ((performance.now() * 0.06) % 40) * -1 + 20, t.z);
    }
  });

  return (
    <group>
      <lineSegments ref={rainRef} geometry={rainGeo} material={rainMat} frustumCulled={false} />
      {floodGeo && (
        <mesh geometry={floodGeo} renderOrder={3}>
          <meshStandardMaterial color={0x7a6a48} transparent opacity={0.78} roughness={0.15} metalness={0.1} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
