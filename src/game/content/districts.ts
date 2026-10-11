import type { Archetype, BuildingKind, DistrictId, ByGroup } from '../domain/types';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  archetype: Archetype;
  tagline: string;
  description: string;
  /** Grid rectangle [i0, j0, i1, j1) before water is cut out. */
  rect: [number, number, number, number];
  streetSpacing: number;
  streetOffset: number;
  /** Probability of dropping a street segment (irregular lanes). */
  irregularity: number;
  lotMix: [BuildingKind, number][];
  vacantShare: number;
  /** Starting conditions (0..1). */
  networkCondition: number;
  drainageCondition: number;
  roadCondition: number;
  /** Target starting supply/demand ratio used to calibrate transformer capacity. */
  powerSupplyRatio: number;
  /** Target starting volume/capacity ratio used to calibrate roads. */
  roadVC: number;
  floodExposure: number;
  baseCommuteMin: number;
  rentIndex: number;
  occupancy: number;
  startTrust: ByGroup;
  groundColor: number;
  neighbours: DistrictId[];
  /** Starting tout levies and police harassment, 0..1. */
  extortion: number;
  harassment: number;
}

// The map is fictional and assembled from general Lagos urban patterns. No district
// corresponds to a real neighbourhood boundary.
export const DISTRICTS: Record<DistrictId, DistrictDef> = {
  isale: {
    id: 'isale',
    name: 'Surulere',
    archetype: 'established',
    tagline: 'Established residential',
    description:
      'Old family compounds, duplexes, churches and mosques around Bode Thomas and Ojuelegba. Steady but ageing services and a powerful landlords association.',
    rect: [0, 0, 16, 24],
    streetSpacing: 5,
    streetOffset: 2,
    irregularity: 0.08,
    lotMix: [
      ['bungalow', 3],
      ['duplex', 3],
      ['walkup', 2],
      ['mixedUse', 1],
      ['shopRow', 0.6],
      ['kiosk', 0.5],
      ['bar', 0.35],
      ['restaurant', 0.35],
    ],
    vacantShare: 0.08,
    networkCondition: 0.55,
    drainageCondition: 0.6,
    roadCondition: 0.55,
    powerSupplyRatio: 0.78,
    roadVC: 0.85,
    floodExposure: 0.25,
    baseCommuteMin: 42,
    rentIndex: 1.0,
    occupancy: 1.05,
    startTrust: { low: 40, middle: 46, high: 50 },
    groundColor: 0x8f7a5a,
    neighbours: ['iwaju', 'ironworks'],
    extortion: 0.42,
    harassment: 0.38,
  },
  iwaju: {
    id: 'iwaju',
    name: 'Yaba',
    archetype: 'mixedUse',
    tagline: 'High-density mixed use',
    description:
      'Walk-up flats over shops, tech start-ups near Herbert Macaulay Way, the LCDA secretariat and the busiest junctions on the mainland.',
    rect: [17, 0, 32, 24],
    streetSpacing: 4,
    streetOffset: 1,
    irregularity: 0.05,
    lotMix: [
      ['walkup', 3],
      ['mixedUse', 3.2],
      ['office', 1.1],
      ['shopRow', 1.2],
      ['bank', 0.4],
      ['kiosk', 0.4],
      ['restaurant', 0.6],
      ['bar', 0.45],
    ],
    vacantShare: 0.05,
    networkCondition: 0.6,
    drainageCondition: 0.55,
    roadCondition: 0.5,
    powerSupplyRatio: 0.74,
    roadVC: 1.12,
    floodExposure: 0.2,
    baseCommuteMin: 38,
    rentIndex: 1.25,
    occupancy: 1.12,
    startTrust: { low: 38, middle: 42, high: 47 },
    groundColor: 0x8d8576,
    neighbours: ['isale', 'estate', 'oja'],
    extortion: 0.55,
    harassment: 0.5,
  },
  estate: {
    id: 'estate',
    name: 'Akoka',
    archetype: 'planned',
    tagline: 'Newer planned development',
    description:
      'University of Lagos staff estates, new apartment towers and a shopping mall by the lagoon. Residents pay high rents and expect services to work.',
    rect: [33, 0, 48, 24],
    streetSpacing: 6,
    streetOffset: 3,
    irregularity: 0,
    lotMix: [
      ['estateHouse', 4],
      ['apartment', 2.2],
      ['tower', 0.9],
      ['office', 0.6],
      ['restaurant', 0.25],
      ['bar', 0.25],
    ],
    vacantShare: 0.12,
    networkCondition: 0.82,
    drainageCondition: 0.78,
    roadCondition: 0.8,
    powerSupplyRatio: 0.98,
    roadVC: 0.72,
    floodExposure: 0.18,
    baseCommuteMin: 46,
    rentIndex: 1.55,
    occupancy: 0.92,
    startTrust: { low: 42, middle: 47, high: 44 },
    groundColor: 0x6f8a52,
    neighbours: ['iwaju', 'ebute'],
    extortion: 0.14,
    harassment: 0.2,
  },
  ironworks: {
    id: 'ironworks',
    name: 'Apapa',
    archetype: 'industrial',
    tagline: 'Transport and industrial edge',
    description:
      'Warehouses, the substation, tank farms and the container quay. Trailers queue for days on narrow roads beside commuters.',
    rect: [0, 25, 16, 48],
    streetSpacing: 6,
    streetOffset: 3,
    irregularity: 0.12,
    lotMix: [
      ['warehouse', 3.4],
      ['factory', 1.5],
      ['faceMe', 1.5],
      ['bungalow', 1.2],
      ['kiosk', 0.8],
      ['petrol', 0.3],
    ],
    vacantShare: 0.1,
    networkCondition: 0.5,
    drainageCondition: 0.45,
    roadCondition: 0.38,
    powerSupplyRatio: 0.82,
    roadVC: 1.02,
    floodExposure: 0.4,
    baseCommuteMin: 44,
    rentIndex: 0.85,
    occupancy: 1.1,
    startTrust: { low: 37, middle: 43, high: 45 },
    groundColor: 0x8a7860,
    neighbours: ['isale', 'oja'],
    extortion: 0.62,
    harassment: 0.7,
  },
  oja: {
    id: 'oja',
    name: 'Ebute Metta',
    archetype: 'market',
    tagline: 'Market and commercial zone',
    description:
      'Oyingbo Market, shop rows, kiosks, the railway junction and Iddo Motor Park where agberos collect levies. Thousands of traders depend on power, drainage and footfall.',
    rect: [17, 25, 32, 48],
    streetSpacing: 4,
    streetOffset: 2,
    irregularity: 0.06,
    lotMix: [
      ['shopRow', 3.5],
      ['mixedUse', 2.2],
      ['kiosk', 2.2],
      ['walkup', 1.4],
      ['bungalow', 0.8],
      ['restaurant', 0.7],
      ['bar', 0.3],
    ],
    vacantShare: 0.05,
    networkCondition: 0.48,
    drainageCondition: 0.42,
    roadCondition: 0.45,
    powerSupplyRatio: 0.68,
    roadVC: 1.18,
    floodExposure: 0.45,
    baseCommuteMin: 40,
    rentIndex: 1.05,
    occupancy: 1.12,
    startTrust: { low: 36, middle: 41, high: 44 },
    groundColor: 0x9a8264,
    neighbours: ['iwaju', 'ironworks', 'ebute'],
    extortion: 0.74,
    harassment: 0.55,
  },
  ebute: {
    id: 'ebute',
    name: 'Makoko',
    archetype: 'underserved',
    tagline: 'Underserved waterside community',
    description:
      'A close-knit waterside fishing community on the lagoon edge, much of it on stilts. Strong community ties, weak drainage, one health post, no public school and constant eviction fears.',
    rect: [33, 25, 48, 48],
    streetSpacing: 3,
    streetOffset: 1,
    irregularity: 0.28,
    lotMix: [
      ['faceMe', 3.4],
      ['bungalow', 3.2],
      ['kiosk', 1.2],
      ['walkup', 0.7],
      ['shopRow', 0.5],
      ['restaurant', 0.3],
      ['bar', 0.3],
    ],
    vacantShare: 0.08,
    networkCondition: 0.33,
    drainageCondition: 0.3,
    roadCondition: 0.3,
    powerSupplyRatio: 0.56,
    roadVC: 0.95,
    floodExposure: 0.85,
    baseCommuteMin: 52,
    rentIndex: 0.7,
    occupancy: 1.28,
    startTrust: { low: 33, middle: 38, high: 40 },
    groundColor: 0x9c6f4a,
    neighbours: ['oja', 'estate'],
    extortion: 0.5,
    harassment: 0.52,
  },
};
