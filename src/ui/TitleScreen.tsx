import { useMemo, useState } from 'react';
import { DISCLOSURE, SCENARIOS, formatDate } from '../game/config/scenario';
import { useGame } from '../game/state/gameStore';
import { deserialise, slotInfo } from '../game/state/saveLoad';
import { Icon } from './icons';

/** Original illustrated title art: lagoon, island skyline, palms and danfo yellow. */
function TitleArt() {
  const towers = useMemo(
    () =>
      Array.from({ length: 26 }, (_, k) => {
        const x = 60 + k * 34 + ((k * 37) % 13);
        const h = 60 + ((k * 53) % 170) + (k > 8 && k < 18 ? 80 : 0);
        const w = 22 + ((k * 17) % 16);
        return { x, h, w, glass: k % 3 !== 0 };
      }),
    [],
  );
  return (
    <svg viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d5e72" />
          <stop offset="0.55" stopColor="#f2b977" />
          <stop offset="1" stopColor="#f6d6a0" />
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b8f8a" />
          <stop offset="1" stopColor="#0d3b44" />
        </linearGradient>
      </defs>
      <rect width="1000" height="800" fill="url(#sky)" />
      <circle cx="720" cy="300" r="70" fill="#ffe1a6" opacity="0.9" />
      {towers.map((t, k) => (
        <g key={k}>
          <rect x={t.x} y={470 - t.h} width={t.w} height={t.h} fill={t.glass ? '#2f5f74' : '#5b6d72'} opacity={0.9} />
          {Array.from({ length: Math.floor(t.h / 14) }, (_, f) => (
            <rect key={f} x={t.x + 3} y={470 - t.h + 6 + f * 14} width={t.w - 6} height={3} fill="#f6d6a0" opacity={0.18} />
          ))}
        </g>
      ))}
      <path d="M0 470 L1000 470 L1000 800 L0 800 Z" fill="url(#sea)" />
      <path d="M0 470 Q 250 455 520 468 T 1000 462 L1000 476 L0 476 Z" fill="#11414a" opacity="0.6" />
      <path d="M60 520 L940 500 L940 510 L60 532 Z" fill="#d9d4ca" />
      {Array.from({ length: 18 }, (_, k) => <rect key={k} x={80 + k * 48} y={514 - k * 1.1} width="8" height="40" fill="#b0aaa0" />)}
      {Array.from({ length: 7 }, (_, k) => <rect key={k} x={140 + k * 110} y={506 - k * 2.6} width="20" height="9" rx="2" fill={k % 2 ? '#f2c230' : '#e8e2d6'} />)}
      {Array.from({ length: 30 }, (_, k) => (
        <path key={k} d={`M ${k * 40} ${600 + (k % 3) * 40} q 20 -6 40 0`} stroke="#5fb3b0" strokeWidth="2" fill="none" opacity="0.35" />
      ))}
      <g transform="translate(120 760)">
        <path d="M0 0 C 10 -120 30 -200 40 -260" stroke="#3a2a1c" strokeWidth="12" fill="none" />
        {Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2;
          return <path key={k} d={`M40 -260 q ${Math.cos(a) * 60} ${-30 + Math.sin(a) * 20} ${Math.cos(a) * 120} ${40 + Math.sin(a) * 30}`} stroke="#1f4a2a" strokeWidth="14" fill="none" strokeLinecap="round" />;
        })}
      </g>
      <g transform="translate(880 790) scale(0.8)">
        <path d="M0 0 C -6 -120 -30 -220 -50 -300" stroke="#3a2a1c" strokeWidth="12" fill="none" />
        {Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2;
          return <path key={k} d={`M-50 -300 q ${Math.cos(a) * 60} ${-30 + Math.sin(a) * 20} ${Math.cos(a) * 120} ${40 + Math.sin(a) * 30}`} stroke="#1f4a2a" strokeWidth="14" fill="none" strokeLinecap="round" />;
        })}
      </g>
      <g transform="translate(420 640)">
        <path d="M0 0 L160 0 L140 18 L20 18 Z" fill="#6b4426" />
        <rect x="70" y="-36" width="10" height="36" fill="#2a66b3" />
        <circle cx="75" cy="-44" r="8" fill="#4a2e1e" />
      </g>
    </svg>
  );
}

export function TitleScreen() {
  const newGame = useGame((s) => s.newGame);
  const load = useGame((s) => s.load);
  const loadState = useGame((s) => s.loadState);
  const [error, setError] = useState<string | null>(null);
  const auto = slotInfo('auto');
  const s1 = slotInfo('slot1');
  return (
    <div className="title">
      <div className="title-art">
        <TitleArt />
      </div>
      <div className="title-panel">
        <div className="strip" />
        <h1>
          Naija <em>Reimagined</em>
        </h1>
        <p className="lede">
          Govern a living Lagos district. Inherit its markets, waterside homes, crowded roads and fragile power, then improve daily life with a real budget,
          real delays and real trade-offs.
        </p>
        <div className="title-actions">
          {Object.values(SCENARIOS).map((sc) => (
            <button key={sc.id} className="scenario-btn" onClick={() => newGame(sc.id)} data-testid={`start-${sc.id}`}>
              <b>{sc.name}</b>
              <span>{sc.subtitle}</span>
            </button>
          ))}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {auto && (
              <button className="btn" onClick={() => load('auto')}>
                <Icon name="play" size={12} /> Continue autosave · {formatDate(auto.tick)}
              </button>
            )}
            {s1 && <button className="btn" onClick={() => load('slot1')}>Load slot 1 · {formatDate(s1.tick)}</button>}
            <label className="btn">
              <Icon name="upload" size={14} /> Import save
              <input
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = deserialise(await f.text());
                  if (r.ok) loadState(r.state);
                  else setError(r.error);
                }}
              />
            </label>
          </div>
          {error && <div className="errline">{error}</div>}
        </div>
        <div className="disclosure">
          <b>Alternate-history fiction.</b> {DISCLOSURE} {SCENARIOS.lagos_transformation.presidency.premise} Districts, businesses and characters are fictional composites.
        </div>
      </div>
    </div>
  );
}
