import { BUILDINGS } from '../../game/content/buildings';
import { DISTRICTS } from '../../game/content/districts';
import { EVENT_BY_ID } from '../../game/content/events';
import { DEMAND_BY_ID, FACTIONS } from '../../game/content/demands';
import { JURISDICTION_INFO, PROJECT_BY_ID } from '../../game/content/projects';
import { formatDate } from '../../game/config/scenario';
import type { Project } from '../../game/domain/types';
import { DISTRICT_IDS, INCOME_GROUPS } from '../../game/domain/types';
import { useGame, type OverlayMode } from '../../game/state/gameStore';
import { AUDIT_COST } from '../../game/simulation/actions';
import { fillText } from '../../game/simulation/events';
import { conditionFactor, leakageRate, staffingFactor } from '../../game/simulation/metrics';
import { projectProgress } from '../../game/simulation/projects';
import { focusOn } from '../../rendering/cameraState';
import { buildingCenter } from '../../rendering/BuildingLayer';
import { Bar, Meter, PanelShell, Row } from '../components';
import { Icon } from '../icons';
import { Lagosians } from './Lagosians';
import { hours, levelColor, mins, naira, pct } from '../format';

const G_LABEL = { low: 'Low', middle: 'Middle', high: 'High' } as const;

function OverlayToggle({ mode, label }: { mode: OverlayMode; label: string }) {
  const overlay = useGame((s) => s.overlay);
  const setOverlay = useGame((s) => s.setOverlay);
  return (
    <button className={`btn small ${overlay === mode ? 'primary' : ''}`} onClick={() => setOverlay(overlay === mode ? 'none' : mode)}>
      <Icon name="layers" size={14} /> {overlay === mode ? `Hide ${label}` : `Show ${label} on map`}
    </button>
  );
}

const shortName = (id: (typeof DISTRICT_IDS)[number]) => DISTRICTS[id].name.split(' ')[0];

