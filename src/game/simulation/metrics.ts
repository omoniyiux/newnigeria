import { BALANCE } from '../config/balance';
import { BUILDINGS } from '../content/buildings';
import { DISTRICTS } from '../content/districts';
import { isRainySeason } from '../content/events';
import type {
  Building,
  ByGroup,
  CityMetrics,
  DistrictId,
  DistrictMetrics,
  GameState,
  IncomeGroup,
  Metrics,
  Modifier,
  ModifierTarget,
} from '../domain/types';
import { DISTRICT_IDS, INCOME_GROUPS } from '../domain/types';

/** Private, mission and community providers give some access even without public capacity. */
export const PRIVATE_CLINIC_ACCESS = 0.14;
export const PRIVATE_SCHOOL_ACCESS = 0.2;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const byGroup = (f: (g: IncomeGroup) => number): ByGroup => ({ low: f('low'), middle: f('middle'), high: f('high') });
const sumGroup = (v: ByGroup) => v.low + v.middle + v.high;

export function modifierSum(mods: Modifier[], target: ModifierTarget, district: DistrictId, group?: IncomeGroup): number {
  let s = 0;
  for (const m of mods) {
    if (m.target !== target) continue;
    if (m.district !== 'all' && m.district !== district) continue;
    if (group && m.group && m.group !== group) continue;
    if (!group && m.group) continue;
    s += m.amount;
  }
  return s;
}

/** How much of a building's nominal capacity it delivers given its state. */
export function conditionFactor(b: Building): number {
  if (b.status === 'construction') return 0;
  const base = 0.55 + 0.45 * b.condition;
  if (b.status === 'upgrading') return base * 0.7;
  if (b.status === 'damaged') return base * 0.45;
  return base;
}

/** Staff and supplies scale with the service budget, with diminishing returns above 100%. */
export function staffingFactor(serviceBudget: number): number {
  return clamp(Math.pow(serviceBudget, BALANCE.staffingExponent), 0.3, 1.15);
}

export function leakageRate(reformProgress: number): number {
  return BALANCE.leakageBase - (BALANCE.leakageBase - BALANCE.leakageReformed) * clamp(reformProgress, 0, 1);
}

/** BPR-style travel time index from a volume/capacity ratio. */
export function travelTimeIndex(vc: number): number {
  return 1 + BALANCE.bprAlpha * Math.pow(Math.max(0, vc), BALANCE.bprBeta);
}

/** Power reliability (share of hours with grid power) for a district. */
export function powerReliability(supply: number, demand: number, networkCondition: number, modifier = 0): number {
  const ratio = demand > 0 ? supply / demand : 1;
  const supplyTerm = Math.pow(clamp(ratio, 0, 1), BALANCE.reliabilitySupplyExponent);
  const networkTerm = 1 - BALANCE.networkWeight + BALANCE.networkWeight * clamp(networkCondition, 0, 1);
  return clamp(supplyTerm * networkTerm + modifier, 0.03, 0.97);
}

export interface DistrictAggregate {
  units: ByGroup;
  affordableUnits: ByGroup;
  jobs: number;
  gridCapacity: number;
  offGridCapacity: number;
  clinicCapacity: number;
  schoolCapacity: number;
  transitCapacity: number;
  constructionSites: number;
}

