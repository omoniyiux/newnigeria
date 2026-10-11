import type { ReactNode } from 'react';

/**
 * Original illustrated icons: filled, multi-tone, with a dark ink outline so they read
 * on parchment tiles. 48×48 viewBox.
 */
const INK = '#2a2116';

function Svg({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ display: 'block', filter: 'drop-shadow(0 1.5px 0 rgba(0,0,0,0.25))' }}>
      <defs>
        <linearGradient id="ig-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#d49a26" /></linearGradient>
        <linearGradient id="ig-green" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5fd08f" /><stop offset="1" stopColor="#1c7a4b" /></linearGradient>
        <linearGradient id="ig-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7ab8ec" /><stop offset="1" stopColor="#2c5a9a" /></linearGradient>
        <linearGradient id="ig-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f07a5e" /><stop offset="1" stopColor="#b0321e" /></linearGradient>
        <linearGradient id="ig-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffaf0" /><stop offset="1" stopColor="#e6d4aa" /></linearGradient>
        <linearGradient id="ig-yellow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe25a" /><stop offset="1" stopColor="#e3a812" /></linearGradient>
        <linearGradient id="ig-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9dee3" /><stop offset="1" stopColor="#8a949c" /></linearGradient>
      </defs>
      <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">{children}</g>
    </svg>
  );
}

