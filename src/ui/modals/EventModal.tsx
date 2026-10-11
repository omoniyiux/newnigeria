import { DISTRICTS } from '../../game/content/districts';
import { EVENT_BY_ID } from '../../game/content/events';
import { useGame } from '../../game/state/gameStore';
import { fillText } from '../../game/simulation/events';
import { availableFunds } from '../../game/simulation/projects';
import { naira } from '../format';

export function EventModal() {
  const game = useGame((s) => s.game!);
  const choose = useGame((s) => s.chooseEvent);
  const ev = game.activeEvent;
  if (!ev) return null;
  const def = EVENT_BY_ID[ev.defId];
  if (!def) return null;
  const funds = availableFunds(game);
  return (
    <div className="scrim" role="dialog" aria-modal="true" aria-label={def.title} data-testid="event-modal">
      <div className="modal">
        <div className="event-art" />
        <div className="modal-head">
          <span className="chip gold">Decision needed · {DISTRICTS[ev.district].name}</span>
          <h2>{fillText(def.title, game, ev.district, ev.projectId)}</h2>
        </div>
        <div className="modal-body">
          <p>{fillText(def.body, game, ev.district, ev.projectId)}</p>
          <p className="hint" style={{ fontSize: 12.5 }}>
            <b>Affects:</b> {fillText(def.affects, game, ev.district)}. The game is paused until you decide.
          </p>
          {def.options.map((o) => {
            const tooExpensive = o.cost > funds;
            return (
              <button key={o.id} className="option" onClick={() => !tooExpensive && choose(o.id)} disabled={tooExpensive} data-testid={`option-${o.id}`} style={tooExpensive ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}>
                <span className="ot">{o.label}</span>
                <span className="oc num" style={{ color: o.cost > 0 ? '#f6cb72' : '#9db1ab' }}>{o.cost > 0 ? naira(-o.cost) : 'No upfront cost'}</span>
                <span className="od">{fillText(o.description, game, ev.district)}{tooExpensive ? ' Not enough funds.' : ''}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
