import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/game/simulation/scenario';
import { tick } from '../../src/game/simulation/tick';
import { computeMetrics, powerReliability, travelTimeIndex } from '../../src/game/simulation/metrics';
import { computeLedger, operatingCost } from '../../src/game/simulation/budget';
import { actAcceptDemand, actChooseEvent, actCommissionAudit, actDeclineDemand, actSetPolicy, actStartProject } from '../../src/game/simulation/actions';
import { previewProject, validatePlacement } from '../../src/game/simulation/projects';
import { PROJECT_BY_ID } from '../../src/game/content/projects';
import { deserialise, serialise } from '../../src/game/state/saveLoad';
import type { GameState } from '../../src/game/domain/types';
import { DISTRICT_IDS } from '../../src/game/domain/types';
import { BUILDINGS } from '../../src/game/content/buildings';
import { EVENT_BY_ID } from '../../src/game/content/events';

const fresh = () => createInitialState('lagos_transformation');

/** Advance n weeks, auto-resolving any event with its first option so time keeps moving. */
function advance(s: GameState, n: number, optionIndex = 0): GameState {
  let st = s;
  for (let k = 0; k < n; k++) {
    if (st.activeEvent) st = resolveEvent(st, optionIndex);
    st = tick(st);
  }
  if (st.activeEvent) st = resolveEvent(st, optionIndex);
  return st;
}

function resolveEvent(s: GameState, optionIndex: number): GameState {
  const def = EVENT_BY_ID[s.activeEvent!.defId];
  const opt = def.options[Math.min(optionIndex, def.options.length - 1)];
  const r = actChooseEvent(s, opt.id);
  return r.state;
}

function vacantSite(s: GameState, defId: string, district?: string): { i: number; j: number } {
  const def = PROJECT_BY_ID[defId];
  for (const b of s.buildings) {
    if (b.kind !== 'vacant') continue;
    if (district && b.district !== district) continue;
    if (validatePlacement(s, def, b.i, b.j).length === 0) return { i: b.i, j: b.j };
  }
  throw new Error('no vacant site for ' + defId);
}

describe('world and scenario', () => {
  it('generates an inherited, populated district deterministically', () => {
    const a = fresh();
    const b = fresh();
    expect(a.buildings.length).toBeGreaterThan(500);
    expect(a.grid).toBe(b.grid);
    expect(a.buildings.map((x) => x.kind)).toEqual(b.buildings.map((x) => x.kind));
    for (const k of ['market', 'school', 'clinic', 'transformer', 'busStop', 'healthPost', 'stilt'] as const) {
      expect(a.buildings.some((x) => x.kind === k)).toBe(true);
    }
    expect(a.metrics.city.population).toBeGreaterThan(10_000);
  });

  it('every district has households and a power supply', () => {
    const s = fresh();
    for (const id of DISTRICT_IDS) {
      const m = s.metrics.districts[id];
      expect(m.population).toBeGreaterThan(0);
      expect(m.powerSupply).toBeGreaterThan(0);
    }
  });
});

describe('determinism', () => {
  it('produces identical results for the same seed and inputs', () => {
    const a = advance(fresh(), 30);
    const b = advance(fresh(), 30);
    expect(a.finance.treasury).toBe(b.finance.treasury);
    expect(a.metrics.city.approval).toBe(b.metrics.city.approval);
    expect(a.rngState).toBe(b.rngState);
  });

  it('pauses while a decision is open', () => {
    let s = fresh();
    s = { ...s, activeEvent: { instanceId: 'x', defId: 'town_hall', district: 'isale', tick: 0 } };
    expect(tick(s)).toBe(s);
  });
});