export function PeoplePanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const c = game.metrics.city;
  const b = game.baseline.city;
  return (
    <PanelShell title="People" sub="Households are modelled in groups by district and income. Figures are weekly." onClose={onClose}>
      <div className="section" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <OverlayToggle mode="housing" label="housing" />
        <OverlayToggle mode="income" label="income" />
        <OverlayToggle mode="trust" label="trust" />
      </div>
      <Lagosians />
      <div className="section">
        <h3>Left after essentials, by group</h3>
        {INCOME_GROUPS.map((g) => {
          const d = c.disposableByGroup[g] - b.disposableByGroup[g];
          return <Row key={g} k={`${G_LABEL[g]} income`} v={<>{naira(c.disposableByGroup[g], { sign: true })} <span className={d >= 0 ? 'pos' : 'neg'}>({naira(d, { sign: true })})</span></>} />;
        })}
        <p className="hint">High income households keep {c.inequalityRatio.toFixed(1)}× what low income households keep after rent, power, transport and food (start: {b.inequalityRatio.toFixed(1)}×).</p>
      </div>
      <div className="section">
        <h3>Low income households by district</h3>
        <table className="data num">
          <thead><tr><th>District</th><th>Homes</th><th>Left</th><th>Rent</th><th>Commute</th><th>Trust</th></tr></thead>
          <tbody>
            {DISTRICT_IDS.map((id) => {
              const m = game.metrics.districts[id];
              return (
                <tr key={id}>
                  <td>{shortName(id)}</td>
                  <td>{Math.round(m.households.low)}</td>
                  <td className={m.disposable.low < 0 ? 'neg' : ''}>{naira(m.disposable.low)}</td>
                  <td>{pct(m.rentBurden.low)}</td>
                  <td>{mins(m.commuteMin.low)}</td>
                  <td>{Math.round(game.districts[id].trust.low)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="section">
        <h3>All groups</h3>
        <table className="data num">
          <thead><tr><th>District</th><th>People</th><th>Crowding</th><th>Jobs L/M/H</th><th>Trust</th></tr></thead>
          <tbody>
            {DISTRICT_IDS.map((id) => {
              const m = game.metrics.districts[id];
              return (
                <tr key={id}>
                  <td>{shortName(id)}</td>
                  <td>{Math.round(m.population).toLocaleString()}</td>
                  <td>{m.crowding.toFixed(2)}</td>
                  <td>{INCOME_GROUPS.map((g) => (m.households[g] > 1 ? Math.round(m.employment[g] * 100) : '·')).join('/')}</td>
                  <td>{Math.round(m.trustAvg)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="hint">Crowding above 1.0 means more households than homes: shared rooms push rents up. Population grows each week, faster where jobs are.</p>
      </div>
    </PanelShell>
  );
}

export function ServicesPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const select = useGame((s) => s.select);
  const staffing = staffingFactor(game.policies.serviceBudget);
  const facilities = game.buildings.filter((b) => BUILDINGS[b.kind].service === 'clinic' || BUILDINGS[b.kind].service === 'school');
  return (
    <PanelShell title="Health and education" sub="Capacity only helps when there are staff and supplies to use it." onClose={onClose}>
      <div className="section"><OverlayToggle mode="services" label="access" /></div>
      <div className="section">
        <h3>Access by district</h3>
        <table className="data num">
          <thead><tr><th>District</th><th>Clinic</th><th>School</th></tr></thead>
          <tbody>
            {DISTRICT_IDS.map((id) => {
              const m = game.metrics.districts[id];
              return (
                <tr key={id}>
                  <td>{DISTRICTS[id].name}</td>
                  <td style={{ color: levelColor(m.clinicAccess) }}>{pct(m.clinicAccess)}</td>
                  <td style={{ color: levelColor(m.schoolAccess) }}>{pct(m.schoolAccess)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="hint">Access counts public capacity in the district, a share of neighbouring capacity, and private or mission providers.</p>
      </div>
      <div className="section">
        <h3>Public facilities · staffing {pct(staffing)}</h3>
        {facilities.map((b) => (
          <div className="row" key={b.id}>
            <span style={{ fontSize: 12.5 }}>
              {b.name}
              <span className="hint"> · {Math.round(b.capacity * conditionFactor(b) * staffing)} {BUILDINGS[b.kind].service === 'school' ? 'places' : 'visits/wk'} · cond. {pct(b.condition)}</span>
            </span>
            <button className="btn small" onClick={() => { select({ type: 'building', id: b.id }); const [x, z] = buildingCenter(b); focusOn(x, z, 80); }}>Inspect</button>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

export function MobilityPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  return (
    <PanelShell title="Mobility" sub="Congestion follows a volume-to-capacity curve: small changes near capacity matter a lot." onClose={onClose}>
      <div className="section"><OverlayToggle mode="mobility" label="traffic" /></div>
      <div className="section">
        <table className="data num">
          <thead><tr><th>District</th><th>Traffic</th><th>Bus share</th><th>Roads</th><th>Commute L/M/H</th></tr></thead>
          <tbody>
            {DISTRICT_IDS.map((id) => {
              const m = game.metrics.districts[id];
              return (
                <tr key={id}>
                  <td>{shortName(id)}</td>
                  <td style={{ color: levelColor(1 - (m.travelTimeIndex - 1) / 0.8) }}>×{m.travelTimeIndex.toFixed(2)}</td>
                  <td>{pct(m.transitShare)}</td>
                  <td>{pct(game.districts[id].roadCondition)}</td>
                  <td>{INCOME_GROUPS.map((g) => Math.round(m.commuteMin[g])).join('/')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="section">
        <h3>What drives commute times</h3>
        <ul className="list-plain">
          <li>Road condition and junction upgrades raise capacity.</li>
          <li>Bus capacity moves trips off the road. Low income commuters gain most.</li>
          <li>Better roads attract more car trips over time (induced demand).</li>
          <li>Works, floods and strikes slow traffic while they last.</li>
        </ul>
        {DISTRICT_IDS.map((id) => {
          const d = game.districts[id];
          return d.latentDemand > 0.02 ? <Row key={id} k={`Induced demand in ${shortName(id)}`} v={`+${pct(d.latentDemand)}`} cls="neg" /> : null;
        })}
      </div>
    </PanelShell>
  );
}

export function UtilitiesPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  return (
    <PanelShell title="Utilities" sub="Power reliability is an in-game estimate combining supply, network condition and maintenance." onClose={onClose}>
      <div className="section" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <OverlayToggle mode="power" label="power" />
        <OverlayToggle mode="flood" label="flood risk" />
      </div>
      <div className="section">
        <Row k="National grid availability" v={pct(game.finance.gridAvailability)} />
        <p className="hint">Bulk supply from the federal transmission operator varies week to week and is outside your control, though you can request a larger allocation.</p>
      </div>
      <div className="section">
        <h3>Electricity by district</h3>
        {DISTRICT_IDS.map((id) => {
          const m = game.metrics.districts[id];
          return (
            <div key={id} style={{ padding: '5px 0' }}>
              <div className="row" style={{ padding: 0 }}>
                <b style={{ fontSize: 13 }}>{DISTRICTS[id].name}</b>
                <span className="num" style={{ fontSize: 12.5 }}>{hours(m.powerReliability)}</span>
              </div>
              <Bar value={m.powerReliability} />
              <div className="hint num" style={{ margin: '3px 0 0' }}>
                Supply {Math.round(m.powerSupply)} / demand {Math.round(m.powerDemand)} · network {pct(game.districts[id].networkCondition)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="section">
        <h3>Drainage and flooding</h3>
        {DISTRICT_IDS.map((id) => (
          <Meter key={id} label={shortName(id)} value={game.districts[id].drainageCondition} text={`risk ${pct(game.metrics.districts[id].floodRisk)}`} />
        ))}
        <p className="hint">The rainy season runs roughly April to October. Flood risk grows as drains silt up and rubbish collects.</p>
      </div>
    </PanelShell>
  );
}

const STAGES = ['Approved', 'Procurement', 'Construction', 'Operational'];

function ProjectCard({ p }: { p: Project }) {
  const game = useGame((s) => s.game!);
  const cancel = useGame((s) => s.cancelProject);
  const def = PROJECT_BY_ID[p.defId];
  const stageIdx = p.stage === 'procurement' ? 1 : p.stage === 'construction' ? 2 : p.stage === 'operational' ? 3 : 0;
  const total = p.spent + p.leaked;
  const variance = total / Math.max(1, p.budget) - 1;
  const elapsed = game.tick - p.startedTick;
  const planned = p.procurementWeeks + p.constructionWeeks;
  const prog = projectProgress(p);
  return (
    <div className="item" data-testid={`project-${p.defId}`}>
      <div className="item-head">
        <div style={{ flex: 1 }}>
          <div className="item-title">{p.name}</div>
          <div className="item-sub">{DISTRICTS[p.district].name} · {JURISDICTION_INFO[p.jurisdiction].label}</div>
        </div>
        <span className={`chip ${p.stage === 'operational' ? 'green' : p.stage === 'cancelled' ? 'coral' : 'gold'}`}>{p.stage === 'cancelled' ? 'Cancelled' : STAGES[stageIdx]}</span>
      </div>
      {p.stage !== 'cancelled' && (
        <>
          <div className="stepper">{STAGES.map((s, i) => <span key={s} className={i < stageIdx ? 'on' : i === stageIdx ? (p.stage === 'operational' ? 'on' : 'cur') : ''} />)}</div>
          <div className="steplabels">{STAGES.map((s) => <span key={s}>{s}</span>)}</div>
        </>
      )}
      <div className="facts num">
        <span>Budget <b>{naira(p.budget)}</b></span>
        <span>Spent <b>{naira(total)}</b> <span className={variance > 0.05 ? 'neg' : ''}>({variance >= 0 ? '+' : ''}{pct(variance)})</span></span>
        {p.stage === 'construction' && <span>Built <b>{pct(prog)}</b></span>}
        <span>Weeks <b>{elapsed}</b> of {planned}{p.delayWeeks > 0 && <span className="neg"> (+{p.delayWeeks} delay)</span>}</span>
        <span>Audit <b>{p.audit === 'none' ? 'not yet' : p.audit}</b></span>
        {p.stage === 'operational' && <span>Delivered <b>{pct(p.benefitFactor)}</b> of plan</span>}
      </div>
      {(p.stage === 'procurement' || p.stage === 'construction') && (
        <div style={{ marginTop: 8 }}>
          <button className="btn small danger" onClick={() => { if (window.confirm(`Cancel ${p.name}? ${naira(total)} already spent cannot be recovered.`)) cancel(p.id); }}>Cancel project</button>
          {def.disruption && p.stage === 'construction' && <span className="hint" style={{ marginLeft: 8 }}>{def.disruption.label} while works continue</span>}
        </div>
      )}
    </div>
  );
}

export function ProjectsPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const setPanel = useGame((s) => s.setPanel);
  const active = game.projects.filter((p) => p.stage === 'procurement' || p.stage === 'construction');
  const done = game.projects.filter((p) => p.stage === 'operational' || p.stage === 'cancelled');
  return (
    <PanelShell title="Projects" sub="From approval through procurement and construction to operation." onClose={onClose}>
      <div className="section">
        <h3>In progress · {active.length}</h3>
        {active.length === 0 && (
          <>
            <p className="hint">No projects under way. The district is inherited: inspect it, then choose what to fix first.</p>
            <button className="btn primary small" onClick={() => setPanel('build')}>Open Build</button>
          </>
        )}
        {active.map((p) => <ProjectCard key={p.id} p={p} />)}
      </div>
      {done.length > 0 && (
        <div className="section">
          <h3>Completed and cancelled · {done.length}</h3>
          {[...done].reverse().map((p) => <ProjectCard key={p.id} p={p} />)}
        </div>
      )}
    </PanelShell>
  );
}

export function EventsPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  return (
    <PanelShell title="Demands and news" sub="Requests from Lagos communities, your decisions, and what happened." onClose={onClose}>
      <div className="section">
        <h3>Standing with groups</h3>
        {(Object.keys(FACTIONS) as (keyof typeof FACTIONS)[]).map((f) => (
          <Meter key={f} label={FACTIONS[f].label} value={game.factions[f] / 100} text={String(Math.round(game.factions[f]))} />
        ))}
      </div>
      <div className="section">
        <h3>Requests</h3>
        {game.demands.length === 0 && <p className="hint">No requests yet. Community leaders will come to you as the term unfolds.</p>}
        {[...game.demands].reverse().map((d) => {
          const def = DEMAND_BY_ID[d.defId];
          if (!def) return null;
          const p = def.progress(game);
          return (
            <div className="item" key={d.id}>
              <div className="row" style={{ padding: 0 }}>
                <b style={{ fontSize: 13.5 }}>{def.title}</b>
                <span className={`chip ${d.status === 'done' ? 'green' : d.status === 'active' ? 'gold' : d.status === 'offered' ? 'blue' : 'coral'}`}>{d.status}</span>
              </div>
              <div className="hint" style={{ margin: '2px 0' }}>{def.giver.name}, {def.giver.role}</div>
              <div className="hint" style={{ margin: 0 }}>{def.task}</div>
              {d.status === 'active' && (
                <>
                  <Bar value={p.value} color="#7b3fa0" />
                  <div className="hint num" style={{ margin: '3px 0 0' }}>{p.text} · {d.deadline - game.tick} weeks left · reward: {def.rewards[d.rewardIndex]?.label}</div>
                </>
              )}
            </div>
          );
        })}
      </div>
      {game.activeEvent && (
        <div className="section">
          <div className="warnline"><Icon name="events" size={14} /> A decision is waiting: {fillText(EVENT_BY_ID[game.activeEvent.defId].title, game, game.activeEvent.district)}</div>
        </div>
      )}
      <div className="section">
        <h3>Your decisions</h3>
        {game.eventHistory.length === 0 && <p className="hint">No decisions yet.</p>}
        {[...game.eventHistory].reverse().map((e, k) => {
          const def = EVENT_BY_ID[e.defId];
          const opt = def?.options.find((o) => o.id === e.optionId);
          return (
            <div className="row" key={k} style={{ alignItems: 'flex-start' }}>
              <span style={{ fontSize: 12.5 }}>
                <b>{def ? fillText(def.title, game, e.district) : e.defId}</b>
                <span className="hint"> · {opt?.label}</span>
              </span>
              <span className="hint num" style={{ margin: 0, whiteSpace: 'nowrap' }}>{formatDate(e.tick)}</span>
            </div>
          );
        })}
      </div>
      <div className="section">
        <h3>District news</h3>
        {game.log.slice(0, 40).map((l, k) => (
          <div className="row" key={k} style={{ alignItems: 'flex-start' }}>
            <span style={{ fontSize: 12.5, color: l.kind === 'bad' ? '#b03a22' : l.kind === 'good' ? '#1d7a45' : undefined }}>{l.text}</span>
            <span className="hint num" style={{ margin: 0, whiteSpace: 'nowrap' }}>wk {l.tick}</span>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

export function AuditPanel({ onClose }: { onClose: () => void }) {
  const game = useGame((s) => s.game!);
  const audit = useGame((s) => s.audit);
  const f = game.finance;
  const totalSpent = game.projects.reduce((s, p) => s + p.spent + p.leaked, 0);
  const auditedLeak = game.projects.filter((p) => p.audit === 'published').reduce((s, p) => s + p.leaked, 0);
  return (
    <PanelShell title="Audit and transparency" sub="Publish audits so residents can see where money went. Leakage is a game abstraction, not a claim about real people." onClose={onClose}>
      <div className="section">
        <Meter label="Perceived integrity" value={f.integrity} />
        <Row k="Estimated leakage rate" v={`about ${pct(leakageRate(f.reformProgress))}`} />
        <Row k="Open procurement reform" v={game.policies.procurementReform ? `on, ${pct(f.reformProgress)} phased in` : 'off'} />
        <Row k="Capital spending so far" v={naira(totalSpent)} />
        <Row k="Leakage confirmed by published audits" v={naira(auditedLeak)} />
        <p className="hint">Unaudited projects show spending, not leakage: you only learn what was lost by publishing an audit. Publishing bad news hurts briefly but builds integrity over time.</p>
      </div>
      <div className="section">
        <h3>Project budget cards</h3>
        {game.projects.length === 0 && <p className="hint">No projects to audit yet. Approve a project first.</p>}
        {game.projects.map((p) => (
          <div className="item" key={p.id}>
            <div className="row" style={{ padding: 0 }}>
              <b style={{ fontSize: 13.5 }}>{p.name}</b>
              <span className={`chip ${p.audit === 'published' ? 'green' : p.audit === 'suppressed' ? 'coral' : ''}`}>{p.audit === 'none' ? 'Not audited' : p.audit}</span>
            </div>
            <div className="facts num">
              <span>Approved <b>{naira(p.budget)}</b></span>
              <span>Spent <b>{naira(p.spent + p.leaked)}</b></span>
              <span>Status <b>{p.stage}</b></span>
              {p.audit === 'published' && <span>Unaccounted <b className="neg">{naira(p.leaked)}</b></span>}
              <span>Schedule <b>{p.delayWeeks > 0 ? `+${p.delayWeeks} wks` : 'on plan'}</b></span>
            </div>
            {p.audit !== 'published' && p.stage !== 'cancelled' && (
              <button className="btn small" style={{ marginTop: 8 }} disabled={f.treasury < AUDIT_COST} onClick={() => audit(p.id)} data-testid={`audit-${p.id}`}>
                <Icon name="audit" size={14} /> Commission and publish audit · {naira(AUDIT_COST)}
              </button>
            )}
          </div>
        ))}
      </div>
    </PanelShell>
  );
}
