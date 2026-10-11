import { DEMANDS, DEMAND_BY_ID } from '../content/demands';
import type { GameState } from '../domain/types';
import { applyEffect } from './events';
import { clamp } from './metrics';
import { Rng } from './rng';
import { addLog, newId } from './state';

const MIN_GAP = 6;
const MAX_OPEN = 3;

/** Offer, track and resolve faction demands. Mutates state; called once per tick. */
export function processDemands(state: GameState, rng: Rng): void {
  for (const d of state.demands) {
    const def = DEMAND_BY_ID[d.defId];
    if (!def) continue;
    if (d.status === 'offered' && state.tick > d.acceptBy) {
      d.status = 'expired';
      d.resolvedTick = state.tick;
      for (const e of def.decline.effects) applyEffect(state, e, def.district, rng);
      state.factions[def.faction] = clamp(state.factions[def.faction] - 4, 0, 100);
      addLog(state, 'bad', `${def.giver.name}'s request expired without an answer: "${def.title}".`, def.district);
    } else if (d.status === 'active') {
      const p = def.progress(state);
      if (p.done) {
        d.status = 'done';
        d.resolvedTick = state.tick;
        const reward = def.rewards[d.rewardIndex] ?? def.rewards[0];
        for (const e of reward.effects) applyEffect(state, e, def.district, rng);
        state.factions[def.faction] = clamp(state.factions[def.faction] + 12, 0, 100);
        if (def.id === 'yaba_rent') state.factions.landlords = clamp(state.factions.landlords - 10, 0, 100);
        if (def.id === 'lekki_okada') state.factions.transport = clamp(state.factions.transport - 10, 0, 100);
        addLog(state, 'good', `Demand fulfilled for ${def.giver.name}: ${def.title}. Reward: ${reward.label}.`, def.district);
      } else if (state.tick > d.deadline) {
        d.status = 'failed';
        d.resolvedTick = state.tick;
        for (const e of def.fail.effects) applyEffect(state, e, def.district, rng);
        state.factions[def.faction] = clamp(state.factions[def.faction] - 8, 0, 100);
        addLog(state, 'bad', `Missed the deadline for ${def.giver.name}: ${def.title}. ${def.fail.label}.`, def.district);
      }
    }
  }

  const open = state.demands.filter((d) => d.status === 'offered' || d.status === 'active').length;
  if (open >= MAX_OPEN || state.tick - state.lastDemandTick < MIN_GAP || state.activeEvent) return;
  const used = new Set(state.demands.map((d) => d.defId));
  const candidates = DEMANDS.filter((d) => !used.has(d.id) && d.offerWhen(state));
  if (!candidates.length || !rng.chance(0.45)) return;
  const def = candidates[0];
  state.demands.push({
    id: newId(state, 'd'),
    defId: def.id,
    status: 'offered',
    offeredTick: state.tick,
    acceptBy: state.tick + def.weeksToAccept,
    deadline: 0,
    rewardIndex: 0,
  });
  state.lastDemandTick = state.tick;
  addLog(state, 'event', `${def.giver.name} (${def.giver.role}) has a request: ${def.title}.`, def.district);
}

export function acceptDemand(state: GameState, demandId: string, rewardIndex: number): string | null {
  const d = state.demands.find((x) => x.id === demandId);
  if (!d || d.status !== 'offered') return 'This request is no longer open.';
  const def = DEMAND_BY_ID[d.defId];
  d.status = 'active';
  d.rewardIndex = Math.max(0, Math.min(def.rewards.length - 1, rewardIndex));
  d.deadline = state.tick + def.weeksToComplete;
  state.factions[def.faction] = clamp(state.factions[def.faction] + 3, 0, 100);
  addLog(state, 'policy', `Accepted ${def.giver.name}'s request: ${def.title}. Deadline in ${def.weeksToComplete} weeks.`, def.district);
  return null;
}

export function declineDemand(state: GameState, demandId: string, rng: Rng): string | null {
  const d = state.demands.find((x) => x.id === demandId);
  if (!d || d.status !== 'offered') return 'This request is no longer open.';
  const def = DEMAND_BY_ID[d.defId];
  d.status = 'declined';
  d.resolvedTick = state.tick;
  for (const e of def.decline.effects) applyEffect(state, e, def.district, rng);
  state.factions[def.faction] = clamp(state.factions[def.faction] - 6, 0, 100);
  addLog(state, 'bad', `Declined ${def.giver.name}'s request: ${def.title}. ${def.decline.label}.`, def.district);
  return null;
}
