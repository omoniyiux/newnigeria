import { BALANCE } from '../config/balance';
import { BUILDINGS } from '../content/buildings';
import { DISTRICTS } from '../content/districts';
import { EVENTS, EVENT_BY_ID, isRainySeason } from '../content/events';
import type { DistrictId, EventOptionEffect, GameState } from '../domain/types';
import { DISTRICT_IDS, INCOME_GROUPS } from '../domain/types';
import { clamp } from './metrics';
import { startProject } from './projects';
import { Rng } from './rng';
import { addLog, newId } from './state';

export function fillText(text: string, state: GameState, district: DistrictId, projectId?: string): string {
  const project = projectId ? state.projects.find((p) => p.id === projectId) : undefined;
  return text.replaceAll('{district}', DISTRICTS[district].name).replaceAll('{project}', project?.name ?? 'a project');
}

function districtsFor(spec: EventOptionEffect['district'], eventDistrict: DistrictId): DistrictId[] {
  if (spec === 'all') return [...DISTRICT_IDS];
  if (!spec || spec === 'event') return [eventDistrict];
  return [spec];
}

export function applyEffect(state: GameState, e: EventOptionEffect, district: DistrictId, rng: Rng, projectId?: string) {
  switch (e.type) {
    case 'treasury':
      state.finance.treasury += e.amount ?? 0;
      break;
    case 'modifier':
      if (!e.target) break;
      state.modifiers.push({
        id: newId(state, 'm'),
        target: e.target as never,
        district: e.district === 'all' ? 'all' : districtsFor(e.district, district)[0],
        group: e.group,
        amount: e.amount ?? 0,
        weeksLeft: e.weeks ?? 4,
        source: 'event',
      });
      break;
    case 'trust':
      for (const d of districtsFor(e.district, district)) {
        for (const g of e.group ? [e.group] : INCOME_GROUPS) {
          state.districts[d].trust[g] = clamp(state.districts[d].trust[g] + (e.amount ?? 0), 0, 100);
        }
      }
      break;
    case 'condition':
      for (const d of districtsFor(e.district, district)) {
        const field = e.target as 'networkCondition' | 'drainageCondition' | 'roadCondition';
        state.districts[d][field] = clamp(state.districts[d][field] + (e.amount ?? 0), 0, 0.98);
      }
      break;
    case 'startProject': {
      const d = districtsFor(e.district, district)[0];
      const res = startProject(state, { defId: e.defId!, district: d, discount: e.discount }, rng);
      if (res.error) addLog(state, 'bad', `Could not start the project: ${res.error}`, d);
      break;
    }
    case 'schedule':
      state.scheduled.push({ eventId: e.eventId!, tick: state.tick + (e.weeks ?? 1), district, chance: e.chance ?? 1 });
      break;
    case 'integrity':
      state.finance.integrity = clamp(state.finance.integrity + (e.amount ?? 0), 0, 1);
      break;
    case 'households':
      for (const d of districtsFor(e.district, district)) {
        const g = e.group ?? 'low';
        state.districts[d].households[g] = Math.max(0, state.districts[d].households[g] + (e.amount ?? 0));
      }
      break;
    case 'rentIndex':
      for (const d of districtsFor(e.district, district)) state.districts[d].rentIndex += e.amount ?? 0;
      break;
    case 'auditProject': {
      const p = state.projects.find((x) => x.id === projectId);
      if (!p) break;
      if (e.text === 'published') p.audit = 'published';
      if (e.text === 'suppressed') p.audit = 'suppressed';
      if (e.text === 'investigating') {
        p.audit = 'investigating';
        p.delayWeeks += 3;
        const recovered = p.leaked * 0.5;
        state.finance.treasury += recovered;
        addLog(state, 'good', `Investigation recovered ₦${Math.round(recovered / 1e6)}m from the contractor on ${p.name}.`, p.district);
      }
      break;
    }
    case 'log':
      addLog(state, 'event', fillText(e.text ?? '', state, district, projectId), district);
      break;
    case 'flood':
      triggerFlood(state, district, rng);
      break;
    case 'delayProject': {
      const p = state.projects.find((x) => x.id === projectId);
      if (p) p.delayWeeks += e.amount ?? 2;
      break;
    }
    case 'faction':
      if (e.faction) state.factions[e.faction] = clamp(state.factions[e.faction] + (e.amount ?? 0), 0, 100);
      break;
  }
}

