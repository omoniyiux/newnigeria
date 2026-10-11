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
];

export const DEFAULT_POLICIES: Policies = {
  taxRate: 0.04,
  serviceBudget: 1,
  maintenanceBudget: 0.8,
  procurementReform: false,
  fareSubsidy: 0,
};
