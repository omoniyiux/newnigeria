import { useMemo, useState } from 'react';
import { DISTRICTS } from '../../game/content/districts';
import { PROJECTS, PROJECT_CATEGORIES, JURISDICTION_INFO, type ProjectCategory } from '../../game/content/projects';
import { POLICIES } from '../../game/content/policies';
import { SCENARIOS } from '../../game/config/scenario';
import { BUILDINGS } from '../../game/content/buildings';
import type { DistrictId, GameState, Policies } from '../../game/domain/types';
import { DISTRICT_IDS } from '../../game/domain/types';
import { useGame, type OverlayMode } from '../../game/state/gameStore';
import { actSetPolicy } from '../../game/simulation/actions';
import { computeLedger } from '../../game/simulation/budget';
import { previewProject } from '../../game/simulation/projects';
import { focusOn } from '../../rendering/cameraState';
import { buildingCenter } from '../../rendering/BuildingLayer';
import { Bar, Meter, PanelShell, Row, Sparkline } from '../components';
import { Icon } from '../icons';
import { hours, mins, naira, pct } from '../format';
import { ProjectReview } from '../ProjectReview';
import { CELL, HALF } from '../../game/world/grid';

function districtCenter(d: DistrictId): [number, number] {
  const [i0, j0, i1, j1] = DISTRICTS[d].rect;
  return [((i0 + i1) / 2) * CELL - HALF, ((j0 + Math.min(j1, 42)) / 2) * CELL - HALF];
}

interface Gap {
  text: string;
  value: number;
  district: DistrictId;
  overlay: OverlayMode;
}

export function serviceGaps(game: GameState): Gap[] {
  const gaps: Gap[] = [];
  for (const id of DISTRICT_IDS) {
    const m = game.metrics.districts[id];
    const n = DISTRICTS[id].name;
    gaps.push({ text: `${n}: grid power only ${hours(m.powerReliability)}`, value: m.powerReliability, district: id, overlay: 'power' });
    gaps.push({ text: `${n}: clinic access ${pct(m.clinicAccess)}`, value: m.clinicAccess, district: id, overlay: 'services' });
    gaps.push({ text: `${n}: school access ${pct(m.schoolAccess)}`, value: m.schoolAccess, district: id, overlay: 'services' });
    gaps.push({ text: `${n}: traffic ×${m.travelTimeIndex.toFixed(2)}, commute ${mins(m.commuteMin.low)}`, value: 1 - (m.travelTimeIndex - 1) / 0.8, district: id, overlay: 'mobility' });
    gaps.push({ text: `${n}: drainage ${pct(game.districts[id].drainageCondition)}, flood risk ${pct(m.floodRisk)}`, value: 1 - m.floodRisk * 1.4, district: id, overlay: 'flood' });
    if (m.rentBurden.low > 0.25) gaps.push({ text: `${n}: low income rent burden ${pct(m.rentBurden.low)}`, value: 1 - (m.rentBurden.low - 0.15) / 0.32, district: id, overlay: 'housing' });
  }
  return gaps.sort((a, b) => a.value - b.value);
}

export function OverviewPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const setOverlay = useGame((s) => s.setOverlay);
  const c = game.metrics.city;
  const h = game.history.slice(-52);
  const gaps = useMemo(() => serviceGaps(game).slice(0, 4), [game]);
  const defs = SCENARIOS[game.scenarioId]?.objectives ?? [];
  return (
    <PanelShell title="Overview" sub={`${DISTRICT_IDS.length} districts · population ${Math.round(c.population).toLocaleString()}`} onClose={onClose}>
      <div className="section">
        <h3>Biggest service gaps</h3>
        {gaps.map((g) => (
          <div className="row" key={g.text}>
            <span style={{ fontSize: 12.5 }}>{g.text}</span>
            <button
              className="btn small"
              onClick={() => {
                const [x, z] = districtCenter(g.district);
                focusOn(x, z, 170);
                setOverlay(g.overlay);
              }}
            >
              Show
            </button>
          </div>
        ))}
      </div>
      <div className="section">
        <h3>Trends over the last year</h3>
        {[
          ['Approval', h.map((p) => p.approval), pct(c.approval / 100), '#a98be8'],
          ['Treasury', h.map((p) => p.treasury), naira(game.finance.treasury), '#f2b33d'],
          ['Power', h.map((p) => p.power), pct(c.powerReliability), '#f2c230'],
          ['Commute', h.map((p) => p.commute), mins(c.commuteMin), '#4fb3e0'],
          ['Employment', h.map((p) => p.employment), pct(c.employment), '#2fbf71'],
        ].map(([label, values, text, color]) => (
          <div key={label as string} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 70px', alignItems: 'center', gap: 10, padding: '3px 0' }}>
            <span className="hint" style={{ margin: 0 }}>{label as string}</span>
            <Sparkline values={values as number[]} width={180} height={26} color={color as string} />
            <b className="num" style={{ textAlign: 'right', fontSize: 13 }}>{text as string}</b>
          </div>
        ))}
      </div>
      <div className="section">
        <h3>Approval by income group</h3>
        <Meter label="Low income" value={c.approvalByGroup.low / 100} color="#a98be8" />
        <Meter label="Middle income" value={c.approvalByGroup.middle / 100} color="#a98be8" />
        <Meter label="High income" value={c.approvalByGroup.high / 100} color="#a98be8" />
        <p className="hint">Approval differs by group and district. Averages can rise while one group falls behind.</p>
      </div>
      <div className="section">
        <h3>Objectives</h3>
        {defs.map((d) => {
          const o = game.objectives.find((x) => x.id === d.id);
          return (
            <div key={d.id} style={{ padding: '6px 0' }}>
              <div className="row" style={{ padding: 0 }}>
                <b style={{ fontSize: 13 }}>{d.title}</b>
                <span className={`chip ${o?.done ? 'green' : ''}`}>{o?.done ? 'Done' : pct(o?.progress ?? 0)}</span>
              </div>
              <div className="hint" style={{ margin: '2px 0' }}>{d.description}</div>
              {!o?.done && <div className="hint" style={{ margin: 0, color: '#8a5a00' }}>Hint: {d.hint}</div>}
            </div>
          );
        })}
      </div>
    </PanelShell>
  );
}