/** Resolve the player's choice for the active event. Mutates state. */
export function chooseOption(state: GameState, optionId: string, rng: Rng): string | null {
  const ev = state.activeEvent;
  if (!ev) return 'No decision is waiting.';
  const def = EVENT_BY_ID[ev.defId];
  const option = def.options.find((o) => o.id === optionId);
  if (!option) return 'Unknown option.';
  state.finance.treasury -= option.cost;
  state.finance.lastLedger.eventCosts += option.cost;
  for (const e of option.effects) applyEffect(state, e, ev.district, rng, ev.projectId);
  state.eventHistory.push({ tick: state.tick, defId: def.id, optionId, district: ev.district });
  addLog(state, 'event', `${fillText(def.title, state, ev.district)}: ${option.label}.`, ev.district);
  state.activeEvent = null;
  return null;
}

/** Floods damage homes and businesses and open a follow-up decision. */
export function triggerFlood(state: GameState, district: DistrictId, rng: Rng) {
  const d = state.districts[district];
  d.floodLevel = 1;
  d.floodWeeks = 0;
  state.raining = Math.max(state.raining, 2);
  for (const b of state.buildings) {
    if (b.district !== district) continue;
    if (BUILDINGS[b.kind].category === 'vacant') continue;
    if (rng.chance(0.45)) b.condition = clamp(b.condition - rng.range(0.05, 0.16), 0.05, 1);
  }
  state.modifiers.push(
    { id: newId(state, 'm'), target: 'business', district, amount: -0.14, weeksLeft: 4, source: 'Flood damage' },
    { id: newId(state, 'm'), target: 'mobility', district, amount: 0.35, weeksLeft: 2, source: 'Flooded roads' },
    { id: newId(state, 'm'), target: 'power', district, amount: -0.12, weeksLeft: 2, source: 'Flooded equipment' },
  );
  d.trust.low = clamp(d.trust.low - 4, 0, 100);
  d.drainageCondition = clamp(d.drainageCondition - 0.03, 0, 1);
  addLog(state, 'bad', `Flooding in ${DISTRICTS[district].name}. Homes, shops and roads are under water.`, district);
  if (!state.activeEvent) {
    state.activeEvent = { instanceId: newId(state, 'e'), defId: 'flood_relief', district, tick: state.tick };
  }
}

/** Resolve scheduled follow-ups, random floods and new random events. Mutates state. */
export function processEvents(state: GameState, rng: Rng) {
  // Scheduled follow-ups
  const due = state.scheduled.filter((s) => s.tick <= state.tick);
  state.scheduled = state.scheduled.filter((s) => s.tick > state.tick);
  for (const s of due) {
    if (s.eventId === 'flood') {
      const drainage = state.districts[s.district].drainageCondition;
      const p = clamp(s.chance * (1.25 - drainage), 0, 0.95);
      state.raining = Math.max(state.raining, 1);
      if (rng.chance(p)) triggerFlood(state, s.district, rng);
      else addLog(state, 'good', `The heavy rain passed ${DISTRICTS[s.district].name} without serious flooding.`, s.district);
      continue;
    }
    if (!rng.chance(s.chance)) continue;
    if (!state.activeEvent && EVENT_BY_ID[s.eventId]) {
      state.activeEvent = { instanceId: newId(state, 'e'), defId: s.eventId, district: s.district, tick: state.tick };
      state.lastEventTick = state.tick;
    }
  }

  // Background rainfall and flash floods in the rainy season.
  if (isRainySeason(state.tick)) {
    if (state.raining <= 0 && rng.chance(0.12)) state.raining = rng.int(1, 2);
    for (const id of DISTRICT_IDS) {
      const d = state.districts[id];
      const p = BALANCE.floodBaseChance * d.floodExposure * Math.pow(1 - d.drainageCondition, 2) * (state.raining > 0 ? 1.6 : 0.4);
      if (!state.activeEvent && rng.chance(p)) triggerFlood(state, id, rng);
    }
  }

  if (state.activeEvent) return;
  if (state.tick - state.lastEventTick < BALANCE.minWeeksBetweenEvents) return;
  if (!rng.chance(BALANCE.eventChancePerWeek)) return;
  const recent = new Set(state.eventHistory.filter((e) => state.tick - e.tick < 20).map((e) => e.defId));
  const candidates: [{ id: string; district: DistrictId; projectId?: string }, number][] = [];
  for (const def of EVENTS) {
    if (def.scheduledOnly || recent.has(def.id)) continue;
    const t = def.trigger(state);
    if (t) candidates.push([{ id: def.id, ...t }, def.weight]);
  }
  if (!candidates.length) return;
  const pick = rng.weighted(candidates);
  state.activeEvent = { instanceId: newId(state, 'e'), defId: pick.id, district: pick.district, tick: state.tick, projectId: pick.projectId };
  state.lastEventTick = state.tick;
}
