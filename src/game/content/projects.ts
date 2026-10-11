import type { BuildingKind, DistrictId, Jurisdiction, ModifierTarget } from '../domain/types';

export type ProjectCategory = 'power' | 'mobility' | 'housing' | 'services' | 'economy' | 'resilience' | 'governance' | 'private';
export type ProjectMode = 'upgrade' | 'place' | 'program';

export type CompletionEffect =
  | { kind: 'capacityMultiplier'; factor: number }
  | { kind: 'conditionReset' }
  | { kind: 'district'; field: 'networkCondition' | 'drainageCondition' | 'roadCondition' | 'businessHealth' | 'rentIndex'; add: number; max?: number }
  | { kind: 'createBuilding' }
  | { kind: 'junction' }
  | { kind: 'lighting' }
  | { kind: 'gridAllocation'; amount: number; chance: number }
  | { kind: 'upgrading' }
  | { kind: 'trust'; group?: 'low' | 'middle' | 'high'; amount: number }
  | { kind: 'meters' }
  | { kind: 'youth' };

export interface ProjectDef {
  id: string;
  name: string;
  short: string;
  category: ProjectCategory;
  mode: ProjectMode;
  targetKinds?: BuildingKind[];
  placeKind?: BuildingKind;
  footprint?: [number, number];
  requiresArterial?: boolean;
  allowedDistricts?: DistrictId[];
  cost: number;
  procurementWeeks: number;
  constructionWeeks: number;
  /** Added weekly operating cost once operational (Naira, at service budget 1.0). */
  opCost: number;
  jurisdiction: Jurisdiction;
  /** Share of the cost paid by another tier or partner. */
  costShare: number;
  maxLevel?: number;
  benefits: string[];
  risks: string[];
  /** Benefit uncertainty range applied at completion. */
  uncertainty: [number, number];
  disruption?: { target: ModifierTarget; amount: number; label: string };
  completion: CompletionEffect[];
  /** Placed building capacity, if any. */
  placedCapacity?: number;
}

