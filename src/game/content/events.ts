import { BALANCE } from '../config/balance';
import type { DistrictId, EventOption, GameState } from '../domain/types';
import { DISTRICT_IDS } from '../domain/types';

export interface EventTrigger {
  district: DistrictId;
  projectId?: string;
}

export interface EventDef {
  id: string;
  title: string;
  /** Body may reference {district} and {project}. */
  body: string;
  /** Who is affected, shown on the card. */
  affects: string;
  /** Scheduled-only events never fire randomly. */
  scheduledOnly?: boolean;
  weight: number;
  trigger: (state: GameState) => EventTrigger | null;
  options: EventOption[];
}

export function weekOfYear(tick: number): number {
  return tick % BALANCE.weeksPerYear;
}

export function isRainySeason(tick: number): boolean {
  const w = weekOfYear(tick);
  return w >= BALANCE.rainySeason[0] && w <= BALANCE.rainySeason[1];
}

function worstBy(_state: GameState, score: (d: DistrictId) => number): DistrictId {
  return [...DISTRICT_IDS].sort((a, b) => score(b) - score(a))[0];
}

export const EVENTS: EventDef[] = [
  {
    id: 'heavy_rain',
    title: 'Heavy rain forecast',
    body:
      'The weather service expects several days of heavy rain. Drains in {district} are partly blocked and the low streets near the water flood first. What do we do before it arrives?',
    affects: 'Households and traders in low-lying streets',
    weight: 3,
    trigger: (s) => {
      if (!isRainySeason(s.tick) || s.raining > 0) return null;
      const d = worstBy(s, (id) => s.districts[id].floodExposure * (1 - s.districts[id].drainageCondition));
      return s.districts[d].drainageCondition < 0.62 ? { district: d } : null;
    },
    options: [
      {
        id: 'clear', label: 'Emergency drain clearing', cost: 70_000_000,
        description: 'Crews and community volunteers clear the worst blockages this week. Cheap, but the effect fades.',
        effects: [
          { type: 'condition', target: 'drainageCondition', district: 'event', amount: 0.12 },
          { type: 'schedule', eventId: 'flood', weeks: 1, chance: 0.3 },
          { type: 'log', text: 'Emergency drain clearing in {district} before the rains.' },
        ],
      },
      {
        id: 'upgrade', label: 'Start a full drainage upgrade', cost: 0,
        description: 'Commit to rebuilding the drainage at a 10% discount. Works take months, so this storm still hits hard.',
        effects: [
          { type: 'startProject', defId: 'drainage_upgrade', district: 'event', discount: 0.1 },
          { type: 'schedule', eventId: 'flood', weeks: 1, chance: 0.55 },
        ],
      },
      {
        id: 'delay', label: 'Hold the money for now', cost: 0,
        description: 'Keep funds for other priorities and accept a high chance of flooding.',
        effects: [
          { type: 'schedule', eventId: 'flood', weeks: 1, chance: 0.8 },
          { type: 'log', text: 'The administration chose not to act before the rains in {district}.' },
        ],
      },
    ],
  },
  {
    id: 'flood_relief',
    title: 'Flooding in {district}',
    body:
      'Floodwater has entered homes and shops in {district}. Families have moved in with relatives and traders have lost stock. Community leaders are asking how the administration will respond.',
    affects: 'Low income households and traders in the flooded area',
    scheduledOnly: true,
    weight: 0,
    trigger: () => null,
    options: [
      {
        id: 'relief', label: 'Relief package and clean-up', cost: 160_000_000,
        description: 'Cash support for affected households, clean-up crews and free clinic visits for a month.',
        effects: [
          { type: 'trust', district: 'event', group: 'low', amount: 7 },
          { type: 'trust', district: 'event', group: 'middle', amount: 3 },
          { type: 'modifier', target: 'business', district: 'event', amount: 0.06, weeks: 6 },
        ],
      },
      {
        id: 'minimal', label: 'Clean-up only', cost: 35_000_000,
        description: 'Clear the debris and reopen roads. No direct support for households.',
        effects: [{ type: 'trust', district: 'event', group: 'low', amount: -3 }],
      },
      {
        id: 'none', label: 'Leave it to the community', cost: 0,
        description: 'No public spending. Residents and traders recover on their own.',
        effects: [
          { type: 'trust', district: 'event', group: 'low', amount: -9 },
          { type: 'trust', district: 'event', group: 'middle', amount: -4 },
          { type: 'modifier', target: 'business', district: 'event', amount: -0.08, weeks: 8 },
        ],
      },
    ],
  },
  {
    id: 'bus_operators',
    title: 'Bus operators want new routes',
    body:
      'The danfo drivers’ union says commuters in {district} wait too long and roads are jammed. They propose new routes if the administration pays toward operating costs.',
    affects: 'Commuters, danfo drivers and conductors',
    weight: 2,
    trigger: (s) => {
      if (s.tick < 6) return null;
      const d = worstBy(s, (id) => s.metrics.districts[id].travelTimeIndex);
      return s.metrics.districts[d].travelTimeIndex > 1.3 ? { district: d } : null;
    },
    options: [
      {
        id: 'expand', label: 'Fund the full expansion', cost: 150_000_000,
        description: 'Fund new routes for a year. Big capacity boost, with a weekly operating subsidy.',
        effects: [
          { type: 'modifier', target: 'transit', district: 'event', amount: 3000, weeks: 52 },
          { type: 'modifier', target: 'weeklyCost', district: 'event', amount: 4_000_000, weeks: 52 },
          { type: 'trust', district: 'event', group: 'low', amount: 3 },
        ],
      },
      {
        id: 'pilot', label: 'Negotiate a 16-week pilot', cost: 40_000_000,
        description: 'Run one new route for four months and review the results before committing.',
        effects: [
          { type: 'modifier', target: 'transit', district: 'event', amount: 1200, weeks: 16 },
          { type: 'modifier', target: 'weeklyCost', district: 'event', amount: 1_500_000, weeks: 16 },
          { type: 'log', text: 'A 16-week bus pilot started in {district}.' },
        ],
      },
      {
        id: 'refuse', label: 'Decline the proposal', cost: 0,
        description: 'Keep the budget. Operators threaten a short strike.',
        effects: [
          { type: 'modifier', target: 'mobility', district: 'all', amount: 0.22, weeks: 3 },
          { type: 'trust', district: 'all', group: 'low', amount: -3 },
          { type: 'log', text: 'Bus operators held a three-week strike after their route proposal was declined.' },
        ],
      },
    ],
  },
  {
    id: 'procurement_audit',
    title: 'Audit flags a project',
    body:
      'An internal audit of "{project}" in {district} found invoices that do not match delivered work. The auditor estimates part of the spending cannot be accounted for.',
    affects: 'Taxpayers and the credibility of the administration',
    weight: 2.5,
    trigger: (s) => {
      if (s.tick < 10) return null;
      const leakageRate = BALANCE.leakageBase - (BALANCE.leakageBase - BALANCE.leakageReformed) * s.finance.reformProgress;
      if (leakageRate < 0.12) return null;
      const p = s.projects.find((pr) => pr.leaked > 8_000_000 && pr.audit === 'none' && pr.stage !== 'cancelled');
      return p ? { district: p.district, projectId: p.id } : null;
    },
    options: [
      {
        id: 'publish', label: 'Publish the audit in full', cost: 0,
        description: 'Embarrassing this week, but residents see the administration acting in the open.',
        effects: [
          { type: 'auditProject', text: 'published' },
          { type: 'integrity', amount: 0.08 },
          { type: 'trust', district: 'all', amount: -1 },
        ],
      },
      {
        id: 'investigate', label: 'Investigate and recover funds', cost: 25_000_000,
        description: 'Pause the contract for three weeks, pursue the contractor and recover part of the money.',
        effects: [
          { type: 'auditProject', text: 'investigating' },
          { type: 'integrity', amount: 0.04 },
        ],
      },
      {
        id: 'suppress', label: 'Keep it internal', cost: 0,
        description: 'Avoid bad headlines now. If it leaks later, the damage will be worse.',
        effects: [
          { type: 'auditProject', text: 'suppressed' },
          { type: 'schedule', eventId: 'audit_leak', weeks: 10, chance: 0.5 },
        ],
      },
    ],
  },
  {
    id: 'audit_leak',
    title: 'Suppressed audit leaks to the press',
    body:
      'A newspaper has published the audit the administration kept internal. Residents across the district are asking what else has been hidden.',
    affects: 'Everyone',
    scheduledOnly: true,
    weight: 0,
    trigger: () => null,
    options: [
      {
        id: 'apologise', label: 'Apologise and publish everything', cost: 10_000_000,
        description: 'Release all project audits and commit to open procurement.',
        effects: [
          { type: 'integrity', amount: -0.06 },
          { type: 'trust', district: 'all', amount: -4 },
        ],
      },
      {
        id: 'deny', label: 'Dispute the report', cost: 0,
        description: 'Question the story. Some will believe you; many will not.',
        effects: [
          { type: 'integrity', amount: -0.16 },
          { type: 'trust', district: 'all', amount: -8 },
        ],
      },
    ],
  },
  {
    id: 'fuel_spike',
    title: 'Fuel scarcity and price jump',
    body:
      'Queues stretch for kilometres at filling stations and black-market sellers are charging double. Households and shops running generators in {district} and across the city pay far more for every hour without grid power.',
    affects: 'Households and small businesses that rely on generators',
    weight: 1.5,
    trigger: (s) => {
      if (s.tick < 16) return null;
      if (s.modifiers.some((m) => m.target === 'fuelPrice')) return null;
      const d = worstBy(s, (id) => 1 - s.metrics.districts[id].powerReliability);
      return { district: d };
    },
    options: [
      {
        id: 'relief', label: 'Targeted relief for low income homes', cost: 200_000_000,
        description: 'A temporary transfer to the poorest households while prices are high.',
        effects: [
          { type: 'modifier', target: 'fuelPrice', district: 'all', amount: 0.4, weeks: 10 },
          { type: 'trust', district: 'all', group: 'low', amount: 4 },
        ],
      },
      {
        id: 'grid', label: 'Fast-track network repairs', cost: 0,
        description: 'Start feeder line rehabilitation in {district} at a 15% discount so fewer people need generators.',
        effects: [
          { type: 'modifier', target: 'fuelPrice', district: 'all', amount: 0.4, weeks: 10 },
          { type: 'startProject', defId: 'network_rehab', district: 'event', discount: 0.15 },
        ],
      },
      {
        id: 'wait', label: 'Wait for prices to settle', cost: 0,
        description: 'No spending. Households absorb the cost.',
        effects: [
          { type: 'modifier', target: 'fuelPrice', district: 'all', amount: 0.4, weeks: 10 },
          { type: 'trust', district: 'all', group: 'low', amount: -3 },
        ],
      },
    ],
  },
  {
    id: 'transformer_failure',
    title: 'Transformer failure',
    body:
      'An overloaded transformer in {district} has failed. Streets are dark and cold rooms in shops are warming up. The DisCo says a replacement could take weeks, unless residents contribute.',
    affects: 'Households and businesses in {district}',
    weight: 2,
    trigger: (s) => {
      const d = worstBy(s, (id) => (1 - s.districts[id].networkCondition) * (s.metrics.districts[id].powerDemand / Math.max(1, s.metrics.districts[id].powerSupply)));
      const m = s.metrics.districts[d];
      return s.districts[d].networkCondition < 0.42 && m.powerSupply < m.powerDemand * 0.75 ? { district: d } : null;
    },
    options: [
      {
        id: 'repair', label: 'Pay for an emergency repair', cost: 95_000_000,
        description: 'Hire a crew and a temporary unit now. Power returns within days.',
        effects: [
          { type: 'condition', target: 'networkCondition', district: 'event', amount: 0.04 },
          { type: 'modifier', target: 'power', district: 'event', amount: -0.1, weeks: 1 },
        ],
      },
      {
        id: 'share', label: 'Split the cost with residents', cost: 40_000_000,
        description: 'A community contribution covers part of the repair. Fair to some, a burden to others.',
        effects: [
          { type: 'modifier', target: 'power', district: 'event', amount: -0.25, weeks: 2 },
          { type: 'trust', district: 'event', group: 'low', amount: -3 },
        ],
      },
      {
        id: 'wait', label: 'Wait for the DisCo', cost: 0,
        description: 'The distribution company replaces the unit on its own schedule.',
        effects: [
          { type: 'modifier', target: 'power', district: 'event', amount: -0.45, weeks: 4 },
          { type: 'modifier', target: 'business', district: 'event', amount: -0.08, weeks: 4 },
          { type: 'trust', district: 'event', amount: -4 },
        ],
      },
    ],
  },
  {
    id: 'developer_offer',
    title: 'Waterfront redevelopment offer',
    body:
      'A private developer offers to redevelop part of the {district} waterfront into premium apartments and offices. It would bring money and jobs, but some existing residents would have to leave.',
    affects: 'Low income residents of {district}, investors, and nearby renters',
    weight: 1,
    trigger: (s) => {
      if (s.tick < 28) return null;
      if (s.eventHistory.some((e) => e.defId === 'developer_offer')) return null;
      return { district: 'ebute' };
    },
    options: [
      {
        id: 'accept', label: 'Accept the offer', cost: 0,
        description: 'Developer pays ₦600m in fees. About 80 households are displaced and rents nearby rise.',
        effects: [
          { type: 'treasury', amount: 600_000_000 },
          { type: 'households', district: 'event', group: 'low', amount: -80 },
          { type: 'rentIndex', district: 'event', amount: 0.22 },
          { type: 'modifier', target: 'business', district: 'event', amount: 0.1, weeks: 52 },
          { type: 'trust', district: 'event', group: 'low', amount: -14 },
          { type: 'trust', district: 'all', group: 'high', amount: 4 },
        ],
      },
      {
        id: 'negotiate', label: 'Negotiate: no evictions, 30% affordable', cost: 15_000_000,
        description: 'Smaller fee and slower, but existing residents stay and some new homes are affordable.',
        effects: [
          { type: 'treasury', amount: 220_000_000 },
          { type: 'rentIndex', district: 'event', amount: 0.07 },
          { type: 'trust', district: 'event', group: 'low', amount: 3 },
          { type: 'integrity', amount: 0.03 },
        ],
      },
      {
        id: 'refuse', label: 'Decline', cost: 0,
        description: 'Protect the existing community. Investors see the district as hard to work with.',
        effects: [
          { type: 'trust', district: 'event', group: 'low', amount: 4 },
          { type: 'trust', district: 'all', group: 'high', amount: -3 },
        ],
      },
    ],
  },
  {
    id: 'service_strike',
    title: 'Health and education workers threaten strike',
    body:
      'Nurses and teachers say staffing cuts have made their work impossible. They will strike unless the public service budget improves.',
    affects: 'Patients, pupils and their families',
    weight: 2,
    trigger: (s) => (s.policies.serviceBudget < 0.86 && s.tick > 4 ? { district: 'iwaju' } : null),
    options: [
      {
        id: 'restore', label: 'Pay arrears and allowances', cost: 120_000_000,
        description: 'Clear arrears and fund allowances. The strike is called off.',
        effects: [{ type: 'trust', district: 'all', group: 'low', amount: 2 }],
      },
      {
        id: 'negotiate', label: 'Negotiate a phased deal', cost: 40_000_000,
        description: 'A short warning strike before agreement.',
        effects: [
          { type: 'modifier', target: 'clinic', district: 'all', amount: -0.3, weeks: 3 },
          { type: 'modifier', target: 'school', district: 'all', amount: -0.3, weeks: 3 },
        ],
      },
      {
        id: 'refuse', label: 'Refuse', cost: 0,
        description: 'Services shut for six weeks. Families feel it immediately.',
        effects: [
          { type: 'modifier', target: 'clinic', district: 'all', amount: -0.6, weeks: 6 },
          { type: 'modifier', target: 'school', district: 'all', amount: -0.6, weeks: 6 },
          { type: 'trust', district: 'all', amount: -6 },
        ],
      },
    ],
  },
  {
    id: 'traders_request',
    title: 'Market women request night trading',
    body:
      'The market women association in {district} wants to extend trading into the evening. They ask for lighting and security on the approaches.',
    affects: 'Traders, shoppers and nearby residents',
    weight: 1.2,
    trigger: (s) => {
      if (s.tick < 12 || s.districts.oja.streetLighting) return null;
      if (s.eventHistory.some((e) => e.defId === 'traders_request')) return null;
      return { district: 'oja' };
    },
    options: [
      {
        id: 'lighting', label: 'Fund street lighting', cost: 0,
        description: 'Start a street lighting project in {district} at a 20% discount.',
        effects: [
          { type: 'startProject', defId: 'street_lighting', district: 'event', discount: 0.2 },
          { type: 'trust', district: 'event', amount: 3 },
        ],
      },
      {
        id: 'pilot', label: 'Run a 12-week night market pilot', cost: 30_000_000,
        description: 'Temporary lights and wardens on market days.',
        effects: [{ type: 'modifier', target: 'business', district: 'event', amount: 0.07, weeks: 12 }],
      },
      {
        id: 'decline', label: 'Not this year', cost: 0,
        description: 'Keep the budget for other needs.',
        effects: [{ type: 'trust', district: 'event', group: 'low', amount: -2 }],
      },
    ],
  },
  {
    id: 'town_hall',
    title: 'Residents call a town hall',
    body:
      'Community leaders, youth groups and landlords in {district} have organised a town hall and invited the administration to explain its budget.',
    affects: 'Residents of {district}',
    weight: 1.2,
    trigger: (s) => {
      if (s.tick < 8) return null;
      const d = worstBy(s, (id) => -s.metrics.districts[id].trustAvg);
      return { district: d };
    },
    options: [
      {
        id: 'open', label: 'Hold an open budget session', cost: 15_000_000,
        description: 'Publish district spending and take questions for three hours.',
        effects: [
          { type: 'integrity', amount: 0.04 },
          { type: 'trust', district: 'event', amount: 4 },
        ],
      },
      {
        id: 'delegate', label: 'Send a representative', cost: 0,
        description: 'A council officer attends and takes notes.',
        effects: [{ type: 'trust', district: 'event', amount: 1 }],
      },
      {
        id: 'skip', label: 'Decline the invitation', cost: 0,
        description: 'The meeting goes ahead without you.',
        effects: [{ type: 'trust', district: 'event', amount: -3 }],
      },
    ],
  },
];