describe('budget', () => {
  it('net change equals revenue minus all expense lines', () => {
    const s = fresh();
    const l = computeLedger(s, s.metrics, { construction: 10_000_000, leakage: 2_000_000, eventCosts: 1_000_000 });
    const expected =
      l.taxRevenue + l.businessLevy + l.transfers + l.fareRevenue - l.operating - l.maintenance - l.construction - l.leakage - l.debtService - l.subsidies - l.eventCosts;
    expect(l.net).toBeCloseTo(expected, 3);
  });

  it('raising recurring operating cost cannot increase the treasury', () => {
    const base = fresh();
    const r = actSetPolicy(base, 'serviceBudget', 1.4);
    expect(operatingCost(r.state)).toBeGreaterThan(operatingCost(base));
    const a = tick(base);
    const b = tick(r.state);
    expect(b.finance.treasury).toBeLessThan(a.finance.treasury);
  });

  it('higher tax raises revenue in the short term', () => {
    const base = fresh();
    const r = actSetPolicy(base, 'taxRate', 0.08);
    const a = computeLedger(base, base.metrics, { construction: 0, leakage: 0, eventCosts: 0 });
    const b = computeLedger(r.state, r.state.metrics, { construction: 0, leakage: 0, eventCosts: 0 });
    expect(b.taxRevenue + b.businessLevy).toBeGreaterThan(a.taxRevenue + a.businessLevy);
  });

  it('borrows on the credit line instead of allowing negative cash', () => {
    let s = fresh();
    s = { ...s, finance: { ...s.finance, treasury: 1_000_000 } };
    s = actSetPolicy(s, 'serviceBudget', 1.5).state;
    s = actSetPolicy(s, 'maintenanceBudget', 1.6).state;
    s = advance(s, 3);
    expect(s.finance.treasury).toBeGreaterThanOrEqual(0);
    expect(s.finance.debt).toBeGreaterThan(0);
  });
});

