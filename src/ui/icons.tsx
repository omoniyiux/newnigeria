import type { CSSProperties } from 'react';

// Original line icons (24px grid, stroke-based).
const P: Record<string, string> = {
  overview: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 7h6V4h-6z',
  build: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6',
  policy: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  budget: 'M12 3v18M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.7 5 3.2 5 1.4 5 3.3-2.2 3.3-5 3.3-5-1.2-5-3.1',
  people: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 14c3 0 6 2.4 6 6',
  services: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z',
  mobility: 'M5 17h14M6 17V9l2-4h8l2 4v8M6 13h12M8 20v-3M16 20v-3',
  utilities: 'M13 2 4 14h7l-1 8 9-12h-7z',
  projects: 'M4 20V9l4-3 4 3v11M12 20V5l8 4v11M2 20h20M7 12h2M7 16h2M15 12h2M15 16h2',
  events: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0',
  audit: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM21 21l-5-5M7 10.5l2.5 2.5L14 8',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4v16l13-8z',
  fast: 'M3 5v14l9-7zM12 5v14l9-7z',
  fastest: 'M2 6v12l6-6zM8 6v12l6-6zM14 6v12l6-6z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  power: 'M13 2 4 14h7l-1 8 9-12h-7z',
  coins: 'M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  approval: 'M7 11v9H4v-9zM7 11l4-8c1.7 0 3 1.3 3 3v3h5.5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 18.3 20H7',
  home: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5',
  jobs: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  warn: 'M12 3 2 20h20zM12 10v4M12 17v.5',
  check: 'M5 12l5 5 9-10',
  water: 'M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z',
  flood: 'M3 15c2 0 2-1.5 4.5-1.5S9.5 15 12 15s2.5-1.5 4.5-1.5S19 15 21 15M3 19c2 0 2-1.5 4.5-1.5S9.5 19 12 19s2.5-1.5 4.5-1.5S19 19 21 19M12 3s4 4 4 7a4 4 0 0 1-8 0c0-3 4-7 4-7z',
  trust: 'M12 21s-8-4.5-8-11a5 5 0 0 1 8-4 5 5 0 0 1 8 4c0 6.5-8 11-8 11z',
  income: 'M3 7h18v12H3zM3 11h18M7 15h3',
  crane: 'M4 21V4h3l12 4H7M7 4v17M15 8v6M13 14h4v3h-4zM2 21h8',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  focus: 'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  save: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2L10 21h4l.5-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5',
  bus: 'M5 4h14v13H5zM5 11h14M8 20v-3M16 20v-3M8 14h.5M15.5 14h.5',
  school: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
};

export function Icon({ name, size = 18, color = 'currentColor', style, stroke = 1.8 }: { name: keyof typeof P | string; size?: number; color?: string; style?: CSSProperties; stroke?: number }) {
  const d = P[name] ?? P.info;
  const filled = name === 'play' || name === 'fast' || name === 'fastest';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
