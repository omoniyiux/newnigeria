import { useEffect, useState } from 'react';
import { BUILDINGS } from '../../game/content/buildings';
import { DISTRICTS } from '../../game/content/districts';
import { PROJECT_BY_ID } from '../../game/content/projects';
import { SCENARIOS } from '../../game/config/scenario';
import { useGame, type OverlayMode } from '../../game/state/gameStore';
import { validatePlacement, previewProject } from '../../game/simulation/projects';
import { pointerInfo } from '../../rendering/Interaction';
import { OVERLAY_INFO } from '../../rendering/overlay';
import { Bar } from '../components';
import { Icon } from '../icons';
import { naira, pct } from '../format';

const OVERLAYS: { id: OverlayMode; label: string; icon: string }[] = [
  { id: 'none', label: 'City', icon: 'eye' },
  { id: 'power', label: 'Power', icon: 'power' },
  { id: 'mobility', label: 'Traffic', icon: 'mobility' },
  { id: 'housing', label: 'Housing', icon: 'home' },
  { id: 'services', label: 'Services', icon: 'services' },
  { id: 'income', label: 'Income', icon: 'income' },
  { id: 'flood', label: 'Flood', icon: 'flood' },
  { id: 'trust', label: 'Trust', icon: 'trust' },
  { id: 'construction', label: 'Works', icon: 'crane' },
];

export function OverlayBar() {
  const overlay = useGame((s) => s.overlay);
  const setOverlay = useGame((s) => s.setOverlay);
  return (
    <>
      <div className="bottombar glass" role="toolbar" aria-label="Map overlays">
        {OVERLAYS.map((o) => (
          <button key={o.id} className={`ovbtn ${overlay === o.id ? 'active' : ''}`} onClick={() => setOverlay(o.id)} data-testid={`overlay-${o.id}`} title={o.id === 'none' ? 'Normal view' : OVERLAY_INFO[o.id as Exclude<OverlayMode, 'none'>].label}>
            <Icon name={o.icon} size={17} />
            {o.label}
          </button>
        ))}
      </div>
      {overlay !== 'none' && (
        <div className="legend glass">
          <b>{OVERLAY_INFO[overlay].label}</b>
          {overlay === 'construction' ? (
            <span style={{ color: '#f6cb72' }}>■ Works in progress · grey: no works</span>
          ) : (
            <>
              <span className="hint" style={{ margin: 0 }}>{OVERLAY_INFO[overlay].low}</span>
              <span className="ramp" />
              <span className="hint" style={{ margin: 0 }}>{OVERLAY_INFO[overlay].high}</span>
              <span className="hint" style={{ margin: 0 }}>· grey: not applicable</span>
            </>
          )}
        </div>
      )}
    </>
  );
}

export function Objectives() {
  const game = useGame((s) => s.game!);
  const [open, setOpen] = useState(true);
  const defs = SCENARIOS[game.scenarioId]?.objectives ?? [];
  const done = game.objectives.filter((o) => o.done).length;
  return (
    <div className="objectives glass" data-testid="objectives">
      <h3>
        <span>
          Objectives · {done}/{defs.length}
        </span>
        <button className="xbtn" style={{ width: 22, height: 22 }} onClick={() => setOpen(!open)} aria-label={open ? 'Collapse objectives' : 'Expand objectives'}>
          <Icon name={open ? 'arrowUp' : 'arrowDown'} size={13} />
        </button>
      </h3>
      {open &&
        defs.map((d) => {
          const o = game.objectives.find((x) => x.id === d.id);
          return (
            <div key={d.id} className={`obj ${o?.done ? 'done' : ''}`} title={`${d.description}\n\nHint: ${d.hint}`}>
              <span className={`check ${o?.done ? 'on' : ''}`}>{o?.done && <Icon name="check" size={11} color="#fff" stroke={3} />}</span>
              <span>
                <span className="t">{d.title}</span>
                {!o?.done && (o?.progress ?? 0) > 0 && <Bar value={o?.progress ?? 0} color="#f2b33d" />}
              </span>
            </div>
          );
        })}
    </div>
  );
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  useEffect(() => {
    if (!toasts.length) return;
    const id = window.setTimeout(() => dismiss(toasts[0].id), 5200);
    return () => window.clearTimeout(id);
  }, [toasts, dismiss]);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast glass ${t.kind}`} onClick={() => dismiss(t.id)}>
          <Icon name={t.kind === 'bad' || t.kind === 'error' ? 'warn' : t.kind === 'project' ? 'crane' : 'check'} size={15} color={t.kind === 'bad' || t.kind === 'error' ? '#ef6a4c' : t.kind === 'project' ? '#4fb3e0' : '#39c47a'} />
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

export function HoverTooltip() {
  const hover = useGame((s) => s.hover);
  const game = useGame((s) => s.game!);
  const placement = useGame((s) => s.placement);
  const [, force] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => force((n) => n + 1), 60);
    return () => window.clearInterval(id);
  }, []);
  if (placement) {
    if (!placement.cell) return null;
    const def = PROJECT_BY_ID[placement.defId];
    const errs = validatePlacement(game, def, placement.cell.i, placement.cell.j);
    return (
      <div className="tooltip glass" style={{ left: pointerInfo.x + 18, top: pointerInfo.y + 18 }}>
        <b>{errs.length ? 'Cannot build here' : `Build ${def.name.toLowerCase()} here`}</b>
        <span>{errs.length ? errs[0] : `${DISTRICTS[previewProject(game, { defId: def.id, placement: placement.cell }).district ?? 'isale'].name} · click to approve`}</span>
      </div>
    );
  }
  if (!hover) return null;
  let title = '';
  let sub = '';
  if (hover.type === 'building') {
    const b = game.buildings.find((x) => x.id === hover.id);
    if (!b) return null;
    const def = BUILDINGS[b.kind];
    title = b.name;
    sub = `${def.label} · ${DISTRICTS[b.district].name} · condition ${pct(b.condition)}${b.status === 'construction' ? ' · under construction' : b.status === 'upgrading' ? ' · upgrading' : ''}`;
  } else if (hover.type === 'road') {
    const d = game.districts[hover.district];
    title = `Street in ${d.name}`;
    sub = `Road condition ${pct(d.roadCondition)} · traffic ×${game.metrics.districts[hover.district].travelTimeIndex.toFixed(2)}`;
  }
  return (
    <div className="tooltip glass" style={{ left: pointerInfo.x + 18, top: pointerInfo.y + 18 }}>
      <b>{title}</b>
      <span>{sub}</span>
    </div>
  );
}

export function PlacementBar() {
  const placement = useGame((s) => s.placement);
  const cancel = useGame((s) => s.cancelPlacement);
  const game = useGame((s) => s.game!);
  if (!placement) return null;
  const def = PROJECT_BY_ID[placement.defId];
  const p = previewProject(game, { defId: def.id, placement: placement.cell ?? { i: -9, j: -9 } });
  return (
    <div className="placing glass" data-testid="placement-bar">
      <Icon name="build" size={18} color="#2fbf71" />
      <span>
        <b>{def.name}</b> · local share {naira(p.localCost)} · {def.footprint?.join('×')} plot. Click a vacant plot{def.requiresArterial ? ' beside a main road' : ''}.
      </span>
      <button className="btn small" onClick={cancel}>
        Cancel <span className="kbd">Esc</span>
      </button>
    </div>
  );
}