describe('power', () => {
  it('better network condition never reduces reliability', () => {
    for (const supply of [200, 600, 1000, 1400]) {
      let last = -1;
      for (let n = 0; n <= 1; n += 0.1) {
        const r = powerReliability(supply, 1000, n);
        expect(r).toBeGreaterThanOrEqual(last);
        last = r;
      }
    }
  });

  it('more supply never reduces reliability', () => {
    let last = -1;
    for (let s = 0; s <= 2000; s += 100) {
      const r = powerReliability(s, 1000, 0.5);
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
  });

  it('a transformer upgrade raises reliability after construction, not before', () => {
    let s = fresh();
    const t = s.buildings.find((b) => b.kind === 'transformer' && b.district === 'ebute')!;
    const before = s.metrics.districts.ebute.powerReliability;
    const r = actStartProject(s, { defId: 'transformer_upgrade', targetBuildingId: t.id });
    expect(r.error).toBeUndefined();
    s = r.state;
    const p = s.projects[0];
    s = advance(s, p.procurementWeeks + 1);
    expect(s.projects[0].stage).toBe('construction');
    s = advance(s, p.constructionWeeks + 1);
    expect(s.projects[0].stage).toBe('operational');
    expect(s.metrics.districts.ebute.powerReliability).toBeGreaterThan(before);
  });
});

describe('mobility', () => {
  it('travel time index rises with congestion', () => {
    expect(travelTimeIndex(1.2)).toBeGreaterThan(travelTimeIndex(0.8));
    expect(travelTimeIndex(0)).toBe(1);
  });

  it('a new bus service shortens low income commutes in an unserved district', () => {
    let s = fresh();
    const before = s.metrics.districts.ebute.commuteMin.low;
    const site = vacantSite(s, 'bus_stop', 'ebute');
    const r = actStartProject(s, { defId: 'bus_stop', placement: site });
    expect(r.error).toBeUndefined();
    s = advance(r.state, 12);
    expect(s.metrics.districts.ebute.commuteMin.low).toBeLessThan(before);
  });

  it('road works make traffic worse during construction', () => {
    let s = fresh();
    const before = s.metrics.districts.oja.travelTimeIndex;
    s = actStartProject(s, { defId: 'road_resurface', district: 'oja' }).state;
    s = advance(s, 3);
    expect(s.projects[0].stage).toBe('construction');
    expect(s.metrics.districts.oja.travelTimeIndex).toBeGreaterThan(before);
  });
});

describe('housing and distribution', () => {
  it('affordability does not improve when rent rises and all else is equal', () => {
    const s = fresh();
    const m1 = computeMetrics(s);
    const s2 = structuredClone(s);
    s2.districts.iwaju.rentIndex *= 1.2;
    const m2 = computeMetrics(s2);
    expect(m2.districts.iwaju.rentBurden.low).toBeGreaterThan(m1.districts.iwaju.rentBurden.low);
    expect(m2.districts.iwaju.disposable.low).toBeLessThan(m1.districts.iwaju.disposable.low);
  });

  it('accepting the waterfront offer helps the treasury but hurts low income trust', () => {
    let s = fresh();
    s = { ...s, activeEvent: { instanceId: 'x', defId: 'developer_offer', district: 'ebute', tick: 0 } };
    const lowBefore = s.districts.ebute.trust.low;
    const highBefore = s.districts.estate.trust.high;
    const r = actChooseEvent(s, 'accept');
    expect(r.state.finance.treasury).toBeGreaterThan(s.finance.treasury);
    expect(r.state.districts.ebute.trust.low).toBeLessThan(lowBefore);
    expect(r.state.districts.estate.trust.high).toBeGreaterThan(highBefore);
    expect(r.state.districts.ebute.households.low).toBeLessThan(s.districts.ebute.households.low);
  });
});

describe('project lifecycle', () => {
  it('cannot start a project with unmet prerequisites', () => {
    const s = fresh();
    const house = s.buildings.find((b) => b.kind === 'bungalow')!;
    const p = previewProject(s, { defId: 'clinic_upgrade', targetBuildingId: house.id });
    expect(p.ok).toBe(false);
    const busOnSideStreet = s.buildings.find((b) => b.kind === 'vacant' && validatePlacement(s, PROJECT_BY_ID.bus_stop, b.i, b.j).length > 0);
    if (busOnSideStreet) expect(previewProject(s, { defId: 'bus_stop', placement: { i: busOnSideStreet.i, j: busOnSideStreet.j } }).ok).toBe(false);
  });

  it('rejects building on occupied homes, roads and water', () => {
    const s = fresh();
    const def = PROJECT_BY_ID.transformer_new;
    const home = s.buildings.find((b) => b.kind === 'bungalow')!;
    expect(validatePlacement(s, def, home.i, home.j).length).toBeGreaterThan(0);
    expect(validatePlacement(s, def, 16, 5).length).toBeGreaterThan(0); // arterial
    expect(validatePlacement(s, def, 47, 47).length).toBeGreaterThan(0); // water
  });

  it('rejects projects without funds', () => {
    let s = fresh();
    s = { ...s, finance: { ...s.finance, treasury: 0, creditLimit: 0 } };
    const p = previewProject(s, { defId: 'drainage_upgrade', district: 'ebute' });
    expect(p.ok).toBe(false);
    expect(p.errors.join(' ')).toMatch(/funds/);
  });

  it('a project is never completed before its construction time has elapsed', () => {
    let s = fresh();
    s = actStartProject(s, { defId: 'drainage_upgrade', district: 'ebute' }).state;
    const p = s.projects[0];
    const total = p.procurementWeeks + p.constructionWeeks;
    for (let w = 0; w < total - 1; w++) {
      s = advance(s, 1);
      expect(s.projects[0].stage).not.toBe('operational');
    }
    s = advance(s, 2);
    expect(s.projects[0].stage).toBe('operational');
  });

  it('maintenance costs persist after completion', () => {
    let s = fresh();
    const site = vacantSite(s, 'bus_stop');
    s = actStartProject(s, { defId: 'bus_stop', placement: site }).state;
    const opBefore = operatingCost(s);
    s = advance(s, 10);
    expect(s.projects[0].stage).toBe('operational');
    expect(operatingCost(s)).toBeGreaterThan(opBefore);
  });

  it('procurement reform reduces leakage but slows tendering at first', () => {
    const s = fresh();
    const r = actSetPolicy(s, 'procurementReform', true).state;
    const a = previewProject(s, { defId: 'drainage_upgrade', district: 'oja' });
    const b = previewProject(r, { defId: 'drainage_upgrade', district: 'oja' });
    expect(b.procurementWeeks).toBeGreaterThan(a.procurementWeeks);
    const later = advance(r, 20);
    expect(later.finance.reformProgress).toBe(1);
    const c = previewProject(later, { defId: 'drainage_upgrade', district: 'oja' });
    expect(c.expectedLeakage).toBeLessThan(a.expectedLeakage);
  });

  it('publishing an audit completes the objective and raises integrity', () => {
    let s = fresh();
    s = actStartProject(s, { defId: 'road_resurface', district: 'iwaju' }).state;
    s = advance(s, 4);
    const integrity = s.finance.integrity;
    const r = actCommissionAudit(s, s.projects[0].id);
    expect(r.error).toBeUndefined();
    expect(r.state.finance.integrity).toBeGreaterThan(integrity);
    expect(r.state.objectives.find((o) => o.id === 'audit')!.done).toBe(true);
  });
});

describe('events', () => {
  it('choosing an option applies its cost and clears the decision', () => {
    let s = fresh();
    s = { ...s, activeEvent: { instanceId: 'x', defId: 'heavy_rain', district: 'ebute', tick: 0 } };
    const r = actChooseEvent(s, 'clear');
    expect(r.state.activeEvent).toBeNull();
    expect(r.state.finance.treasury).toBeCloseTo(s.finance.treasury - 70_000_000, 0);
    expect(r.state.districts.ebute.drainageCondition).toBeGreaterThan(s.districts.ebute.drainageCondition);
    expect(r.state.scheduled.some((x) => x.eventId === 'flood')).toBe(true);
  });

  it('starting a drainage upgrade from the rain event creates a discounted project', () => {
    let s = fresh();
    s = { ...s, activeEvent: { instanceId: 'x', defId: 'heavy_rain', district: 'ebute', tick: 0 } };
    const r = actChooseEvent(s, 'upgrade');
    const p = r.state.projects.find((x) => x.defId === 'drainage_upgrade')!;
    expect(p).toBeTruthy();
    expect(p.budget).toBeLessThan(PROJECT_BY_ID.drainage_upgrade.cost);
  });

  it('events fire over a long run and are reproducible', () => {
    const a = advance(fresh(), 80);
    const b = advance(fresh(), 80);
    expect(a.eventHistory.length).toBeGreaterThan(2);
    expect(a.eventHistory).toEqual(b.eventHistory);
  });

  it('suppressing an audit can backfire later', () => {
    let s = fresh();
    s = actStartProject(s, { defId: 'road_resurface', district: 'iwaju' }).state;
    s = advance(s, 4);
    s = { ...s, activeEvent: { instanceId: 'x', defId: 'procurement_audit', district: 'iwaju', tick: s.tick, projectId: s.projects[0].id } };
    s = actChooseEvent(s, 'suppress').state;
    expect(s.projects[0].audit).toBe('suppressed');
    expect(s.scheduled.some((x) => x.eventId === 'audit_leak')).toBe(true);
  });
});

describe('save and load', () => {
  it('round-trips state and tick', () => {
    const s = advance(fresh(), 15);
    const r = deserialise(serialise(s));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.tick).toBe(s.tick);
      expect(r.state.finance.treasury).toBe(s.finance.treasury);
      expect(tick(r.state).finance.treasury).toBe(tick(s).finance.treasury);
    }
  });

  it('rejects newer schema versions with a useful message', () => {
    const s = fresh();
    const text = serialise(s).replace(/"schemaVersion":\d+/, '"schemaVersion":99');
    const r = deserialise(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/newer version/);
  });

  it('migrates a schema 1 save to the current schema', () => {
    const s = advance(fresh(), 5);
    const old = JSON.parse(serialise(s));
    old.schemaVersion = 1;
    for (const d of Object.values(old.state.districts) as Record<string, unknown>[]) {
      delete d.extortion;
      delete d.harassment;
      delete d.meters;
      delete d.youthProgramme;
    }
    delete old.state.demands;
    delete old.state.factions;
    delete old.state.policies.okadaBan;
    const r = deserialise(JSON.stringify(old));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.districts.oja.extortion).toBeGreaterThan(0);
      expect(r.state.demands).toEqual([]);
      expect(r.state.policies.okadaBan).toBe(false);
      expect(Number.isFinite(tick(r.state).finance.treasury)).toBe(true);
    }
  });

  it('rejects corrupt files', () => {
    expect(deserialise('{not json').ok).toBe(false);
    expect(deserialise('{"schemaVersion":1,"state":{}}').ok).toBe(false);
  });
});

