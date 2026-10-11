import { BALANCE } from '../config/balance';
import { BUILDINGS } from '../content/buildings';
import { DISTRICTS } from '../content/districts';
import { processDemands } from './demands';
import { processCitizens } from './citizens';
import { SCENARIOS } from '../config/scenario';
import type { GameState, HistoryPoint } from '../domain/types';
import { DISTRICT_IDS, INCOME_GROUPS } from '../domain/types';
import { computeLedger, principalRepaid, recurringRevenue } from './budget';
import { processEvents } from './events';
import { clamp, computeMetrics, leakageRate, modifierSum } from './metrics';
import { progressProjects } from './projects';
import { Rng } from './rng';
import { addLog, cloneState } from './state';

const MAX_HISTORY = 520;

/**
 * Advance the simulation by one week. Pure: returns a new state.
 * Order (documented in docs/DECISIONS.md):
 *  1 policy phase-in  2 projects  3 infrastructure decay  4 metrics
 *  5 slow-moving social state  6 budget  7 modifiers  8 events  9 history/objectives
 */
export function tick(prev: GameState): GameState {
  if (prev.ended || prev.activeEvent) return prev;
  const s = cloneState(prev);
  const rng = new Rng(s.rngState);
  s.tick += 1;
  const pol = s.policies;
  const fin = s.finance;

  // 1. Policy phase-in
  if (pol.procurementReform) fin.reformProgress = Math.min(1, fin.reformProgress + 1 / BALANCE.reformPhaseWeeks);
  else fin.reformProgress = Math.max(0, fin.reformProgress - 1 / 8);
  const leak = leakageRate(fin.reformProgress);
  const publishedRecently = s.projects.filter((p) => p.audit === 'published').length;
  const integrityTarget = clamp(0.82 - leak * 1.8 + Math.min(0.1, publishedRecently * 0.025), 0, 1);
  fin.integrity += (integrityTarget - fin.integrity) * 0.03;
  fin.gridAvailability = clamp(
    fin.gridAvailability + (BALANCE.gridAvailabilityStart + gridBonus(s) - fin.gridAvailability) * 0.15 + rng.range(-1, 1) * BALANCE.gridAvailabilityNoise * 0.4,
    0.35,
    0.95,
  );
  fin.allocationFactor = clamp(fin.allocationFactor + rng.range(-0.02, 0.02) + (1 - fin.allocationFactor) * 0.1, 0.85, 1.15);

  // 2. Projects (paused during a fiscal crisis)
  const progress = progressProjects(s, rng, fin.inCrisis);

  // 3. Infrastructure decay or recovery from maintenance
  const m = pol.maintenanceBudget;
  const drift = 0.0022 * (m - 1.2);
  for (const id of DISTRICT_IDS) {
    const d = s.districts[id];
    const vc = prev.metrics.districts[id].roadDemand / Math.max(1, prev.metrics.districts[id].roadCapacity);
    d.networkCondition = clamp(d.networkCondition + drift - (prev.metrics.districts[id].powerDemand > prev.metrics.districts[id].powerSupply * 1.3 ? 0.0006 : 0), 0.05, 0.98);
    d.roadCondition = clamp(d.roadCondition + drift - 0.0006 * Math.max(0, vc - 0.8), 0.05, 0.98);
    d.drainageCondition = clamp(d.drainageCondition + drift - (s.raining > 0 ? 0.0012 : 0), 0.05, 0.98);
    if (d.floodLevel > 0) {
      d.floodWeeks += 1;
      d.floodLevel = Math.max(0, d.floodLevel - 0.34);
    }
  }
  for (const b of s.buildings) {
    const def = BUILDINGS[b.kind];
    if (b.status !== 'active') continue;
    if (def.category === 'civic' || def.category === 'utility' || def.service === 'transit' || def.category === 'market') {
      b.condition = clamp(b.condition + 0.0018 * (m - 1.15) + 0.0008 * (pol.serviceBudget - 1), 0.05, 1);
    } else if (def.category === 'residential') {
      b.condition = clamp(b.condition - 0.0002, 0.05, 1);
    }
  }
  if (s.raining > 0) s.raining -= 1;

  // 4. Metrics on the updated physical state
  let metrics = computeMetrics(s);
  s.metrics = metrics;

  // 5. Slow-moving social and economic state
  for (const id of DISTRICT_IDS) {
    const d = s.districts[id];
    const dm = metrics.districts[id];
    const bizTarget = clamp(
      0.32 + 0.36 * dm.powerReliability + 0.2 * clamp(1.7 - dm.travelTimeIndex, 0, 1) + (d.streetLighting ? 0.04 : 0) -
        BALANCE.taxDrag * Math.max(0, pol.taxRate - 0.03) - dm.floodRisk * 0.08 - dm.extortion * 0.1 - dm.harassment * (id === 'ironworks' ? 0.14 : 0.07) +
        modifierSum(s.modifiers, 'business', id),
      0.1,
      1,
    );
    d.businessHealth += (bizTarget - d.businessHealth) * 0.06;
    d.skills += (dm.schoolAccess - d.skills) * 0.004;
    // Extortion and harassment drift toward levels set by policy, integrity and police relations.
    const integrityTerm = 0.85 + 0.3 * (1 - fin.integrity);
    const extTarget = DISTRICTS[id].extortion * (pol.parkReform ? 0.35 : 1) * (d.youthProgramme ? 0.85 : 1) * integrityTerm;
    const policeTerm = 1.15 - s.factions.police / 200;
    const harTarget = DISTRICTS[id].harassment * (pol.policeAccountability ? 0.5 : 1) * integrityTerm * policeTerm;
    d.extortion = clamp(d.extortion + (extTarget - d.extortion) * 0.04, 0, 1);
    d.harassment = clamp(d.harassment + (harTarget - d.harassment) * 0.035, 0, 1);
    if (dm.travelTimeIndex < 1.45) d.latentDemand = Math.min(BALANCE.inducedDemandCap, d.latentDemand + BALANCE.inducedDemandRate * (1.45 - dm.travelTimeIndex));
    else d.latentDemand = Math.max(0, d.latentDemand - BALANCE.inducedDemandRate * 0.5);
    for (const g of INCOME_GROUPS) {
      const target = dm.trustTarget[g];
      d.trust[g] = clamp(d.trust[g] + (target - d.trust[g]) * BALANCE.trustRate, 0, 100);
      const pull = 0.4 + dm.employment[g] * 0.8 + (dm.disposable[g] > 0 ? 0.2 : -0.3);
      const growth = BALANCE.populationGrowthPerWeek * (g === 'low' ? 1.3 : g === 'middle' ? 0.9 : 0.6) * pull;
      const crowdingBrake = dm.crowding > 1.45 ? 0 : 1;
      d.households[g] = Math.max(0, d.households[g] * (1 + growth * crowdingBrake));
    }
    // Rents drift with crowding and service quality, slowly.
    const pressure = (dm.crowding - 1.1) * 0.0015 + (dm.powerReliability - 0.5) * 0.0004;
    d.rentIndex = clamp(d.rentIndex * (1 + pressure), 0.5, 2.5);
  }

  // 6. Budget
  const ledger = computeLedger(s, metrics, { construction: progress.construction, leakage: progress.leakage, eventCosts: 0 });
  const repaid = principalRepaid(s, ledger);
  fin.treasury += ledger.net;
  fin.debt = Math.max(0, fin.debt - repaid);
  fin.creditLimit = BALANCE.creditLimitWeeksOfRevenue * recurringRevenue(ledger);
  fin.inCrisis = false;
  let borrowed = false;
  if (fin.treasury < 0) {
    const borrow = Math.min(-fin.treasury, Math.max(0, fin.creditLimit - fin.debt));
    fin.treasury += borrow;
    fin.debt += borrow;
    borrowed = borrow > 0;
    if (borrow > 0) addLog(s, 'bad', `Borrowed ₦${Math.round(borrow / 1e6)}m on the credit line to cover the week.`);
    if (fin.treasury < 0) {
      fin.inCrisis = true;
      fin.treasury = 0;
      s.modifiers.push(
        { id: `crisis${s.tick}a`, target: 'clinic', district: 'all', amount: -0.25, weeksLeft: 1, source: 'Unpaid staff' },
        { id: `crisis${s.tick}b`, target: 'school', district: 'all', amount: -0.25, weeksLeft: 1, source: 'Unpaid staff' },
      );
      for (const id of DISTRICT_IDS) for (const g of INCOME_GROUPS) s.districts[id].trust[g] = clamp(s.districts[id].trust[g] - 1.5, 0, 100);
      addLog(s, 'bad', 'Fiscal crisis: credit is exhausted. Staff went unpaid and all construction is paused.');
    }
  }
  fin.weeksSolvent = fin.inCrisis || borrowed ? 0 : fin.weeksSolvent + 1;
  fin.lastLedger = ledger;

  // 7. Modifiers count down
  for (const mod of s.modifiers) mod.weeksLeft -= 1;
  s.modifiers = s.modifiers.filter((mod) => mod.weeksLeft > 0);

  // 8. Events and faction demands
  processEvents(s, rng);
  processDemands(s, rng);
  processCitizens(s, rng);

  // 9. Recompute metrics after events, record history and objectives
  metrics = computeMetrics(s);
  s.metrics = metrics;
  s.history.push(historyPoint(s));
  if (s.history.length > MAX_HISTORY) s.history.shift();
  updateObjectives(s);
  if (s.tick >= s.scenarioWeeks) {
    s.ended = true;
    addLog(s, 'info', 'The administrative term has ended. Review the scorecard.');
  }
  s.rngState = rng.state;
  return s;
}

