import { useState } from 'react';
import { useGame, type OverlayMode, type PanelId } from '../../game/state/gameStore';
import { OVERLAY_INFO } from '../../rendering/overlay';
import { Icon } from '../icons';
import { Illustrated } from '../Illustrated';

const ITEMS: { id: PanelId; label: string; icon: string; key: string }[] = [
  { id: 'build', label: 'Build', icon: 'build', key: 'B' },
  { id: 'policies', label: 'Policies', icon: 'policy', key: 'P' },
  { id: 'budget', label: 'Budget', icon: 'budget', key: 'G' },
  { id: 'people', label: 'People', icon: 'people', key: 'H' },
  { id: 'services', label: 'Services', icon: 'services', key: 'C' },
  { id: 'mobility', label: 'Mobility', icon: 'mobility', key: 'M' },
  { id: 'utilities', label: 'Utilities', icon: 'utilities', key: 'U' },
  { id: 'projects', label: 'Projects', icon: 'projects', key: 'J' },
  { id: 'events', label: 'Demands', icon: 'events', key: 'V' },
  { id: 'audit', label: 'Audit', icon: 'audit', key: 'T' },
];

export const PANEL_KEYS: Record<string, PanelId> = { ...Object.fromEntries(ITEMS.map((i) => [i.key.toLowerCase(), i.id])), o: 'overview' };

const OVERLAYS: { id: OverlayMode; label: string; icon: string }[] = [
  { id: 'none', label: 'Normal', icon: 'eye' },
  { id: 'power', label: 'Power', icon: 'power' },
  { id: 'mobility', label: 'Traffic', icon: 'mobility' },
  { id: 'housing', label: 'Housing', icon: 'home' },
  { id: 'services', label: 'Services', icon: 'services' },
  { id: 'income', label: 'Income', icon: 'income' },
  { id: 'flood', label: 'Flood', icon: 'flood' },
  { id: 'trust', label: 'Trust', icon: 'trust' },
  { id: 'construction', label: 'Works', icon: 'crane' },
];

/** Bottom toolbar of tiles, in the manner of classic city builders. */
export function NavRail() {
  const panel = useGame((s) => s.panel);
  const setPanel = useGame((s) => s.setPanel);
  const overlay = useGame((s) => s.overlay);
  const setOverlay = useGame((s) => s.setOverlay);
  const game = useGame((s) => s.game!);
  const [ovOpen, setOvOpen] = useState(false);
  const active = game.projects.filter((p) => p.stage === 'procurement' || p.stage === 'construction').length;
  const demands = game.demands.filter((d) => d.status === 'offered').length + (game.activeEvent ? 1 : 0);
  return (
    <>
      <nav className="toolbar" aria-label="Main tools">
        {ITEMS.map((it) => (
          <button key={it.id} className={`tile ${panel === it.id ? 'active' : ''}`} onClick={() => setPanel(it.id)} title={`${it.label} (${it.key})`} data-testid={`nav-${it.id}`}>
            <Illustrated name={it.id} size={36} />
            <span className="tl">{it.label}</span>
            {it.id === 'projects' && active > 0 && <span className="alert num">{active}</span>}
            {it.id === 'events' && demands > 0 && <span className="alert">!</span>}
          </button>
        ))}
        <button className={`tile ${ovOpen || overlay !== 'none' ? 'active' : ''}`} onClick={() => setOvOpen(!ovOpen)} title="Map overlays" data-testid="nav-overlays">
          <Illustrated name="overlays" size={36} />
          <span className="tl">Overlays</span>
        </button>
      </nav>
      {ovOpen && (
        <div className="overlaypop glass" role="menu">
          {OVERLAYS.map((o) => (
            <button key={o.id} className={overlay === o.id ? 'active' : ''} onClick={() => setOverlay(o.id)} data-testid={`overlay-${o.id}`} title={o.id === 'none' ? 'Normal view' : OVERLAY_INFO[o.id as Exclude<OverlayMode, 'none'>].label}>
              <Icon name={o.icon} size={15} /> {o.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