export function aggregateBuildings(buildings: Building[]): Record<DistrictId, DistrictAggregate> {
  const out = {} as Record<DistrictId, DistrictAggregate>;
  for (const id of DISTRICT_IDS) {
    out[id] = {
      units: { low: 0, middle: 0, high: 0 },
      affordableUnits: { low: 0, middle: 0, high: 0 },
      jobs: 0,
      gridCapacity: 0,
      offGridCapacity: 0,
      clinicCapacity: 0,
      schoolCapacity: 0,
      transitCapacity: 0,
      constructionSites: 0,
    };
  }
  for (const b of buildings) {
    const a = out[b.district];
    const def = BUILDINGS[b.kind];
    if (b.status === 'construction') {
      a.constructionSites++;
      continue;
    }
    if (b.status === 'upgrading') a.constructionSites++;
    const cf = conditionFactor(b);
    for (const g of INCOME_GROUPS) {
      const u = def.housing * def.groupMix[g];
      a.units[g] += u;
      if (b.kind === 'affordableHousing') a.affordableUnits[g] += u;
    }
    const jobMult = b.kind === 'market' ? b.capacity : 1;
    a.jobs += def.jobs * jobMult * (0.75 + 0.25 * cf);
    switch (def.service) {
      case 'power':
        if (b.kind === 'solarGrid') a.offGridCapacity += b.capacity * cf;
        else a.gridCapacity += b.capacity * cf;
        break;
      case 'clinic':
        a.clinicCapacity += b.capacity * cf;
        break;
      case 'school':
        a.schoolCapacity += b.capacity * cf;
        break;
      case 'transit':
        a.transitCapacity += b.capacity * cf;
        break;
      default:
        break;
    }
  }
  return out;
}

/**
 * Food price index (1.0 = normal). Produce reaches Lagos markets from farms on the outskirts by road;
 * checkpoint "roger" on produce trucks, broken roads and fuel scarcity all add to what households pay.
 */
export function foodPriceIndex(state: GameState): number {
  let har = 0, road = 0;
  for (const id of DISTRICT_IDS) {
    har += state.districts[id].harassment + modifierSum(state.modifiers, 'harassment', id);
    road += state.districts[id].roadCondition;
  }
  har /= DISTRICT_IDS.length;
  road /= DISTRICT_IDS.length;
  const fuel = modifierSum(state.modifiers, 'fuelPrice', 'oja');
  return clamp(1 + 0.32 * (har - 0.3) + 0.22 * (0.49 - road) + 0.18 * fuel + modifierSum(state.modifiers, 'foodPrice', 'oja'), 0.75, 1.6);
}

