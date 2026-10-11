import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BUILDINGS } from '../../game/content/buildings';
import { DISTRICTS } from '../../game/content/districts';
import type { Building, GameState } from '../../game/domain/types';
import { useGame } from '../../game/state/gameStore';
import { conditionFactor, staffingFactor } from '../../game/simulation/metrics';
import { Geo, PART, h01 } from '../../rendering/geo';
import { humanGeometry, makeHumanMaterial, setHumanColors, type Outfit } from '../../rendering/humans';
import { sharedUniforms } from '../../rendering/materials';
import { hours, mins, naira, pct } from '../format';
import { Icon } from '../icons';

type RoomKind = 'home' | 'clinic' | 'school' | 'shop' | 'bar' | 'office' | 'police' | 'market' | 'none';

export function roomKind(b: Building): RoomKind {
  const d = BUILDINGS[b.kind];
  if (d.service === 'clinic') return 'clinic';
  if (d.service === 'school') return 'school';
  if (b.kind === 'police') return 'police';
  if (b.kind === 'bar' || b.kind === 'restaurant') return 'bar';
  if (b.kind === 'market' || b.kind === 'kiosk') return 'market';
  if (b.kind === 'office' || b.kind === 'bank' || b.kind === 'secretariat' || b.kind === 'hotel') return 'office';
  if (d.category === 'commercial') return 'shop';
  if (d.housing > 0) return 'home';
  return 'none';
}

interface Scene {
  geo: THREE.BufferGeometry;
  people: { x: number; z: number; r: number; outfit: Outfit; female: boolean }[];
  lightOn: boolean;
  fan: [number, number] | null;
  facts: [string, string][];
  story: string;
}

function room(g: Geo, w: number, d: number, wall: number, floor: number) {
  g.box(-w / 2, -0.1, -d / 2, w / 2, 0, d / 2, floor);
  g.box(-w / 2, 0, -d / 2, w / 2, 3, -d / 2 + 0.12, wall);
  g.box(-w / 2, 0, -d / 2, -w / 2 + 0.12, 3, d / 2, wall);
  g.box(w / 2 - 0.12, 0, -d / 2, w / 2, 3, d / 2, wall);
  g.box(-w / 2, 0, -d / 2 + 0.12, w / 2, 0.15, -d / 2 + 0.16, 0x8a6a45);
}

