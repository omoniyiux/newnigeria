import { useGame } from '../../game/state/gameStore';
import { grade, narrative, overallScore, scorecard } from '../../game/simulation/scoring';
import { DISCLOSURE } from '../../game/config/scenario';
import { Bar } from '../components';

export function SummaryModal() {
  const game = useGame((s) => s.game!);
  const show = useGame((s) => s.showSummary);
  const setShow = useGame((s) => s.setShowSummary);
  const quit = useGame((s) => s.quitToTitle);
  const loadState = useGame((s) => s.loadState);
  if (!show) return null;
  const lines = scorecard(game);
  const score = overallScore(lines);
  const story = narrative(game);
  const continuePlaying = () => {
    loadState({ ...game, ended: false, scenarioWeeks: game.scenarioWeeks + 104 });
    setShow(false);
  };
  return (
    <div className="scrim" role="dialog" aria-modal="true" data-testid="summary-modal">
      <div className="modal wide">
        <div className="event-art" />
        <div className="modal-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
          <div>
            <span className="chip green">{game.ended ? 'End of term' : 'Term so far'} · week {game.tick}</span>
            <h2>Your record in office</h2>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="score-grade num">{score}</div>
            <div className="hint" style={{ margin: 0 }}>{grade(score)}</div>
          </div>
        </div>
        <div className="modal-body">
          <table className="data num" style={{ fontSize: 13 }}>
            <thead>
              <tr><th>Measure</th><th>At start</th><th>Now</th><th style={{ width: 160 }}>Score</th></tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.label}</td>
                  <td>{l.baselineText}</td>
                  <td className={l.better === null ? '' : l.better ? 'pos' : 'neg'}>{l.currentText}</td>
                  <td><Bar value={l.score / 100} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9db1ab', margin: '18px 0 8px' }}>What happened</h3>
          {story.map((s) => <p key={s} style={{ fontSize: 13.5, margin: '0 0 6px' }}>{s}</p>)}
          <p className="hint" style={{ marginTop: 14 }}>{DISCLOSURE} Scores reflect simplified game formulas, not policy forecasts.</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
            {game.ended && <button className="btn primary" onClick={continuePlaying}>Keep governing for two more years</button>}
            {!game.ended && <button className="btn primary" onClick={() => setShow(false)}>Back to the district</button>}
            <button className="btn" onClick={quit}>Return to title</button>
          </div>
        </div>
      </div>
    </div>
  );
}
