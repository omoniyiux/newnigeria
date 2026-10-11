import { useEffect, useState } from 'react';
import { useGame } from '../game/state/gameStore';
import { GameScene } from '../rendering/GameScene';
import { TitleScreen } from '../ui/TitleScreen';
import { Hud } from '../ui/Hud';
import { cameraState } from '../rendering/cameraState';

const TICK_MS: Record<number, number> = { 1: 2400, 2: 1200, 4: 520 };

function TickLoop() {
  const speed = useGame((s) => s.speed);
  useEffect(() => {
    if (speed === 0) return;
    const id = window.setInterval(() => useGame.getState().advance(), TICK_MS[speed]);
    return () => window.clearInterval(id);
  }, [speed]);
  return null;
}

function LoadingVeil() {
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const on = () => {
      setReady(true);
      window.setTimeout(() => setGone(true), 700);
    };
    document.addEventListener('scene-ready', on);
    return () => document.removeEventListener('scene-ready', on);
  }, []);
  if (gone) return null;
  return (
    <div className={`loading ${ready ? 'done' : ''}`} data-testid="loading">
      <div style={{ textAlign: 'center' }}>
        <div className="strip" style={{ margin: '0 auto 16px' }} />
        <div style={{ fontWeight: 800, fontSize: 20 }}>Laying out the district</div>
        <div className="hint">Roads, homes, markets and the lagoon are being prepared. This can take a few seconds the first time.</div>
      </div>
    </div>
  );
}

export function App() {
  const screen = useGame((s) => s.screen);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.has('play')) useGame.getState().newGame(p.get('play') || 'lagos_transformation');
    Object.assign(window as object, { __game: useGame, __cam: cameraState });
  }, []);
  if (screen === 'title') return <TitleScreen />;
  return (
    <div className="game-root">
      <GameScene />
      <TickLoop />
      <Hud />
      <LoadingVeil />
    </div>
  );
}
