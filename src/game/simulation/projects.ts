import { BALANCE } from '../config/balance';
import { BUILDINGS } from '../content/buildings';
import { DISTRICTS } from '../content/districts';
import { JURISDICTION_INFO, PROJECT_BY_ID, type ProjectDef } from '../content/projects';
import type { Building, DistrictId, GameState, Jurisdiction, Project } from '../domain/types';
import { GRID, cellAt, districtAt } from '../world/grid';
import { buildOccupancy } from '../world/worldGen';
import { clamp, leakageRate } from './metrics';
import { Rng } from './rng';
import { addLog, newId } from './state';

export interface ProjectRequest {
  defId: string;
  district?: DistrictId;
  targetBuildingId?: string;
  placement?: { i: number; j: number };
  discount?: number;
  /** Cells for a new road. */
  cells?: [number, number][];
}

export interface ProjectPreview {
  ok: boolean;
  errors: string[];
  warnings: string[];
  def: ProjectDef;
  district: DistrictId | null;
  totalCost: number;
  localCost: number;
  deposit: number;
  procurementWeeks: number;
  constructionWeeks: number;
  opCost: number;
  jurisdiction: Jurisdiction;
  cells: [number, number][];
  expectedLeakage: number;
}

export const DEPOSIT_SHARE = 0.1;

export function availableFunds(state: GameState): number {
  return Math.max(0, state.finance.treasury) + Math.max(0, state.finance.creditLimit - state.finance.debt);
}

export function placementCells(def: ProjectDef, i: number, j: number): [number, number][] {
  const [w, d] = def.footprint ?? [1, 1];
  const cells: [number, number][] = [];
  for (let y = j; y < j + d; y++) for (let x = i; x < i + w; x++) cells.push([x, y]);
  return cells;
}

export function validatePlacement(state: GameState, def: ProjectDef, i: number, j: number): string[] {
  const errors: string[] = [];
  const [w, d] = def.footprint ?? [1, 1];
  if (i < 0 || j < 0 || i + w > GRID || j + d > GRID) return ['Outside the district boundary.'];
  const occ = buildOccupancy(state.buildings);
  const byId = new Map(state.buildings.map((b) => [b.id, b]));
  const district = districtAt(i, j);
  let touchesRoad = false;
  let touchesArterial = false;
  for (let y = j; y < j + d; y++) {
    for (let x = i; x < i + w; x++) {
      const kind = cellAt(state.grid, x, y);
      if (kind === 'water' || kind === 'canal') return ['Cannot build on water or the drainage canal.'];
      if (kind === 'road' || kind === 'arterial') return ['This would block a road. Choose a site beside the road instead.'];
      if (kind === 'park') return ['Parks and playing fields are protected open space.'];
      if (districtAt(x, y) !== district) return ['The site must sit inside a single district.'];
      const occupant = occ[y * GRID + x];
      if (occupant) {
        const b = byId.get(occupant);
        if (b && b.kind !== 'vacant') return [`Occupied by ${BUILDINGS[b.kind].label.toLowerCase()}. Projects use vacant plots, so no one is displaced.`];
      }
    }
  }
  const check = (x: number, y: number) => {
    const k = cellAt(state.grid, x, y);
    if (k === 'road' || k === 'arterial') touchesRoad = true;
    if (k === 'arterial') touchesArterial = true;
  };
  for (let x = i; x < i + w; x++) {
    check(x, j - 1);
    check(x, j + d);
  }
  for (let y = j; y < j + d; y++) {
    check(i - 1, y);
    check(i + w, y);
  }
  if (!touchesRoad) errors.push('The site needs road access.');
  if (def.requiresArterial && !touchesArterial) errors.push('Bus stops must sit beside a main road (Herbert Macaulay Way, Ikorodu Road or Murtala Muhammed Way).');
  if (def.allowedDistricts && !def.allowedDistricts.includes(district)) errors.push('Not available in this district.');
  return errors;
}

function effectiveProcurementWeeks(state: GameState, def: ProjectDef): number {
  const transition = state.policies.procurementReform ? 1 - state.finance.reformProgress : 0;
  const base = def.procurementWeeks * (1 + BALANCE.reformProcurementSlowdown * transition);
  return Math.ceil(base + JURISDICTION_INFO[def.jurisdiction].extraWeeks);
}

