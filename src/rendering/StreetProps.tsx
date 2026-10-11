import { useMemo } from 'react';
import * as THREE from 'three';
import type { Building } from '../game/domain/types';
import { DISTRICT_IDS } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { ARTERIAL_ROW, CELL, GRID, GROUND_Y, cellAt, cellCenter, districtAt, isRoad } from '../game/world/grid';
import { Geo, PART, h01 } from './geo';
import { sharedUniforms } from './materials';
import { getAtlas, shopSignUV, civicSignUV } from './atlas';


function poleGeo() {
  const g = new Geo();
  g.cyl(0, 0, 0, 0.1, 6.2, 5, 0x6b5a46, PART.fixed, 0.08);
  g.cbox(0, 5.7, 0, 1.6, 0.1, 0.1, 0x555555);
  for (const x of [-0.7, 0, 0.7]) g.cyl(x, 5.8, 0, 0.05, 0.18, 4, 0x2f6b4a);
  return g.toGeometry();
}

function lampGeo() {
  const g = new Geo();
  g.cyl(0, 0, 0, 0.07, 4.6, 6, 0x9aa0a6);
  g.box(-0.05, 4.5, -0.05, 1.1, 4.6, 0.05, 0x9aa0a6);
  g.box(0.7, 4.38, -0.15, 1.25, 4.5, 0.15, 0xfff6cf, PART.lamp);
  g.quad([-0.35, 4.65, -0.3], [0.35, 4.65, -0.3], [0.35, 4.75, 0.3], [-0.35, 4.75, 0.3], 0x1d3a5c, PART.glass);
  return g.toGeometry();
}

function parkedCarGeo() {
  const g = new Geo();
  g.box(-0.5, 0.22, -1.1, 0.5, 0.72, 1.1, 0xffffff);
  g.box(-0.44, 0.72, -0.6, 0.44, 1.08, 0.45, 0x2a3138);
  for (const [x, z] of [[-0.48, 0.7], [0.48, 0.7], [-0.48, -0.7], [0.48, -0.7]]) g.cbox(x, 0, z, 0.14, 0.42, 0.42, 0x1c1c1c);
  return g.toGeometry();
}

function billboardGeo(n: number) {
  const g = new Geo();
  g.cbox(-1.6, 0, 0, 0.3, 7, 0.3, 0x6d7378);
  g.cbox(1.6, 0, 0, 0.3, 7, 0.3, 0x6d7378);
  g.box(-3.4, 6.8, -0.25, 3.4, 10.2, -0.05, 0x333333);
  const uv = n === 0 ? civicSignUV('housing') : n === 1 ? civicSignUV('solar') : shopSignUV(n * 3);
  g.quad([-3.3, 6.9, 0], [3.3, 6.9, 0], [3.3, 10.1, 0], [-3.3, 10.1, 0], 0xffffff, PART.sign, uv);
  g.quad([3.3, 6.9, -0.3], [-3.3, 6.9, -0.3], [-3.3, 10.1, -0.3], [3.3, 10.1, -0.3], 0xe8e2d6, PART.fixed);
  return g.toGeometry();
}

const CAR_COLORS = [0xf2f2f2, 0x1c1c1c, 0x8a9096, 0xb8352a, 0x2a5fa8, 0xd8d0c0, 0x6a6e72];

