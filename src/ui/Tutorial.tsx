import { useEffect } from 'react';
import { useGame } from '../game/state/gameStore';
import { focusOn } from '../rendering/cameraState';
import { buildingCenter } from '../rendering/BuildingLayer';
import { Icon } from './icons';

type St = ReturnType<typeof useGame.getState>;
interface Step {
  title: string;
  body: string;
  done?: (s: St) => boolean;
  action?: { label: string; run: (s: St) => void };
}

const STEPS: Step[] = [
  {
    title: 'You have inherited a working, imperfect city',
    body: 'Makoko, Oshodi, Yaba, Surulere, Apapa and Lekki Phase 1 already have homes, markets, roads and services. Nothing here is a blank slate. Your job is to find what is failing and fix it within a budget.',
  },
  {
    title: 'Find the weakest power supply',
    body: 'Turn on the Power overlay in the bar at the bottom. Red buildings get only a few hours of grid power a day.',
    done: (s) => s.overlay === 'power',
    action: { label: 'Turn it on', run: (s) => s.setOverlay('power') },
  },
  {
    title: 'Inspect the cause',
    body: 'Click the transformer in Makoko. The inspector shows why supply is short: demand, network condition and the national grid.',
    done: (s) => s.selection?.type === 'building' && s.game!.buildings.find((b) => b.id === (s.selection as { id: string }).id)?.kind === 'transformer',
    action: {
      label: 'Show me',
      run: (s) => {
        const t = s.game!.buildings.find((b) => b.kind === 'transformer' && b.district === 'ebute');
        if (!t) return;
        const [x, z] = buildingCenter(t);
        focusOn(x, z, 70);
        s.select({ type: 'building', id: t.id });
      },
    },
  },
  {
    title: 'Weigh two different interventions',
    body: 'A transformer upgrade adds capacity at one site. Feeder line rehabilitation fixes the whole district network. Review the costs, delays and running costs, then approve one.',
    done: (s) => (s.game?.projects.length ?? 0) > 0,
  },
  {
    title: 'Let time pass',
    body: 'Press play (or Space). Each tick is a week. Projects spend weeks in procurement before any construction starts.',
    done: (s) => (s.game?.tick ?? 0) >= 4,
    action: { label: 'Play', run: (s) => s.setSpeed(1) },
  },
  {
    title: 'Follow the money',
    body: 'Open Projects to see each project move from procurement to construction, what it has cost and its audit status.',
    done: (s) => s.panel === 'projects' || s.panel === 'budget',
    action: { label: 'Open Projects', run: (s) => s.setPanel('projects') },
  },
  {
    title: 'Maintenance is a choice too',
    body: 'Maintenance is set to 80%. At that level roads, power lines and drains slowly decay. Open Policies to see what each lever changes and who pays.',
    done: (s) => s.panel === 'policies',
    action: { label: 'Open Policies', run: (s) => s.setPanel('policies') },
  },
  {
    title: 'Your four-year term',
    body: 'Work through the six objectives on the left. Events will ask for decisions, and every choice helps some people more than others. The end-of-term scorecard compares the district with where you started.',
  },
];

export function Tutorial() {
  const step = useGame((s) => s.tutorialStep);
  const setStep = useGame((s) => s.setTutorialStep);
  const st = useGame();
  const cur = step > 0 ? STEPS[step - 1] : null;
  const done = cur?.done?.(st) ?? false;
  useEffect(() => {
    if (cur && done) {
      const id = window.setTimeout(() => setStep(step + 1 > STEPS.length ? 0 : step + 1), 700);
      return () => window.clearTimeout(id);
    }
  }, [cur, done, step, setStep]);
  if (!cur) return null;
  return (
    <div className="tutorial glass" data-testid="tutorial">
      <div className="count">Getting started · {step} of {STEPS.length}</div>
      <h4>{cur.title}</h4>
      <p>{cur.body}</p>
      <div className="foot">
        <button className="btn small" onClick={() => setStep(0)}>Skip tutorial</button>
        <span style={{ display: 'flex', gap: 6 }}>
          {cur.action && !done && <button className="btn small" onClick={() => cur.action!.run(useGame.getState())}>{cur.action.label}</button>}
          {done && <span className="chip green"><Icon name="check" size={12} /> Done</span>}
          {!cur.done && (
            <button className="btn small primary" onClick={() => setStep(step >= STEPS.length ? 0 : step + 1)} data-testid="tutorial-next">
              {step === 1 ? 'Begin' : step >= STEPS.length ? 'Finish' : 'Next'}
            </button>
          )}
        </span>
      </div>
    </div>
  );
}
