import { formatDate, SCENARIOS } from '../../game/config/scenario';
import { useGame, type OverlayMode, type PanelId } from '../../game/state/gameStore';
import { Icon } from '../icons';
import { hours, mins, naira, pct } from '../format';

function Metric({ icon, color, label, value, sub, subCls, onClick, title }: { icon: string; color: string; label: string; value: string; sub?: string; subCls?: string; onClick: () => void; title: string }) {
  return (
    <button className="metric" onClick={onClick} title={title} data-testid={`metric-${label.toLowerCase()}`}>
      <span className="ico" style={{ background: `${color}26` }}>
        <Icon name={icon} size={16} color={color} />
      </span>
      <span style={{ minWidth: 0 }}>
        <div className="lbl">
          {label}
          {sub && <span className={`sub num ${subCls ?? ''}`}>{sub}</span>}
        </div>
        <div className="val num">{value}</div>
      </span>
    </button>
  );
}

export function TopBar() {
  const game = useGame((s) => s.game!);
  const speed = useGame((s) => s.speed);
  const setSpeed = useGame((s) => s.setSpeed);
  const setPanel = useGame((s) => s.setPanel);
  const setOverlay = useGame((s) => s.setOverlay);
  const setMenuOpen = useGame((s) => s.setMenuOpen);
  const c = game.metrics.city;
  const b = game.baseline.city;
  const l = game.finance.lastLedger;
  const open = (p: PanelId, o?: OverlayMode) => {
    setPanel(p);
    if (o) setOverlay(o);
  };
  const scenario = SCENARIOS[game.scenarioId];
  const delta = (v: number, base: number, unit = 'pt') => {
    const d = (v - base) * 100;
    if (Math.abs(d) < 0.5) return undefined;
    return `${d > 0 ? '▲' : '▼'}${Math.abs(d).toFixed(0)}${unit}`;
  };
  const blocked = !!game.activeEvent || game.ended;
  return (
    <div className="topbar">
      <div className="brand glass">
        <div className="brand-mark" />
        <div>
          <div className="brand-name">Naija Reimagined</div>
          <div className="brand-sub">Lagos · {scenario?.name ?? ''}</div>
        </div>
      </div>
      <div className="metrics glass">
        <Metric icon="coins" color="#f2b33d" label="Treasury" value={naira(game.finance.treasury)} sub={`${naira(l.net, { sign: true, precise: true })}/wk`} subCls={l.net >= 0 ? 'delta-up' : 'delta-down'} onClick={() => open('budget')} title="Cash in the treasury and last week's net balance. Click for the budget." />
        <Metric icon="approval" color="#a98be8" label="Approval" value={pct(c.approval / 100)} sub={delta(c.approval / 100, b.approval / 100)} subCls={c.approval >= b.approval ? 'delta-up' : 'delta-down'} onClick={() => open('people', 'trust')} title={`Low ${pct(c.approvalByGroup.low / 100)} · Middle ${pct(c.approvalByGroup.middle / 100)} · High ${pct(c.approvalByGroup.high / 100)}`} />
        <Metric icon="power" color="#f2c230" label="Power" value={pct(c.powerReliability)} sub={hours(c.powerReliability)} onClick={() => open('utilities', 'power')} title="Average share of hours with grid power (an estimate, not a measurement)." />
        <Metric icon="mobility" color="#4fb3e0" label="Commute" value={mins(c.commuteMin)} sub={c.commuteMin <= b.commuteMin ? `▼${Math.round(b.commuteMin - c.commuteMin)}` : `▲${Math.round(c.commuteMin - b.commuteMin)}`} subCls={c.commuteMin <= b.commuteMin ? 'delta-up' : 'delta-down'} onClick={() => open('mobility', 'mobility')} title="Average one-way commute across all households." />
        <Metric icon="home" color="#ef6a4c" label="Housing" value={pct(c.affordability)} sub="affordable" onClick={() => open('people', 'housing')} title="Share of households whose rent burden is manageable." />
        <Metric icon="jobs" color="#2fbf71" label="Jobs" value={pct(c.employment)} sub={delta(c.employment, b.employment)} subCls={c.employment >= b.employment ? 'delta-up' : 'delta-down'} onClick={() => open('people', 'income')} title="Share of working-age adults in work, formal or informal." />
        <Metric icon="services" color="#5fd4c4" label="Services" value={pct((c.clinicAccess + c.schoolAccess) / 2)} sub={`clinic ${pct(c.clinicAccess)}`} onClick={() => open('services', 'services')} title={`Clinic access ${pct(c.clinicAccess)} · School access ${pct(c.schoolAccess)}`} />
      </div>
      <div className="timebox glass">
        <div className="date num" data-testid="date">
          {formatDate(game.tick, scenario?.startYear)}
          <small>
            Week {game.tick} of {game.scenarioWeeks}
          </small>
        </div>
        <button className={`tbtn ${speed === 0 ? 'active' : ''}`} onClick={() => setSpeed(0)} aria-label="Pause" title="Pause (Space)" data-testid="speed-0">
          <Icon name="pause" size={15} />
        </button>
        <button className={`tbtn ${speed === 1 ? 'active' : ''}`} onClick={() => setSpeed(1)} disabled={blocked} aria-label="Normal speed" title="Play (1)" data-testid="speed-1">
          <Icon name="play" size={13} />
        </button>
        <button className={`tbtn ${speed === 2 ? 'active' : ''}`} onClick={() => setSpeed(2)} disabled={blocked} aria-label="Fast" title="Fast (2)" data-testid="speed-2">
          <Icon name="fast" size={14} />
        </button>
        <button className={`tbtn ${speed === 4 ? 'active' : ''}`} onClick={() => setSpeed(4)} disabled={blocked} aria-label="Fastest" title="Fastest (3)" data-testid="speed-4">
          <Icon name="fastest" size={15} />
        </button>
        <button className="tbtn" onClick={() => setMenuOpen(true)} aria-label="Menu" title="Save, load and settings (Esc)" data-testid="menu-button" style={{ marginLeft: 4 }}>
          <Icon name="menu" size={16} />
        </button>
      </div>
    </div>
  );
}
