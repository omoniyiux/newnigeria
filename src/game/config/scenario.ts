import type { GameState } from '../domain/types';
import { DISTRICT_IDS, INCOME_GROUPS } from '../domain/types';

export const DISCLOSURE =
  'Naija Reimagined is a fictional alternate-history simulation. Its political setting and simulated outcomes are imagined for gameplay and do not represent real events, endorsements, or predictions.';

export interface ObjectiveDef {
  id: string;
  title: string;
  description: string;
  hint: string;
  evaluate: (s: GameState) => { done: boolean; progress: number };
}

export interface ScenarioConfig {
  id: string;
  name: string;
  subtitle: string;
  /** Alternate-timeline national premise. Kept separate from simulation rules. */
  presidency: { name: string; premise: string };
  startYear: number;
  weeks: number;
  seed: number;
  treasuryMultiplier: number;
  objectives: ObjectiveDef[];
  tutorial: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const OBJECTIVES: ObjectiveDef[] = [
  {
    id: 'diagnose',
    title: 'Diagnose three service gaps',
    description: 'Inspect three struggling assets: an overloaded transformer, a stretched clinic, a weak drain or a crumbling road.',
    hint: 'Turn on the Power or Services overlay, then click red or amber buildings.',
    evaluate: (s) => ({ done: s.inspected.length >= 3, progress: clamp01(s.inspected.length / 3) }),
  },
  {
    id: 'solvent',
    title: 'Stay solvent for 12 weeks',
    description: 'Keep the treasury positive without falling into a fiscal crisis for 12 weeks in a row.',
    hint: 'Watch the weekly balance in the Budget panel. Borrowing is allowed, crisis is not.',
    evaluate: (s) => ({ done: s.finance.weeksSolvent >= 12, progress: clamp01(s.finance.weeksSolvent / 12) }),
  },
  {
    id: 'power',
    title: 'Raise power reliability by 10 points',
    description: 'Lift average grid reliability 10 percentage points above where you started, with a non-negative weekly balance.',
    hint: 'Transformer upgrades, feeder rehabilitation and solar mini-grids all help. Maintenance keeps gains.',
    evaluate: (s) => {
      const gain = s.metrics.city.powerReliability - s.baseline.city.powerReliability;
      return { done: gain >= 0.1 && s.finance.lastLedger.net >= -5_000_000, progress: clamp01(gain / 0.1) };
    },
  },
  {
    id: 'commute',
    title: 'Cut one group’s commute by 10%',
    description: 'Reduce the average commute of low, middle or high income households by at least 10%.',
    hint: 'Bus services help low income commuters most. Road works make traffic worse before it gets better.',
    evaluate: (s) => {
      let best = 0;
      for (const g of INCOME_GROUPS) {
        let now = 0, base = 0, n = 0;
        for (const id of DISTRICT_IDS) {
          const hh = s.metrics.districts[id].households[g];
          now += s.metrics.districts[id].commuteMin[g] * hh;
          base += s.baseline.districts[id].commuteMin[g] * hh;
          n += hh;
        }
        if (n > 0 && base > 0) best = Math.max(best, 1 - now / base);
      }
      return { done: best >= 0.1, progress: clamp01(best / 0.1) };
    },
  },
  {
    id: 'service',
    title: 'Upgrade a public service without displacement',
    description: 'Complete a clinic or school upgrade, or build a new one, without displacing existing residents.',
    hint: 'Select a clinic or school and choose an upgrade in the inspector.',
    evaluate: (s) => {
      const displaced = s.eventHistory.some((e) => e.defId === 'developer_offer' && e.optionId === 'accept');
      const done = s.projects.some((p) => p.stage === 'operational' && ['clinic_upgrade', 'school_upgrade', 'new_clinic', 'new_school'].includes(p.defId));
      const started = s.projects.some((p) => p.stage !== 'cancelled' && ['clinic_upgrade', 'school_upgrade', 'new_clinic', 'new_school'].includes(p.defId));
      return { done: done && !displaced, progress: done ? 1 : started ? 0.5 : 0 };
    },
  },
  {
    id: 'audit',
    title: 'Publish a project audit',
    description: 'Commission and publish an independent audit of a project so residents can see where money went.',
    hint: 'Open the Audit panel and publish an audit for any approved project.',
    evaluate: (s) => {
      const done = s.projects.some((p) => p.audit === 'published');
      return { done, progress: done ? 1 : 0 };
    },
  },
];

export const SCENARIOS: Record<string, ScenarioConfig> = {
  lagos_transformation: {
    id: 'lagos_transformation',
    name: 'Lagos Transformation',
    subtitle: 'Chapter 1: one district, one four-year term',
    presidency: {
      name: 'Peter Obi',
      premise:
        'In this alternate timeline Peter Obi is President of the Federal Republic of Nigeria. Federal agencies in the game are fictional and no real statements or actions are depicted.',
    },
    startYear: 2027,
    weeks: 208,
    seed: 20270101,
    treasuryMultiplier: 1,
    objectives: OBJECTIVES,
    tutorial: true,
  },
  sandbox: {
    id: 'sandbox',
    name: 'Sandbox',
    subtitle: 'Same district, bigger budget, no time limit pressure',
    presidency: {
      name: 'Peter Obi',
      premise: 'Alternate-timeline setting as in Chapter 1. Use the sandbox to experiment freely.',
    },
    startYear: 2027,
    weeks: 520,
    seed: 777,
    treasuryMultiplier: 2.5,
    objectives: OBJECTIVES,
    tutorial: false,
  },
};

export function formatDate(tick: number, startYear = 2027): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const year = startYear + Math.floor(tick / 52);
  const week = tick % 52;
  const month = Math.min(11, Math.floor((week / 52) * 12));
  return `Wk ${week + 1}, ${months[month]} ${year}`;
}
