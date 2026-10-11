import { BALANCE } from '../config/balance';
import { BUILDINGS } from '../content/buildings';
import { PROJECT_BY_ID } from '../content/projects';
import type { GameState, Ledger, Metrics } from '../domain/types';
import { DISTRICT_IDS } from '../domain/types';
import { clamp } from './metrics';

const FARE_PER_TRIP_SUBSIDY = 300;

export interface SpendInput {
  construction: number;
  leakage: number;
  eventCosts: number;
}

/** Share of levies actually collected. Trust raises voluntary compliance. */
export function compliance(approval: number): number {
  return clamp(BALANCE.baseCompliance + BALANCE.trustCompliance * (approval / 100), 0.2, 0.95);
}

export function taxRevenue(state: GameState, metrics: Metrics): { households: number; business: number } {
  const c = compliance(metrics.city.approval);
  let incomes = 0;
  let revenue = 0;
  for (const id of DISTRICT_IDS) {
    const m = metrics.districts[id];
    incomes += m.income.low * m.households.low + m.income.middle * m.households.middle + m.income.high * m.households.high;
    revenue += m.businessRevenue;
  }
  return {
    households: state.policies.taxRate * incomes * BALANCE.taxableIncomeShare * c,
    business: state.policies.taxRate * revenue * BALANCE.businessTaxableShare * c,
  };
}

/** Recurring operating cost of services, assets and operational projects. */
export function operatingCost(state: GameState): number {
  const serviceScale = state.policies.serviceBudget;
  let cost = BALANCE.adminCost;
  for (const b of state.buildings) {
    if (b.projectId && b.status !== 'active' && b.status !== 'upgrading') continue;
    const def = BUILDINGS[b.kind];
    // Buildings created by projects are costed through the project instead.
    if (def.opCost > 0 && !isProjectBuilt(state, b.id)) cost += def.opCost * serviceScale;
  }
  for (const p of state.projects) {
    if (p.stage !== 'operational') continue;
    const def = PROJECT_BY_ID[p.defId];
    if (!def) continue;
    const isService = def.category === 'services' || def.category === 'mobility';
    cost += def.opCost * (isService ? serviceScale : 1);
  }
  for (const m of state.modifiers) if (m.target === 'weeklyCost') cost += m.amount;
  const p = state.policies;
  if (p.policeAccountability) cost += 9_000_000;
  if (p.parkReform) cost += 3_000_000;
  if (p.tenancyLaw) cost += 2_000_000;
  return cost;
}

function isProjectBuilt(state: GameState, buildingId: string): boolean {
  return state.projects.some((p) => p.createdBuildingId === buildingId);
}

export function maintenanceCost(state: GameState): number {
  const base = BALANCE.maintenanceBasePerDistrict;
  return DISTRICT_IDS.length * (base.road + base.network + base.drainage) * state.policies.maintenanceBudget;
}

export function transitTrips(metrics: Metrics): number {
  return DISTRICT_IDS.reduce((s, id) => s + metrics.districts[id].transitTrips, 0);
}

export function computeLedger(state: GameState, metrics: Metrics, spend: SpendInput): Ledger {
  const tax = taxRevenue(state, metrics);
  const transfers = state.finance.baseTransfers * state.finance.allocationFactor;
  const operating = operatingCost(state);
  const maintenance = maintenanceCost(state);
  const weeklyRate = BALANCE.annualInterest / BALANCE.weeksPerYear;
  const debt = state.finance.debt;
  const interest = debt * weeklyRate;
  const repayment = debt > 0 && state.finance.treasury > BALANCE.reserveForRepayment ? Math.min(debt, debt * BALANCE.debtRepaymentShare + 2_000_000) : 0;
  const riders = transitTrips(metrics);
  const subsidies = riders * FARE_PER_TRIP_SUBSIDY * state.policies.fareSubsidy;
  // Official, receipted park levies replace cash taken by touts once the reform beds in.
  const fareRevenue = state.policies.parkReform ? 9_000_000 * clamp(1.2 - metrics.city.extortion * 1.4, 0.2, 1) : 0;
  const ledger: Ledger = {
    taxRevenue: tax.households,
    businessLevy: tax.business,
    transfers,
    fareRevenue,
    operating,
    maintenance,
    construction: spend.construction,
    leakage: spend.leakage,
    debtService: interest + repayment,
    subsidies,
    eventCosts: spend.eventCosts,
    net: 0,
  };
  ledger.net =
    ledger.taxRevenue + ledger.businessLevy + ledger.transfers + ledger.fareRevenue -
    ledger.operating - ledger.maintenance - ledger.construction - ledger.leakage - ledger.debtService - ledger.subsidies - ledger.eventCosts;
  return ledger;
}

/** Debt principal repaid within a ledger's debt service line. */
export function principalRepaid(state: GameState, ledger: Ledger): number {
  const interest = state.finance.debt * (BALANCE.annualInterest / BALANCE.weeksPerYear);
  return Math.max(0, ledger.debtService - interest);
}

export function recurringRevenue(l: Ledger): number {
  return l.taxRevenue + l.businessLevy + l.transfers + l.fareRevenue;
}

export function recurringCost(l: Ledger): number {
  return l.operating + l.maintenance + l.subsidies + l.debtService;
}