export const PROJECTS: ProjectDef[] = [
  {
    id: 'transformer_upgrade',
    name: 'Transformer upgrade',
    short: 'Replace an overloaded transformer with a higher-capacity unit.',
    category: 'power', mode: 'upgrade', targetKinds: ['transformer'],
    cost: 420_000_000, procurementWeeks: 3, constructionWeeks: 6, opCost: 350_000,
    jurisdiction: 'partnership', costShare: 0.3, maxLevel: 3,
    benefits: ['+60% transformer capacity', 'Better network condition in the district', 'Fewer generator hours for households'],
    risks: ['Grid supply limits still cap reliability', 'Needs ongoing maintenance budget'],
    uncertainty: [0.85, 1.1],
    disruption: { target: 'power', amount: -0.1, label: 'Planned outages during installation' },
    completion: [{ kind: 'capacityMultiplier', factor: 1.6 }, { kind: 'conditionReset' }, { kind: 'district', field: 'networkCondition', add: 0.12, max: 0.95 }],
  },
  {
    id: 'transformer_new',
    name: 'New transformer',
    short: 'Install an additional distribution transformer on a vacant plot.',
    category: 'power', mode: 'place', placeKind: 'transformer', footprint: [1, 1],
    cost: 340_000_000, procurementWeeks: 3, constructionWeeks: 5, opCost: 450_000,
    jurisdiction: 'partnership', costShare: 0.3,
    benefits: ['Adds supply capacity to the district', 'Spreads load across the network'],
    risks: ['Needs a vacant plot', 'Little benefit if the national grid is short of power'],
    uncertainty: [0.9, 1.05],
    completion: [{ kind: 'createBuilding' }],
  },
  {
    id: 'network_rehab',
    name: 'Feeder line rehabilitation',
    short: 'Replace poles, cables and fuses across a district network.',
    category: 'power', mode: 'program',
    cost: 520_000_000, procurementWeeks: 3, constructionWeeks: 8, opCost: 0,
    jurisdiction: 'partnership', costShare: 0.3,
    benefits: ['+30% network condition', 'Fewer faults and trips'],
    risks: ['Outages while crews work', 'Decays again without maintenance'],
    uncertainty: [0.8, 1.1],
    disruption: { target: 'power', amount: -0.15, label: 'Rolling outages during works' },
    completion: [{ kind: 'district', field: 'networkCondition', add: 0.3, max: 0.95 }],
  },
  {
    id: 'solar_minigrid',
    name: 'Solar mini-grid',
    short: 'Solar and battery plant that supplies the district independently of the national grid.',
    category: 'power', mode: 'place', placeKind: 'solarGrid', footprint: [2, 2],
    cost: 1_250_000_000, procurementWeeks: 4, constructionWeeks: 10, opCost: 1_100_000,
    jurisdiction: 'partnership', costShare: 0.2,
    benefits: ['Supply that does not depend on grid availability', 'Lower generator spending'],
    risks: ['High upfront cost', 'Battery replacement in later years'],
    uncertainty: [0.85, 1.05],
    placedCapacity: 520,
    completion: [{ kind: 'createBuilding' }],
  },
  {
    id: 'grid_allocation',
    name: 'Request more grid allocation',
    short: 'Make a technical case to the federal transmission operator for a larger share of bulk power.',
    category: 'power', mode: 'program',
    cost: 60_000_000, procurementWeeks: 6, constructionWeeks: 8, opCost: 0,
    jurisdiction: 'federal', costShare: 0,
    benefits: ['If approved, more grid power for every district'],
    risks: ['Approval is not guaranteed (about 65%)', 'Takes months to decide'],
    uncertainty: [1, 1],
    completion: [{ kind: 'gridAllocation', amount: 0.07, chance: 0.65 }],
  },
  {
    id: 'bus_stop',
    name: 'Bus service and stop',
    short: 'A new sheltered stop with a funded bus route along the corridor.',
    category: 'mobility', mode: 'place', placeKind: 'busStop', footprint: [1, 1], requiresArterial: true,
    cost: 240_000_000, procurementWeeks: 2, constructionWeeks: 4, opCost: 6_500_000,
    jurisdiction: 'state', costShare: 0.2,
    benefits: ['More transit capacity', 'Shorter commutes for low and middle income households', 'Fewer cars on the road'],
    risks: ['Operating cost every week', 'Must be placed next to a main road'],
    uncertainty: [0.85, 1.1],
    placedCapacity: 2600,
    completion: [{ kind: 'createBuilding' }],
  },
  {
    id: 'road_resurface',
    name: 'Road resurfacing',
    short: 'Patch and resurface the district street network.',
    category: 'mobility', mode: 'program',
    cost: 380_000_000, procurementWeeks: 2, constructionWeeks: 6, opCost: 0,
    jurisdiction: 'local', costShare: 0,
    benefits: ['Road condition +45%', 'Higher road capacity and fewer breakdowns'],
    risks: ['Lane closures slow traffic during works', 'Better roads attract more cars over time'],
    uncertainty: [0.85, 1.05],
    disruption: { target: 'mobility', amount: 0.18, label: 'Lane closures' },
    completion: [{ kind: 'district', field: 'roadCondition', add: 0.45, max: 0.95 }],
  },
  {
    id: 'junction_improvement',
    name: 'Junction improvement',
    short: 'Signals, turning lanes and pedestrian crossings at the busiest junctions.',
    category: 'mobility', mode: 'program',
    cost: 260_000_000, procurementWeeks: 2, constructionWeeks: 5, opCost: 300_000,
    jurisdiction: 'local', costShare: 0, maxLevel: 2,
    benefits: ['+12% road capacity per level', 'Safer crossings'],
    risks: ['Short-term congestion during works', 'Induced demand erodes gains'],
    uncertainty: [0.8, 1.1],
    disruption: { target: 'mobility', amount: 0.12, label: 'Junction works' },
    completion: [{ kind: 'junction' }],
  },
  {
    id: 'clinic_upgrade',
    name: 'Clinic upgrade',
    short: 'Extend the clinic, add a maternity wing and hire staff.',
    category: 'services', mode: 'upgrade', targetKinds: ['clinic', 'healthPost'],
    cost: 640_000_000, procurementWeeks: 4, constructionWeeks: 10, opCost: 4_500_000,
    jurisdiction: 'state', costShare: 0.25, maxLevel: 3,
    benefits: ['+70% patient capacity', 'Shorter waits and fewer missed workdays'],
    risks: ['Needs staff: low service budget limits the benefit', 'Recurring cost'],
    uncertainty: [0.85, 1.1],
    completion: [{ kind: 'capacityMultiplier', factor: 1.7 }, { kind: 'conditionReset' }],
  },
  {
    id: 'new_clinic',
    name: 'Primary health centre',
    short: 'Build and staff a new primary health centre on a vacant plot.',
    category: 'services', mode: 'place', placeKind: 'clinic', footprint: [2, 2],
    cost: 1_100_000_000, procurementWeeks: 5, constructionWeeks: 16, opCost: 9_500_000,
    jurisdiction: 'state', costShare: 0.25,
    benefits: ['New health capacity close to residents'],
    risks: ['Large recurring staff cost', 'Needs a 2x2 vacant site'],
    uncertainty: [0.85, 1.05],
    placedCapacity: 900,
    completion: [{ kind: 'createBuilding' }],
  },
  {
    id: 'school_upgrade',
    name: 'School upgrade',
    short: 'Add classrooms, toilets, a library and teachers.',
    category: 'services', mode: 'upgrade', targetKinds: ['school'],
    cost: 560_000_000, procurementWeeks: 4, constructionWeeks: 12, opCost: 3_500_000,
    jurisdiction: 'state', costShare: 0.25, maxLevel: 3,
    benefits: ['+50% school places', 'Skills improve over the long term'],
    risks: ['Benefits take years to reach the labour market', 'Needs teachers (service budget)'],
    uncertainty: [0.85, 1.1],
    completion: [{ kind: 'capacityMultiplier', factor: 1.5 }, { kind: 'conditionReset' }],
  },
  {
    id: 'new_school',
    name: 'New primary school',
    short: 'Build a new public primary school on a vacant 3x2 site.',
    category: 'services', mode: 'place', placeKind: 'school', footprint: [3, 2],
    cost: 1_300_000_000, procurementWeeks: 5, constructionWeeks: 18, opCost: 7_200_000,
    jurisdiction: 'state', costShare: 0.3,
    benefits: ['School places within walking distance', 'Long-run skills gains'],
    risks: ['Large site needed', 'Recurring teacher costs'],
    uncertainty: [0.85, 1.05],
    placedCapacity: 1100,
    completion: [{ kind: 'createBuilding' }],
  },
  {
    id: 'affordable_housing',
    name: 'Affordable housing block',
    short: 'Public rental flats with capped rents on a vacant 2x2 site.',
    category: 'housing', mode: 'place', placeKind: 'affordableHousing', footprint: [2, 2],
    cost: 1_450_000_000, procurementWeeks: 5, constructionWeeks: 18, opCost: 1_500_000,
    jurisdiction: 'state', costShare: 0.3,
    benefits: ['90 homes at capped rents', 'Eases overcrowding and rent pressure in the district'],
    risks: ['Expensive and slow', 'Allocation must be fair or trust suffers'],
    uncertainty: [0.9, 1.05],
    completion: [{ kind: 'createBuilding' }, { kind: 'trust', group: 'low', amount: 4 }],
  },
  {
    id: 'insitu_upgrade',
    name: 'Community upgrading (no displacement)',
    short: 'Upgrade drainage, paths, water points and homes with residents in place.',
    category: 'housing', mode: 'program', allowedDistricts: ['ebute', 'ironworks', 'oja'],
    cost: 980_000_000, procurementWeeks: 4, constructionWeeks: 14, opCost: 600_000,
    jurisdiction: 'local', costShare: 0.1, maxLevel: 1,
    benefits: ['Drainage and roads improve', 'Home conditions improve', 'Residents stay and trust rises'],
    risks: ['Better conditions push rents up a little', 'Disruption during works'],
    uncertainty: [0.85, 1.1],
    disruption: { target: 'mobility', amount: 0.08, label: 'Works in lanes and paths' },
    completion: [
      { kind: 'upgrading' },
      { kind: 'district', field: 'drainageCondition', add: 0.2, max: 0.95 },
      { kind: 'district', field: 'roadCondition', add: 0.25, max: 0.95 },
      { kind: 'district', field: 'rentIndex', add: 0.04 },
      { kind: 'trust', group: 'low', amount: 7 },
    ],
  },
  {
    id: 'market_upgrade',
    name: 'Market facilities',
    short: 'Covered stalls, drainage, toilets, storage and waste collection.',
    category: 'economy', mode: 'upgrade', targetKinds: ['market'],
    cost: 450_000_000, procurementWeeks: 3, constructionWeeks: 9, opCost: 1_000_000,
    jurisdiction: 'local', costShare: 0, maxLevel: 3,
    benefits: ['Business health +12% in the district', 'Better drainage around the market'],
    risks: ['Traders lose income while sections are closed'],
    uncertainty: [0.85, 1.1],
    disruption: { target: 'business', amount: -0.12, label: 'Market sections closed' },
    completion: [
      { kind: 'capacityMultiplier', factor: 1.15 },
      { kind: 'conditionReset' },
      { kind: 'district', field: 'businessHealth', add: 0.12, max: 1 },
      { kind: 'district', field: 'drainageCondition', add: 0.08, max: 0.95 },
    ],
  },
  {
    id: 'drainage_upgrade',
    name: 'Drainage upgrade',
    short: 'Rebuild culverts and channels to carry storm water to the lagoon.',
    category: 'resilience', mode: 'program',
    cost: 720_000_000, procurementWeeks: 3, constructionWeeks: 10, opCost: 900_000,
    jurisdiction: 'local', costShare: 0,
    benefits: ['Drainage condition +40%', 'Much lower flood risk'],
    risks: ['Roads dug up during works', 'Needs regular clearing'],
    uncertainty: [0.85, 1.1],
    disruption: { target: 'mobility', amount: 0.1, label: 'Roads dug up for culverts' },
    completion: [{ kind: 'district', field: 'drainageCondition', add: 0.4, max: 0.95 }],
  },
  {
    id: 'drain_clearing',
    name: 'Drain clearing',
    short: 'Quick clearing of blocked drains and refuse. Cheap but temporary.',
    category: 'resilience', mode: 'program',
    cost: 70_000_000, procurementWeeks: 0, constructionWeeks: 1, opCost: 0,
    jurisdiction: 'local', costShare: 0,
    benefits: ['Drainage condition +12% right away'],
    risks: ['Wears off without maintenance'],
    uncertainty: [0.9, 1.05],
    completion: [{ kind: 'district', field: 'drainageCondition', add: 0.12, max: 0.95 }],
  },
  {
    id: 'street_lighting',
    name: 'Street lighting',
    short: 'Solar street lights on main streets and market approaches.',
    category: 'economy', mode: 'program', maxLevel: 1,
    cost: 190_000_000, procurementWeeks: 1, constructionWeeks: 4, opCost: 1_200_000,
    jurisdiction: 'local', costShare: 0,
    benefits: ['Safer streets after dark', 'Evening trade lifts business health'],
    risks: ['Recurring maintenance', 'Theft of panels without community buy-in'],
    uncertainty: [0.85, 1.1],
    completion: [{ kind: 'lighting' }, { kind: 'district', field: 'businessHealth', add: 0.04, max: 1 }],
  },
];

