import { useGame, type PanelId } from '../../game/state/gameStore';
import { Icon } from '../icons';

const ITEMS: { id: PanelId; label: string; icon: string; key: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'overview', key: 'O' },
  { id: 'build', label: 'Build', icon: 'build', key: 'B' },
  { id: 'policies', label: 'Policies', icon: 'policy', key: 'P' },
  { id: 'budget', label: 'Budget', icon: 'budget', key: 'G' },
  { id: 'people', label: 'People', icon: 'people', key: 'H' },
  { id: 'services', label: 'Services', icon: 'services', key: 'C' },
  { id: 'mobility', label: 'Mobility', icon: 'mobility', key: 'M' },
  { id: 'utilities', label: 'Utilities', icon: 'utilities', key: 'U' },
  { id: 'projects', label: 'Projects', icon: 'projects', key: 'J' },
  { id: 'events', label: 'Events', icon: 'events', key: 'V' },
  { id: 'audit', label: 'Audit', icon: 'audit', key: 'T' },
];

export const PANEL_KEYS = Object.fromEntries(ITEMS.map((i) => [i.key.toLowerCase(), i.id])) as Record<string, PanelId>;

export function NavRail() {
  const panel = useGame((s) => s.panel);
  const setPanel = useGame((s) => s.setPanel);
  const active = useGame((s) => s.game!.projects.filter((p) => p.stage === 'procurement' || p.stage === 'construction').length);
  const pendingEvent = useGame((s) => !!s.game!.activeEvent);
  return (
    <nav className="rail glass" aria-label="Main navigation">
      {ITEMS.map((it) => (
        <button key={it.id} className={panel === it.id ? 'active' : ''} onClick={() => setPanel(it.id)} title={`${it.label} (${it.key})`} data-testid={`nav-${it.id}`}>
          <Icon name={it.icon} size={19} />
          {it.label}
          {it.id === 'projects' && active > 0 && <span className="badge num">{active}</span>}
          {it.id === 'events' && pendingEvent && <span className="badge">!</span>}
        </button>
      ))}
    </nav>
  );
}
