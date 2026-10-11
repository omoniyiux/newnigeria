import type { GameState, Metrics } from '../domain/types';
import { DISTRICTS } from '../content/districts';
import { DISTRICT_IDS } from '../domain/types';

export interface ScoreLine {
  id: string;
  label: string;
  baseline: number;
  current: number;
  /** Formatted values for display. */
  baselineText: string;
  currentText: string;
  /** 0..100 score for this dimension. */
  score: number;
  better: boolean | null;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const naira = (v: number) => `₦${Math.round(v / 1000)}k`;

function lineFor(id: string, label: string, b: number, c: number, fmt: (v: number) => string, score: number, higherIsBetter = true): ScoreLine {
  const diff = c - b;
  const better = Math.abs(diff) < 1e-3 ? null : higherIsBetter ? diff > 0 : diff < 0;
  return { id, label, baseline: b, current: c, baselineText: fmt(b), currentText: fmt(c), score: Math.max(0, Math.min(100, score)), better };
}

export function scorecard(state: GameState): ScoreLine[] {
  const b: Metrics = state.baseline;
  const m: Metrics = state.metrics;
  const fiscal = state.finance.treasury - state.finance.debt;
  const fiscalBase = 0;
  const fairnessB = b.city.inequalityRatio;
  const fairnessC = m.city.inequalityRatio;
  return [
    lineFor('power', 'Service reliability (power)', b.city.powerReliability, m.city.powerReliability, pct, m.city.powerReliability * 100),
    lineFor('purchasing', 'Household purchasing power', b.city.purchasingPower, m.city.purchasingPower, naira, 50 + ((m.city.purchasingPower - b.city.purchasingPower) / Math.max(1, Math.abs(b.city.purchasingPower))) * 150),
    lineFor('housing', 'Housing affordability', b.city.affordability, m.city.affordability, pct, m.city.affordability * 100),
    lineFor('mobility', 'Average commute', b.city.commuteMin, m.city.commuteMin, (v) => `${Math.round(v)} min`, 100 - (m.city.commuteMin - 25) * 1.4, false),
    lineFor('employment', 'Employment', b.city.employment, m.city.employment, pct, (m.city.employment - 0.5) * 200),
    lineFor('health', 'Clinic access', b.city.clinicAccess, m.city.clinicAccess, pct, m.city.clinicAccess * 100),
    lineFor('education', 'School access', b.city.schoolAccess, m.city.schoolAccess, pct, m.city.schoolAccess * 100),
    lineFor('fiscal', 'Fiscal health (cash minus debt)', fiscalBase + state.baselineTreasury, fiscal, (v) => `₦${(v / 1e9).toFixed(2)}bn`, 50 + (fiscal / Math.max(1, state.baselineTreasury)) * 30),
    lineFor('trust', 'Public trust', b.city.approval / 100, m.city.approval / 100, pct, m.city.approval),
    lineFor('fairness', 'Fairness (high vs low income gap)', fairnessB, fairnessC, (v) => `${v.toFixed(1)}×`, 100 - (fairnessC - 2) * 8, false),
  ];
}

export function overallScore(lines: ScoreLine[]): number {
  return Math.round(lines.reduce((s, l) => s + l.score, 0) / lines.length);
}

export function grade(score: number): string {
  if (score >= 75) return 'Transformational';
  if (score >= 62) return 'Strong delivery';
  if (score >= 50) return 'Steady progress';
  if (score >= 38) return 'Mixed record';
  return 'Difficult term';
}

/** Short narrative recap assembled from what actually happened. */
export function narrative(state: GameState): string[] {
  const out: string[] = [];
  const completed = state.projects.filter((p) => p.stage === 'operational');
  const spent = state.projects.reduce((s, p) => s + p.spent + p.leaked, 0);
  const leaked = state.projects.reduce((s, p) => s + p.leaked, 0);
  out.push(
    `Your administration approved ${state.projects.length} projects and completed ${completed.length}, spending ₦${(spent / 1e9).toFixed(2)}bn on capital works.`,
  );
  if (spent > 0) {
    out.push(
      `An estimated ₦${Math.round(leaked / 1e6)}m (${Math.round((leaked / spent) * 100)}%) was lost to procurement leakage${state.policies.procurementReform ? ', with open procurement reform in place by the end of the term' : '. Open procurement was never adopted'}.`,
    );
  }
  const floods = state.log.filter((l) => l.text.startsWith('Flooding in')).length;
  if (floods > 0) out.push(`The district flooded ${floods} time${floods > 1 ? 's' : ''} during the term.`);
  let best = DISTRICT_IDS[0];
  let worst = DISTRICT_IDS[0];
  for (const id of DISTRICT_IDS) {
    const delta = state.metrics.districts[id].trustAvg - state.baseline.districts[id].trustAvg;
    const bestDelta = state.metrics.districts[best].trustAvg - state.baseline.districts[best].trustAvg;
    const worstDelta = state.metrics.districts[worst].trustAvg - state.baseline.districts[worst].trustAvg;
    if (delta > bestDelta) best = id;
    if (delta < worstDelta) worst = id;
  }
  out.push(`Trust grew most in ${DISTRICTS[best].name} and least in ${DISTRICTS[worst].name}.`);
  const low = state.metrics.city.disposableByGroup.low - state.baseline.city.disposableByGroup.low;
  out.push(
    low >= 0
      ? `Low income households ended the term ₦${Math.round(low / 1000)}k a week better off after essential costs.`
      : `Low income households ended the term ₦${Math.round(-low / 1000)}k a week worse off after essential costs.`,
  );
  const choices = state.eventHistory.length;
  if (choices) out.push(`You made ${choices} decisions on events, from floods to audits.`);
  return out;
}