function buildScene(game: GameState, b: Building): Scene {
  const g = new Geo();
  const kind = roomKind(b);
  const m = game.metrics.districts[b.district];
  const rel = m.powerReliability;
  // Deterministic per week: is the grid on right now?
  const lightOn = h01(game.tick * 31 + b.colorSeed) < rel;
  const people: Scene['people'] = [];
  const facts: [string, string][] = [];
  let fan: [number, number] | null = null;
  let story = '';
  const person = (x: number, z: number, r: number, outfit: Outfit = 'shirt', female = false) => people.push({ x, z, r, outfit, female });

  if (kind === 'home') {
    const def = BUILDINGS[b.kind];
    const g0 = def.groupMix.low >= 0.5 ? 'low' : def.groupMix.middle >= 0.5 ? 'middle' : 'high';
    const rich = g0 === 'high';
    room(g, 9, 7, rich ? 0xf2efe8 : 0xe9d9b8, rich ? 0xd9c7a8 : 0x9a8d78);
    g.box(-3.8, 0, -3.1, -1.2, 0.8, -2.1, rich ? 0x3a4a6a : 0x8a3a2a); // sofa
    g.box(-3.8, 0.8, -3.3, -1.2, 1.3, -3.0, rich ? 0x3a4a6a : 0x8a3a2a);
    g.box(1.6, 0, -3.3, 3.6, 0.6, -2.8, 0x5a3b22); // TV stand
    g.box(1.8, 0.6, -3.25, 3.4, 1.6, -3.15, 0x111111);
    if (lightOn) g.box(1.85, 0.65, -3.14, 3.35, 1.55, -3.12, 0x3a7ab0, PART.glass);
    g.box(-1, 0, 0, 1.2, 0.75, 1.2, 0x7a5233); // dining table
    for (const [x, z] of [[-1.3, 0.6], [1.5, 0.6]]) g.cbox(x, 0, z, 0.45, 0.9, 0.45, 0x5a3b22);
    g.cyl(3.6, 0, 2.4, 0.45, 0.9, 10, 0x2e6fb5); // water drum
    g.cbox(-3.9, 0, 2.5, 0.6, 0.5, 0.4, 0xd8d0c0); // cooler
    if (!lightOn) {
      g.cbox(-1.2, 0.75, 0.6, 0.18, 0.35, 0.18, 0xf2c230, PART.lamp); // rechargeable lamp
      g.box(4.6, 0, -1.5, 5.6, 0.7, -0.6, 0xc8372d); // generator outside the window
    }
    fan = [0, 0];
    const family = rich ? 3 : g0 === 'middle' ? 4 : 5;
    for (let k = 0; k < family; k++) person(-2.5 + k * 1.3, 1.6 + (k % 2) * 0.5, Math.PI + (k - 2) * 0.3, k === 0 ? 'buba' : k === 1 ? 'shirt' : k === 2 ? 'jeans' : 'child', k === 0 || k === 2);
    facts.push(['Grid power', hours(rel)], ['Rent', `${naira(m.rent[g0])}/wk (${pct(m.rentBurden[g0])} of income)`], ['Power, fuel and bills', `${naira(m.energyCost[g0])}/wk`], ['Transport', `${naira(m.transportCost[g0])}/wk · ${mins(m.commuteMin[g0])} each way`], ['Left after essentials', `${naira(m.disposable[g0], { sign: true })}/wk`]);
    story = lightOn
      ? 'NEPA brought light this evening. The TV is on, the fan is spinning and everyone is charging their phones at once.'
      : `No light tonight. A rechargeable lamp on the table, and the generator outside costs this family about ${naira(m.energyCost[g0])} a week.`;
  } else if (kind === 'clinic') {
    room(g, 12, 9, 0xeef4f0, 0xd9dcd6);
    g.box(-5, 0, -4, -1.5, 1.0, -3.2, 0xf2f0ea); // reception
    g.box(-5, 1.0, -4.2, -1.5, 1.05, -3.2, 0x2f9e6a);
    for (const x of [1.5, 4]) {
      g.box(x - 0.9, 0, -4, x + 0.9, 0.6, -2, 0xf2f0ea);
      g.box(x - 0.9, 0.6, -4, x + 0.9, 0.75, -2, 0x9fc6d8);
    }
    for (let r = 0; r < 3; r++) g.box(-5, 0, 0.5 + r * 1.3, 2, 0.45, 0.9 + r * 1.3, 0x5a6a7a); // benches
    const load = m.clinicDemand / Math.max(1, m.clinicCapacity);
    const waiting = Math.round(Math.min(26, 6 + load * 10));
    for (let k = 0; k < waiting; k++) person(-4.6 + (k % 9) * 0.8, 0.8 + Math.floor(k / 9) * 1.3, Math.PI, k % 3 === 0 ? 'buba' : k % 3 === 1 ? 'shirt' : 'child', k % 3 === 0);
    const nurses = Math.max(1, Math.round(3 * staffingFactor(game.policies.serviceBudget) * conditionFactor(b)));
    for (let k = 0; k < nurses; k++) person(-4.4 + k * 1.1, -3.6, 0, 'uniform', true);
    fan = [0, 0];
    facts.push(['Patients waiting', String(waiting)], ['Nurses on shift', String(nurses)], ['District clinic access', pct(m.clinicAccess)], ['Staffing level', pct(staffingFactor(game.policies.serviceBudget))]);
    story = load > 1 ? 'The waiting room is full. Mothers with babies have been here since dawn; some will be told to come back tomorrow.' : 'A manageable morning. Patients are seen within the hour.';
  } else if (kind === 'school') {
    room(g, 12, 9, 0xf3e9cf, 0xb59e7a);
    g.box(-3, 0.9, -4.3, 3, 2.5, -4.2, 0x1f3a2a); // blackboard
    const load = m.schoolDemand / Math.max(1, m.schoolCapacity);
    const pupils = Math.round(Math.min(48, 18 + load * 14));
    let k = 0;
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 4; c++) {
        const x = -4.2 + c * 2.8, z = -1.8 + r * 1.3;
        g.box(x - 0.9, 0, z, x + 0.9, 0.7, z + 0.5, 0x8a6a45);
        for (let s = 0; s < 3 && k < pupils; s++, k++) person(x - 0.6 + s * 0.6, z + 0.75, Math.PI, 'child', s % 2 === 0);
      }
    person(0, -3.6, 0, 'shirt', true);
    fan = [0, 0];
    facts.push(['Pupils in this class', String(pupils)], ['District school access', pct(m.schoolAccess)], ['Teacher', '1']);
    story = pupils > 36 ? `${pupils} pupils in one classroom, three to a desk. The teacher shouts to be heard over the generator next door.` : 'A full but orderly class. Everyone has a seat.';
  } else if (kind === 'bar' || kind === 'shop' || kind === 'market') {
    room(g, 10, 8, kind === 'bar' ? 0x3a2a3a : 0xe9d9b8, 0x8a7a68);
    g.box(-4.5, 0, -3.6, 4.5, 1.0, -2.8, 0x7a5233); // counter
    const goods = [0xc9302c, 0xe8a33a, 0x5c8a2e, 0xf2d24a, 0x3a7ab0];
    for (let k = 0; k < 12; k++) g.cbox(-4 + k * 0.72, 1.0, -3.2, 0.5, 0.3 + (k % 3) * 0.15, 0.5, goods[k % goods.length]);
    if (kind === 'bar') {
      for (let k = 0; k < 4; k++) g.cbox(-3 + k * 2, 0, 1, 1.1, 0.75, 1.1, 0xe8e2d6);
      g.box(-1.2, 1.2, 3.85, 1.2, 2.6, 3.95, 0x111111);
      if (lightOn) g.box(-1.1, 1.3, 3.84, 1.1, 2.5, 3.83, 0x2f8a55, PART.glass);
    }
    const busy = Math.round(3 + m.businessHealth * 10);
    for (let k = 0; k < busy; k++) person(-3.8 + (k % 6) * 1.4, 0 + Math.floor(k / 6) * 1.6 + 0.5, Math.PI + (h01(k) - 0.5), k % 2 ? 'jeans' : 'buba', k % 2 === 0);
    person(0, -4.2, 0, kind === 'bar' ? 'shirt' : 'buba', kind !== 'bar');
    fan = [0, 1];
    facts.push(['Customers now', String(busy)], ['District business health', pct(m.businessHealth)], ['Tout and checkpoint extortion', pct(m.extortion)], ['Grid power', hours(rel)]);
    story = m.extortion > 0.5 ? 'Business is steady, but the owner already paid the "union", the "task force" and the loading boys before opening.' : 'Business is steady and the receipted levy means no more cash demands at the door.';
  } else if (kind === 'office') {
    room(g, 12, 9, 0xf2f0ea, 0xc9c3b8);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        const x = -4.5 + c * 3, z = -3 + r * 2.4;
        g.box(x - 1, 0, z, x + 1, 0.75, z + 0.8, 0xd9d4ca);
        g.box(x - 0.35, 0.75, z + 0.1, x + 0.35, 1.25, z + 0.15, 0x222222);
        if (h01(r * 7 + c) < m.employment.middle) person(x, z + 1.2, Math.PI, c % 2 ? 'shirt' : 'jeans', c % 2 === 1);
      }
    facts.push(['Desks filled', pct(m.employment.middle)], ['Grid power', hours(rel)], ['Diesel for backup', lightOn ? 'not needed right now' : 'generator running']);
    story = lightOn ? 'The air conditioning hums. A good day for deadlines.' : 'Grid power is out; the diesel generator keeps the servers alive at great cost.';
  } else if (kind === 'police') {
    room(g, 10, 8, 0xd9d4ca, 0x9a8d78);
    g.box(-4, 0, -3, 1, 1.1, -2.2, 0x1c2a4a);
    for (let k = 0; k < 3; k++) person(-3.2 + k * 1.4, -3.4, 0, 'police', false);
    for (let k = 0; k < 3; k++) g.box(2 + k * 0.6, 0, -3.8, 2.05 + k * 0.6, 2.4, 3.8, 0x5a5f66); // cell bars
    person(-1, 0.5, Math.PI, 'shirt', false);
    facts.push(['Harassment in the district', pct(m.harassment)], ['Accountability programme', game.policies.policeAccountability ? 'in force' : 'not adopted']);
    story = game.policies.policeAccountability ? 'A complaints poster hangs by the counter and a body camera charges on the desk.' : 'A young man is trying to explain why he should not pay "bail" for a crime nobody can name.';
  }
  return { geo: g.toGeometry(), people, lightOn, fan, facts, story };
}

