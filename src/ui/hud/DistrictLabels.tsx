import { DISTRICTS } from '../../game/content/districts';
import { DISTRICT_IDS, type DistrictId } from '../../game/domain/types';
import { useGame, type OverlayMode } from '../../game/state/gameStore';
import { labelElements } from '../../rendering/LabelProjector';
import { hours, mins, naira, pct } from '../format';

function valueFor(mode: OverlayMode, id: DistrictId): string | null {
  const g = useGame.getState().game!;
  const m = g.metrics.districts[id];
  switch (mode) {
    case 'power': return hours(m.powerReliability);
    case 'mobility': return `traffic ×${m.travelTimeIndex.toFixed(2)} · ${mins(m.commuteMin.low)}`;
    case 'housing': return `low income rent ${pct(m.rentBurden.low)}`;
    case 'services': return `clinic ${pct(m.clinicAccess)} · school ${pct(m.schoolAccess)}`;
    case 'income': return `low income keeps ${naira(m.disposable.low)}/wk`;
    case 'flood': return `flood risk ${pct(m.floodRisk)}`;
    case 'trust': return `trust ${Math.round(m.trustAvg)}`;
    default: return null;
  }
}

export function DistrictLabels() {
  const overlay = useGame((s) => s.overlay);
  const show = useGame((s) => s.settings.labels);
  useGame((s) => s.game?.tick);
  if (!show) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {DISTRICT_IDS.map((id) => {
        const v = valueFor(overlay, id);
        return (
          <div key={id} className="district-label" ref={(el) => { if (el) labelElements.set(id, el); else labelElements.delete(id); }}>
            <b>{DISTRICTS[id].name}</b>
            {v && <span className="num">{v}</span>}
          </div>
        );
      })}
    </div>
  );
}
