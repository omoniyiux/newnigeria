// Core domain model. Simulation code depends only on these types, never on rendering.

export type DistrictId = 'isale' | 'iwaju' | 'estate' | 'ironworks' | 'oja' | 'ebute';
export const DISTRICT_IDS: DistrictId[] = ['isale', 'iwaju', 'estate', 'ironworks', 'oja', 'ebute'];

export type IncomeGroup = 'low' | 'middle' | 'high';
export const INCOME_GROUPS: IncomeGroup[] = ['low', 'middle', 'high'];
export type ByGroup<T = number> = Record<IncomeGroup, T>;

export type Archetype =
  | 'established'
  | 'mixedUse'
  | 'planned'
  | 'industrial'
  | 'market'
  | 'underserved';

export type Jurisdiction = 'local' | 'state' | 'partnership' | 'federal';

/** Grid cell codes. Stored as a compact string in saves. */
export type CellKind = 'water' | 'land' | 'road' | 'arterial' | 'canal' | 'park';

export type BuildingKind =
  | 'bungalow'
  | 'faceMe'
  | 'duplex'
  | 'walkup'
  | 'mixedUse'
  | 'estateHouse'
  | 'apartment'
  | 'tower'
  | 'stilt'
  | 'shopRow'
  | 'kiosk'
  | 'office'
  | 'bank'
  | 'petrol'
  | 'market'
  | 'warehouse'
  | 'factory'
  | 'port'
  | 'school'
  | 'clinic'
  | 'healthPost'
  | 'church'
  | 'mosque'
  | 'secretariat'
  | 'police'
  | 'transformer'
  | 'substation'
  | 'solarGrid'
  | 'busStop'
  | 'motorPark'
  | 'waterTower'
  | 'affordableHousing'
  | 'restaurant'
  | 'bar'
  | 'hotel'
  | 'mall'
  | 'vacant';

export type BuildingCategory =
  | 'residential'
  | 'commercial'
  | 'market'
  | 'industrial'
  | 'civic'
  | 'community'
  | 'utility'
  | 'transport'
  | 'vacant';

export type ServiceType = 'clinic' | 'school' | 'power' | 'transit' | 'market' | 'none';

export type BuildingStatus = 'active' | 'construction' | 'upgrading' | 'damaged';

export interface Building {
  id: string;
  kind: BuildingKind;
  variant: number;
  district: DistrictId;
  /** Grid origin cell (top-left) and footprint in cells. */
  i: number;
  j: number;
  w: number;
  d: number;
  /** Facing direction: 0 = +z (south), 1 = +x (east), 2 = -z (north), 3 = -x (west). */
  facing: 0 | 1 | 2 | 3;
  name: string;
  condition: number; // 0..1
  level: number; // upgrade level, 1 = as inherited
  /** Service capacity (patients, seats, power units, riders) before staffing/condition. */
  capacity: number;
  colorSeed: number;
  status: BuildingStatus;
  projectId?: string;
}

export type ModifierTarget =
  | 'power'
  | 'mobility'
  | 'drainage'
  | 'business'
  | 'transit'
  | 'trust'
  | 'fuelPrice'
  | 'clinic'
  | 'school'
  | 'rent'
  | 'weeklyCost'
  | 'extortion'
  | 'harassment'
  | 'foodPrice'
  | 'gridAvailability';

/** A temporary effect, typically produced by an event or construction disruption. */
export interface Modifier {
  id: string;
  target: ModifierTarget;
  district: DistrictId | 'all';
  group?: IncomeGroup;
  amount: number;
  weeksLeft: number;
  source: string;
}

export interface DistrictState {
  id: DistrictId;
  name: string;
  archetype: Archetype;
  households: ByGroup;
  networkCondition: number;
  drainageCondition: number;
  roadCondition: number;
  junctionLevel: number;
  streetLighting: boolean;
  /** 0..1 progress of in-situ neighbourhood upgrading. */
  upgrading: number;
  rentIndex: number;
  floodLevel: number;
  floodExposure: number;
  baseCommuteMin: number;
  /** Base road capacity in vehicle trips/week, calibrated at world generation. */
  roadCapacity: number;
  /** Long-run skill stock, drifts toward school access. */
  skills: number;
  businessHealth: number;
  latentDemand: number;
  trust: ByGroup;
  /** Weeks since the last flood, used for recovery visuals. */
  floodWeeks: number;
  /** Informal levies by touts (agberos) at parks, stops and markets, 0..1. */
  extortion: number;
  /** Checkpoint bribery and harassment by police, 0..1. */
  harassment: number;
  /** Prepaid meters installed: ends estimated billing. */
  meters: boolean;
  /** Youth skills programme completed. */
  youthProgramme: boolean;
}