EVENTS.push(
  {
    id: 'agbero_clash',
    title: 'Agberos resist the cashless levy',
    body:
      'Touts who controlled cash collection at the {district} motor park have blocked the entrance and are demanding their old "dues". Drivers are afraid to load passengers, and traders say the market is half empty.',
    affects: 'Drivers, commuters and traders in {district}',
    weight: 3,
    trigger: (s) => (s.policies.parkReform && s.districts.oja.extortion > 0.45 && s.tick > 4 ? { district: 'oja' } : null),
    options: [
      {
        id: 'taskforce', label: 'Send in an enforcement task force', cost: 60_000_000,
        description: 'Clear the park and arrest ringleaders. Quick results, but expect confrontations and complaints of heavy-handedness.',
        effects: [
          { type: 'modifier', target: 'extortion', district: 'event', amount: -0.12, weeks: 30 },
          { type: 'modifier', target: 'mobility', district: 'event', amount: 0.2, weeks: 2 },
          { type: 'trust', district: 'event', group: 'low', amount: -2 },
          { type: 'faction', faction: 'transport', amount: -6 },
        ],
      },
      {
        id: 'register', label: 'Register touts as paid park marshals', cost: 35_000_000,
        description: 'Offer a wage and a uniform to those who sign the register and stop collecting cash. Slower, but brings many into the system.',
        effects: [
          { type: 'modifier', target: 'extortion', district: 'event', amount: -0.08, weeks: 52 },
          { type: 'modifier', target: 'weeklyCost', district: 'event', amount: 1_500_000, weeks: 52 },
          { type: 'faction', faction: 'youth', amount: 4 },
        ],
      },
      {
        id: 'wait', label: 'Hold firm and wait it out', cost: 0,
        description: 'Keep the policy, spend nothing. Business suffers while the standoff lasts.',
        effects: [{ type: 'modifier', target: 'business', district: 'event', amount: -0.08, weeks: 6 }],
      },
    ],
  },
  {
    id: 'viral_checkpoint',
    title: 'Checkpoint video goes viral',
    body:
      'A video filmed at a checkpoint near {district} shows officers searching a young man’s phone and demanding money before letting him go. It has millions of views and young people are angry.',
    affects: 'Young people and commuters across the district',
    weight: 2,
    trigger: (s) => (s.tick > 12 && s.metrics.city.harassment > 0.42 ? { district: 'iwaju' } : null),
    options: [
      {
        id: 'inquiry', label: 'Back an independent inquiry', cost: 15_000_000,
        description: 'Fund lawyers for victims and publish findings. The police command will be unhappy.',
        effects: [
          { type: 'integrity', amount: 0.05 },
          { type: 'modifier', target: 'harassment', district: 'all', amount: -0.08, weeks: 26 },
          { type: 'trust', district: 'all', group: 'low', amount: 4 },
          { type: 'faction', faction: 'police', amount: -8 },
          { type: 'faction', faction: 'youth', amount: 8 },
        ],
      },
      {
        id: 'quiet', label: 'Raise it privately with the DPO', cost: 0,
        description: 'Ask the divisional officer to discipline the officers without publicity.',
        effects: [{ type: 'modifier', target: 'harassment', district: 'event', amount: -0.03, weeks: 8 }],
      },
      {
        id: 'silent', label: 'Say nothing', cost: 0,
        description: 'Policing is federal. Stay out of it.',
        effects: [{ type: 'trust', district: 'all', group: 'low', amount: -5 }, { type: 'faction', faction: 'youth', amount: -8 }],
      },
    ],
  },
  {
    id: 'omo_onile',
    title: 'Land grabbers stop the works',
    body:
      'A group claiming to be the “original landowners” has stopped work on {project}, demanding a “foundation levy” before the contractor can continue. Workers have left the site.',
    affects: 'The project schedule and the contractor',
    weight: 2.5,
    trigger: (s) => {
      if (s.tick < 6) return null;
      const p = s.projects.find((x) => x.stage === 'construction' && x.createdBuildingId && x.delayWeeks === 0);
      return p ? { district: p.district, projectId: p.id } : null;
    },
    options: [
      {
        id: 'pay', label: 'Pay them off quietly', cost: 25_000_000,
        description: 'Works resume this week. It sets a precedent, and someone will ask again.',
        effects: [{ type: 'integrity', amount: -0.04 }],
      },
      {
        id: 'escort', label: 'Secure the site with police', cost: 15_000_000,
        description: 'Works pause for two weeks while the site is secured.',
        effects: [{ type: 'delayProject', amount: 2 }],
      },
      {
        id: 'mediate', label: 'Ask the Baálẹ̀ to mediate', cost: 5_000_000,
        description: 'Traditional leaders settle the claim. Slower, but the community stays on side.',
        effects: [{ type: 'delayProject', amount: 3 }, { type: 'trust', district: 'event', amount: 2 }],
      },
    ],
  },
  {
    id: 'landlord_backlash',
    title: 'Landlords push back on the tenancy law',
    body:
      'The landlords association says the cap on rent advances will stop them building. Some are taking flats off the market or raising headline rents in {district}.',
    affects: 'Landlords and renters',
    weight: 2,
    trigger: (s) => (s.policies.tenancyLaw && s.tick > 6 && s.factions.landlords > 30 ? { district: 'isale' } : null),
    options: [
      {
        id: 'incentive', label: 'Offer a land use charge discount for compliant landlords', cost: 80_000_000,
        description: 'Softens the blow; most stay in the market.',
        effects: [{ type: 'faction', faction: 'landlords', amount: 6 }],
      },
      {
        id: 'firm', label: 'Stand firm', cost: 0,
        description: 'Enforce the law as written. Expect rents to creep up.',
        effects: [{ type: 'rentIndex', district: 'event', amount: 0.05 }, { type: 'faction', faction: 'landlords', amount: -8 }],
      },
    ],
  },
);

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