export function BuildPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const startPlacement = useGame((s) => s.startPlacement);
  const select = useGame((s) => s.select);
  const [cat, setCat] = useState<ProjectCategory>('power');
  const [open, setOpen] = useState<string | null>(null);
  const [district, setDistrict] = useState<DistrictId>('ebute');
  const list = PROJECTS.filter((p) => p.category === cat);
  return (
    <PanelShell title="Build and upgrade" sub="Every project has a cost, a delay, running costs and trade-offs." onClose={onClose}>
      <div className="tabs" role="tablist">
        {PROJECT_CATEGORIES.map((c) => (
          <button key={c.id} className={`tab ${cat === c.id ? 'active' : ''}`} onClick={() => setCat(c.id)} role="tab" aria-selected={cat === c.id}>
            {c.label}
          </button>
        ))}
      </div>
      {list.map((p) => {
        const isOpen = open === p.id;
        const targets = p.mode === 'upgrade' ? game.buildings.filter((b) => p.targetKinds?.includes(b.kind)) : [];
        return (
          <div className="item" key={p.id} data-testid={`build-${p.id}`}>
            <div className="item-head">
              <div style={{ flex: 1 }}>
                <div className="item-title">{p.name}</div>
                <div className="item-sub">{p.short}</div>
              </div>
              <button className="btn small" onClick={() => setOpen(isOpen ? null : p.id)} data-testid={`build-open-${p.id}`}>
                {isOpen ? 'Close' : p.mode === 'place' ? 'Plan' : p.mode === 'upgrade' ? 'Targets' : 'Plan'}
              </button>
            </div>
            <div className="facts num">
              <span>
                <b>{naira(p.cost * (1 - p.costShare))}</b> local share
              </span>
              <span>
                <b>{p.procurementWeeks + p.constructionWeeks + JURISDICTION_INFO[p.jurisdiction].extraWeeks}</b> wks
              </span>
              <span>{p.opCost ? <><b>{naira(p.opCost)}</b>/wk running</> : 'no running cost'}</span>
              <span className="chip">{JURISDICTION_INFO[p.jurisdiction].label}</span>
            </div>
            {isOpen && p.mode === 'place' && (
              <div style={{ marginTop: 8 }}>
                <ul className="list-plain">
                  {p.benefits.map((b) => <li key={b} className="pos">{b}</li>)}
                  {p.risks.map((r) => <li key={r} className="neg">{r}</li>)}
                </ul>
                <p className="hint">Needs a vacant {p.footprint?.join('×')} site{p.requiresArterial ? ' beside a main road' : ''}. No one is displaced.</p>
                <button className="btn primary" onClick={() => startPlacement(p.id)} data-testid={`place-${p.id}`}>
                  <Icon name="build" size={15} /> Choose a site on the map
                </button>
              </div>
            )}
            {isOpen && p.mode === 'upgrade' && (
              <div style={{ marginTop: 6 }}>
                {targets.map((b) => {
                  const pr = previewProject(game, { defId: p.id, targetBuildingId: b.id });
                  return (
                    <div className="row" key={b.id}>
                      <span style={{ fontSize: 12.5 }}>
                        {b.name}
                        <span className="hint"> · {DISTRICTS[b.district].name} · condition {pct(b.condition)} · lvl {b.level}</span>
                      </span>
                      <button
                        className="btn small"
                        disabled={!pr.ok}
                        title={pr.errors[0]}
                        onClick={() => {
                          select({ type: 'building', id: b.id });
                          const [x, z] = buildingCenter(b);
                          focusOn(x, z, 90);
                        }}
                      >
                        {pr.ok ? 'Inspect' : 'Busy'}
                      </button>
                    </div>
                  );
                })}
                <p className="hint">Upgrades are approved from the building inspector, where you can see who it serves.</p>
              </div>
            )}
            {isOpen && p.mode === 'program' && (
              <div style={{ marginTop: 8 }}>
                {p.jurisdiction !== 'federal' && (
                  <div className="tabs">
                    {DISTRICT_IDS.filter((d) => !p.allowedDistricts || p.allowedDistricts.includes(d)).map((d) => (
                      <button key={d} className={`tab ${district === d ? 'active' : ''}`} onClick={() => setDistrict(d)}>
                        {DISTRICTS[d].name}
                      </button>
                    ))}
                  </div>
                )}
                <ProjectReview req={{ defId: p.id, district: p.allowedDistricts && !p.allowedDistricts.includes(district) ? p.allowedDistricts[0] : district }} onDone={() => setOpen(null)} />
              </div>
            )}
          </div>
        );
      })}
    </PanelShell>
  );
}

