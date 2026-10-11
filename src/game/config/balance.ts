import type { ByGroup } from '../domain/types';

/**
 * Every tunable constant lives here. Values are game-balance abstractions,
 * not official statistics. Money is Naira per in-game week unless noted.
 */
export const BALANCE = {
  weeksPerYear: 52,
  scenarioWeeks: 208, // one four-year administrative term

  // Households
  householdSize: 4.4,
  workersPerHousehold: 1.6,
  baseIncome: { low: 40_000, middle: 116_000, high: 430_000 } as ByGroup,
  baseRent: { low: 6_800, middle: 26_000, high: 105_000 } as ByGroup,
  essentials: { low: 15_500, middle: 34_000, high: 82_000 } as ByGroup,
  gridTariff: { low: 1_900, middle: 5_200, high: 14_000 } as ByGroup,
  generatorCost: { low: 6_500, middle: 18_000, high: 56_000 } as ByGroup,
  generatorUse: { low: 0.55, middle: 0.85, high: 1 } as ByGroup,
  baseFare: { low: 6_200, middle: 9_500, high: 6_000 } as ByGroup,
  carCost: { low: 0, middle: 7_000, high: 30_000 } as ByGroup,
  groupEmploymentFactor: { low: 0.9, middle: 1.0, high: 1.06 } as ByGroup,
  powerDemandPerHousehold: { low: 1, middle: 2.2, high: 5 } as ByGroup,
  powerDemandPerJob: 0.35,
  populationGrowthPerWeek: 0.0007,

  // Power
  gridAvailabilityStart: 0.62,
  gridAvailabilityNoise: 0.05,
  reliabilitySupplyExponent: 0.8,
  networkWeight: 0.7,

  // Infrastructure decay at maintenance budget 1.0 (per week). Lower budgets decay faster.
  decayNetwork: 0.0016,
  decayRoad: 0.0018,
  decayDrainage: 0.0017,
  maintenanceRecovery: 0.0024,

  // Mobility (BPR-style congestion curve)
  bprAlpha: 0.55,
  bprBeta: 4,
  tripsPerWorker: 10,
  vehicleOccupancy: 1.5,
  transitRidersPerStop: 2_600,
  transitBaseShareCap: 0.65,
  fareSubsidyElasticity: 0.35,
  inducedDemandRate: 0.0025,
  inducedDemandCap: 0.25,
  constructionRoadPenalty: 0.12,

  // Services
  clinicVisitsPerPerson: 0.011,
  schoolChildrenShare: 0.21,
  neighbourSpill: 0.25,
  staffingExponent: 0.7,

  // Economy
  revenuePerJob: 120_000,
  taxableIncomeShare: 1,
  businessTaxableShare: 1,
  baseCompliance: 0.42,
  trustCompliance: 0.5,
  taxDrag: 2.2, // how strongly the levy suppresses business health

  // Finance
  startTreasury: 3_400_000_000,
  baseTransfers: 150_000_000,
  adminCost: 38_000_000,
  annualInterest: 0.14,
  creditLimitWeeksOfRevenue: 9,
  debtRepaymentShare: 0.01,
  reserveForRepayment: 800_000_000,
  leakageBase: 0.22,
  leakageReformed: 0.07,
  reformPhaseWeeks: 16,
  reformProcurementSlowdown: 0.5,
  maintenanceBasePerDistrict: { road: 4_200_000, network: 2_600_000, drainage: 2_300_000 },

  // Trust
  trustRate: 0.07,
  trustWeights: {
    power: 0.2,
    mobility: 0.15,
    affordability: 0.2,
    employment: 0.15,
    services: 0.14,
    safety: 0.06,
    integrity: 0.1,
  },

  // Flooding
  rainySeason: [14, 42] as [number, number], // week-of-year range
  floodBaseChance: 0.05,

  // Events
  minWeeksBetweenEvents: 5,
  eventChancePerWeek: 0.32,
} as const;

export type Balance = typeof BALANCE;