const ICONS: Record<string, ReactNode> = {
  build: (
    <>
      <rect x="6" y="28" width="12" height="7" fill="url(#ig-red)" />
      <rect x="18" y="28" width="12" height="7" fill="url(#ig-red)" />
      <rect x="12" y="35" width="12" height="7" fill="url(#ig-red)" />
      <rect x="24" y="35" width="12" height="7" fill="url(#ig-red)" />
      <path d="M30 8 L42 20 L38 24 L26 12 Z" fill="url(#ig-steel)" />
      <path d="M26 12 L18 20" strokeWidth="3.2" stroke="#7a4a22" />
      <path d="M18 20 L14 24" strokeWidth="3.6" stroke="#5a3418" />
    </>
  ),
  policies: (
    <>
      <path d="M11 9 H35 Q39 9 39 13 V37 Q39 41 35 41 H13 Q9 41 9 37 V13 Q9 9 11 9 Z" fill="url(#ig-paper)" />
      <path d="M15 17 H33 M15 22 H33 M15 27 H27" stroke="#8a7650" />
      <circle cx="31" cy="34" r="6.5" fill="url(#ig-green)" />
      <path d="M28 40 L27 46 L31 43 L35 46 L34 40" fill="url(#ig-green)" />
      <path d="M28.5 34 L30.5 36 L34 32" stroke="#fff" strokeWidth="1.8" />
    </>
  ),
  budget: (
    <>
      <ellipse cx="24" cy="38" rx="14" ry="5" fill="url(#ig-gold)" />
      <path d="M10 33 V38 M38 33 V38" />
      <ellipse cx="24" cy="33" rx="14" ry="5" fill="url(#ig-gold)" />
      <ellipse cx="24" cy="27" rx="14" ry="5" fill="url(#ig-gold)" />
      <ellipse cx="24" cy="20" rx="14" ry="5.5" fill="url(#ig-gold)" />
      <path d="M19 23 V16.5 L29 23 V16.5 M17.5 19 H30.5" stroke="#7a5410" strokeWidth="1.8" fill="none" />
    </>
  ),
  people: (
    <>
      <circle cx="15" cy="17" r="5" fill="#7e5236" />
      <path d="M6 38 Q7 25 15 25 Q23 25 24 38 Z" fill="url(#ig-blue)" />
      <circle cx="33" cy="17" r="5" fill="#5a3a26" />
      <path d="M27 13 Q33 7 39 13 Q37 10 33 10 Q29 10 27 13 Z" fill="url(#ig-red)" />
      <path d="M24 38 Q25 25 33 25 Q41 25 42 38 Z" fill="url(#ig-red)" />
      <circle cx="24" cy="23" r="5.5" fill="#6e4630" />
      <path d="M14 42 Q15 30 24 30 Q33 30 34 42 Z" fill="url(#ig-green)" />
    </>
  ),
  services: (
    <>
      <rect x="7" y="14" width="34" height="26" rx="3" fill="url(#ig-paper)" />
      <path d="M7 20 H41" />
      <path d="M20 23 H28 V28 H33 V34 H28 V39 H20 V34 H15 V28 H20 Z" fill="url(#ig-green)" />
      <path d="M17 14 V9 H31 V14" fill="url(#ig-red)" />
    </>
  ),
  mobility: (
    <>
      <path d="M6 32 V18 Q6 13 11 13 H36 Q41 13 42 19 L43 32 Z" fill="url(#ig-yellow)" />
      <path d="M6 23 H43" stroke={INK} strokeWidth="2.6" />
      <path d="M6 28 H43" stroke={INK} strokeWidth="1.6" />
      <rect x="10" y="16" width="7" height="5" fill="#8fc3e8" />
      <rect x="19" y="16" width="7" height="5" fill="#8fc3e8" />
      <rect x="28" y="16" width="7" height="5" fill="#8fc3e8" />
      <rect x="11" y="9" width="20" height="4" fill="#7a5a3a" />
      <circle cx="14" cy="34" r="4.5" fill="#2a2a2a" />
      <circle cx="35" cy="34" r="4.5" fill="#2a2a2a" />
      <circle cx="14" cy="34" r="1.6" fill="#ccc" />
      <circle cx="35" cy="34" r="1.6" fill="#ccc" />
    </>
  ),
  utilities: (
    <>
      <path d="M24 5 L14 42 M24 5 L34 42 M17 30 H31 M19 22 H29 M12 14 H36" fill="none" stroke="#5a6068" strokeWidth="2.2" />
      <path d="M12 14 L10 18 M36 14 L38 18" />
      <path d="M27 18 L19 30 H25 L21 42 L33 26 H27 L31 18 Z" fill="url(#ig-yellow)" />
    </>
  ),
  projects: (
    <>
      <rect x="8" y="40" width="32" height="3" fill="#8a7650" />
      <path d="M16 40 V8 H20 V40" fill="url(#ig-yellow)" />
      <path d="M16 12 L18 8 L20 12 Z M16 18 L20 22 M20 18 L16 22 M16 26 L20 30 M20 26 L16 30" fill="none" />
      <path d="M8 8 H42 V12 H8 Z" fill="url(#ig-yellow)" />
      <rect x="6" y="12" width="7" height="5" fill="#5a6068" />
      <path d="M36 12 V24" />
      <rect x="32" y="24" width="8" height="6" fill="url(#ig-red)" />
      <rect x="24" y="32" width="12" height="8" fill="url(#ig-paper)" />
    </>
  ),
  events: (
    <>
      <path d="M8 21 L28 11 V37 L8 27 Z" fill="url(#ig-red)" />
      <rect x="4" y="20" width="6" height="8" rx="2" fill="url(#ig-steel)" />
      <path d="M12 27 L15 38 H20 L18 29" fill="url(#ig-steel)" />
      <path d="M33 17 Q37 24 33 31 M37 13 Q43 24 37 35" fill="none" stroke="#b0321e" strokeWidth="2.2" />
    </>
  ),
  audit: (
    <>
      <path d="M9 6 H29 L35 12 V40 H9 Z" fill="url(#ig-paper)" />
      <path d="M29 6 V12 H35" fill="#e6d4aa" />
      <path d="M13 16 H27 M13 21 H25 M13 26 H22" stroke="#8a7650" />
      <circle cx="29" cy="30" r="8" fill="#cfe8f5" />
      <path d="M35 36 L42 43" strokeWidth="4.5" stroke="#5a3418" />
      <path d="M25.5 30 L28 32.5 L32.5 27.5" stroke="#1c7a4b" strokeWidth="2.2" fill="none" />
    </>
  ),
  overlays: (
    <>
      <path d="M5 11 L17 7 L31 11 L43 7 V37 L31 41 L17 37 L5 41 Z" fill="url(#ig-paper)" />
      <path d="M17 7 V37 M31 11 V41" />
      <path d="M5 23 Q12 18 17 24 T31 22 T43 20 V37 L31 41 L17 37 L5 41 Z" fill="url(#ig-blue)" opacity="0.9" />
      <circle cx="24" cy="17" r="3.5" fill="url(#ig-red)" />
    </>
  ),
  overview: (
    <>
      <circle cx="24" cy="24" r="17" fill="url(#ig-blue)" />
      <path d="M12 16 Q18 14 20 20 Q22 26 16 30 Q12 32 10 28 M28 10 Q34 14 32 20 Q30 24 36 28 Q38 32 34 36" fill="url(#ig-green)" />
      <path d="M7 24 H41 M24 7 Q16 24 24 41 Q32 24 24 7" fill="none" stroke="#1c3a5a" strokeWidth="1" />
    </>
  ),
};

export const ILLUSTRATED = Object.keys(ICONS);

export function Illustrated({ name, size = 34 }: { name: string; size?: number }) {
  const art = ICONS[name];
  if (!art) return null;
  return <Svg size={size}>{art}</Svg>;
}