function Controls() {
  const { camera, gl } = useThree();
  const ref = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.target.set(0, 0.8, 0);
    c.enableDamping = true;
    c.maxPolarAngle = Math.PI / 2.1;
    c.minDistance = 4;
    c.maxDistance = 18;
    c.autoRotate = true;
    c.autoRotateSpeed = 0.5;
    ref.current = c;
    return () => c.dispose();
  }, [camera, gl]);
  useFrame(() => ref.current?.update());
  return null;
}

function Room({ scene }: { scene: Scene }) {
  const fanRef = useRef<THREE.Mesh>(null);
  const mats = useMemo(() => ({ room: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), people: makeHumanMaterial(false, sharedUniforms.uTime) }), []);
  const groups = useMemo(() => {
    const out: THREE.InstancedMesh[] = [];
    const byOutfit = new Map<string, Scene['people']>();
    for (const p of scene.people) {
      const key = `${p.outfit}:${p.female}`;
      if (!byOutfit.has(key)) byOutfit.set(key, []);
      byOutfit.get(key)!.push(p);
    }
    const m4 = new THREE.Matrix4();
    let seed = 1;
    for (const [key, list] of byOutfit) {
      const [outfit, female] = key.split(':');
      const mesh = new THREE.InstancedMesh(humanGeometry(outfit as Outfit, female === 'true'), mats.people, list.length);
      setHumanColors(mesh, list.length, seed++ * 17, outfit === 'police' ? { top: 0x1a1f2a, low: 0x1a1f2a } : outfit === 'uniform' ? { top: 0xf2f0ea, low: 0xf2f0ea } : undefined);
      list.forEach((p, k) => {
        m4.makeRotationY(p.r);
        m4.scale(new THREE.Vector3(1.6, 1.6, 1.6));
        m4.setPosition(p.x, 0, p.z);
        mesh.setMatrixAt(k, m4);
      });
      mesh.castShadow = true;
      out.push(mesh);
    }
    return out;
  }, [scene, mats]);
  useFrame((_, dt) => {
    sharedUniforms.uTime.value += Math.min(dt, 0.1);
    if (fanRef.current && scene.lightOn) fanRef.current.rotation.y += dt * 9;
  });
  return (
    <>
      <ambientLight intensity={scene.lightOn ? 0.32 : 0.1} />
      <directionalLight position={[6, 9, 8]} intensity={scene.lightOn ? 1.6 : 0.35} castShadow />
      {scene.lightOn ? <pointLight position={[0, 2.8, 0]} intensity={7} color={0xfff1d0} distance={14} /> : <pointLight position={[-1.2, 1.3, 0.6]} intensity={6} color={0xffc070} distance={7} />}
      <mesh geometry={scene.geo} material={mats.room} receiveShadow castShadow />
      {groups.map((m, k) => (
        <primitive key={k} object={m} />
      ))}
      {scene.fan && (
        <mesh ref={fanRef} position={[scene.fan[0], 2.85, scene.fan[1]]}>
          <boxGeometry args={[2.2, 0.04, 0.22]} />
          <meshStandardMaterial color={0xf2f0ea} />
        </mesh>
      )}
    </>
  );
}