export type FactionId = 'traders' | 'transport' | 'residents' | 'landlords' | 'police' | 'youth' | 'business' | 'waterside' | 'farmers';

export type DemandStatus = 'offered' | 'active' | 'done' | 'failed' | 'declined' | 'expired';

export interface DemandInstance {
  id: string;
  defId: string;
  status: DemandStatus;
  offeredTick: number;
  /** Last tick to accept an offered demand. */
  acceptBy: number;
  /** Deadline once accepted. */
  deadline: number;
  rewardIndex: number;
  resolvedTick?: number;
}

export type ProjectStage = 'procurement' | 'construction' | 'operational' | 'cancelled';
export type AuditStatus = 'none' | 'published' | 'investigating' | 'suppressed';

export interface Project {
  id: string;
  defId: string;
  name: string;
  district: DistrictId;
  targetBuildingId?: string;
  /** Building created by a placement project. */
  createdBuildingId?: string;
  stage: ProjectStage;
  startedTick: number;
  procurementWeeks: number;
  constructionWeeks: number;
  weeksInStage: number;
  /** Total approved budget borne by the local government (after cost-share). */
  budget: number;
  spent: number;
  leaked: number;
  /** Planned variance drawn at approval; actual spending tracks it. */
  costVariance: number;
  benefitFactor: number;
  audit: AuditStatus;
  completedTick?: number;
  jurisdiction: Jurisdiction;
  costShare: number;
  delayWeeks: number;
  /** Cells for road projects. */
  cells?: [number, number][];
}

export interface Policies {
  /** Local levy rate applied to incomes and business revenue, 0..0.12. */
  taxRate: number;
  /** Public service operating budget level, 0.5..1.5 of baseline. */
  serviceBudget: number;
  /** Infrastructure maintenance budget level, 0.4..1.6 of baseline. */
  maintenanceBudget: number;
  /** Procurement reform switched on. Phases in over time. */
  procurementReform: boolean;
  /** Share of bus fares subsidised, 0..0.5. */
  fareSubsidy: number;
  /** Body cameras, complaints desk and checkpoint audits with the police command. */
  policeAccountability: boolean;
  /** Cashless, receipted park and loading levies; union register of collectors. */
  parkReform: boolean;
  /** Enforce the tenancy law cap on rent paid in advance. */
  tenancyLaw: boolean;
  /** Ban commercial motorcycles (okada) on main roads. */
  okadaBan: boolean;
}

export interface Ledger {
  taxRevenue: number;
  businessLevy: number;
  transfers: number;
  fareRevenue: number;
  operating: number;
  maintenance: number;
  construction: number;
  leakage: number;
  debtService: number;
  subsidies: number;
  eventCosts: number;
  net: number;
}

export interface Finance {
  treasury: number;
  debt: number;
  creditLimit: number;
  /** Weekly allocation from state/federal transfers. */
  baseTransfers: number;
  allocationFactor: number;
  gridAvailability: number;
  /** Permanent grid allocation gains from federal approvals. */
  gridBonus: number;
  /** 0..1 how far procurement reform has phased in. */
  reformProgress: number;
  /** Public perception of integrity, 0..1. */
  integrity: number;
  lastLedger: Ledger;
  weeksSolvent: number;
  inCrisis: boolean;
}