function policyText(key: keyof Policies, v: number | boolean): string {
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  const def = POLICIES.find((p) => p.key === key)!;
  return def.format === 'percent' ? `${(v * 100).toFixed(1)}%` : `${Math.round(v * 100)}%`;
}

export function PoliciesPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const setPolicy = useGame((s) => s.setPolicy);
  const commit = useGame((s) => s.commitPolicy);
  // Projected change in the weekly balance from moving each slider one step up, all else equal.
  const projections = useMemo(() => {
    const base = computeLedger(game, game.metrics, { construction: 0, leakage: 0, eventCosts: 0 }).net;
    const out: Partial<Record<keyof Policies, number>> = {};
    for (const p of POLICIES) {
      if (p.kind !== 'slider') continue;
      const v = game.policies[p.key] as number;
      if (v + (p.step ?? 0) > (p.max ?? 1)) continue;
      const r = actSetPolicy(game, p.key, (v + (p.step ?? 0)) as never);
      out[p.key] = computeLedger(r.state, r.state.metrics, { construction: 0, leakage: 0, eventCosts: 0 }).net - base;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.tick, game.policies]);
  return (
    <PanelShell title="Policies" sub="Changes take effect next week. Projections assume everything else stays the same." onClose={onClose}>
      {POLICIES.map((p) => {
        const v = game.policies[p.key];
        return (
          <div className="item" key={p.key} data-testid={`policy-${p.key}`}>
            <div className="row" style={{ padding: 0 }}>
              <b style={{ fontSize: 14 }}>{p.name}</b>
              <span className="chip">{JURISDICTION_INFO[p.jurisdiction].label}</span>
            </div>
            {p.kind === 'slider' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 4px' }}>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={v as number}
                  onChange={(e) => setPolicy(p.key, Number(e.target.value) as never)}
                  onPointerUp={() => commit(p.key)}
                  onKeyUp={() => commit(p.key)}
                  style={{ flex: 1, accentColor: '#2fbf71' }}
                  aria-label={p.name}
                  data-testid={`slider-${p.key}`}
                />
                <b className="num" style={{ width: 52, textAlign: 'right' }}>{policyText(p.key, v)}</b>
              </div>
            ) : (
              <div style={{ margin: '8px 0 4px', display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  className={`btn small ${v ? 'primary' : ''}`}
                  onClick={() => {
                    setPolicy(p.key, !v as never);
                    commit(p.key);
                  }}
                  data-testid={`toggle-${p.key}`}
                >
                  {v ? 'In force · click to end' : 'Adopt'}
                </button>
                {p.key === 'procurementReform' && (
                  <span className="hint" style={{ margin: 0 }}>
                    Phase-in {pct(game.finance.reformProgress)} · leakage about {pct(0.22 - 0.15 * game.finance.reformProgress)}
                  </span>
                )}
              </div>
            )}
            <PolicyImpact game={game} k={p.key} />
            {projections[p.key] !== undefined && (
              <p className="hint num" style={{ margin: '0 0 4px' }}>
                One step up changes the weekly balance by <b className={projections[p.key]! >= 0 ? 'pos' : 'neg'}>{naira(projections[p.key]!, { sign: true, precise: true })}</b> right away.
              </p>
            )}
            <details>
              <summary className="hint" style={{ cursor: 'pointer' }}>What it does, who pays, who benefits</summary>
              <p className="hint"><b>What changes:</b> {p.whatChanges}</p>
              <p className="hint"><b>Who pays:</b> {p.whoPays}</p>
              <p className="hint"><b>Who benefits:</b> {p.whoBenefits}</p>
              <p className="hint"><b>Time to impact:</b> {p.timeToImpact}</p>
              <p className="hint"><b>Risks:</b> {p.risks}</p>
              <p className="hint"><b>Reversal:</b> {p.reversal}</p>
            </details>
          </div>
        );
      })}
    </PanelShell>
  );
}

function PolicyImpact({ game, k }: { game: GameState; k: keyof Policies }) {
  const l = game.finance.lastLedger;
  let text = '';
  const p = game.policies;
  if (k === 'taxRate') text = `Levies raised ${naira(l.taxRevenue + l.businessLevy)} last week. Compliance rises with trust.`;
  if (k === 'serviceBudget') text = `Service running costs ${naira(l.operating)}/wk. Staffing level ${pct(Math.min(1.15, Math.pow(p.serviceBudget, 0.7)))}.`;
  if (k === 'maintenanceBudget')
    text = `Maintenance ${naira(l.maintenance)}/wk. At this level infrastructure ${p.maintenanceBudget >= 1.2 ? 'slowly improves' : p.maintenanceBudget >= 1 ? 'decays slowly' : 'decays steadily'}.`;
  if (k === 'procurementReform') text = `Leakage lost ${naira(l.leakage)} last week on ${naira(l.construction)} of works.`;
  if (k === 'fareSubsidy') text = `Fare support cost ${naira(l.subsidies)} last week. Bus share ${pct(Object.values(game.metrics.districts).reduce((s, d) => s + d.transitShare, 0) / 6)}.`;
  return <p className="hint" style={{ margin: '2px 0 4px' }}>{text}</p>;
}

export function BudgetPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const l = game.finance.lastLedger;
  const f = game.finance;
  const h = game.history.slice(-104);
  const revenue: [string, number][] = [
    ['Household levies', l.taxRevenue],
    ['Business levies', l.businessLevy],
    ['State and federal transfers', l.transfers],
  ];
  const costs: [string, number][] = [
    ['Services and staff', l.operating],
    ['Maintenance', l.maintenance],
    ['Construction', l.construction],
    ['Procurement leakage', l.leakage],
    ['Debt service', l.debtService],
    ['Fare support', l.subsidies],
    ['Event decisions', l.eventCosts],
  ];
  const committed = game.projects.filter((p) => p.stage === 'procurement' || p.stage === 'construction').reduce((s, p) => s + Math.max(0, p.budget * 1.0 - p.spent), 0);
  return (
    <PanelShell title="Budget" sub="Last week's accounts. Money is tracked from budget to project to outcome." onClose={onClose}>
      <div className="section">
        <Row k="Treasury" v={naira(f.treasury)} />
        <Row k="Weekly balance" v={naira(l.net, { sign: true, precise: true })} cls={l.net >= 0 ? 'pos' : 'neg'} />
        <Row k="Debt" v={naira(f.debt)} />
        <Row k="Credit still available" v={naira(Math.max(0, f.creditLimit - f.debt))} />
        <Row k="Still to pay on approved projects" v={naira(committed)} />
        {f.inCrisis && <div className="errline"><Icon name="warn" size={14} /> Fiscal crisis: staff unpaid and works paused.</div>}
        <div style={{ marginTop: 8 }}>
          <Sparkline values={h.map((p) => p.treasury)} width={360} height={56} color="#f2b33d" />
          <div className="hint" style={{ margin: '2px 0 0' }}>Treasury over the last two years</div>
        </div>
      </div>
      <div className="section">
        <h3>Revenue</h3>
        {revenue.map(([k, v]) => <Row key={k} k={k} v={naira(v, { precise: true })} />)}
      </div>
      <div className="section">
        <h3>Spending</h3>
        {costs.map(([k, v]) => <Row key={k} k={k} v={naira(v, { precise: true })} cls={k === 'Procurement leakage' && v > 0 ? 'neg' : ''} />)}
      </div>
      <div className="section">
        <h3>Recurring costs by asset</h3>
        <p className="hint">New clinics, schools and bus routes add running costs every week, forever. Cutting the service budget saves money now but reduces what those assets deliver.</p>
        {(['clinic', 'school', 'market', 'transformer'] as const).map((k) => {
          const n = game.buildings.filter((b) => b.kind === k).length;
          return <Row key={k} k={`${BUILDINGS[k].label} ×${n}`} v={`${naira(BUILDINGS[k].opCost * n * game.policies.serviceBudget)}/wk`} />;
        })}
        <Bar value={Math.min(1, l.operating / Math.max(1, l.taxRevenue + l.businessLevy + l.transfers))} color="#ef6a4c" />
        <div className="hint">Running costs use {pct(l.operating / Math.max(1, l.taxRevenue + l.businessLevy + l.transfers))} of recurring revenue.</div>
      </div>
    </PanelShell>
  );
}