/** Validate a road path. Existing road cells are free to cross; new cells must be empty land or vacant plots. */
export function validateRoad(state: GameState, path: [number, number][]): { newCells: [number, number][]; errors: string[] } {
  const occ = buildOccupancy(state.buildings);
  const byId = new Map(state.buildings.map((b) => [b.id, b]));
  const pending = new Set(state.projects.filter((p) => p.cells && (p.stage === 'procurement' || p.stage === 'construction')).flatMap((p) => p.cells!.map(([a, b]) => `${a},${b}`)));
  const newCells: [number, number][] = [];
  for (const [i, j] of path) {
    if (i < 0 || j < 0 || i >= GRID || j >= GRID) return { newCells, errors: ['The road leaves the district.'] };
    const k = cellAt(state.grid, i, j);
    if (k === 'road' || k === 'arterial') continue;
    if (k === 'water' || k === 'canal') return { newCells, errors: ['Roads cannot cross water or the canal here.'] };
    if (k === 'park') return { newCells, errors: ['Parks and playing fields are protected.'] };
    if (pending.has(`${i},${j}`)) return { newCells, errors: ['Part of this route is already being built.'] };
    const o = occ[j * GRID + i];
    if (o && byId.get(o)?.kind !== 'vacant') return { newCells, errors: ['The route runs through a building. Roads may only use empty land or vacant plots, so no one is displaced.'] };
    newCells.push([i, j]);
  }
  if (!newCells.length) return { newCells, errors: ['Drag across empty land or vacant plots.'] };
  const touches = newCells.some(([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => isRoadCell(state.grid, i + a, j + b)));
  if (!touches) return { newCells, errors: ['A new road must connect to an existing street.'] };
  return { newCells, errors: [] };
}

function isRoadCell(grid: string, i: number, j: number) {
  const k = cellAt(grid, i, j);
  return k === 'road' || k === 'arterial';
}

export function previewProject(state: GameState, req: ProjectRequest): ProjectPreview {
  const def = PROJECT_BY_ID[req.defId];
  const errors: string[] = [];
  const warnings: string[] = [];
  let district: DistrictId | null = req.district ?? null;
  let cells: [number, number][] = [];
  let costMultiplier = 1;

  if (def.id === 'new_road') {
    const r = validateRoad(state, req.cells ?? []);
    errors.push(...r.errors);
    cells = r.newCells;
    costMultiplier = Math.max(1, r.newCells.length);
    district = r.newCells.length ? districtAt(r.newCells[0][0], r.newCells[0][1]) : null;
  } else if (def.mode === 'upgrade') {
    const target = state.buildings.find((b) => b.id === req.targetBuildingId);
    if (!target) errors.push('Select a building to upgrade.');
    else {
      district = target.district;
      if (!def.targetKinds?.includes(target.kind)) errors.push(`${def.name} cannot be applied to a ${BUILDINGS[target.kind].label.toLowerCase()}.`);
      if (target.projectId || target.status !== 'active') errors.push('This building already has works in progress.');
      if (def.maxLevel && target.level >= def.maxLevel) errors.push('Already at the highest upgrade level.');
    }
  } else if (def.mode === 'place') {
    if (!req.placement) errors.push('Choose a site on the map.');
    else {
      district = districtAt(req.placement.i, req.placement.j);
      errors.push(...validatePlacement(state, def, req.placement.i, req.placement.j));
      cells = placementCells(def, req.placement.i, req.placement.j);
    }
  } else {
    if (!district) errors.push('Choose a district.');
    else {
      const ds = state.districts[district];
      if (def.allowedDistricts && !def.allowedDistricts.includes(district)) errors.push(`Not available in ${DISTRICTS[district].name}.`);
      const active = state.projects.some((p) => p.defId === def.id && (def.jurisdiction === 'federal' || p.district === district) && (p.stage === 'procurement' || p.stage === 'construction'));
      if (active) errors.push('This programme is already under way here.');
      if (def.id === 'junction_improvement' && ds.junctionLevel >= (def.maxLevel ?? 2)) errors.push('Junctions here are already improved to the maximum.');
      if (def.id === 'street_lighting' && ds.streetLighting) errors.push('Street lighting is already installed.');
      if (def.id === 'prepaid_meters' && ds.meters) errors.push('Prepaid meters are already installed here.');
      if (def.id === 'youth_skills' && ds.youthProgramme) errors.push('The programme has already run here.');
      if (def.id === 'insitu_upgrade' && ds.upgrading >= 1) errors.push('Community upgrading has already been completed here.');
      if (def.id === 'grid_allocation' && state.projects.filter((p) => p.defId === 'grid_allocation' && p.stage === 'operational').length >= 2) {
        errors.push('The federal operator will not review further requests this term.');
      }
    }
  }

  const discount = req.discount ?? 0;
  const totalCost = def.cost * (1 - discount) * costMultiplier;
  const localCost = totalCost * (1 - def.costShare);
  const deposit = def.procurementWeeks === 0 ? localCost : localCost * DEPOSIT_SHARE;
  const funds = availableFunds(state);
  if (deposit > funds) errors.push('Not enough funds or credit for the deposit.');
  else if (localCost > state.finance.treasury) warnings.push('The full cost exceeds the treasury. Expect to borrow during construction.');
  if (def.opCost > 0) warnings.push(`Adds recurring costs once complete.`);
  if (state.policies.procurementReform && state.finance.reformProgress < 1) warnings.push('Procurement reform is bedding in, so tendering takes longer.');
  if (def.category === 'services' && state.policies.serviceBudget < 0.85) warnings.push('Low service budget: there may not be enough staff to use the new capacity.');

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    def,
    district,
    totalCost,
    localCost,
    deposit,
    procurementWeeks: effectiveProcurementWeeks(state, def),
    constructionWeeks: def.constructionWeeks,
    opCost: def.opCost,
    jurisdiction: def.jurisdiction,
    cells,
    expectedLeakage: leakageRate(state.finance.reformProgress),
  };
}

