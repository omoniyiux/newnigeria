import type { ReactNode } from 'react';
import { levelColor } from './format';
import { Icon } from './icons';

export function Bar({ value, color }: { value: number; color?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="bar">
      <i style={{ width: `${v * 100}%`, background: color ?? levelColor(v) }} />
    </div>
  );
}

export function Meter({ label, value, text, color }: { label: string; value: number; text?: string; color?: string }) {
  return (
    <div className="meter">
      <span className="k">{label}</span>
      <Bar value={value} color={color} />
      <span className="v num">{text ?? `${Math.round(value * 100)}%`}</span>
    </div>
  );
}

export function Row({ k, v, cls }: { k: ReactNode; v: ReactNode; cls?: string }) {
  return (
    <div className="row">
      <span className="k">{k}</span>
      <span className={`v num ${cls ?? ''}`}>{v}</span>
    </div>
  );
}

export function Sparkline({ values, width = 120, height = 30, color = '#4fb3e0', fill = true }: { values: number[]; width?: number; height?: number; color?: string; fill?: boolean }) {
  if (values.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, height - 3 - ((v - min) / span) * (height - 6)]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  return (
    <svg width={width} height={height} style={{ display: 'block' }}>
      {fill && <path d={`${d}L${width},${height}L0,${height}Z`} fill={color} opacity={0.12} />}
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.4} fill={color} />
    </svg>
  );
}

export function PanelShell({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="panel glass" role="dialog" aria-label={title}>
      <div className="panel-head">
        <div style={{ flex: 1 }}>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <button className="xbtn" onClick={onClose} aria-label="Close panel">
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="panel-body">{children}</div>
    </div>
  );
}

export function Problem({ text, kind = 'warn' }: { text: string; kind?: 'warn' | 'good' }) {
  return (
    <div className="problem">
      <Icon name={kind === 'good' ? 'check' : 'warn'} size={15} color={kind === 'good' ? '#39c47a' : '#f2b33d'} />
      <span>{text}</span>
    </div>
  );
}