describe('long run', () => {
  it('runs a full term without NaN values', () => {
    const s = advance(fresh(), 208, 1);
    expect(s.ended).toBe(true);
    expect(Number.isFinite(s.finance.treasury)).toBe(true);
    expect(Number.isFinite(s.metrics.city.approval)).toBe(true);
    for (const b of s.buildings) expect(BUILDINGS[b.kind]).toBeTruthy();
  });
});

describe('everyday extortion and faction demands', () => {
  it('cashless park levies reduce tout extortion and transport costs over time', () => {
    const base = fresh();
    let a = base;
    let b = actSetPolicy(base, 'parkReform', true).state;
    a = advance(a, 40, 2);
    b = advance(b, 40, 2);
    expect(b.districts.oja.extortion).toBeLessThan(a.districts.oja.extortion);
    expect(b.metrics.districts.oja.transportCost.low).toBeLessThan(a.metrics.districts.oja.transportCost.low);
  });

  it('police accountability lowers harassment but costs money every week', () => {
    const base = fresh();
    const on = actSetPolicy(base, 'policeAccountability', true).state;
    expect(operatingCost(on)).toBeGreaterThan(operatingCost(base));
    const later = advance(on, 40, 2);
    expect(later.districts.ironworks.harassment).toBeLessThan(base.districts.ironworks.harassment);
  });

  it('an okada ban helps high income trust targets but lengthens low income commutes', () => {
    const base = fresh();
    const ban = actSetPolicy(base, 'okadaBan', true).state;
    expect(ban.metrics.districts.ebute.commuteMin.low).toBeGreaterThan(base.metrics.districts.ebute.commuteMin.low);
    expect(ban.metrics.districts.oja.trustTarget.high).toBeGreaterThan(base.metrics.districts.oja.trustTarget.high);
    expect(ban.metrics.districts.oja.trustTarget.low).toBeLessThan(base.metrics.districts.oja.trustTarget.low);
  });

  it('prepaid meters end estimated billing and cut energy costs', () => {
    let s = fresh();
    const before = s.metrics.districts.isale.energyCost.low;
    s = actStartProject(s, { defId: 'prepaid_meters', district: 'isale' }).state;
    s = advance(s, 16, 2);
    expect(s.districts.isale.meters).toBe(true);
    expect(s.metrics.districts.isale.energyCost.low).toBeLessThan(before);
  });

  it('demands are offered, can be accepted, and pay out when fulfilled', () => {
    let s = advance(fresh(), 40, 2);
    expect(s.demands.length).toBeGreaterThan(0);
    // Force the Oshodi request and fulfil it via policy.
    s = { ...s, demands: [{ id: 'dx', defId: 'oshodi_agbero', status: 'offered', offeredTick: s.tick, acceptBy: s.tick + 10, deadline: 0, rewardIndex: 0 }] };
    s = actAcceptDemand(s, 'dx', 0).state;
    expect(s.demands[0].status).toBe('active');
    s = actSetPolicy(s, 'parkReform', true).state;
    s = advance(s, 38, 2);
    expect(['done', 'failed']).toContain(s.demands.find((d) => d.id === 'dx')!.status);
    if (s.demands.find((d) => d.id === 'dx')!.status === 'done') expect(s.factions.traders).toBeGreaterThan(45);
  });

  it('declining a demand has consequences', () => {
    let s = fresh();
    s = { ...s, demands: [{ id: 'dy', defId: 'makoko_school', status: 'offered', offeredTick: 0, acceptBy: 12, deadline: 0, rewardIndex: 0 }] };
    const before = s.districts.ebute.trust.low;
    s = actDeclineDemand(s, 'dy').state;
    expect(s.demands[0].status).toBe('declined');
    expect(s.districts.ebute.trust.low).toBeLessThan(before);
    expect(s.factions.waterside).toBeLessThan(35);
  });
});