export function computeMetrics(state: GameState): Metrics {
  const B = BALANCE;
  const agg = aggregateBuildings(state.buildings);
  const mods = state.modifiers;
  const pol = state.policies;
  const staffing = staffingFactor(pol.serviceBudget);
  const grid = clamp(state.finance.gridAvailability, 0.2, 1);
  const rainy = isRainySeason(state.tick);

  // City-wide labour market uses the previous tick's employment to avoid circularity.
  let totalJobs = 0;
  let totalLabour = 0;
  for (const id of DISTRICT_IDS) {
    totalJobs += agg[id].jobs * (0.6 + 0.4 * state.districts[id].businessHealth);
    totalLabour += sumGroup(state.districts[id].households) * B.workersPerHousehold;
  }
  const jobRatio = totalLabour > 0 ? totalJobs / totalLabour : 1;

  const food = foodPriceIndex(state);
  const districts = {} as Record<DistrictId, DistrictMetrics>;
  for (const id of DISTRICT_IDS) {
    const d = state.districts[id];
    const a = agg[id];
    const def = DISTRICTS[id];
    const prev = state.metrics?.districts?.[id];
    const hh = d.households;
    const totalHH = sumGroup(hh);
    const population = totalHH * B.householdSize;
    const units = sumGroup(a.units);
    const crowding = units > 0 ? totalHH / units : 1.5;

    // Power
    const powerDemand = INCOME_GROUPS.reduce((s, g) => s + hh[g] * B.powerDemandPerHousehold[g], 0) + a.jobs * B.powerDemandPerJob;
    const powerSupply = a.gridCapacity * grid + a.offGridCapacity;
    const rel = powerReliability(powerSupply, powerDemand, d.networkCondition, modifierSum(mods, 'power', id));

    // Mobility
    const prevEmp = prev?.employment ?? { low: 0.8, middle: 0.85, high: 0.9 };
    const trips = INCOME_GROUPS.reduce((s, g) => s + hh[g] * B.workersPerHousehold * prevEmp[g], 0) * B.tripsPerWorker;
    const transitCapacity = Math.max(0, a.transitCapacity + modifierSum(mods, 'transit', id));
    const shareCap = B.transitBaseShareCap + pol.fareSubsidy * B.fareSubsidyElasticity;
    const transitShare = trips > 0 ? clamp(transitCapacity / trips, 0, shareCap) : 0;
    const roadDemand = (trips * (1 - transitShare)) / B.vehicleOccupancy * (1 + d.latentDemand);
    const disruption = a.constructionSites > 0 ? B.constructionRoadPenalty * Math.min(1, a.constructionSites / 3) : 0;
    const roadCapacity = d.roadCapacity * (0.55 + 0.45 * d.roadCondition) * (1 + 0.12 * d.junctionLevel) * (1 - disruption);
    const vc = roadCapacity > 0 ? roadDemand / roadCapacity : 2;
    const tti = travelTimeIndex(vc) + modifierSum(mods, 'mobility', id);
    const coverage = trips > 0 ? clamp(transitCapacity / (trips * 0.55), 0, 1) : 1;
    const groupTransit: ByGroup = {
      low: clamp(transitShare * 1.45, 0, 0.95),
      middle: clamp(transitShare, 0, 0.9),
      high: clamp(transitShare * 0.25, 0, 0.4),
    };
    const busTime = 0.85 + 0.45 * (tti - 1);
    const commuteMin = byGroup((g) => {
      const ts = groupTransit[g];
      const wait = g === 'high' ? 0 : 14 * (1 - coverage);
      const distance = g === 'low' ? 1.1 : g === 'middle' ? 1 : 0.9;
      const lastMile = pol.okadaBan && g === 'low' && (id === 'ebute' || id === 'oja' || id === 'isale' || id === 'ironworks') ? 6 : 0;
      return def.baseCommuteMin * distance * (ts * busTime + (1 - ts) * tti) + wait + lastMile;
    });

    // Employment and incomes
    const access = clamp(1.12 - 0.2 * (tti - 1), 0.72, 1.12);
    const youthBoost = d.youthProgramme ? 0.035 : 0;
    const okadaJobs = pol.okadaBan && (id === 'ebute' || id === 'oja' || id === 'isale' || id === 'ironworks') ? 0.025 : 0;
    const employment = byGroup((g) =>
      clamp(jobRatio * B.groupEmploymentFactor[g] * access * (0.86 + 0.14 * d.skills) + (g === 'low' ? youthBoost - okadaJobs : 0), 0.35, 0.97),
    );
    const income = byGroup((g) => (B.baseIncome[g] * (employment[g] / 0.76) * (0.72 + 0.28 * d.businessHealth)) / 0.86);

    // Housing costs
    const crowdFactor = Math.pow(clamp(crowding, 0.7, 1.7), 1.25);
    const rentMod = 1 + modifierSum(mods, 'rent', id);
    const rent = byGroup((g) => {
      const affShare = a.units[g] > 0 ? a.affordableUnits[g] / a.units[g] : 0;
      const serviceLift = 1 + 0.12 * (rel - 0.5);
      const advance = pol.tenancyLaw && g !== 'high' ? 0.93 : 1; // no borrowing for two years upfront
      return B.baseRent[g] * d.rentIndex * crowdFactor * rentMod * serviceLift * (1 - affShare * 0.45) * advance;
    });

    // Everyday extortion: tout levies and checkpoint bribes, passed on through fares and prices.
    const ext = clamp(d.extortion + modifierSum(mods, 'extortion', id), 0, 1);
    const har = clamp(d.harassment + modifierSum(mods, 'harassment', id), 0, 1);
    const okadaHit = pol.okadaBan && (id === 'ebute' || id === 'oja' || id === 'isale' || id === 'ironworks');

    // Essential costs. Without prepaid meters, estimated billing charges for power never delivered.
    const fuel = modifierSum(mods, 'fuelPrice', id);
    const billed = d.meters ? rel : rel + (1 - rel) * 0.45;
    const energyCost = byGroup((g) => B.gridTariff[g] * billed + B.generatorCost[g] * (1 - rel) * B.generatorUse[g] * (1 + fuel));
    const transportCost = byGroup((g) => {
      const ts = groupTransit[g];
      const fare = B.baseFare[g] * Math.pow(commuteMin[g] / def.baseCommuteMin, 0.8) * (ts + (1 - ts) * 0.7);
      const levy = g === 'high' ? 1 + har * 0.05 : 1 + ext * 0.32 + har * 0.12;
      const okada = okadaHit && g === 'low' ? 1.1 : 1;
      return (fare * (1 - pol.fareSubsidy * ts) * okada + B.carCost[g] * (1 - ts) * Math.sqrt(tti) * (1 + fuel * 0.5)) * levy;
    });
    const levy = pol.taxRate * B.taxableIncomeShare;
    // Food is most of a low income household's essentials; it tracks the food price index.
    const foodShare: ByGroup = { low: 0.7, middle: 0.55, high: 0.35 };
    const essentials = byGroup((g) => B.essentials[g] * (1 + foodShare[g] * (food - 1)));
    const disposable = byGroup((g) => income[g] * (1 - levy) - rent[g] - energyCost[g] - transportCost[g] - essentials[g]);
    const rentBurden = byGroup((g) => (income[g] > 0 ? rent[g] / income[g] : 1));

    // Services: own district capacity plus a share of neighbours' capacity.
    const neighbours = def.neighbours;
    const clinicCapacity =
      (a.clinicCapacity + B.neighbourSpill * neighbours.reduce((s, n) => s + agg[n].clinicCapacity, 0) / Math.max(1, neighbours.length)) * staffing;
    const clinicDemand = population * B.clinicVisitsPerPerson;
    const highShare = totalHH > 0 ? hh.high / totalHH : 0;
    const clinicAccess = clamp(PRIVATE_CLINIC_ACCESS + 0.45 * highShare + (clinicDemand > 0 ? clinicCapacity / clinicDemand : 1) + modifierSum(mods, 'clinic', id), 0, 1);
    const schoolCapacity =
      (a.schoolCapacity + B.neighbourSpill * neighbours.reduce((s, n) => s + agg[n].schoolCapacity, 0) / Math.max(1, neighbours.length)) * staffing;
    const schoolDemand = population * B.schoolChildrenShare;
    const schoolAccess = clamp(PRIVATE_SCHOOL_ACCESS + 0.5 * highShare + (schoolDemand > 0 ? schoolCapacity / schoolDemand : 1) + modifierSum(mods, 'school', id), 0, 1);

    const floodRisk = clamp((rainy ? 1 : 0.3) * d.floodExposure * (1 - d.drainageCondition) * 1.3, 0, 1);
    const businessRevenue = a.jobs * B.revenuePerJob * d.businessHealth;

    // Trust targets per group
    const W = B.trustWeights;
    const services = (clinicAccess + schoolAccess) / 2;
    const safety = clamp(0.75 + (d.streetLighting ? 0.2 : 0) - d.floodLevel * 0.5 - floodRisk * 0.25 - har * 0.45 - ext * 0.2, 0, 1);
    const taxPenalty = Math.max(0, pol.taxRate - 0.04) * 3;
    const trustTarget = byGroup((g) => {
      const mobilityScore = clamp(1 - (commuteMin[g] - 25) / 75, 0, 1);
      const afford = clamp((disposable[g] / Math.max(1, income[g]) + 0.15) / 0.5, 0, 1);
      const raw =
        W.power * rel +
        W.mobility * mobilityScore +
        W.affordability * afford +
        W.employment * employment[g] +
        W.services * services * (g === 'high' ? 0.7 : 1) +
        W.safety * safety +
        W.integrity * state.finance.integrity;
      const policy = (pol.okadaBan && okadaHit ? (g === 'low' ? -4 : g === 'high' ? 3 : 0) : 0) + (pol.tenancyLaw ? (g === 'high' ? -2 : 2) : 0);
      return clamp(100 * raw - taxPenalty * 100 - 11 + policy + modifierSum(mods, 'trust', id, g), 3, 97);
    });
    const trustAvg = totalHH > 0 ? INCOME_GROUPS.reduce((s, g) => s + d.trust[g] * hh[g], 0) / totalHH : 50;

    districts[id] = {
      population,
      households: { ...hh },
      housingUnits: units,
      crowding,
      powerSupply,
      powerDemand,
      powerReliability: rel,
      roadCapacity,
      roadDemand,
      transitCapacity,
      transitShare,
      trips,
      transitTrips: trips * transitShare,
      travelTimeIndex: tti,
      commuteMin,
      jobs: a.jobs,
      employment,
      income,
      rent,
      energyCost,
      transportCost,
      disposable,
      rentBurden,
      clinicCapacity,
      clinicDemand,
      clinicAccess,
      schoolCapacity,
      schoolDemand,
      schoolAccess,
      floodRisk,
      businessHealth: d.businessHealth,
      businessRevenue,
      trustAvg,
      trustTarget,
      extortion: ext,
      harassment: har,
    };
  }

  return { districts, city: computeCity(state, districts) };
}

