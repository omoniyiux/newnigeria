import { BUILDINGS } from '../../game/content/buildings';
import { DISTRICTS } from '../../game/content/districts';
import { useGame } from '../../game/state/gameStore';
import { focusOn } from '../../rendering/cameraState';
import { buildingCenter } from '../../rendering/BuildingLayer';
import { Bar } from '../components';
import { Portrait } from '../Portrait';
import { formatDate } from '../../game/config/scenario';

/** Representative residents: their weeks are driven by the simulated conditions where they live. */
export function Lagosians() {
  const game = useGame((s) => s.game!);
  const select = useGame((s) => s.select);
  return (
    <div className="section">
      <h3>Lagosians · lives behind the numbers</h3>
      <p className="hint" style={{ marginTop: 0 }}>Ten fictional residents. Everything that happens to them comes from conditions in their district: power, prices, extortion, traffic, floods, jobs and your policies.</p>
      {game.citizens.map((c, k) => {
        const home = game.buildings.filter((b) => b.district === c.district && BUILDINGS[b.kind].housing > 0)[k * 7 % Math.max(1, game.buildings.filter((b) => b.district === c.district && BUILDINGS[b.kind].housing > 0).length)];
        return (
          <div className="item" key={c.id} data-testid={`citizen-${c.id}`}>
            <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: 10 }}>
              <div style={{ width: 64, border: '1px solid #cdb27a', background: '#fffaf0', padding: 3 }}>
                <Portrait spec={c.portrait} />
              </div>
              <div>
                <div className="row" style={{ padding: 0 }}>
                  <b style={{ fontSize: 14 }}>{c.name}, {c.age}</b>
                  <span className={`chip ${c.employed ? 'green' : 'coral'}`}>{c.employed ? 'working' : 'looking for work'}</span>
                </div>
                <div className="hint" style={{ margin: '1px 0' }}>{c.job} · {DISTRICTS[c.district].name}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '48px 1fr 60px', gap: 6, alignItems: 'center', fontSize: 11.5 }}>
                  <span className="hint" style={{ margin: 0 }}>Mood</span>
                  <Bar value={c.mood / 100} />
                  <span className="num" style={{ textAlign: 'right' }}>₦{Math.round(c.savings / 1000).toLocaleString()}k</span>
                </div>
              </div>
            </div>
            <ul className="list-plain" style={{ marginTop: 6 }}>
              {c.log.slice(0, 3).map((l, i) => (
                <li key={i} className={l.mood > 2 ? 'pos' : l.mood < -2 ? 'neg' : ''}>
                  <span className="hint">{formatDate(l.tick).split(',')[0]}:</span> {l.text}
                </li>
              ))}
              {c.log.length === 0 && <li>Nothing notable yet. Let a few weeks pass.</li>}
            </ul>
            {home && (
              <button
                className="btn small"
                onClick={() => {
                  const [x, z] = buildingCenter(home);
                  focusOn(x, z, 55);
                  select({ type: 'building', id: home.id });
                }}
              >
                Show where {c.name.split(' ')[c.name.startsWith('M') && c.name.split(' ').length > 2 ? 1 : 0]} lives
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