function standardCapacity(state: GameState, kind: Building['kind'], district: DistrictId): number {
  const same = state.buildings.filter((b) => b.kind === kind && b.status === 'active' && b.district === district);
  const pool = same.length ? same : state.buildings.filter((b) => b.kind === kind && b.status === 'active');
  if (!pool.length) return 0;
  const caps = pool.map((b) => b.capacity / Math.pow(1.6, b.level - 1)).sort((a, b) => a - b);
  return caps[Math.floor(caps.length / 2)];
}

/** Mutates state. Call on a cloned state. Returns the new project or an error. */
export function startProject(state: GameState, req: ProjectRequest, rng: Rng): { project?: Project; error?: string } {
  const preview = previewProject(state, req);
  if (!preview.ok || !preview.district) return { error: preview.errors[0] ?? 'Cannot start this project.' };
  const def = preview.def;
  const project: Project = {
    id: newId(state, 'p'),
    defId: def.id,
    name: def.name,
    district: preview.district,
    targetBuildingId: req.targetBuildingId,
    stage: 'procurement',
    startedTick: state.tick,
    procurementWeeks: preview.procurementWeeks,
    constructionWeeks: def.constructionWeeks,
    weeksInStage: 0,
    budget: preview.localCost,
    spent: preview.deposit,
    leaked: 0,
    costVariance: rng.range(-0.05, 0.12),
    benefitFactor: 1,
    audit: 'none',
    jurisdiction: def.jurisdiction,
    costShare: def.costShare,
    delayWeeks: 0,
  };
  state.finance.treasury -= preview.deposit;

  if (def.id === 'new_road') project.cells = preview.cells;
  if (def.mode === 'place' && req.placement && def.placeKind) {
    const cells = new Set(preview.cells.map(([x, y]) => `${x},${y}`));
    state.buildings = state.buildings.filter(
      (b) => !(b.kind === 'vacant' && cells.has(`${b.i},${b.j}`)),
    );
    const [w, d] = def.footprint ?? [1, 1];
    const kindDef = BUILDINGS[def.placeKind];
    const needsCapacity = kindDef.service !== 'none' && kindDef.service !== 'market';
    const scaled = needsCapacity
      ? state.standards[def.placeKind] ?? (standardCapacity(state, def.placeKind, preview.district) || def.placedCapacity || 0)
      : 0;
    const b: Building = {
      id: newId(state, 'b'),
      kind: def.placeKind,
      variant: 0,
      district: preview.district,
      i: req.placement.i,
      j: req.placement.j,
      w, d,
      facing: facingToRoad(state, req.placement.i, req.placement.j, w, d),
      name: `${kindDef.label} (new)`,
      condition: 1,
      level: 1,
      capacity: scaled,
      colorSeed: rng.int(0, 9999),
      status: 'construction',
      projectId: project.id,
    };
    state.buildings.push(b);
    project.createdBuildingId = b.id;
  }
  if (def.mode === 'upgrade' && req.targetBuildingId) {
    const t = state.buildings.find((b) => b.id === req.targetBuildingId);
    if (t) t.projectId = project.id;
  }
  state.projects.push(project);
  addLog(state, 'project', `Approved: ${def.name} in ${DISTRICTS[preview.district].name}. Local share ₦${Math.round(preview.localCost / 1e6)}m.`, preview.district);
  if (project.procurementWeeks === 0) enterConstruction(state, project);
  return { project };
}

