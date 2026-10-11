import { useEffect, useState } from 'react';
import { BUILDINGS } from '../../game/content/buildings';
import { DISTRICTS } from '../../game/content/districts';
import { PROJECT_BY_ID } from '../../game/content/projects';
import { SCENARIOS } from '../../game/config/scenario';
import { useGame } from '../../game/state/gameStore';
import { validatePlacement, validateRoad, previewProject } from '../../game/simulation/projects';
import { pointerInfo } from '../../rendering/Interaction';
import { OVERLAY_INFO } from '../../rendering/overlay';
import { DEMAND_BY_ID } from '../../game/content/demands';
import { Icon } from '../icons';
import { naira, pct } from '../format';

export function OverlayBar() {
  const overlay = useGame((s) => s.overlay);
  if (overlay === 'none') return null;
  return (
    <div className="legend glass">
      <b>{OVERLAY_INFO[overlay].label}</b>
      {overlay === 'construction' ? (
        <span style={{ color: '#8a5a00' }}>■ Works in progress · grey: no works</span>
      ) : (
        <>
          <span className="hint" style={{ margin: 0 }}>{OVERLAY_INFO[overlay].low}</span>
          <span className="ramp" />
          <span className="hint" style={{ margin: 0 }}>{OVERLAY_INFO[overlay].high}</span>
          <span className="hint" style={{ margin: 0 }}>· grey: not applicable</span>
        </>
      )}
    </div>
  );
}

export function Objectives() {
  const game = useGame((s) => s.game!);
  const [open, setOpen] = useState(true);
  const defs = SCENARIOS[game.scenarioId]?.objectives ?? [];
  const active = game.demands.filter((d) => d.status === 'active');
  const pending = defs.filter((d) => !game.objectives.find((o) => o.id === d.id)?.done);
  const done = defs.length - pending.length;
  return (
    <div className="ribbons" data-testid="objectives">
      {open &&
        active.map((d) => {
          const def = DEMAND_BY_ID[d.defId];
          const p = def.progress(game);
          return (
            <div key={d.id} className="ribbon" title={`${def.giver.name}, ${def.giver.role}: ${def.task}`}>
              <span className="medal" style={{ background: 'radial-gradient(circle at 40% 32%, #c9b2f0, #7b3fa0 55%, #4a1f6a)', color: '#fff' }}>!</span>
              <span className="band">
                {def.title}
                <small>{p.text} · {d.deadline - game.tick} wks left</small>
              </span>
            </div>
          );
        })}
      {open &&
        pending.slice(0, 4).map((d) => {
          const o = game.objectives.find((x) => x.id === d.id);
          return (
            <div key={d.id} className="ribbon" title={`${d.description}\n\nHint: ${d.hint}`}>
              <span className="medal">!</span>
              <span className="band">
                {d.title}
                {(o?.progress ?? 0) > 0 && <small>{Math.round((o?.progress ?? 0) * 100)}% done</small>}
              </span>
            </div>
          );
        })}
      <button className="btn small toggle" onClick={() => setOpen(!open)}>
        {open ? 'Hide goals' : `Goals ${done}/${defs.length} · requests ${active.length}`}
      </button>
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
  if (placement?.defId === 'new_road') {
    if (!placement.cell) return null;
    const path = placement.path?.length ? placement.path : [[placement.cell.i, placement.cell.j] as [number, number]];
    const r = validateRoad(game, path);
    return (
      <div className="tooltip glass" style={{ left: pointerInfo.x + 18, top: pointerInfo.y + 18 }}>
        <b>{r.errors.length ? 'Cannot build this road' : `${r.newCells.length} new segment${r.newCells.length === 1 ? '' : 's'} · ${naira(r.newCells.length * PROJECT_BY_ID.new_road.cost)}`}</b>
        <span>{r.errors[0] ?? 'Release to approve'}</span>
      </div>
    );
  }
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
  if (def.id === 'new_road')
    return (
      <div className="placing glass" data-testid="placement-bar">
        <Icon name="mobility" size={18} color="#1f8a55" />
        <span>
          <b>New road</b> · {naira(def.cost)} per segment. Press on a street and drag across empty land or vacant plots; release to approve.
        </span>
        <button className="btn small" onClick={cancel}>Done <span className="kbd">Esc</span></button>
      </div>
    );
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