function gridBonus(s: GameState): number {
  return s.finance.gridBonus;
}

export function historyPoint(s: GameState): HistoryPoint {
  const c = s.metrics.city;
  return {
    tick: s.tick,
    treasury: s.finance.treasury,
    net: s.finance.lastLedger.net,
    approval: c.approval,
    power: c.powerReliability,
    commute: c.commuteMin,
    affordability: c.affordability,
    employment: c.employment,
    clinic: c.clinicAccess,
    school: c.schoolAccess,
    debt: s.finance.debt,
  };
}

export function updateObjectives(s: GameState) {
  const scenario = SCENARIOS[s.scenarioId] ?? SCENARIOS.lagos_transformation;
  for (const def of scenario.objectives) {
    let o = s.objectives.find((x) => x.id === def.id);
    if (!o) {
      o = { id: def.id, done: false, progress: 0 };
      s.objectives.push(o);
    }
    if (o.done) continue;
    const r = def.evaluate(s);
    o.progress = r.progress;
    if (r.done) {
      o.done = true;
      o.doneTick = s.tick;
      o.progress = 1;
      addLog(s, 'good', `Objective complete: ${def.title}.`);
    }
  }
}

export function runTicks(state: GameState, n: number): GameState {
  let s = state;
  for (let k = 0; k < n; k++) s = tick(s);
  return s;
}
