import type { BuildingCategory, BuildingKind, ByGroup, Jurisdiction, ServiceType } from '../domain/types';

export interface BuildingDef {
  kind: BuildingKind;
  label: string;
  category: BuildingCategory;
  /** Default footprint in cells [w, d]. */
  footprint: [number, number];
  /** Households housed at level 1, split by income group share. */
  housing: number;
  groupMix: ByGroup;
  jobs: number;
  informal: boolean;
  service: ServiceType;
  /** Weekly operating cost at service budget 1.0 (Naira). */
  opCost: number;
  jurisdiction: Jurisdiction;
  description: string;
  variants: number;
  selectableInfo?: string;
}

const g = (low: number, middle: number, high: number): ByGroup => ({ low, middle, high });
const NONE = g(0, 0, 0);

export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  bungalow: {
    kind: 'bungalow', label: 'Bungalow compound', category: 'residential', footprint: [1, 1],
    housing: 3, groupMix: g(0.6, 0.4, 0), jobs: 0, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 3,
    description: 'Single-storey family compound with a zinc roof, often shared by extended family and tenants.',
  },
  faceMe: {
    kind: 'faceMe', label: 'Face-me-I-face-you', category: 'residential', footprint: [2, 1],
    housing: 9, groupMix: g(1, 0, 0), jobs: 1, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Rooms along a shared corridor with shared kitchen and toilets. Affordable but crowded.',
  },
  duplex: {
    kind: 'duplex', label: 'Duplex', category: 'residential', footprint: [1, 1],
    housing: 2, groupMix: g(0, 0.7, 0.3), jobs: 0, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 3,
    description: 'Two-storey family home with a water tank and a generator house.',
  },
  walkup: {
    kind: 'walkup', label: 'Walk-up apartments', category: 'residential', footprint: [1, 1],
    housing: 12, groupMix: g(0.4, 0.6, 0), jobs: 0, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 3,
    description: 'Three to four floors of flats with balconies and rooftop tanks.',
  },
  mixedUse: {
    kind: 'mixedUse', label: 'Shops with flats above', category: 'commercial', footprint: [1, 1],
    housing: 7, groupMix: g(0.35, 0.65, 0), jobs: 6, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 3,
    description: 'Ground-floor shops and services with apartments above.',
  },
  estateHouse: {
    kind: 'estateHouse', label: 'Estate house', category: 'residential', footprint: [1, 1],
    housing: 1, groupMix: g(0, 0, 1), jobs: 1, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 3,
    description: 'Detached house inside a gated estate with private backup power.',
  },
  apartment: {
    kind: 'apartment', label: 'Apartment block', category: 'residential', footprint: [1, 1],
    housing: 14, groupMix: g(0, 0.6, 0.4), jobs: 1, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Modern mid-rise apartments with parking and a shared generator.',
  },
  tower: {
    kind: 'tower', label: 'Residential tower', category: 'residential', footprint: [2, 2],
    housing: 64, groupMix: g(0, 0.3, 0.7), jobs: 8, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'High-rise apartments marketed to professionals.',
  },
  stilt: {
    kind: 'stilt', label: 'Waterside stilt house', category: 'residential', footprint: [1, 1],
    housing: 2, groupMix: g(1, 0, 0), jobs: 1, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Timber home raised above the lagoon edge. Residents fish, trade and run canoe transport.',
  },
  shopRow: {
    kind: 'shopRow', label: 'Shop row', category: 'commercial', footprint: [2, 1],
    housing: 0, groupMix: NONE, jobs: 14, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 3,
    description: 'A row of lock-up shops: provisions, pharmacy, phones, tailoring, POS agents.',
  },
  kiosk: {
    kind: 'kiosk', label: 'Kiosks and stalls', category: 'commercial', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 6, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Container kiosks and umbrella stalls selling food, airtime and household goods.',
  },
  office: {
    kind: 'office', label: 'Office building', category: 'commercial', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 70, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 3,
    description: 'Offices for banks, logistics firms, start-ups and professional services.',
  },
  bank: {
    kind: 'bank', label: 'Bank branch', category: 'commercial', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 28, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 1,
    description: 'A retail bank branch with ATMs and a security post.',
  },
  petrol: {
    kind: 'petrol', label: 'Filling station', category: 'commercial', footprint: [2, 1],
    housing: 0, groupMix: NONE, jobs: 10, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 1,
    description: 'Fuel station serving generators, danfos and trucks. Queues lengthen when fuel prices spike.',
  },
  market: {
    kind: 'market', label: 'Market', category: 'market', footprint: [5, 4],
    housing: 0, groupMix: NONE, jobs: 1100, informal: true, service: 'market', opCost: 1_600_000,
    jurisdiction: 'local', variants: 1,
    description: 'Open-air and covered stalls for food, textiles and household goods. The economic heart of the district.',
  },
  warehouse: {
    kind: 'warehouse', label: 'Warehouse', category: 'industrial', footprint: [2, 2],
    housing: 0, groupMix: NONE, jobs: 45, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Storage and distribution for goods moving between the quay and the city.',
  },
  factory: {
    kind: 'factory', label: 'Workshop and factory', category: 'industrial', footprint: [2, 2],
    housing: 0, groupMix: NONE, jobs: 95, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Light manufacturing: packaging, furniture, metalwork. Very sensitive to power reliability.',
  },
  port: {
    kind: 'port', label: 'Container quay', category: 'industrial', footprint: [4, 2],
    housing: 0, groupMix: NONE, jobs: 260, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'federal', variants: 1,
    description: 'A small container terminal. Operated under federal port authority concession.',
  },
  school: {
    kind: 'school', label: 'Primary school', category: 'civic', footprint: [3, 2],
    housing: 0, groupMix: NONE, jobs: 45, informal: false, service: 'school', opCost: 7_200_000,
    jurisdiction: 'state', variants: 1,
    description: 'Public primary school with classrooms around a courtyard and a playing field.',
  },
  clinic: {
    kind: 'clinic', label: 'General clinic', category: 'civic', footprint: [2, 2],
    housing: 0, groupMix: NONE, jobs: 60, informal: false, service: 'clinic', opCost: 9_500_000,
    jurisdiction: 'state', variants: 1,
    description: 'Public clinic with outpatient, maternal and child health services.',
  },
  healthPost: {
    kind: 'healthPost', label: 'Primary health post', category: 'civic', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 8, informal: false, service: 'clinic', opCost: 1_800_000,
    jurisdiction: 'local', variants: 1,
    description: 'A small community health post with two nurses and limited supplies.',
  },
  church: {
    kind: 'church', label: 'Church', category: 'community', footprint: [1, 2],
    housing: 0, groupMix: NONE, jobs: 3, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 1,
    description: 'A neighbourhood church that also hosts youth programmes and community meetings.',
  },
  mosque: {
    kind: 'mosque', label: 'Mosque', category: 'community', footprint: [2, 2],
    housing: 0, groupMix: NONE, jobs: 3, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 1,
    description: 'A central mosque with a courtyard, Islamiyya classes and a community welfare desk.',
  },
  secretariat: {
    kind: 'secretariat', label: 'Local Government Secretariat', category: 'civic', footprint: [2, 2],
    housing: 0, groupMix: NONE, jobs: 120, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 1,
    description: 'Seat of the district administration: budgets, permits, works and community relations.',
  },
  police: {
    kind: 'police', label: 'Police division', category: 'civic', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 30, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'federal', variants: 1,
    description: 'Divisional police station. Policing is a federal responsibility.',
  },
  transformer: {
    kind: 'transformer', label: 'Distribution transformer', category: 'utility', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 0, informal: false, service: 'power', opCost: 450_000,
    jurisdiction: 'partnership', variants: 1,
    description: 'Steps down grid power for the neighbourhood. Overloaded units trip and fail more often.',
  },
  substation: {
    kind: 'substation', label: 'Injection substation', category: 'utility', footprint: [2, 2],
    housing: 0, groupMix: NONE, jobs: 12, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'partnership', variants: 1,
    description: 'Feeds the district from the regional grid, operated by the electricity distribution company (DisCo).',
  },
  solarGrid: {
    kind: 'solarGrid', label: 'Solar mini-grid', category: 'utility', footprint: [2, 2],
    housing: 0, groupMix: NONE, jobs: 6, informal: false, service: 'power', opCost: 1_100_000,
    jurisdiction: 'partnership', variants: 1,
    description: 'Solar panels and battery storage supplying the district independently of the national grid.',
  },
  busStop: {
    kind: 'busStop', label: 'Bus stop', category: 'transport', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 2, informal: false, service: 'transit', opCost: 0,
    jurisdiction: 'state', variants: 1,
    description: 'A sheltered stop on the corridor served by danfos and buses.',
  },
  motorPark: {
    kind: 'motorPark', label: 'Motor park', category: 'transport', footprint: [3, 2],
    housing: 0, groupMix: NONE, jobs: 80, informal: true, service: 'transit', opCost: 600_000,
    jurisdiction: 'local', variants: 1,
    description: 'Danfo and bus terminus with loaders, food sellers and ticket booths.',
  },
  waterTower: {
    kind: 'waterTower', label: 'Water tower', category: 'utility', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 2, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'state', variants: 1,
    description: 'Elevated storage for the public water scheme.',
  },
  affordableHousing: {
    kind: 'affordableHousing', label: 'Affordable housing block', category: 'residential', footprint: [2, 2],
    housing: 90, groupMix: g(0.65, 0.35, 0), jobs: 4, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'state', variants: 1,
    description: 'Public rental flats with capped rents, allocated to low and middle income households.',
  },
  restaurant: {
    kind: 'restaurant', label: 'Buka and restaurant', category: 'commercial', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 14, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Amala, jollof, pepper soup and swallow. Office workers queue at lunchtime.',
  },
  bar: {
    kind: 'bar', label: 'Bar and lounge', category: 'commercial', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 10, informal: true, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Cold drinks, suya, Afrobeats and football on the big screen. Busiest on Friday nights.',
  },
  hotel: {
    kind: 'hotel', label: 'Hotel', category: 'commercial', footprint: [2, 1],
    housing: 0, groupMix: NONE, jobs: 70, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 1,
    description: 'Business travellers and wedding guests. Needs reliable power to keep its rating.',
  },
  mall: {
    kind: 'mall', label: 'Shopping mall', category: 'commercial', footprint: [3, 3],
    housing: 0, groupMix: NONE, jobs: 420, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 1,
    description: 'Supermarket, cinema, food court and phone shops under one roof, with parking and generators.',
  },
  vacant: {
    kind: 'vacant', label: 'Vacant plot', category: 'vacant', footprint: [1, 1],
    housing: 0, groupMix: NONE, jobs: 0, informal: false, service: 'none', opCost: 0,
    jurisdiction: 'local', variants: 2,
    description: 'Unused land. Can host new public projects.',
  },
};

export function buildingDef(kind: BuildingKind): BuildingDef {
  return BUILDINGS[kind];
}
