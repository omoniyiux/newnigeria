import { useState } from 'react';
import { DEMAND_BY_ID, FACTIONS } from '../../game/content/demands';
import { useGame } from '../../game/state/gameStore';
import { Portrait } from '../Portrait';

/** A request from a local figure: accept (choosing a reward) or discard, with consequences. */
export function DemandModal() {
  const game = useGame((s) => s.game!);
  const accept = useGame((s) => s.acceptDemand);
  const decline = useGame((s) => s.declineDemand);
  const [reward, setReward] = useState(0);
  if (game.activeEvent) return null;
  const d = game.demands.find((x) => x.status === 'offered');
  if (!d) return null;
  const def = DEMAND_BY_ID[d.defId];
  if (!def) return null;
  return (
    <div className="scrim" role="dialog" aria-modal="true" aria-label={def.title} data-testid="demand-modal">
      <div className="modal wide">
        <div className="event-art" />
        <div className="modal-head" style={{ borderBottom: 'none' }}>
          <div className="ribbon-title">{def.title}</div>
        </div>
        <div className="modal-body">
          <div className="demand">
            <div>
              <p style={{ fontSize: 15, fontStyle: 'italic' }}>“{def.body}”</p>
              <div className="reward" style={{ marginTop: 10 }}>
                <span className="star" style={{ background: '#2c5282' }}>!</span>
                <b>{def.task}</b>
              </div>
              <div className="reward">
                <span className="star" style={{ background: '#b03a22' }}>!</span>
                Accept within {d.acceptBy - game.tick} weeks · then {def.weeksToComplete} weeks to deliver
              </div>
              <h3 style={{ fontSize: 13, margin: '14px 0 6px', fontFamily: 'Georgia, serif' }}>Reward: choose one</h3>
              {def.rewards.map((r, k) => (
                <label key={r.label} className="reward" style={{ cursor: 'pointer' }}>
                  <input type="radio" name="reward" checked={reward === k} onChange={() => setReward(k)} />
                  <span className="star">★</span>
                  {r.label}
                </label>
              ))}
              <h3 style={{ fontSize: 13, margin: '12px 0 4px', fontFamily: 'Georgia, serif' }}>If you discard or fail</h3>
              <div className="hint" style={{ margin: 0 }}>Discard: {def.decline.label}. Miss the deadline: {def.fail.label}.</div>
              <div className="hint">{FACTIONS[def.faction].label} standing: {Math.round(game.factions[def.faction])}/100</div>
            </div>
            <div className="portrait">
              <Portrait spec={def.giver.portrait} />
              <div className="name">{def.giver.name}</div>
              <div className="role">{def.giver.role}</div>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
            <button className="option" style={{ textAlign: 'center', display: 'block' }} onClick={() => accept(d.id, reward)} data-testid="demand-accept">
              <span className="ot">Accept</span>
            </button>
            <button className="option" style={{ textAlign: 'center', display: 'block' }} onClick={() => decline(d.id)} data-testid="demand-decline">
              <span className="ot">Discard ({def.decline.label.toLowerCase()})</span>
            </button>
          </div>
          <p className="hint" style={{ marginTop: 12 }}>Characters are fictional composites of common Lagos roles. The game is paused while you decide.</p>
        </div>
      </div>
    </div>
  );
}
