import { DISTRICTS } from '../../game/content/districts';
import { EVENT_BY_ID } from '../../game/content/events';
import { useGame } from '../../game/state/gameStore';
import { fillText } from '../../game/simulation/events';
import { availableFunds } from '../../game/simulation/projects';
import { naira } from '../format';
import { Portrait } from '../Portrait';
import type { PortraitSpec } from '../../game/content/demands';

// Fictional advisers who brief you on events.
const BRIEFERS: Record<string, { name: string; role: string; portrait: PortraitSpec }> = {
  default: { name: 'Mrs. Funmilayo Adeyemi', role: 'Chief of Staff', portrait: { skin: '#6e4630', outfit: '#1f3a5f', accent: '#f2c230', head: 'gele', female: true } },
  money: { name: 'Mr. Emeka Obi', role: 'Commissioner for Finance', portrait: { skin: '#7e5236', outfit: '#2b2b2b', accent: '#c8372d', head: 'none', female: false, glasses: true } },
  works: { name: 'Engr. Bola Ahmed-Tijani', role: 'Director of Works', portrait: { skin: '#5a3a26', outfit: '#f2c230', accent: '#1f3a5f', head: 'cap', female: false, beard: true } },
  security: { name: 'Hajiya Aisha Bello', role: 'Special Adviser, Security', portrait: { skin: '#5a3a26', outfit: '#14857a', accent: '#1f8a55', head: 'hijab', female: true } },
};
const BRIEFER_FOR: Record<string, keyof typeof BRIEFERS> = {
  heavy_rain: 'works', flood_relief: 'default', bus_operators: 'works', procurement_audit: 'money', audit_leak: 'money', fuel_spike: 'money',
  transformer_failure: 'works', developer_offer: 'default', service_strike: 'default', traders_request: 'default', town_hall: 'default',
  agbero_clash: 'security', viral_checkpoint: 'security', omo_onile: 'works', landlord_backlash: 'money',
};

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
      <div className="modal wide">
        <div className="event-art" />
        <div className="modal-head">
          <span className="chip gold">Decision needed · {DISTRICTS[ev.district].name}</span>
          <div className="ribbon-title" style={{ marginTop: 8 }}>{fillText(def.title, game, ev.district, ev.projectId)}</div>
        </div>
        <div className="modal-body">
          <div className="demand">
            <div>
              <p>{fillText(def.body, game, ev.district, ev.projectId)}</p>
              <p className="hint" style={{ fontSize: 12.5 }}>
                <b>Affects:</b> {fillText(def.affects, game, ev.district)}. The game is paused until you decide.
              </p>
            </div>
            <div className="portrait">
              <Portrait spec={BRIEFERS[BRIEFER_FOR[def.id] ?? 'default'].portrait} />
              <div className="name">{BRIEFERS[BRIEFER_FOR[def.id] ?? 'default'].name}</div>
              <div className="role">{BRIEFERS[BRIEFER_FOR[def.id] ?? 'default'].role}</div>
            </div>
          </div>
          {def.options.map((o) => {
            const tooExpensive = o.cost > funds;
            return (
              <button key={o.id} className="option" onClick={() => !tooExpensive && choose(o.id)} disabled={tooExpensive} data-testid={`option-${o.id}`} style={tooExpensive ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}>
                <span className="ot">{o.label}</span>
                <span className="oc num" style={{ color: o.cost > 0 ? '#8a5a00' : '#76664c' }}>{o.cost > 0 ? naira(-o.cost) : 'No upfront cost'}</span>
                <span className="od">{fillText(o.description, game, ev.district)}{tooExpensive ? ' Not enough funds.' : ''}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
