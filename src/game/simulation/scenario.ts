import { BALANCE } from '../config/balance';
import { SCENARIOS } from '../config/scenario';
import { BUILDINGS } from '../content/buildings';
import { DISTRICTS } from '../content/districts';
import { DEFAULT_POLICIES } from '../content/policies';
import type { DistrictId, DistrictState, GameState, Ledger } from '../domain/types';
import { DISTRICT_IDS, INCOME_GROUPS } from '../domain/types';
import { generateWorld } from '../world/worldGen';
import { computeLedger } from './budget';
import { aggregateBuildings, clamp, computeMetrics, conditionFactor, staffingFactor } from './metrics';
import { Rng } from './rng';
import { initialCitizens } from './citizens';
import { historyPoint, updateObjectives } from './tick';

export const SCHEMA_VERSION = 3;
export const GAME_VERSION = '0.3.0';

export const DEFAULT_FACTIONS = { traders: 45, transport: 45, residents: 45, landlords: 55, police: 50, youth: 40, business: 50, waterside: 35, farmers: 40 };

const EMPTY_LEDGER: Ledger = {
  taxRevenue: 0, businessLevy: 0, transfers: 0, fareRevenue: 0, operating: 0, maintenance: 0,
  construction: 0, leakage: 0, debtService: 0, subsidies: 0, eventCosts: 0, net: 0,
};

// Starting public-service coverage targets used to calibrate inherited capacities.
const CLINIC_TARGET: Partial<Record<DistrictId, number>> = { iwaju: 0.78, isale: 0.42, ebute: 0.16 };
const SCHOOL_TARGET: Partial<Record<DistrictId, number>> = { isale: 0.68, ironworks: 0.58 };
const BUS_STOP_CAPACITY = 9_000;
const MOTOR_PARK_CAPACITY = 26_000;

export function createInitialState(scenarioId = 'lagos_transformation', seedOverride?: number): GameState {
  const scenario = SCENARIOS[scenarioId] ?? SCENARIOS.lagos_transformation;
  const seed = seedOverride ?? scenario.seed;
  const world = generateWorld(seed);
  const rng = new Rng(seed ^ 0x5eed);

  const districts = {} as Record<DistrictId, DistrictState>;
  for (const id of DISTRICT_IDS) {
    const def = DISTRICTS[id];
    districts[id] = {
      id,
      name: def.name,
      archetype: def.archetype,
      households: { low: 0, middle: 0, high: 0 },
      networkCondition: def.networkCondition,
      drainageCondition: def.drainageCondition,
      roadCondition: def.roadCondition,
      junctionLevel: 0,
      streetLighting: id === 'estate',
      upgrading: 0,
      rentIndex: def.rentIndex,
      floodLevel: 0,
      floodExposure: def.floodExposure,
      baseCommuteMin: def.baseCommuteMin,
      roadCapacity: 1,
      skills: 0.5,
      businessHealth: 0.5,
      latentDemand: 0,
      trust: { ...def.startTrust },
      floodWeeks: 99,
      extortion: def.extortion,
      harassment: def.harassment,
      meters: id === 'estate',
      youthProgramme: false,
    };
  }

  // Building conditions reflect the district's inherited state.
  for (const b of world.buildings) {
    const def = BUILDINGS[b.kind];
    const d = districts[b.district];
    const base =
      def.category === 'utility' ? d.networkCondition : def.category === 'civic' ? (d.networkCondition + d.roadCondition) / 2 : 0.35 + 0.5 * DISTRICTS[b.district].networkCondition;
    b.condition = clamp(base + rng.range(-0.15, 0.15), 0.12, 0.98);
  }

  // Households from housing units and district occupancy.
  const agg0 = aggregateBuildings(world.buildings);
  for (const id of DISTRICT_IDS) {
    for (const g of INCOME_GROUPS) districts[id].households[g] = Math.round(agg0[id].units[g] * DISTRICTS[id].occupancy);
  }

  const state: GameState = {
    schemaVersion: SCHEMA_VERSION,
    scenarioId: scenario.id,
    seed,
    rngState: seed ^ 0x9e3779b9,
    tick: 0,
    gridSize: 48,
    grid: world.grid,
    buildings: world.buildings,
    districts,
    policies: { ...DEFAULT_POLICIES },
    finance: {
      treasury: BALANCE.startTreasury * scenario.treasuryMultiplier,
      debt: 0,
      creditLimit: 0,
      baseTransfers: BALANCE.baseTransfers,
      allocationFactor: 1,
      gridAvailability: BALANCE.gridAvailabilityStart,
      gridBonus: 0,
      reformProgress: 0,
      integrity: 0.42,
      lastLedger: { ...EMPTY_LEDGER },
      weeksSolvent: 0,
      inCrisis: false,
    },
    projects: [],
    modifiers: [],
    activeEvent: null,
    scheduled: [],
    eventHistory: [],
    lastEventTick: 0,
    log: [],
    metrics: undefined as never,
    baseline: undefined as never,
    history: [],
    objectives: [],
    inspected: [],
    nextId: world.buildings.length + 10,
    standards: {},
    ended: false,
    raining: 0,
    baselineTreasury: BALANCE.startTreasury * scenario.treasuryMultiplier,
    scenarioWeeks: scenario.weeks,
    demands: [],
    factions: { ...DEFAULT_FACTIONS },
    lastDemandTick: 0,
    citizens: initialCitizens(),
  };

  calibrate(state);

  // Two passes so employment-driven trip demand settles before the baseline.
  // Employment, trips and congestion feed back on each other: iterate to a stable starting point.
  state.metrics = computeMetrics(state);
  for (let k = 0; k < 3; k++) {
    calibrateRoads(state);
    for (let n = 0; n < 8; n++) state.metrics = computeMetrics(state);
  }
  for (const id of DISTRICT_IDS) {
    const m = state.metrics.districts[id];
    state.districts[id].businessHealth = clamp(0.32 + 0.36 * m.powerReliability + 0.2 * clamp(1.7 - m.travelTimeIndex, 0, 1) - 0.022, 0.1, 1);
  }
  for (let n = 0; n < 8; n++) state.metrics = computeMetrics(state);

  // Calibrate transfers so the inherited budget is roughly balanced.
  const ledger = computeLedger(state, state.metrics, { construction: 0, leakage: 0, eventCosts: 0 });
  const gap = ledger.net - 4_000_000;
  state.finance.baseTransfers = Math.max(40_000_000, state.finance.baseTransfers - gap);
  state.finance.lastLedger = computeLedger(state, state.metrics, { construction: 0, leakage: 0, eventCosts: 0 });
  state.finance.creditLimit = BALANCE.creditLimitWeeksOfRevenue * (state.finance.lastLedger.taxRevenue + state.finance.lastLedger.businessLevy + state.finance.lastLedger.transfers);

  state.baseline = structuredClone(state.metrics);
  state.history.push(historyPoint(state));
  updateObjectives(state);
  state.log.unshift({
    tick: 0,
    kind: 'info',
    text: 'You have taken office. The district is inherited, not empty: start by inspecting what works and what does not.',
  });
  return state;
}