const dev = (id: string, name: string, short: string, kind: BuildingKind, fp: [number, number], cost: number, weeks: number, benefits: string[]): ProjectDef => ({
  id, name, short, category: 'private', mode: 'place', placeKind: kind, footprint: fp,
  cost, procurementWeeks: 1, constructionWeeks: weeks, opCost: 0, jurisdiction: 'local', costShare: 0.35,
  benefits, risks: ['Uses scarce land', 'Investors expect power and roads to work'], uncertainty: [0.95, 1.05],
  completion: [{ kind: 'createBuilding' }],
});

PROJECTS.push(
  {
    id: 'new_road',
    name: 'New road',
    short: 'Drag across empty land or vacant plots to lay a new street. Priced per segment.',
    category: 'mobility', mode: 'place', footprint: [1, 1],
    cost: 32_000_000, procurementWeeks: 1, constructionWeeks: 3, opCost: 0,
    jurisdiction: 'local', costShare: 0,
    benefits: ['More road capacity and new connections', 'Opens back plots to traffic and trade'],
    risks: ['Roads attract more cars over time', 'Cannot cross homes, water or parks'],
    uncertainty: [0.95, 1.05],
    completion: [],
  },
  dev('dev_bungalow', 'Family bungalow', 'Co-fund a family bungalow for three households.', 'bungalow', [1, 1], 95_000_000, 6, ['3 new homes']),
  dev('dev_duplex', 'Duplex', 'Co-fund a two-storey family duplex.', 'duplex', [1, 1], 180_000_000, 8, ['2 middle or high income homes']),
  dev('dev_walkup', 'Block of flats', 'Co-fund a four-storey walk-up with 12 flats.', 'walkup', [1, 1], 460_000_000, 12, ['12 new flats']),
  dev('dev_restaurant', 'Buka and restaurant', 'Back a local restaurant: amala, jollof, pepper soup.', 'restaurant', [1, 1], 55_000_000, 3, ['14 jobs', 'Lunchtime footfall for nearby shops']),
  dev('dev_bar', 'Bar and lounge', 'Back a bar with suya, cold drinks and football screens.', 'bar', [1, 1], 70_000_000, 3, ['10 jobs', 'Nightlife: busiest on Fridays']),
  dev('dev_office', 'Company office', 'Partner with a firm to build offices for banks, logistics or tech.', 'office', [1, 1], 950_000_000, 16, ['About 70 formal jobs', 'Business levy revenue']),
  dev('dev_hotel', 'Hotel', 'Co-fund a hotel for business travellers and owambe guests.', 'hotel', [2, 1], 700_000_000, 14, ['70 jobs', 'Visitors spend in the district']),
  dev('dev_mall', 'Shopping mall', 'A mall with supermarket, cinema and food court.', 'mall', [3, 3], 2_600_000_000, 24, ['420 jobs', 'Big business levy', 'Traffic and parking demand']),
  dev('dev_factory', 'Factory', 'Light manufacturing: packaging, furniture, plastics.', 'factory', [2, 2], 850_000_000, 16, ['95 jobs', 'Very sensitive to power']),
  {
    id: 'prepaid_meters',
    name: 'Prepaid meter roll-out',
    short: 'Install prepaid meters in every home to end estimated (crazy) billing.',
    category: 'power', mode: 'program',
    cost: 410_000_000, procurementWeeks: 3, constructionWeeks: 8, opCost: 0,
    jurisdiction: 'partnership', costShare: 0.4, maxLevel: 1,
    benefits: ['Ends estimated billing: households pay only for power used', 'Better revenue collection improves network upkeep'],
    risks: ['Meter supply delays', 'Unpaid arrears disputes'],
    uncertainty: [0.9, 1.05],
    completion: [{ kind: 'meters' }, { kind: 'district', field: 'networkCondition', add: 0.05, max: 0.95 }, { kind: 'trust', amount: 3 }],
  },
  {
    id: 'youth_skills',
    name: 'Youth skills and jobs programme',
    short: 'Tech, trade and driving skills training with job placement for young people in the district.',
    category: 'economy', mode: 'program',
    cost: 360_000_000, procurementWeeks: 2, constructionWeeks: 12, opCost: 1_800_000,
    jurisdiction: 'local', costShare: 0, maxLevel: 1,
    benefits: ['Higher skills and employment for low income youth', 'Fewer young men recruited as touts'],
    risks: ['Benefits take months', 'Placements depend on businesses hiring'],
    uncertainty: [0.8, 1.1],
    completion: [{ kind: 'youth' }, { kind: 'trust', group: 'low', amount: 3 }],
  },
);

export const PROJECT_BY_ID: Record<string, ProjectDef> = Object.fromEntries(PROJECTS.map((p) => [p.id, p]));

export const PROJECT_CATEGORIES: { id: ProjectCategory; label: string }[] = [
  { id: 'power', label: 'Power' },
  { id: 'mobility', label: 'Mobility' },
  { id: 'housing', label: 'Housing' },
  { id: 'services', label: 'Health and education' },
  { id: 'economy', label: 'Economy' },
  { id: 'resilience', label: 'Flood resilience' },
  { id: 'private', label: 'Homes and businesses' },
];

export const JURISDICTION_INFO: Record<Jurisdiction, { label: string; note: string; extraWeeks: number }> = {
  local: { label: 'Local government', note: 'Your administration approves and delivers directly.', extraWeeks: 0 },
  state: { label: 'State coordination', note: 'Needs state ministry sign-off. The state shares the cost but adds two weeks.', extraWeeks: 2 },
  partnership: { label: 'DisCo partnership', note: 'Delivered with the electricity distribution company (DisCo), which shares cost and adds a week.', extraWeeks: 1 },
  federal: { label: 'Federal decision', note: 'Decided by a federal agency. You can make the case but cannot guarantee the outcome.', extraWeeks: 0 },
};
