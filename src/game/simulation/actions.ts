import { BUILDINGS } from '../content/buildings';
import { DISTRICTS } from '../content/districts';
import { POLICIES } from '../content/policies';
import type { Building, GameState, Policies } from '../domain/types';
import { chooseOption } from './events';
import { acceptDemand, declineDemand } from './demands';
import { clamp, computeMetrics } from './metrics';
import { cancelProject, startProject, type ProjectRequest } from './projects';
import { Rng } from './rng';
import { addLog, cloneState } from './state';
import { updateObjectives } from './tick';

export type ActionResult = { state: GameState; error?: string; message?: string };

function withRng(state: GameState, fn: (s: GameState, rng: Rng) => string | null | void): ActionResult {
  const s = cloneState(state);
  const rng = new Rng(s.rngState);
  const err = fn(s, rng);
  if (err) return { state, error: err };
  s.rngState = rng.state;
  s.metrics = computeMetrics(s);
  updateObjectives(s);
  return { state: s };
}

export function actStartProject(state: GameState, req: ProjectRequest): ActionResult {
  return withRng(state, (s, rng) => startProject(s, req, rng).error ?? null);
}

export function actCancelProject(state: GameState, projectId: string): ActionResult {
  return withRng(state, (s) => cancelProject(s, projectId));
}

export function actSetPolicy<K extends keyof Policies>(state: GameState, key: K, value: Policies[K]): ActionResult {
  const def = POLICIES.find((p) => p.key === key);
  if (!def) return { state, error: 'Unknown policy.' };
  return withRng(state, (s) => {
    const old = s.policies[key];
    if (typeof value === 'number') {
      (s.policies[key] as number) = clamp(value, def.min ?? 0, def.max ?? 1);
    } else {
      s.policies[key] = value;
      if (key === 'procurementReform' && old === true && value === false) {
        s.finance.integrity = clamp(s.finance.integrity - 0.08, 0, 1);
        addLog(s, 'bad', 'Procurement reform was switched off. Observers question the administration’s commitment.');
      }
      if (key === 'procurementReform' && value === true) addLog(s, 'policy', 'Open procurement reform adopted. It will phase in over about four months.');
    }
    return null;
  });
}

/** Log a policy change once the player releases a slider, to avoid log spam. */
export function actCommitPolicyLog(state: GameState, key: keyof Policies): ActionResult {
  const def = POLICIES.find((p) => p.key === key);
  if (!def) return { state };
  return withRng(state, (s) => {
    const v = s.policies[key];
    const text = typeof v === 'number' ? (def.format === 'percent' ? `${(v * 100).toFixed(1)}%` : `${Math.round(v * 100)}%`) : v ? 'on' : 'off';
    addLog(s, 'policy', `${def.name} set to ${text}.`);
    return null;
  });
}

export function actChooseEvent(state: GameState, optionId: string): ActionResult {
  return withRng(state, (s, rng) => chooseOption(s, optionId, rng));
}

export function actAcceptDemand(state: GameState, id: string, rewardIndex: number): ActionResult {
  return withRng(state, (s) => acceptDemand(s, id, rewardIndex));
}

export function actDeclineDemand(state: GameState, id: string): ActionResult {
  return withRng(state, (s, rng) => declineDemand(s, id, rng));
}

export const AUDIT_COST = 15_000_000;