function calibrate(state: GameState) {
  const agg = aggregateBuildings(state.buildings);
  const staffing = staffingFactor(state.policies.serviceBudget);
  const transformerCaps: number[] = [];
  for (const id of DISTRICT_IDS) {
    const def = DISTRICTS[id];
    const hh = state.districts[id].households;
    const a = agg[id];
    const demand = INCOME_GROUPS.reduce((s, g) => s + hh[g] * BALANCE.powerDemandPerHousehold[g], 0) + a.jobs * BALANCE.powerDemandPerJob;
    const needed = (def.powerSupplyRatio * demand) / BALANCE.gridAvailabilityStart;
    const tfs = state.buildings.filter((b) => b.district === id && b.kind === 'transformer');
    for (const b of tfs) {
      b.capacity = needed / tfs.length / conditionFactor(b);
      transformerCaps.push(b.capacity);
    }
    const population = (hh.low + hh.middle + hh.high) * BALANCE.householdSize;
    const clinics = state.buildings.filter((b) => b.district === id && (b.kind === 'clinic' || b.kind === 'healthPost'));
    const ct = CLINIC_TARGET[id];
    for (const b of clinics) {
      b.capacity = ct ? (population * BALANCE.clinicVisitsPerPerson * ct) / clinics.length / conditionFactor(b) / staffing : 0;
    }
    const schools = state.buildings.filter((b) => b.district === id && b.kind === 'school');
    const st = SCHOOL_TARGET[id];
    for (const b of schools) {
      b.capacity = st ? (population * BALANCE.schoolChildrenShare * st) / schools.length / conditionFactor(b) / staffing : 0;
    }
  }
  for (const b of state.buildings) {
    if (b.kind === 'busStop') b.capacity = BUS_STOP_CAPACITY;
    if (b.kind === 'motorPark') b.capacity = MOTOR_PARK_CAPACITY;
    if (b.kind === 'market') b.capacity = 1;
  }
  transformerCaps.sort((a, b) => a - b);
  const median = transformerCaps[Math.floor(transformerCaps.length / 2)] ?? 500;
  const clinic = state.buildings.find((b) => b.kind === 'clinic');
  const school = state.buildings.find((b) => b.kind === 'school' && b.capacity > 0);
  const avgDemand =
    DISTRICT_IDS.reduce((s, id) => {
      const hh = state.districts[id].households;
      return s + INCOME_GROUPS.reduce((t, g) => t + hh[g] * BALANCE.powerDemandPerHousehold[g], 0);
    }, 0) / DISTRICT_IDS.length;
  state.standards = {
    transformer: median,
    clinic: clinic ? clinic.capacity * 0.85 : 400,
    school: school ? school.capacity : 1500,
    busStop: BUS_STOP_CAPACITY,
    solarGrid: avgDemand * 0.35,
  };
}

function calibrateRoads(state: GameState) {
  for (const id of DISTRICT_IDS) {
    const d = state.districts[id];
    const m = state.metrics.districts[id];
    const conditionTerm = 0.55 + 0.45 * d.roadCondition;
    d.roadCapacity = m.roadDemand / (DISTRICTS[id].roadVC * conditionTerm);
  }
}
