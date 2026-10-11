export function naira(v: number, opts: { sign?: boolean; precise?: boolean } = {}): string {
  const s = v < 0 ? '−' : opts.sign ? '+' : '';
  const a = Math.abs(v);
  let body: string;
  if (a >= 1e9) body = `${(a / 1e9).toFixed(2)}bn`;
  else if (a >= 1e6) body = `${(a / 1e6).toFixed(a >= 1e8 || !opts.precise ? 0 : 1)}m`;
  else if (a >= 1e3) body = `${Math.round(a / 1e3)}k`;
  else body = `${Math.round(a)}`;
  return `${s}₦${body}`;
}

export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;
export const mins = (v: number) => `${Math.round(v)} min`;
export const hours = (rel: number) => `${(rel * 24).toFixed(1)} h/day`;

export function trendClass(delta: number, higherIsBetter = true): string {
  if (Math.abs(delta) < 1e-6) return '';
  return (delta > 0) === higherIsBetter ? 'delta-up' : 'delta-down';
}

export function levelColor(v: number): string {
  if (v >= 0.66) return '#39c47a';
  if (v >= 0.4) return '#f2b33d';
  return '#ef6a4c';
}
