import { formatDate, SCENARIOS } from '../../game/config/scenario';
import { useGame, type OverlayMode, type PanelId } from '../../game/state/gameStore';
import { Icon } from '../icons';
import { Illustrated } from '../Illustrated';
import { hours, mins, naira, pct } from '../format';

/** Top-left cluster: menu, overview and the core resources (treasury, population, approval). */
export function TopBar() {
  const game = useGame((s) => s.game!);
  const setPanel = useGame((s) => s.setPanel);
  const setOverlay = useGame((s) => s.setOverlay);
  const setMenuOpen = useGame((s) => s.setMenuOpen);
  const panel = useGame((s) => s.panel);
  const c = game.metrics.city;
  const b = game.baseline.city;
  const l = game.finance.lastLedger;
  const open = (p: PanelId, o?: OverlayMode) => {
    setPanel(p);
    if (o) setOverlay(o);
  };
  const stat = (k: string, v: string, onClick: () => void, title: string, icon: string, color: string, testid: string) => (
    <button className="stat" onClick={onClick} title={title} data-testid={testid}>
      <Icon name={icon} size={14} color={color} stroke={2.2} />
      <span className="k">{k}</span>
      <span className="num">{v}</span>
    </button>
  );
  return (
    <>
      <div className="rescluster">
        <button className="roundbtn" onClick={() => setMenuOpen(true)} aria-label="Menu" title="Save, load and settings (Esc)" data-testid="menu-button">
          <Icon name="menu" size={20} stroke={2.6} />
        </button>
        <button className={`roundbtn ${panel === 'overview' ? 'active' : ''}`} onClick={() => setPanel('overview')} aria-label="Overview" title="Overview (O)">
          <Illustrated name="overview" size={30} />
        </button>
        <div className="respill" data-testid="respill">
          <span className="cell num" onClick={() => open('budget')} title="Treasury and last week's balance" data-testid="metric-treasury">
            <span style={{ color: '#a87418', fontWeight: 900 }}>₦</span>
            {naira(game.finance.treasury).replace('₦', '')}
            <small className={l.net >= 0 ? 'pos' : 'neg'}>{naira(l.net, { sign: true, precise: true })}/wk</small>
          </span>
          <span className="cell num" onClick={() => open('people')} title="Population of the district">
            <Icon name="people" size={15} color="#a87418" stroke={2.4} />
            {Math.round(c.population).toLocaleString()}
          </span>
          <span className="cell num" onClick={() => open('people', 'trust')} title={`Approval. Low ${pct(c.approvalByGroup.low / 100)} · Middle ${pct(c.approvalByGroup.middle / 100)} · High ${pct(c.approvalByGroup.high / 100)}`} data-testid="metric-approval">
            <Icon name="approval" size={15} color="#a87418" stroke={2.4} />
            {pct(c.approval / 100)}
            <small className={c.approval >= b.approval ? 'pos' : 'neg'}>{c.approval >= b.approval ? '▲' : '▼'}{Math.abs(c.approval - b.approval).toFixed(0)}</small>
          </span>
        </div>
      </div>
      <div className="statstrip">
        {stat('Power', `${pct(c.powerReliability)} · ${hours(c.powerReliability)}`, () => open('utilities', 'power'), 'Share of hours with grid power (an in-game estimate).', 'power', '#b98a00', 'metric-power')}
        {stat('Commute', mins(c.commuteMin), () => open('mobility', 'mobility'), 'Average one-way commute.', 'mobility', '#2c5282', 'metric-commute')}
        {stat('Housing', `${pct(c.affordability)} affordable`, () => open('people', 'housing'), 'Households with a manageable rent burden.', 'home', '#b03a22', 'metric-housing')}
        {stat('Jobs', pct(c.employment), () => open('people', 'income'), 'Working-age adults in formal or informal work.', 'jobs', '#1d7a45', 'metric-jobs')}
        {stat('Services', `clinic ${pct(c.clinicAccess)} · school ${pct(c.schoolAccess)}`, () => open('services', 'services'), 'Access to clinics and schools.', 'services', '#14857a', 'metric-services')}
        {stat('Food prices', `×${c.foodPrice.toFixed(2)}`, () => open('people'), 'Food price index (1.00 = normal). Checkpoint extortion on produce trucks, bad roads and fuel scarcity push it up.', 'coins', '#8a5a00', 'metric-food')}
        {stat('Safety', `${pct(1 - game.metrics.city.extortion)} free of extortion`, () => open('people'), 'How much of daily life is free of police and agbero extortion.', 'trust', '#7b3fa0', 'metric-safety')}
      </div>
    </>
  );
}

export function TimeControls() {
  const game = useGame((s) => s.game!);
  const speed = useGame((s) => s.speed);
  const setSpeed = useGame((s) => s.setSpeed);
  const togglePause = useGame((s) => s.togglePause);
  const blocked = !!game.activeEvent || game.ended;
  const scenario = SCENARIOS[game.scenarioId];
  const next = speed === 1 ? 2 : speed === 2 ? 4 : 1;
  const timeOfDay = useGame((s) => s.settings.timeOfDay);
  return (
    <div className="timectl">
      <div className="datecard num" data-testid="date">
        {formatDate(game.tick, scenario?.startYear)}
        <div className="prog"><i style={{ width: `${(game.tick / game.scenarioWeeks) * 100}%` }} /></div>
      </div>
      <button className={`roundbtn big ${speed > 0 ? 'active' : ''}`} onClick={togglePause} disabled={blocked && speed === 0} aria-label={speed === 0 ? 'Play' : 'Pause'} title="Play or pause (Space)" data-testid={speed === 0 ? 'speed-1' : 'speed-0'}>
        <Icon name={speed === 0 ? 'play' : 'pause'} size={24} stroke={3} />
      </button>
      <div className="row2">
        <button
          className="roundbtn small"
          onClick={() => {
            const order = ['day', 'dusk', 'night', 'cycle'] as const;
            const cur = useGame.getState().settings.timeOfDay;
            useGame.getState().setSettings({ timeOfDay: order[(order.indexOf(cur) + 1) % order.length] });
          }}
          title={`Time of day: ${timeOfDay} (click to change)`}
          aria-label="Change time of day"
          data-testid="time-of-day"
          style={{ fontSize: 15 }}
        >
          {timeOfDay === 'day' ? '☀' : timeOfDay === 'dusk' ? '◐' : timeOfDay === 'night' ? '☾' : '↻'}
        </button>
        <button className="roundbtn small num" onClick={() => !blocked && setSpeed(next as 1 | 2 | 4)} title="Change speed (1, 2, 3)" aria-label="Change speed" data-testid="speed-cycle" style={{ fontWeight: 900, fontSize: 13 }}>
          ×{speed === 0 ? 1 : speed}
        </button>
        <button className="roundbtn small" onClick={() => !blocked && setSpeed(4)} title="Fastest" aria-label="Fastest" data-testid="speed-4">
          <Icon name="fastest" size={15} />
        </button>
      </div>
    </div>
  );
}