export function InteriorView() {
  const id = useGame((s) => s.interiorId);
  const close = useGame((s) => s.setInterior);
  const game = useGame((s) => s.game!);
  const b = id ? game.buildings.find((x) => x.id === id) : undefined;
  const scene = useMemo(() => (b ? buildScene(game, b) : null), [b, game]);
  if (!b || !scene) return null;
  return (
    <div className="scrim" role="dialog" aria-modal="true" data-testid="interior-view" onClick={() => close(null)}>
      <div className="modal wide" style={{ width: 'min(1100px, calc(100vw - 32px))' }} onClick={(e) => e.stopPropagation()}>
        <div className="event-art" />
        <div className="modal-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span className="chip">{DISTRICTS[b.district].name} · {BUILDINGS[b.kind].label}</span>
            <h2 style={{ textAlign: 'left' }}>Inside {b.name}</h2>
          </div>
          <button className="xbtn" onClick={() => close(null)} aria-label="Close"><Icon name="close" size={16} /></button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.7fr) minmax(240px, 1fr)', gap: 18 }}>
          <div style={{ height: 460, borderRadius: 10, overflow: 'hidden', border: '2px solid #b48a3c', background: scene.lightOn ? '#cfe3ea' : '#1b2128' }}>
            <Canvas shadows camera={{ position: [7, 6.5, 9], fov: 42 }} dpr={[1, 1.5]}>
              <Room scene={scene} />
              <Controls />
            </Canvas>
          </div>
          <div>
            <span className={`chip ${scene.lightOn ? 'green' : 'coral'}`}>{scene.lightOn ? 'Grid power on' : 'NEPA has taken light'}</span>
            <p style={{ fontSize: 14.5, fontStyle: 'italic', marginTop: 10 }}>{scene.story}</p>
            {scene.facts.map(([k, v]) => (
              <div className="row" key={k}><span className="k">{k}</span><span className="v num">{v}</span></div>
            ))}
            <p className="hint">Drag to look around. Everything in this room reflects the simulation for this district this week.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