export function StreetProps({ buildings }: { buildings: Building[] }) {
  const grid = useGame((s) => s.game!.grid);
  const lighting = useGame((s) => (s.game ? DISTRICT_IDS.map((d) => (s.game!.districts[d].streetLighting ? 1 : 0)).join('') : ''));
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, map: getAtlas(), roughness: 0.75 }), []);

  const { poles, wires } = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        if (cellAt(grid, i, j) !== 'road') continue;
        if ((i + j) % 2 !== 0) continue;
        const horiz = isRoad(cellAt(grid, i - 1, j)) || isRoad(cellAt(grid, i + 1, j));
        const [cx, cz] = cellCenter(i, j);
        if (horiz && !isRoad(cellAt(grid, i, j - 1))) pts.push([cx, cz - CELL / 2 + 0.6, 0]);
        else if (!horiz && !isRoad(cellAt(grid, i - 1, j))) pts.push([cx - CELL / 2 + 0.6, cz, Math.PI / 2]);
      }
    const mesh = new THREE.InstancedMesh(poleGeo(), material, Math.max(1, pts.length));
    const m = new THREE.Matrix4();
    pts.forEach(([x, z, r], k) => {
      m.makeRotationY(r);
      m.setPosition(x, GROUND_Y + 0.16, z);
      mesh.setMatrixAt(k, m);
    });
    mesh.count = pts.length;
    mesh.castShadow = true;
    // Sagging wires between nearby poles
    const seg: number[] = [];
    for (let a = 0; a < pts.length; a++) {
      for (let b = a + 1; b < pts.length; b++) {
        const dx = pts[b][0] - pts[a][0], dz = pts[b][1] - pts[a][1];
        const d = Math.hypot(dx, dz);
        if (d > 15 || d < 8) continue;
        if (Math.abs(dx) > 0.5 && Math.abs(dz) > 0.5) continue;
        for (const off of [-0.7, 0.7]) {
          const ox = Math.abs(dx) > 0.5 ? 0 : off, oz = Math.abs(dx) > 0.5 ? off : 0;
          let px = pts[a][0] + ox, pz = pts[a][1] + oz, py = GROUND_Y + 6.0;
          for (let s = 1; s <= 6; s++) {
            const t = s / 6;
            const x = pts[a][0] + dx * t + ox, z = pts[a][1] + dz * t + oz;
            const y = GROUND_Y + 6.0 - Math.sin(t * Math.PI) * 0.6;
            seg.push(px, py, pz, x, y, z);
            px = x; py = y; pz = z;
          }
        }
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    return { poles: mesh, wires: wg };
  }, [grid, material]);

  const lampMaterial = useMemo(() => {
    // Lamp heads glow at night.
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uNight = sharedUniforms.uNight;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aPart;\nvarying float vPart;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vPart;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vPart > 4.5) totalEmissiveRadiance += vec3(1.0, 0.86, 0.55) * uNight * 3.0;');
    };
    m.customProgramCacheKey = () => 'lamp-v1';
    return m;
  }, []);
  const glowMaterial = useMemo(() => {
    // Additive pool of lamplight on the road, visible only at night.
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uNight: sharedUniforms.uNight },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uNight; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vec3(1.0, 0.72, 0.4) * a * a * uNight * 0.55, 1.0); }',
    });
    return m;
  }, []);

  const lamps = useMemo(() => {
    const flags = lighting.split('').map(Number);
    const pts: [number, number, number][] = [];
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const k = cellAt(grid, i, j);
        if (!isRoad(k)) continue;
        const d = districtAt(i, j);
        if (!flags[DISTRICT_IDS.indexOf(d)] && !(k === 'arterial' && j === ARTERIAL_ROW)) continue;
        if ((i * 3 + j) % 2 !== 0) continue;
        const [cx, cz] = cellCenter(i, j);
        const horiz = isRoad(cellAt(grid, i - 1, j)) || isRoad(cellAt(grid, i + 1, j));
        if (horiz && !isRoad(cellAt(grid, i, j + 1))) pts.push([cx + 1.5, cz + CELL / 2 - 0.5, -Math.PI / 2]);
        else if (!horiz && !isRoad(cellAt(grid, i + 1, j))) pts.push([cx + CELL / 2 - 0.5, cz + 1.5, Math.PI]);
      }
    const mesh = new THREE.InstancedMesh(lampGeo(), lampMaterial, Math.max(1, pts.length));
    const glowGeo = new THREE.PlaneGeometry(9, 9);
    glowGeo.rotateX(-Math.PI / 2);
    const glow = new THREE.InstancedMesh(glowGeo, glowMaterial, Math.max(1, pts.length));
    const m = new THREE.Matrix4();
    pts.forEach(([x, z, r], k) => {
      m.makeRotationY(r);
      m.setPosition(x, GROUND_Y + 0.16, z);
      mesh.setMatrixAt(k, m);
      // Pool of light under the lamp head (offset along the arm).
      const hx = x + Math.cos(-r) * 1.0, hz = z + Math.sin(-r) * 1.0;
      m.makeTranslation(hx, GROUND_Y + 0.25, hz);
      glow.setMatrixAt(k, m);
    });
    mesh.count = pts.length;
    glow.count = pts.length;
    glow.renderOrder = 4;
    glow.frustumCulled = false;
    mesh.castShadow = true;
    mesh.userData.glow = glow;
    return mesh;
  }, [grid, lighting, lampMaterial, glowMaterial]);

  const parked = useMemo(() => {
    const pts: [number, number, number, number][] = [];
    for (const b of buildings) {
      if (!(b.kind === 'estateHouse' || b.kind === 'duplex' || b.kind === 'office' || b.kind === 'bank' || b.kind === 'apartment' || b.kind === 'tower')) continue;
      if (h01(b.colorSeed) > 0.6) continue;
      const cx = (b.i + b.w / 2) * CELL - (GRID * CELL) / 2;
      const cz = (b.j + b.d / 2) * CELL - (GRID * CELL) / 2;
      const off = (b.w * CELL) / 2 - 1.6;
      const dir = [[0, 1], [1, 0], [0, -1], [-1, 0]][b.facing];
      pts.push([cx + dir[0] * (off - 0.4) + dir[1] * 1.8, cz + dir[1] * (off - 0.4) + dir[0] * 1.8, (b.facing * Math.PI) / 2 + Math.PI / 2, b.colorSeed]);
    }
    const mesh = new THREE.InstancedMesh(parkedCarGeo(), material, Math.max(1, pts.length));
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    pts.forEach(([x, z, r, s], k) => {
      m.makeRotationY(r);
      m.setPosition(x, GROUND_Y + 0.06, z);
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, c.setHex(CAR_COLORS[s % CAR_COLORS.length]));
    });
    mesh.count = pts.length;
    mesh.castShadow = true;
    return mesh;
  }, [buildings, material]);

  const boards = useMemo(() => {
    const list: { geo: THREE.BufferGeometry; x: number; z: number; r: number }[] = [];
    const spots: [number, number, number][] = [[9, 23, 0], [27, 25, Math.PI], [38, 23, 0]];
    spots.forEach(([i, j, r], n) => {
      if (cellAt(grid, i, j) === 'land') {
        const [x, z] = cellCenter(i, j);
        list.push({ geo: billboardGeo(n), x, z: z + (r ? -2.5 : 2.5), r });
      }
    });
    return list;
  }, [grid]);

  return (
    <group>
      <primitive object={poles} />
      <lineSegments geometry={wires}>
        <lineBasicMaterial color={0x1c1c1c} transparent opacity={0.7} />
      </lineSegments>
      <primitive object={lamps} />
      <primitive object={lamps.userData.glow} />
      <primitive object={parked} />
      {boards.map((b, k) => (
        <mesh key={k} geometry={b.geo} material={material} position={[b.x, GROUND_Y, b.z]} rotation-y={b.r} castShadow />
      ))}
    </group>
  );
}
