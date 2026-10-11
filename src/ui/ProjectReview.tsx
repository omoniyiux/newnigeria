import { useState } from 'react';
import { JURISDICTION_INFO, PROJECT_BY_ID } from '../game/content/projects';
import { DISTRICTS } from '../game/content/districts';
import { useGame } from '../game/state/gameStore';
import { previewProject, type ProjectRequest } from '../game/simulation/projects';
import { Icon } from './icons';
import { naira, pct } from './format';

/** Full trade-off preview before any money is committed. */
export function ProjectReview({ req, onDone, compact }: { req: ProjectRequest; onDone?: () => void; compact?: boolean }) {
  const game = useGame((s) => s.game!);
  const start = useGame((s) => s.startProject);
  const [open, setOpen] = useState(!compact);
  const def = PROJECT_BY_ID[req.defId];
  const p = previewProject(game, req);
  const j = JURISDICTION_INFO[def.jurisdiction];
  return (
    <div className="item" data-testid={`review-${def.id}`}>
      <div className="item-head">
        <div style={{ flex: 1 }}>
          <div className="item-title">{def.name}</div>
          <div className="item-sub">{def.short}</div>
        </div>
        {compact && (
          <button className="btn small" onClick={() => setOpen(!open)}>
            {open ? 'Hide' : 'Review'}
          </button>
        )}
      </div>
      <div className="facts num">
        <span>
          Cost <b>{naira(p.localCost)}</b>
          {def.costShare > 0 && <> of {naira(p.totalCost)}</>}
        </span>
        <span>
          Time <b>{p.procurementWeeks + p.constructionWeeks} wks</b>
        </span>
        <span>
          Running <b>{def.opCost ? `${naira(def.opCost)}/wk` : 'none'}</b>
        </span>
      </div>
      {open && (
        <div style={{ marginTop: 8 }}>
          <div className="row"><span className="k">Who decides</span><span className="v">{j.label}</span></div>
          <div className="hint">{j.note}</div>
          <div className="row"><span className="k">Deposit due now</span><span className="v num">{naira(p.deposit)}</span></div>
          <div className="row"><span className="k">Procurement, then works</span><span className="v num">{p.procurementWeeks} + {p.constructionWeeks} weeks</span></div>
          <div className="row"><span className="k">Expected leakage</span><span className="v num">about {pct(p.expectedLeakage)}</span></div>
          <div className="row"><span className="k">Benefit range</span><span className="v num">{pct(def.uncertainty[0])} to {pct(def.uncertainty[1])} of plan</span></div>
          {p.district && <div className="row"><span className="k">District</span><span className="v">{DISTRICTS[p.district].name}</span></div>}
          <ul className="list-plain">
            {def.benefits.map((b) => (
              <li key={b} className="pos">{b}</li>
            ))}
            {def.risks.map((r) => (
              <li key={r} className="neg">{r}</li>
            ))}
            {def.disruption && <li className="neg">During works: {def.disruption.label.toLowerCase()}</li>}
          </ul>
          {p.errors.map((e) => (
            <div className="errline" key={e}><Icon name="warn" size={14} /> {e}</div>
          ))}
          {p.ok && p.warnings.map((w) => (
            <div className="warnline" key={w}><Icon name="info" size={14} /> {w}</div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button
              className="btn primary"
              disabled={!p.ok}
              data-testid={`approve-${def.id}`}
              onClick={() => {
                if (start(req)) onDone?.();
              }}
            >
              <Icon name="check" size={15} /> Approve {naira(p.deposit)} deposit
            </button>
            {onDone && (
              <button className="btn" onClick={onDone}>
                Not now
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