describe('Lagosians', () => {
  it('residents live through weeks shaped by their district', () => {
    const s = advance(fresh(), 30, 2);
    expect(s.citizens.length).toBe(10);
    const logged = s.citizens.reduce((n, c) => n + c.log.length, 0);
    expect(logged).toBeGreaterThan(10);
    const tunde = s.citizens.find((c) => c.id === 'c1')!;
    expect(tunde.log.some((l) => /agbero|go-slow|checkpoint|NEPA/.test(l.text))).toBe(true);
  });

  it('migrates a schema 2 save by adding residents', () => {
    const s = fresh();
    const old = JSON.parse(serialise(s));
    old.schemaVersion = 2;
    delete old.state.citizens;
    const r = deserialise(JSON.stringify(old));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.citizens.length).toBe(10);
  });
});

describe('roads and private development', () => {
  it('a new road needs empty land and a connection, and becomes road cells when built', () => {
    let s = fresh();
    const v = s.buildings.find((b) => b.kind === 'vacant' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => ['r', 'a'].includes(s.grid[(b.j + c) * 48 + b.i + a])))!;
    const r = actStartProject(s, { defId: 'new_road', cells: [[v.i, v.j]] });
    expect(r.error).toBeUndefined();
    s = advance(r.state, 6, 2);
    expect(s.grid[v.j * 48 + v.i]).toBe('r');
    const home = s.buildings.find((b) => b.kind === 'bungalow')!;
    expect(actStartProject(s, { defId: 'new_road', cells: [[home.i, home.j]] }).error).toBeTruthy();
  });

  it('a new block of flats brings households into the district', () => {
    let s = fresh();
    const v = s.buildings.find((b) => b.kind === 'vacant' && b.district === 'isale' && validatePlacement(s, PROJECT_BY_ID.dev_walkup, b.i, b.j).length === 0);
    if (!v) return;
    const before = s.districts.isale.households.low + s.districts.isale.households.middle;
    s = actStartProject(s, { defId: 'dev_walkup', placement: { i: v.i, j: v.j } }).state;
    s = advance(s, 16, 2);
    expect(s.districts.isale.households.low + s.districts.isale.households.middle).toBeGreaterThan(before + 5);
  });
});

describe('food prices and farmers', () => {
  it('starts inflated and falls when checkpoint extortion falls', () => {
    const base = fresh();
    expect(base.metrics.city.foodPrice).toBeGreaterThan(1.02);
    const cleaner = structuredClone(base);
    for (const d of Object.values(cleaner.districts)) d.harassment *= 0.5;
    expect(computeMetrics(cleaner).city.foodPrice).toBeLessThan(base.metrics.city.foodPrice);
  });

  it('dearer food leaves low income households with less', () => {
    const s = fresh();
    const s2 = structuredClone(s);
    s2.modifiers.push({ id: 'f', target: 'foodPrice', district: 'all', amount: 0.2, weeksLeft: 4, source: 'test' });
    const m2 = computeMetrics(s2);
    expect(m2.districts.ebute.disposable.low).toBeLessThan(s.metrics.districts.ebute.disposable.low);
  });
});
