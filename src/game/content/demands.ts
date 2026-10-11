import type { DistrictId, EventOptionEffect, FactionId, GameState } from '../domain/types';

export interface PortraitSpec {
  skin: string;
  outfit: string;
  accent: string;
  head: 'gele' | 'fila' | 'cap' | 'hijab' | 'police' | 'none' | 'braids' | 'beret';
  female: boolean;
  beard?: boolean;
  glasses?: boolean;
}

export interface DemandReward {
  label: string;
  effects: EventOptionEffect[];
}

export interface DemandDef {
  id: string;
  faction: FactionId;
  district: DistrictId;
  /** Fictional character. Titles describe common Lagos roles, not real office holders. */
  giver: { name: string; role: string; portrait: PortraitSpec };
  title: string;
  body: string;
  task: string;
  weeksToAccept: number;
  weeksToComplete: number;
  offerWhen: (s: GameState) => boolean;
  progress: (s: GameState) => { value: number; done: boolean; text: string };
  rewards: DemandReward[];
  decline: DemandReward;
  fail: DemandReward;
}

export const FACTIONS: Record<FactionId, { label: string; note: string }> = {
  traders: { label: 'Market traders', note: 'Market women and shop owners, led by the Iyaloja.' },
  transport: { label: 'Transport workers', note: 'Danfo, keke and okada drivers and their unions.' },
  residents: { label: 'Residents associations', note: 'Tenants and landlord-tenant groups across the mainland.' },
  landlords: { label: 'Landlords', note: 'Property owners and their associations.' },
  police: { label: 'Police command', note: 'The divisional police leadership. Policing is a federal responsibility.' },
  youth: { label: 'Young people', note: 'Students, tech workers, artisans and job seekers.' },
  business: { label: 'Business community', note: 'Logistics firms, banks, estate developers and employers.' },
  waterside: { label: 'Waterside communities', note: 'Fishing families and traditional leaders on the lagoon.' },
  farmers: { label: 'Farmers', note: 'Cooperatives on the Ikorodu road and the outskirts who feed the city.' },
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const below = (v: number, target: number, start: number) => clamp01((start - v) / Math.max(0.01, start - target));

export const DEMANDS: DemandDef[] = [
  {
    id: 'oshodi_agbero',
    faction: 'traders',
    district: 'oja',
    giver: { name: 'Alhaja Folake Adebayo', role: 'Iyaloja, Oyingbo Market', portrait: { skin: '#6b4430', outfit: '#7b2f86', accent: '#f2c230', head: 'gele', female: true } },
    title: 'End agbero levies at Oyingbo and Iddo',
    body:
      'Governor, my women pay touts five times before they even open their stalls: loading, "security", "union", parking, and "settlement". Every naira they take is a naira our children do not eat. Give us one receipted levy and drive these collectors out.',
    task: 'Adopt cashless park levies and bring Ebute Metta extortion below 40%',
    weeksToAccept: 10,
    weeksToComplete: 40,
    offerWhen: (s) => s.tick >= 3,
    progress: (s) => {
      const e = s.districts.oja.extortion;
      return { value: s.policies.parkReform ? below(e, 0.4, 0.74) : 0, done: s.policies.parkReform && e < 0.4, text: `Ebute Metta extortion ${Math.round(e * 100)}% (target under 40%)` };
    },
    rewards: [
      { label: 'Traders rally behind you (+8 trust in Ebute Metta)', effects: [{ type: 'trust', district: 'oja', amount: 8 }] },
      { label: 'Market boom for a year (+6% business health)', effects: [{ type: 'modifier', target: 'business', district: 'oja', amount: 0.06, weeks: 52 }] },
    ],
    decline: { label: 'Traders feel abandoned', effects: [{ type: 'trust', district: 'oja', amount: -4 }] },
    fail: { label: 'Traders lose faith', effects: [{ type: 'trust', district: 'oja', amount: -6 }] },
  },
  {
    id: 'apapa_checkpoints',
    faction: 'business',
    district: 'ironworks',
    giver: { name: 'Alhaji Musa Danladi', role: 'Chairman, Apapa truck owners association', portrait: { skin: '#5a3a26', outfit: '#e8e2d6', accent: '#2a66b3', head: 'cap', female: false, beard: true } },
    title: 'Stop checkpoint extortion on the port roads',
    body:
      'From the terminal gate to Ikorodu Road my drivers meet a dozen checkpoints. At each one somebody must "drop something". A container that should move in a day takes a week. Help us clean up these roads and the logistics companies will invest.',
    task: 'Adopt the police accountability programme and cut harassment in Apapa below 35%',
    weeksToAccept: 10,
    weeksToComplete: 44,
    offerWhen: (s) => s.tick >= 8,
    progress: (s) => {
      const h = s.districts.ironworks.harassment;
      return { value: s.policies.policeAccountability ? below(h, 0.35, 0.7) : 0, done: s.policies.policeAccountability && h < 0.35, text: `Apapa police harassment ${Math.round(h * 100)}% (target under 35%)` };
    },
    rewards: [
      { label: 'Logistics firms pledge ₦300m', effects: [{ type: 'treasury', amount: 300_000_000 }] },
      { label: 'Port business confidence (+8% for a year)', effects: [{ type: 'modifier', target: 'business', district: 'ironworks', amount: 0.08, weeks: 52 }] },
    ],
    decline: { label: 'Business community cools on you', effects: [{ type: 'trust', district: 'ironworks', amount: -3 }] },
    fail: { label: 'Investors look elsewhere', effects: [{ type: 'trust', district: 'ironworks', amount: -5 }, { type: 'modifier', target: 'business', district: 'ironworks', amount: -0.05, weeks: 26 }] },
  },
  {
    id: 'makoko_school',
    faction: 'waterside',
    district: 'ebute',
    giver: { name: 'Chief Sewanu Hunsu', role: 'Baálẹ̀ of Makoko', portrait: { skin: '#4a2e1e', outfit: '#f2f0ea', accent: '#c8372d', head: 'fila', female: false, beard: true } },
    title: 'A school for Makoko’s children',
    body:
      'Our children paddle across the lagoon to find a classroom, and many stop going. We are not asking for charity. We are asking for what every community in Lagos is owed: a public school we can reach on foot or by canoe.',
    task: 'Raise school access in Makoko to 50%',
    weeksToAccept: 12,
    weeksToComplete: 80,
    offerWhen: (s) => s.tick >= 10,
    progress: (s) => {
      const a = s.metrics.districts.ebute.schoolAccess;
      return { value: clamp01((a - 0.2) / 0.3), done: a >= 0.5, text: `Makoko school access ${Math.round(a * 100)}% (target 50%)` };
    },
    rewards: [
      { label: 'The community trusts you (+10 low income trust in Makoko)', effects: [{ type: 'trust', district: 'ebute', group: 'low', amount: 10 }] },
      { label: 'A reputation for keeping promises (+5% integrity)', effects: [{ type: 'integrity', amount: 0.05 }] },
    ],
    decline: { label: 'Makoko feels ignored again', effects: [{ type: 'trust', district: 'ebute', group: 'low', amount: -5 }] },
    fail: { label: 'Another broken promise', effects: [{ type: 'trust', district: 'ebute', amount: -7 }] },
  },
  {
    id: 'yaba_rent',
    faction: 'residents',
    district: 'iwaju',
    giver: { name: 'Chidinma Okafor', role: 'Secretary, Yaba tenants association', portrait: { skin: '#7e5236', outfit: '#1f8a55', accent: '#f2f0ea', head: 'braids', female: true, glasses: true } },
    title: 'Two years’ rent upfront must end',
    body:
      'Young workers in Yaba borrow at crazy interest just to pay two years in advance, plus agency fee, legal fee and caution fee. The law already limits this. Enforce it and our members will remember who stood with them.',
    task: 'Enforce the tenancy law on rent advance',
    weeksToAccept: 8,
    weeksToComplete: 16,
    offerWhen: (s) => s.tick >= 14,
    progress: (s) => ({ value: s.policies.tenancyLaw ? 1 : 0, done: s.policies.tenancyLaw, text: s.policies.tenancyLaw ? 'Tenancy law enforced' : 'Tenancy law not yet enforced' }),
    rewards: [
      { label: 'Renters across Yaba back you (+6 trust)', effects: [{ type: 'trust', district: 'iwaju', group: 'low', amount: 6 }, { type: 'trust', district: 'iwaju', group: 'middle', amount: 6 }] },
      { label: 'Young voters city-wide (+3 low income trust everywhere)', effects: [{ type: 'trust', district: 'all', group: 'low', amount: 3 }] },
    ],
    decline: { label: 'Tenants feel dismissed', effects: [{ type: 'trust', district: 'iwaju', group: 'middle', amount: -4 }] },
    fail: { label: 'Tenants feel betrayed', effects: [{ type: 'trust', district: 'iwaju', amount: -5 }] },
  },
  {
    id: 'surulere_billing',
    faction: 'residents',
    district: 'isale',
    giver: { name: 'Mrs. Ngozi Eze', role: 'Chair, Surulere residents association', portrait: { skin: '#6e4630', outfit: '#2a66b3', accent: '#f2c230', head: 'gele', female: true } },
    title: 'Stop estimated billing',
    body:
      'We sit in darkness and the DisCo still sends a bill as if we had light all month. They call it estimated billing; we call it robbery. Put meters in every house so we pay for what we use.',
    task: 'Complete a prepaid meter roll-out in Surulere',
    weeksToAccept: 10,
    weeksToComplete: 36,
    offerWhen: (s) => s.tick >= 18,
    progress: (s) => {
      const p = s.projects.find((x) => x.defId === 'prepaid_meters' && x.district === 'isale' && x.stage !== 'cancelled');
      const done = s.districts.isale.meters;
      return { value: done ? 1 : p ? 0.5 : 0, done, text: done ? 'Meters installed' : p ? 'Meter roll-out under way' : 'No meter project yet' };
    },
    rewards: [
      { label: 'Surulere households thank you (+6 trust)', effects: [{ type: 'trust', district: 'isale', amount: 6 }] },
      { label: 'DisCo co-funds network repairs (+8% network condition)', effects: [{ type: 'condition', target: 'networkCondition', district: 'isale', amount: 0.08 }] },
    ],
    decline: { label: 'Residents grumble', effects: [{ type: 'trust', district: 'isale', amount: -3 }] },
    fail: { label: 'Bills keep coming, so does anger', effects: [{ type: 'trust', district: 'isale', amount: -5 }] },
  },
  {
    id: 'lekki_okada',
    faction: 'business',
    district: 'estate',
    giver: { name: 'Mr. Babatunde Coker', role: 'Chairman, Akoka residents association', portrait: { skin: '#5a3a26', outfit: '#1c2a3a', accent: '#f2f0ea', head: 'none', female: false, glasses: true } },
    title: 'Ban okadas from our roads',
    body:
      'Every week another accident at our junctions. Riders without helmets, against traffic, with three passengers. The estates want okadas off the main roads. We know some people depend on them, but safety must come first.',
    task: 'Adopt the okada ban on major roads',
    weeksToAccept: 8,
    weeksToComplete: 12,
    offerWhen: (s) => s.tick >= 24,
    progress: (s) => ({ value: s.policies.okadaBan ? 1 : 0, done: s.policies.okadaBan, text: s.policies.okadaBan ? 'Okada ban in force' : 'Okadas still on main roads' }),
    rewards: [
      { label: 'Estates back you (+6 high income trust)', effects: [{ type: 'trust', district: 'all', group: 'high', amount: 6 }] },
      { label: 'Developers invest ₦200m', effects: [{ type: 'treasury', amount: 200_000_000 }] },
    ],
    decline: { label: 'Estate residents unhappy', effects: [{ type: 'trust', district: 'all', group: 'high', amount: -3 }] },
    fail: { label: 'Estates feel ignored', effects: [{ type: 'trust', district: 'all', group: 'high', amount: -4 }] },
  },
  {
    id: 'yaba_youth',
    faction: 'youth',
    district: 'iwaju',
    giver: { name: 'Amaka Nwosu', role: 'Founder of a Yaba tech hub', portrait: { skin: '#7e5236', outfit: '#e36a2e', accent: '#1c1c1c', head: 'braids', female: true } },
    title: 'Jobs, not touting, for young people',
    body:
      'Too many boys around the bus stops have no work except collecting from drivers. Train them: coding, solar installation, driving, tailoring. Our hub will place graduates if the government runs the programme.',
    task: 'Complete a youth skills programme in Yaba or Makoko',
    weeksToAccept: 10,
    weeksToComplete: 40,
    offerWhen: (s) => s.tick >= 20,
    progress: (s) => {
      const done = s.districts.iwaju.youthProgramme || s.districts.ebute.youthProgramme;
      const going = s.projects.some((p) => p.defId === 'youth_skills' && (p.district === 'iwaju' || p.district === 'ebute') && p.stage !== 'cancelled');
      return { value: done ? 1 : going ? 0.5 : 0, done, text: done ? 'Programme completed' : going ? 'Programme under way' : 'Not started' };
    },
    rewards: [
      { label: 'Tech investors fund ₦150m', effects: [{ type: 'treasury', amount: 150_000_000 }] },
      { label: 'Young people believe in you (+5 low income trust everywhere)', effects: [{ type: 'trust', district: 'all', group: 'low', amount: 5 }] },
    ],
    decline: { label: 'Young people disengage', effects: [{ type: 'trust', district: 'iwaju', group: 'low', amount: -4 }] },
    fail: { label: 'Promises without jobs', effects: [{ type: 'trust', district: 'all', group: 'low', amount: -3 }] },
  },
  {
    id: 'oshodi_drains',
    faction: 'transport',
    district: 'oja',
    giver: { name: 'Comrade Ganiyu Lawal', role: 'Branch chairman, danfo drivers’ union', portrait: { skin: '#4a2e1e', outfit: '#f2c230', accent: '#1c1c1c', head: 'beret', female: false, beard: true } },
    title: 'Clear Ebute Metta’s drains before the rains',
    body:
      'Every rainy season the drains under the bridge fill with refuse and the whole motor park floods. Our buses stand in water for days. Fix the drains properly this time, not just for the cameras.',
    task: 'Raise drainage in Ebute Metta to 60%',
    weeksToAccept: 8,
    weeksToComplete: 30,
    offerWhen: (s) => s.tick >= 6 && s.tick % 52 < 30,
    progress: (s) => {
      const d = s.districts.oja.drainageCondition;
      return { value: clamp01((d - 0.42) / 0.18), done: d >= 0.6, text: `Ebute Metta drainage ${Math.round(d * 100)}% (target 60%)` };
    },
    rewards: [
      { label: 'Drivers back you (+5 trust in Ebute Metta)', effects: [{ type: 'trust', district: 'oja', amount: 5 }] },
      { label: 'Union pauses its levy war (−10% extortion in Ebute Metta)', effects: [{ type: 'modifier', target: 'extortion', district: 'oja', amount: -0.1, weeks: 40 }] },
    ],
    decline: { label: 'Drivers threaten a strike', effects: [{ type: 'modifier', target: 'mobility', district: 'oja', amount: 0.15, weeks: 2 }] },
    fail: { label: 'Strike over floods', effects: [{ type: 'modifier', target: 'mobility', district: 'all', amount: 0.15, weeks: 3 }] },
  },
  {
    id: 'police_welfare',
    faction: 'police',
    district: 'iwaju',
    giver: { name: 'CSP Ibrahim Yusuf', role: 'Divisional police officer', portrait: { skin: '#5a3a26', outfit: '#1c2a4a', accent: '#c9962f', head: 'police', female: false } },
    title: 'Patrol vehicles and officer welfare',
    body:
      'My officers buy their own fuel and wait months for allowances. Hungry policemen are easier to corrupt. If the district supports our welfare and vehicles, I will personally enforce the checkpoint rules.',
    task: 'Keep the public service budget at 110% or more',
    weeksToAccept: 8,
    weeksToComplete: 20,
    offerWhen: (s) => s.tick >= 30,
    progress: (s) => ({ value: clamp01((s.policies.serviceBudget - 0.9) / 0.2), done: s.policies.serviceBudget >= 1.1, text: `Service budget ${Math.round(s.policies.serviceBudget * 100)}% (target 110%)` }),
    rewards: [
      { label: 'Checkpoints cleaned up (−15% harassment everywhere for a year)', effects: [{ type: 'modifier', target: 'harassment', district: 'all', amount: -0.15, weeks: 52 }] },
      { label: 'Safer streets (+3 trust everywhere)', effects: [{ type: 'trust', district: 'all', amount: 3 }] },
    ],
    decline: { label: 'Police command uncooperative', effects: [{ type: 'modifier', target: 'harassment', district: 'all', amount: 0.06, weeks: 26 }] },
    fail: { label: 'Officers return to the old ways', effects: [{ type: 'modifier', target: 'harassment', district: 'all', amount: 0.08, weeks: 26 }] },
  },
  {
    id: 'makoko_power',
    faction: 'waterside',
    district: 'ebute',
    giver: { name: 'Mama Rebecca Kpogbe', role: 'Leader, fish smokers cooperative', portrait: { skin: '#4a2e1e', outfit: '#c8372d', accent: '#f2c230', head: 'gele', female: true } },
    title: 'Light for the fish smokers',
    body:
      'We smoke fish through the night with generator light, and fuel takes all our profit. Bring steady power to Makoko and our cooperative will employ twice as many women.',
    task: 'Raise Makoko power reliability to 50%',
    weeksToAccept: 10,
    weeksToComplete: 60,
    offerWhen: (s) => s.tick >= 16,
    progress: (s) => {
      const r = s.metrics.districts.ebute.powerReliability;
      return { value: clamp01((r - 0.33) / 0.17), done: r >= 0.5, text: `Makoko power ${Math.round(r * 24)} h/day (target 12 h/day)` };
    },
    rewards: [
      { label: 'Cooperative expands (+8% business health in Makoko)', effects: [{ type: 'modifier', target: 'business', district: 'ebute', amount: 0.08, weeks: 104 }] },
      { label: 'Women across the lagoon back you (+7 trust in Makoko)', effects: [{ type: 'trust', district: 'ebute', amount: 7 }] },
    ],
    decline: { label: 'Disappointment on the waterside', effects: [{ type: 'trust', district: 'ebute', amount: -3 }] },
    fail: { label: 'Another year of generators', effects: [{ type: 'trust', district: 'ebute', amount: -5 }] },
  },
];

DEMANDS.push({
  id: 'farm_to_market',
  faction: 'farmers',
  district: 'oja',
  giver: { name: 'Baba Adewale Ogunleye', role: 'Chairman, Ikorodu road farmers cooperative', portrait: { skin: '#4a2e1e', outfit: '#8a6a45', accent: '#f2f0ea', head: 'fila', female: false, beard: true } },
  title: 'Let our produce reach the market',
  body:
    'Our tomatoes and yams leave the farm fresh, but by the time the lorry passes ten checkpoints and pays “roger” at each one, the price has doubled and half the load is spoiled. Clean up the road into Oyingbo and Lagos families will eat cheaper.',
  task: 'Bring the food price index down to 1.00 or below',
  weeksToAccept: 10,
  weeksToComplete: 52,
  offerWhen: (s) => s.tick >= 12,
  progress: (s) => {
    const f = s.metrics.city.foodPrice;
    return { value: Math.max(0, Math.min(1, (1.06 - f) / 0.06)), done: f <= 1.0, text: `Food price index ${f.toFixed(2)} (target 1.00)` };
  },
  rewards: [
    { label: 'Cooperative supplies school feeding (+4 low income trust everywhere)', effects: [{ type: 'trust', district: 'all', group: 'low', amount: 4 }] },
    { label: 'A bumper season: food 5% cheaper for a year', effects: [{ type: 'modifier', target: 'foodPrice', district: 'all', amount: -0.05, weeks: 52 }] },
  ],
  decline: { label: 'Farmers feel ignored', effects: [{ type: 'faction', faction: 'farmers', amount: -6 }] },
  fail: { label: 'Food stays dear', effects: [{ type: 'trust', district: 'all', group: 'low', amount: -3 }] },
});

export const DEMAND_BY_ID: Record<string, DemandDef> = Object.fromEntries(DEMANDS.map((d) => [d.id, d]));
