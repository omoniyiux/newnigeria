import * as THREE from 'three';
import { BUILDINGS } from '../game/content/buildings';
import type { Building, GameState } from '../game/domain/types';
import type { OverlayMode } from '../game/state/gameStore';
import { coastRow } from '../game/world/worldGen';

const RED = new THREE.Color(0xd8432f);
const AMBER = new THREE.Color(0xf0a92e);
const GREEN = new THREE.Color(0x2fb36b);
const GREY = new THREE.Color(0x8a8f94);
const BLUE = new THREE.Color(0x2f8fd8);

export function ramp(v: number, out: THREE.Color): THREE.Color {
  const t = Math.max(0, Math.min(1, v));
  if (t < 0.5) return out.copy(RED).lerp(AMBER, t * 2);
  return out.copy(AMBER).lerp(GREEN, (t - 0.5) * 2);
}

export const OVERLAY_INFO: Record<Exclude<OverlayMode, 'none'>, { label: string; low: string; high: string }> = {
  power: { label: 'Power reliability', low: 'Few hours of grid power', high: 'Reliable supply' },
  mobility: { label: 'Congestion', low: 'Gridlock', high: 'Free-flowing' },
  housing: { label: 'Housing affordability', low: 'Rent burden over 45%', high: 'Affordable' },
  services: { label: 'Clinic and school access', low: 'Underserved', high: 'Well served' },
  income: { label: 'Low income disposable income', low: 'Struggling', high: 'Some savings' },
  flood: { label: 'Flood risk', low: 'High risk', high: 'Low risk' },
  trust: { label: 'Public trust', low: 'Distrust', high: 'Trust' },
  construction: { label: 'Works in progress', low: '', high: 'Active works' },
};

/** Value in 0..1 (1 = good) for a building under an overlay, or null if the overlay does not apply. */
export function overlayValue(state: GameState, b: Building, mode: OverlayMode): number | null {
  const m = state.metrics.districts[b.district];
  const def = BUILDINGS[b.kind];
  switch (mode) {
    case 'power':
      return def.category === 'vacant' ? null : m.powerReliability;
    case 'mobility':
      return 1 - (m.travelTimeIndex - 1) / 0.8;
    case 'housing': {
      if (def.housing <= 0) return null;
      const g = def.groupMix.low >= def.groupMix.middle && def.groupMix.low >= def.groupMix.high ? 'low' : def.groupMix.middle >= def.groupMix.high ? 'middle' : 'high';
      return 1 - (m.rentBurden[g] - 0.15) / 0.32;
    }
    case 'services':
      if (def.service === 'clinic') return m.clinicAccess;
      if (def.service === 'school') return m.schoolAccess;
      if (def.category === 'vacant') return null;
      return (m.clinicAccess + m.schoolAccess) / 2;
    case 'income':
      if (def.housing <= 0) return null;
      return (m.disposable.low + 4000) / 16000;
    case 'flood': {
      if (def.category === 'vacant') return null;
      const near = Math.max(0, 1 - (coastRow(b.i) - (b.j + b.d)) / 10);
      const canal = Math.abs(b.i - 40) < 3 && b.j > 25 ? 0.4 : 0;
      return 1 - Math.min(1, m.floodRisk * (0.5 + near + canal) * 1.4);
    }
    case 'trust':
      return def.housing > 0 ? (m.trustAvg - 20) / 50 : null;
    case 'construction':
      return b.status === 'construction' || b.status === 'upgrading' ? 2 : null;
    default:
      return null;
  }
}

export function overlayColor(state: GameState, b: Building, mode: OverlayMode, out: THREE.Color): number {
  if (mode === 'none') return 0;
  const v = overlayValue(state, b, mode);
  if (v === null) {
    out.copy(GREY);
    return 0.55;
  }
  if (mode === 'construction') {
    out.copy(AMBER);
    return 0.85;
  }
  if (mode === 'flood' && v > 0.7) {
    out.copy(BLUE).lerp(GREEN, 0.4);
    return 0.6;
  }
  ramp(v, out);
  return 0.82;
}
