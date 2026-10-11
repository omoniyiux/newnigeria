import * as THREE from 'three';
import type { Building, GameState } from '../game/domain/types';
import type { OverlayMode, Selection } from '../game/state/gameStore';
import { CELL, GROUND_Y, HALF } from '../game/world/grid';
import { buildingGeometry, modelHeight, VISUAL_VARIANTS } from './buildingModels';
import { makeBuildingMaterial } from './materials';
import { buildingColors } from './palette';
import { overlayColor } from './overlay';
import { projectProgress } from '../game/simulation/projects';

interface Batch {
  mesh: THREE.InstancedMesh;
  ids: string[];
  wall: THREE.InstancedBufferAttribute;
  roof: THREE.InstancedBufferAttribute;
  fx: THREE.InstancedBufferAttribute;
  misc: THREE.InstancedBufferAttribute;
}

export interface BuildingFrame {
  id: string;
  x: number;
  z: number;
  y: number;
  hx: number;
  hz: number;
  height: number;
}

export function visualVariant(b: Building): number {
  const extra = VISUAL_VARIANTS[b.kind];
  return extra ? b.colorSeed % extra : b.variant;
}

/** Local footprint size in world units given the facing. */
export function localSize(b: Building): [number, number] {
  const sideways = b.facing === 1 || b.facing === 3;
  return sideways ? [b.d * CELL, b.w * CELL] : [b.w * CELL, b.d * CELL];
}

export function renderFacing(b: Building): number {
  return b.kind === 'port' ? 0 : b.facing;
}

export function buildingCenter(b: Building): [number, number] {
  return [b.i * CELL - HALF + (b.w * CELL) / 2, b.j * CELL - HALF + (b.d * CELL) / 2];
}

export class BuildingLayer {
  group = new THREE.Group();
  material = makeBuildingMaterial();
  batches = new Map<string, Batch>();
  index = new Map<string, { batch: Batch; i: number }>();
  frames: BuildingFrame[] = [];
  private c1 = new THREE.Color();
  private c2 = new THREE.Color();
  private c3 = new THREE.Color();

  rebuild(buildings: Building[]) {
    for (const b of this.batches.values()) {
      this.group.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.dispose();
    }
    this.batches.clear();
    this.index.clear();
    this.frames = [];
    const groups = new Map<string, Building[]>();
    for (const b of buildings) {
      const f = renderFacing(b);
      const sideways = f === 1 || f === 3;
      const [lw, ld] = sideways ? [b.d * CELL, b.w * CELL] : [b.w * CELL, b.d * CELL];
      const key = `${b.kind}:${visualVariant(b)}:${lw}x${ld}`;
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(b);
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    for (const [key, list] of groups) {
      const [kind, variant, size] = key.split(':');
      const [lw, ld] = size.split('x').map(Number);
      const base = buildingGeometry(kind as Building['kind'], Number(variant), lw, ld);
      const geo = new THREE.BufferGeometry();
      for (const name of Object.keys(base.attributes)) geo.setAttribute(name, base.getAttribute(name));
      geo.boundingSphere = base.boundingSphere;
      geo.boundingBox = base.boundingBox;
      const n = list.length;
      const wall = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      const roof = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      const misc = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
      geo.setAttribute('iWall', wall);
      geo.setAttribute('iRoof', roof);
      geo.setAttribute('iFx', fx);
      geo.setAttribute('iMisc', misc);
      const mesh = new THREE.InstancedMesh(geo, this.material, n);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const batch: Batch = { mesh, ids: [], wall, roof, fx, misc };
      list.forEach((b, i) => {
        const [cx, cz] = buildingCenter(b);
        const y = b.kind === 'stilt' ? 0 : GROUND_Y;
        q.setFromAxisAngle(up, (renderFacing(b) * Math.PI) / 2);
        m.compose(pos.set(cx, y, cz), q, one);
        mesh.setMatrixAt(i, m);
        batch.ids.push(b.id);
        this.index.set(b.id, { batch, i });
        misc.setXY(i, 0, 999);
        this.frames.push({ id: b.id, x: cx, z: cz, y, hx: (b.w * CELL) / 2 - 0.3, hz: (b.d * CELL) / 2 - 0.3, height: modelHeight(b.kind, visualVariant(b)) });
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.batches.set(key, batch);
      this.group.add(mesh);
    }
  }

  /** Refresh tints, overlay, selection and construction progress. Cheap; runs on state change. */
  refresh(state: GameState, overlay: OverlayMode, selection: Selection, hover: Selection) {
    const projects = new Map(state.projects.map((p) => [p.id, p]));
    const colors = { wall: this.c1, roof: this.c2 };
    for (const b of state.buildings) {
      const slot = this.index.get(b.id);
      if (!slot) continue;
      const { batch, i } = slot;
      buildingColors(b, colors);
      batch.wall.setXYZ(i, colors.wall.r, colors.wall.g, colors.wall.b);
      batch.roof.setXYZ(i, colors.roof.r, colors.roof.g, colors.roof.b);
      const a = overlayColor(state, b, overlay, this.c3);
      batch.fx.setXYZW(i, this.c3.r, this.c3.g, this.c3.b, a);
      let sel = 0;
      if (selection?.type === 'building' && selection.id === b.id) sel = 2;
      else if (hover?.type === 'building' && hover.id === b.id) sel = 1;
      let cut = 999;
      if (b.status === 'construction') {
        const p = b.projectId ? projects.get(b.projectId) : undefined;
        const prog = p ? projectProgress(p) : 0;
        const h = modelHeight(b.kind, visualVariant(b));
        cut = 0.12 + prog * (h + 1);
      }
      batch.misc.setXY(i, sel, cut);
    }
    for (const batch of this.batches.values()) {
      batch.wall.needsUpdate = true;
      batch.roof.needsUpdate = true;
      batch.fx.needsUpdate = true;
      batch.misc.needsUpdate = true;
    }
  }

  /** Lightweight selection-only refresh for hover changes. */
  setSelection(selection: Selection, hover: Selection, prev: { sel: string | null; hov: string | null }) {
    const touch = (id: string | null, v: number) => {
      if (!id) return;
      const s = this.index.get(id);
      if (!s) return;
      s.batch.misc.setX(s.i, v);
      s.batch.misc.needsUpdate = true;
    };
    touch(prev.sel, 0);
    touch(prev.hov, 0);
    const hov = hover?.type === 'building' ? hover.id : null;
    const sel = selection?.type === 'building' ? selection.id : null;
    touch(hov, 1);
    touch(sel, 2);
    return { sel, hov };
  }

  /** Ray-pick the nearest building whose bounding box the ray crosses. */
  pick(ray: THREE.Ray): string | null {
    let best: string | null = null;
    let bestT = Infinity;
    const o = ray.origin;
    const d = ray.direction;
    for (const f of this.frames) {
      const minX = f.x - f.hx, maxX = f.x + f.hx, minZ = f.z - f.hz, maxZ = f.z + f.hz;
      const minY = f.y, maxY = f.y + f.height;
      let t0 = -Infinity, t1 = Infinity;
      for (const [omin, omax, oo, dd] of [[minX, maxX, o.x, d.x], [minY, maxY, o.y, d.y], [minZ, maxZ, o.z, d.z]] as const) {
        if (Math.abs(dd) < 1e-9) {
          if (oo < omin || oo > omax) { t0 = Infinity; break; }
          continue;
        }
        let ta = (omin - oo) / dd, tb = (omax - oo) / dd;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) break;
      }
      if (t0 <= t1 && t1 > 0 && t0 < bestT) {
        bestT = t0;
        best = f.id;
      }
    }
    return best;
  }
}