export function actCommissionAudit(state: GameState, projectId: string): ActionResult {
  return withRng(state, (s) => {
    const p = s.projects.find((x) => x.id === projectId);
    if (!p) return 'Project not found.';
    if (p.audit === 'published') return 'An audit has already been published for this project.';
    if (s.finance.treasury < AUDIT_COST) return 'Not enough funds for an audit.';
    s.finance.treasury -= AUDIT_COST;
    const share = p.leaked / Math.max(1, p.spent + p.leaked);
    const wasSuppressed = p.audit === 'suppressed';
    p.audit = 'published';
    s.finance.integrity = clamp(s.finance.integrity + (share < 0.1 ? 0.06 : 0.04) + (wasSuppressed ? 0.02 : 0), 0, 1);
    if (share >= 0.1) {
      for (const d of Object.values(s.districts)) for (const g of ['low', 'middle', 'high'] as const) d.trust[g] = clamp(d.trust[g] - 1, 0, 100);
    }
    addLog(
      s,
      'policy',
      `Audit published for ${p.name}: ₦${Math.round((p.spent + p.leaked) / 1e6)}m spent, of which about ₦${Math.round(p.leaked / 1e6)}m (${Math.round(share * 100)}%) is unaccounted for.`,
      p.district,
    );
    return null;
  });
}

/** Problems shown in the inspector, derived from state. */
export function buildingProblems(state: GameState, b: Building): string[] {
  const out: string[] = [];
  const def = BUILDINGS[b.kind];
  const m = state.metrics.districts[b.district];
  const d = state.districts[b.district];
  if (b.condition < 0.45 && def.category !== 'vacant') out.push(`Poor condition (${Math.round(b.condition * 100)}%). Capacity is reduced.`);
  if (def.service === 'power' && m.powerSupply < m.powerDemand * 0.8) out.push(`District power demand exceeds supply by ${Math.round((1 - m.powerSupply / m.powerDemand) * 100)}%.`);
  if (def.service === 'power' && d.networkCondition < 0.45) out.push(`Network condition is weak (${Math.round(d.networkCondition * 100)}%). Faults are frequent.`);
  if (def.service === 'clinic' && m.clinicAccess < 0.6) out.push(`Clinic access in ${DISTRICTS[b.district].name} is only ${Math.round(m.clinicAccess * 100)}%.`);
  if (def.service === 'school' && m.schoolAccess < 0.65) out.push(`Only ${Math.round(m.schoolAccess * 100)}% of children have a school place nearby.`);
  if (def.category === 'residential' && m.powerReliability < 0.45) out.push(`Residents get about ${Math.round(m.powerReliability * 24)} hours of grid power a day.`);
  if (def.category === 'residential' && m.rentBurden.low > 0.3 && def.groupMix.low > 0) out.push(`Low income rent burden is ${Math.round(m.rentBurden.low * 100)}% of income.`);
  if ((def.category === 'commercial' || def.category === 'market' || def.category === 'industrial') && m.businessHealth < 0.5) out.push(`Business health is weak (${Math.round(m.businessHealth * 100)}%).`);
  if (m.floodRisk > 0.35 && def.category !== 'vacant') out.push(`High flood risk this season (${Math.round(m.floodRisk * 100)}%).`);
  if (def.service === 'transit' && m.travelTimeIndex > 1.35) out.push(`Roads here are congested (travel time ×${m.travelTimeIndex.toFixed(2)}).`);
  if ((def.service === 'transit' || def.category === 'market') && m.extortion > 0.35) out.push(`Agberos collect unofficial levies here (extortion ${Math.round(m.extortion * 100)}%). Drivers pass the cost to passengers.`);
  if (b.kind === 'police' && m.harassment > 0.35) out.push(`Checkpoint bribery and harassment are common (${Math.round(m.harassment * 100)}%). Policing is federal; the accountability programme can help.`);
  if (def.category === 'residential' && !d.meters && m.powerReliability < 0.8) out.push('No prepaid meters: households pay estimated bills for power they never receive.');
  return out;
}

export function actRecordInspection(state: GameState, buildingId: string): ActionResult {
  if (state.inspected.includes(buildingId)) return { state };
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b) return { state };
  const def = BUILDINGS[b.kind];
  const isAsset = def.service !== 'none' || def.category === 'civic' || def.category === 'utility';
  if (!isAsset || buildingProblems(state, b).length === 0) return { state };
  const s = cloneState(state);
  s.inspected.push(buildingId);
  updateObjectives(s);
  return { state: s };
}