function computeCity(state: GameState, districts: Record<DistrictId, DistrictMetrics>): CityMetrics {
  let pop = 0;
  let hhTotal = 0;
  const groupHH: ByGroup = { low: 0, middle: 0, high: 0 };
  const trustG: ByGroup = { low: 0, middle: 0, high: 0 };
  const dispG: ByGroup = { low: 0, middle: 0, high: 0 };
  let power = 0, commute = 0, tti = 0, afford = 0, emp = 0, clinic = 0, school = 0, flood = 0, biz = 0, ext = 0, har = 0;
  for (const id of DISTRICT_IDS) {
    const m = districts[id];
    const hh = m.households;
    const n = sumGroup(hh);
    pop += m.population;
    hhTotal += n;
    power += m.powerReliability * n;
    tti += m.travelTimeIndex * n;
    clinic += m.clinicAccess * n;
    school += m.schoolAccess * n;
    biz += m.businessHealth * n;
    ext += ((m.extortion + m.harassment) / 2) * n;
    har += m.harassment * n;
    flood = Math.max(flood, m.floodRisk);
    for (const g of INCOME_GROUPS) {
      groupHH[g] += hh[g];
      trustG[g] += state.districts[id].trust[g] * hh[g];
      dispG[g] += m.disposable[g] * hh[g];
      commute += m.commuteMin[g] * hh[g];
      emp += m.employment[g] * hh[g];
      afford += clamp(1 - (m.rentBurden[g] - 0.2) / 0.45, 0, 1) * hh[g];
    }
  }
  const safe = (v: number, n: number) => (n > 0 ? v / n : 0);
  const approvalByGroup = { low: safe(trustG.low, groupHH.low), middle: safe(trustG.middle, groupHH.middle), high: safe(trustG.high, groupHH.high) };
  const disposableByGroup = { low: safe(dispG.low, groupHH.low), middle: safe(dispG.middle, groupHH.middle), high: safe(dispG.high, groupHH.high) };
  return {
    population: pop,
    approval: safe(trustG.low + trustG.middle + trustG.high, hhTotal),
    approvalByGroup,
    powerReliability: safe(power, hhTotal),
    commuteMin: safe(commute, hhTotal),
    travelTimeIndex: safe(tti, hhTotal),
    affordability: safe(afford, hhTotal),
    employment: safe(emp, hhTotal),
    clinicAccess: safe(clinic, hhTotal),
    schoolAccess: safe(school, hhTotal),
    disposableByGroup,
    purchasingPower: safe(dispG.low + dispG.middle + dispG.high, hhTotal),
    inequalityRatio: disposableByGroup.high / Math.max(1_000, disposableByGroup.low),
    floodRisk: flood,
    businessHealth: safe(biz, hhTotal),
    extortion: safe(ext, hhTotal),
    harassment: safe(har, hhTotal),
    foodPrice: foodPriceIndex(state),
  };
}
