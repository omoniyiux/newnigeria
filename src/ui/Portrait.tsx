import type { PortraitSpec } from '../game/content/demands';

/** Original illustrated bust portraits for fictional characters. */
export function Portrait({ spec }: { spec: PortraitSpec }) {
  const { skin, outfit, accent, head, female, beard, glasses } = spec;
  return (
    <svg viewBox="0 0 200 240" role="img" aria-hidden="true">
      <rect width="200" height="240" fill="#e9dcbb" />
      <circle cx="100" cy="95" r="80" fill="#d9c79c" opacity="0.6" />
      {/* shoulders */}
      <path d="M20 240 C 26 180 60 160 100 160 C 140 160 174 180 180 240 Z" fill={outfit} />
      {head === 'police' && <path d="M70 168 L100 200 L130 168" stroke={accent} strokeWidth="6" fill="none" />}
      {female && <path d="M60 175 Q100 205 140 175" stroke={accent} strokeWidth="6" fill="none" opacity="0.9" />}
      {!female && head !== 'police' && <path d="M88 162 L100 190 L112 162" fill={accent} />}
      {/* neck and head */}
      <rect x="86" y="128" width="28" height="36" rx="10" fill={skin} />
      <ellipse cx="100" cy="98" rx="38" ry="46" fill={skin} />
      {head === 'braids' && (
        <>
          <path d="M60 92 Q62 48 100 46 Q138 48 140 92 Q132 66 100 64 Q68 66 60 92 Z" fill="#1c1410" />
          {Array.from({ length: 7 }, (_, k) => <rect key={k} x={60 + k * 12} y="80" width="5" height={70 + (k % 2) * 10} rx="2.5" fill="#1c1410" />)}
        </>
      )}
      {head === 'none' && <path d="M64 84 Q66 52 100 52 Q134 52 136 84 Q124 66 100 66 Q76 66 64 84 Z" fill="#1c1410" />}
      {head === 'gele' && (
        <>
          <path d="M52 78 Q60 26 104 30 Q150 30 152 72 Q130 52 100 56 Q72 56 52 78 Z" fill={accent} />
          <path d="M120 40 Q170 20 162 64 Q150 48 128 52 Z" fill={outfit} opacity="0.85" />
          <path d="M58 70 Q100 48 146 68" stroke={outfit} strokeWidth="5" fill="none" opacity="0.7" />
        </>
      )}
      {head === 'fila' && <path d="M62 70 Q70 36 112 38 Q150 42 140 72 Q100 62 62 70 Z" fill={accent} />}
      {head === 'cap' && <path d="M62 70 Q64 44 100 44 Q136 44 138 70 Z" fill="#f2f0ea" stroke="#c9b07a" />}
      {head === 'beret' && <path d="M58 66 Q70 34 112 38 Q152 44 144 70 Q100 56 58 66 Z" fill={accent} />}
      {head === 'hijab' && <path d="M56 100 Q56 40 100 40 Q144 40 144 100 L150 160 Q100 180 50 160 Z" fill={accent} />}
      {head === 'police' && (
        <>
          <path d="M60 68 Q62 40 100 40 Q138 40 140 68 Z" fill="#1c2a4a" />
          <rect x="56" y="64" width="88" height="10" rx="4" fill="#111" />
          <circle cx="100" cy="54" r="7" fill="#c9962f" />
        </>
      )}
      {/* face */}
      <ellipse cx="86" cy="98" rx="4.5" ry="3.5" fill="#1c1410" />
      <ellipse cx="114" cy="98" rx="4.5" ry="3.5" fill="#1c1410" />
      <path d="M78 88 Q86 84 94 88" stroke="#1c1410" strokeWidth="2.5" fill="none" />
      <path d="M106 88 Q114 84 122 88" stroke="#1c1410" strokeWidth="2.5" fill="none" />
      <path d="M100 100 Q96 114 101 116" stroke="#2a1a10" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M88 126 Q100 132 112 126" stroke="#3a1a10" strokeWidth="3" fill="none" />
      {beard && <path d="M72 116 Q100 160 128 116 Q120 138 100 140 Q80 138 72 116 Z" fill="#1c1410" opacity="0.85" />}
      {glasses && (
        <g stroke="#1c1410" strokeWidth="2.5" fill="none">
          <circle cx="86" cy="98" r="10" />
          <circle cx="114" cy="98" r="10" />
          <path d="M96 98 L104 98" />
        </g>
      )}
    </svg>
  );
}