function facingToRoad(state: GameState, i: number, j: number, w: number, d: number): 0 | 1 | 2 | 3 {
  const road = (x: number, y: number) => {
    const k = cellAt(state.grid, x, y);
    return k === 'road' || k === 'arterial';
  };
  for (let x = i; x < i + w; x++) if (road(x, j + d)) return 0;
  for (let y = j; y < j + d; y++) if (road(i + w, y)) return 1;
  for (let x = i; x < i + w; x++) if (road(x, j - 1)) return 2;
  return 3;
}

function enterConstruction(state: GameState, p: Project) {
  const def = PROJECT_BY_ID[p.defId];
  p.stage = 'construction';
  p.weeksInStage = 0;
  if (def.disruption) {
    state.modifiers.push({
      id: newId(state, 'm'),
      target: def.disruption.target,
      district: def.jurisdiction === 'federal' ? 'all' : p.district,
      amount: def.disruption.amount,
      weeksLeft: p.constructionWeeks,
      source: def.disruption.label,
    });
  }
  if (p.targetBuildingId) {
    const t = state.buildings.find((b) => b.id === p.targetBuildingId);
    if (t) t.status = 'upgrading';
  }
}

export interface ProgressResult {
  construction: number;
  leakage: number;
  completed: Project[];
}

/** Advance all projects by one week. Mutates state. */
export function progressProjects(state: GameState, rng: Rng, paused: boolean): ProgressResult {
  const out: ProgressResult = { construction: 0, leakage: 0, completed: [] };
  const leak = leakageRate(state.finance.reformProgress);
  for (const p of state.projects) {
    if (p.stage === 'operational' || p.stage === 'cancelled') continue;
    if (p.delayWeeks > 0) {
      p.delayWeeks--;
      continue;
    }
    if (paused) continue;
    if (p.stage === 'procurement') {
      p.weeksInStage++;
      if (p.weeksInStage >= p.procurementWeeks) enterConstruction(state, p);
      continue;
    }
    const weekly = (p.budget * (1 + p.costVariance) * (1 - DEPOSIT_SHARE)) / Math.max(1, p.constructionWeeks);
    const leaked = weekly * leak * rng.range(0.5, 1.5);
    p.spent += weekly;
    p.leaked += leaked;
    out.construction += weekly;
    out.leakage += leaked;
    p.weeksInStage++;
    if (p.weeksInStage >= p.constructionWeeks) {
      completeProject(state, p, rng);
      out.completed.push(p);
    }
  }
  return out;
}

export function projectProgress(p: Project): number {
  if (p.stage === 'operational') return 1;
  if (p.stage === 'procurement') return 0;
  return clamp(p.weeksInStage / Math.max(1, p.constructionWeeks), 0, 1);
}