export interface EventOptionEffect {
  type:
    | 'treasury'
    | 'modifier'
    | 'trust'
    | 'condition'
    | 'startProject'
    | 'schedule'
    | 'integrity'
    | 'flood'
    | 'households'
    | 'rentIndex'
    | 'auditProject'
    | 'log'
    | 'delayProject'
    | 'faction';
  amount?: number;
  faction?: import('./types').FactionId;
  target?: ModifierTarget | 'networkCondition' | 'drainageCondition' | 'roadCondition';
  district?: DistrictId | 'all' | 'event';
  group?: IncomeGroup;
  weeks?: number;
  defId?: string;
  eventId?: string;
  chance?: number;
  text?: string;
  discount?: number;
}

export interface EventOption {
  id: string;
  label: string;
  description: string;
  cost: number;
  effects: EventOptionEffect[];
}

export interface ActiveEvent {
  instanceId: string;
  defId: string;
  district: DistrictId;
  tick: number;
  projectId?: string;
}

export interface ScheduledEvent {
  eventId: string;
  tick: number;
  district: DistrictId;
  chance: number;
}

export type LogKind = 'info' | 'good' | 'bad' | 'event' | 'project' | 'policy';
export interface LogEntry {
  tick: number;
  kind: LogKind;
  text: string;
  district?: DistrictId;
}

export interface DistrictMetrics {
  population: number;
  households: ByGroup;
  housingUnits: number;
  crowding: number;
  powerSupply: number;
  powerDemand: number;
  powerReliability: number;
  roadCapacity: number;
  roadDemand: number;
  transitCapacity: number;
  transitShare: number;
  trips: number;
  transitTrips: number;
  travelTimeIndex: number;
  commuteMin: ByGroup;
  jobs: number;
  employment: ByGroup;
  income: ByGroup;
  rent: ByGroup;
  energyCost: ByGroup;
  transportCost: ByGroup;
  disposable: ByGroup;
  rentBurden: ByGroup;
  clinicCapacity: number;
  clinicDemand: number;
  clinicAccess: number;
  schoolCapacity: number;
  schoolDemand: number;
  schoolAccess: number;
  floodRisk: number;
  businessHealth: number;
  businessRevenue: number;
  trustAvg: number;
  trustTarget: ByGroup;
  extortion: number;
  harassment: number;
}

export interface CityMetrics {
  population: number;
  approval: number;
  approvalByGroup: ByGroup;
  powerReliability: number;
  commuteMin: number;
  travelTimeIndex: number;
  affordability: number;
  employment: number;
  clinicAccess: number;
  schoolAccess: number;
  disposableByGroup: ByGroup;
  purchasingPower: number;
  inequalityRatio: number;
  floodRisk: number;
  businessHealth: number;
  extortion: number;
  harassment: number;
  foodPrice: number;
}

export interface Metrics {
  districts: Record<DistrictId, DistrictMetrics>;
  city: CityMetrics;
}

export interface HistoryPoint {
  tick: number;
  treasury: number;
  net: number;
  approval: number;
  power: number;
  commute: number;
  affordability: number;
  employment: number;
  clinic: number;
  school: number;
  debt: number;
}

export interface ObjectiveState {
  id: string;
  done: boolean;
  doneTick?: number;
  progress: number;
}

export interface GameState {
  schemaVersion: number;
  scenarioId: string;
  seed: number;
  rngState: number;
  tick: number;
  gridSize: number;
  /** Row-major cell kinds encoded one char per cell (see CELL_CODES). */
  grid: string;
  buildings: Building[];
  districts: Record<DistrictId, DistrictState>;
  policies: Policies;
  finance: Finance;
  projects: Project[];
  modifiers: Modifier[];
  activeEvent: ActiveEvent | null;
  scheduled: ScheduledEvent[];
  eventHistory: { tick: number; defId: string; optionId: string; district: DistrictId }[];
  lastEventTick: number;
  log: LogEntry[];
  metrics: Metrics;
  baseline: Metrics;
  history: HistoryPoint[];
  objectives: ObjectiveState[];
  inspected: string[];
  nextId: number;
  /** Calibrated capacity for newly placed service buildings, by kind. */
  standards: Record<string, number>;
  ended: boolean;
  raining: number;
  baselineTreasury: number;
  scenarioWeeks: number;
  demands: DemandInstance[];
  factions: Record<FactionId, number>;
  lastDemandTick: number;
  /** Representative residents (see simulation/citizens.ts). */
  citizens: import('../simulation/citizens').Citizen[];
}
