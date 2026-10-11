import type { Jurisdiction, Policies } from '../domain/types';

export interface PolicyDef {
  key: keyof Policies;
  name: string;
  kind: 'slider' | 'toggle';
  min?: number;
  max?: number;
  step?: number;
  format: 'percent' | 'level' | 'toggle';
  jurisdiction: Jurisdiction;
  whatChanges: string;
  whoPays: string;
  whoBenefits: string;
  timeToImpact: string;
  risks: string;
  reversal: string;
}

export const POLICIES: PolicyDef[] = [
  {
    key: 'taxRate', name: 'Local levy rate', kind: 'slider', min: 0, max: 0.12, step: 0.005, format: 'percent',
    jurisdiction: 'local',
    whatChanges: 'The share of household income and business turnover collected as local levies.',
    whoPays: 'Households and businesses, scaled by how many actually comply.',
    whoBenefits: 'Everyone who uses the services that revenue pays for.',
    timeToImpact: 'Revenue changes next week. Business health responds over a few months.',
    risks: 'High rates squeeze disposable income, slow business and lower compliance if trust is low.',
    reversal: 'Can be changed at any time. Repeated swings hurt trust.',
  },
  {
    key: 'serviceBudget', name: 'Public service budget', kind: 'slider', min: 0.5, max: 1.5, step: 0.05, format: 'level',
    jurisdiction: 'local',
    whatChanges: 'Staffing, supplies and running costs for clinics, schools, the market and transit.',
    whoPays: 'The treasury, every week.',
    whoBenefits: 'Patients, pupils and traders. Low income households rely on public services most.',
    timeToImpact: 'Service capacity changes next week.',
    risks: 'Below 85% staff may strike. Above 120% gains flatten out.',
    reversal: 'Cuts are quick to make but slow to forgive.',
  },
  {
    key: 'maintenanceBudget', name: 'Infrastructure maintenance', kind: 'slider', min: 0.4, max: 1.6, step: 0.05, format: 'level',
    jurisdiction: 'local',
    whatChanges: 'Routine upkeep of roads, power lines and drains in every district.',
    whoPays: 'The treasury, every week.',
    whoBenefits: 'Everyone, through slower decay of roads, power networks and drainage.',
    timeToImpact: 'Gradual. Conditions drift up or down a little each week.',
    risks: 'Cutting maintenance saves money now and creates expensive failures later.',
    reversal: 'Neglected assets take a long time to recover.',
  },
  {
    key: 'procurementReform', name: 'Open procurement reform', kind: 'toggle', format: 'toggle',
    jurisdiction: 'local',
    whatChanges: 'Open tendering, published contracts and independent cost checks for all projects.',
    whoPays: 'Contractors who relied on inflated bids. Projects take longer while the system beds in.',
    whoBenefits: 'Taxpayers, through less leakage and more credible project delivery.',
    timeToImpact: 'Phases in over about four months. Procurement is slower during the transition.',
    risks: 'Not an instant fix: leakage falls gradually and some delay is unavoidable.',
    reversal: 'Switching it off later damages perceived integrity.',
  },
  {
    key: 'fareSubsidy', name: 'Bus fare support', kind: 'slider', min: 0, max: 0.5, step: 0.05, format: 'percent',
    jurisdiction: 'state',
    whatChanges: 'Pays part of each bus fare on funded routes.',
    whoPays: 'The treasury, per rider.',
    whoBenefits: 'Low and middle income commuters, and drivers through less congestion.',
    timeToImpact: 'Ridership shifts next week.',
    risks: 'Cost grows with ridership. Little effect where bus capacity is scarce.',
    reversal: 'Can be reduced, but riders notice.',
  },
  {
    key: 'policeAccountability', name: 'Police accountability programme', kind: 'toggle', format: 'toggle',
    jurisdiction: 'federal',
    whatChanges: 'Body cameras for patrols, a public complaints desk, published checkpoint locations and joint audits with the divisional police command.',
    whoPays: 'The treasury (about ₦9m a week for equipment, desk staff and the state police trust fund contribution).',
    whoBenefits: 'Drivers, traders, young people and truckers who face roadside bribery and harassment.',
    timeToImpact: 'Harassment falls gradually over several months. Policing is federal, so results are partial.',
    risks: 'Officers may resist. Without follow-through on complaints, trust can fall further.',
    reversal: 'Ending the programme signals that complaints no longer matter.',
  },
  {
    key: 'parkReform', name: 'Cashless park and loading levies', kind: 'toggle', format: 'toggle',
    jurisdiction: 'local',
    whatChanges: 'One receipted daily levy paid by card or transfer at motor parks, bus stops and markets. A register of authorised collectors replaces cash collection by agberos.',
    whoPays: 'Touts who collected unofficial cash levies. Enforcement costs about ₦3m a week.',
    whoBenefits: 'Danfo, keke and okada drivers, traders, and the treasury, which now receives the official levy.',
    timeToImpact: 'Extortion falls over a few months as collectors register. Expect resistance at first.',
    risks: 'Clashes at motor parks; union leaders may lose income and push back.',
    reversal: 'Abandoning it hands the parks back to cash collectors.',
  },
  {
    key: 'tenancyLaw', name: 'Enforce tenancy law on rent advance', kind: 'toggle', format: 'toggle',
    jurisdiction: 'state',
    whatChanges: 'Landlords may not demand more than a year of rent upfront, plus agency and legal fee caps enforced through a tenancy desk.',
    whoPays: 'Landlords lose large lump sums; a tenancy desk costs about ₦2m a week.',
    whoBenefits: 'Low and middle income renters who borrow to pay two years upfront.',
    timeToImpact: 'Effective rent burden eases within weeks for new tenancies.',
    risks: 'Landlords may raise headline rents or withdraw units.',
    reversal: 'Can be relaxed, but renters notice.',
  },
  {
    key: 'okadaBan', name: 'Okada ban on major roads', kind: 'toggle', format: 'toggle',
    jurisdiction: 'state',
    whatChanges: 'Commercial motorcycles are banned from main roads and highways.',
    whoPays: 'Okada riders lose income; low income commuters lose cheap last-mile trips.',
    whoBenefits: 'Fewer road crashes and safer junctions, mostly valued by middle and high income residents.',
    timeToImpact: 'Immediate.',
    risks: 'Longer commutes for the poorest, lost jobs, and enforcement disputes.',
    reversal: 'Can be lifted at any time.',
  },
];

export const DEFAULT_POLICIES: Policies = {
  taxRate: 0.04,
  serviceBudget: 1,
  maintenanceBudget: 0.8,
  procurementReform: false,
  fareSubsidy: 0,
  policeAccountability: false,
  parkReform: false,
  tenancyLaw: false,
  okadaBan: false,
};