export function completeProject(state: GameState, p: Project, rng: Rng) {
  const def = PROJECT_BY_ID[p.defId];
  p.stage = 'operational';
  p.completedTick = state.tick;
  const leakedShare = p.leaked / Math.max(1, p.spent + p.leaked);
  const benefit = rng.range(def.uncertainty[0], def.uncertainty[1]) * (1 - 0.6 * leakedShare);
  p.benefitFactor = benefit;
  const d = state.districts[p.district];
  const target = p.targetBuildingId ? state.buildings.find((b) => b.id === p.targetBuildingId) : undefined;
  const created = p.createdBuildingId ? state.buildings.find((b) => b.id === p.createdBuildingId) : undefined;
  if (p.cells?.length) {
    const set = new Set(p.cells.map(([a, b]) => `${a},${b}`));
    state.buildings = state.buildings.filter((b) => !(b.kind === 'vacant' && set.has(`${b.i},${b.j}`)));
    const chars = state.grid.split('');
    for (const [i, j] of p.cells) chars[j * GRID + i] = 'r';
    state.grid = chars.join('');
    d.roadCapacity *= 1 + 0.03 * p.cells.length * benefit;
  }
  for (const e of def.completion) {
    switch (e.kind) {
      case 'capacityMultiplier':
        if (target) {
          target.capacity *= 1 + (e.factor - 1) * benefit;
          target.level += 1;
        }
        break;
      case 'conditionReset':
        if (target) target.condition = Math.max(target.condition, 0.92);
        break;
      case 'district': {
        const cur = d[e.field] as number;
        (d[e.field] as number) = Math.min(e.max ?? 99, cur + e.add * benefit);
        break;
      }
      case 'createBuilding':
        if (created) {
          created.status = 'active';
          created.condition = 1;
          // New homes fill with households moving in from elsewhere in Lagos.
          const kd = BUILDINGS[created.kind];
          if (kd.housing > 0) for (const g of ['low', 'middle', 'high'] as const) d.households[g] += kd.housing * kd.groupMix[g] * 0.85;
        }
        break;
      case 'junction':
        d.junctionLevel += 1;
        break;
      case 'lighting':
        d.streetLighting = true;
        break;
      case 'gridAllocation':
        if (rng.chance(e.chance)) {
          state.finance.gridAvailability = Math.min(0.95, state.finance.gridAvailability + e.amount);
          state.finance.gridBonus += e.amount;
          addLog(state, 'good', 'The federal transmission operator approved a larger bulk power allocation for the district.');
        } else {
          addLog(state, 'bad', 'The federal transmission operator declined the request for more bulk power this time.');
        }
        break;
      case 'upgrading':
        d.upgrading = 1;
        for (const b of state.buildings) {
          if (b.district === p.district && BUILDINGS[b.kind].category === 'residential') b.condition = Math.min(1, b.condition + 0.3 * benefit);
        }
        break;
      case 'meters':
        d.meters = true;
        break;
      case 'youth':
        d.youthProgramme = true;
        break;
      case 'trust':
        for (const g of e.group ? [e.group] : (['low', 'middle', 'high'] as const)) {
          d.trust[g] = clamp(d.trust[g] + e.amount * benefit, 0, 100);
        }
        break;
    }
  }
  if (target) {
    target.status = 'active';
    target.projectId = undefined;
  }
  const variance = (p.spent + p.leaked) / Math.max(1, p.budget) - 1;
  addLog(
    state,
    'good',
    `Completed: ${def.name} in ${DISTRICTS[p.district].name}. Delivered at ${Math.round(benefit * 100)}% of planned benefit, cost ${variance >= 0 ? '+' : ''}${Math.round(variance * 100)}% vs budget.`,
    p.district,
  );
}

export function cancelProject(state: GameState, projectId: string): string | null {
  const p = state.projects.find((x) => x.id === projectId);
  if (!p || (p.stage !== 'procurement' && p.stage !== 'construction')) return 'This project cannot be cancelled.';
  p.stage = 'cancelled';
  if (p.targetBuildingId) {
    const t = state.buildings.find((b) => b.id === p.targetBuildingId);
    if (t) {
      t.status = 'active';
      t.projectId = undefined;
    }
  }
  if (p.createdBuildingId) {
    const b = state.buildings.find((x) => x.id === p.createdBuildingId);
    state.buildings = state.buildings.filter((x) => x.id !== p.createdBuildingId);
    if (b) {
      for (let y = b.j; y < b.j + b.d; y++)
        for (let x = b.i; x < b.i + b.w; x++) {
          state.buildings.push({ ...b, id: newId(state, 'b'), kind: 'vacant', i: x, j: y, w: 1, d: 1, name: 'Vacant plot', status: 'active', projectId: undefined, capacity: 0 });
        }
    }
  }
  state.modifiers = state.modifiers.filter((m) => m.source !== PROJECT_BY_ID[p.defId].disruption?.label || m.district !== p.district);
  addLog(state, 'bad', `Cancelled: ${p.name} in ${DISTRICTS[p.district].name}. ₦${Math.round((p.spent + p.leaked) / 1e6)}m already spent is not recoverable.`, p.district);
  return null;
}
