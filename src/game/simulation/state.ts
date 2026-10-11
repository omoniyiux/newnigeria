import type { DistrictId, GameState, LogKind } from '../domain/types';

const MAX_LOG = 120;

export function cloneState(s: GameState): GameState {
  return structuredClone(s);
}

export function newId(state: GameState, prefix: string): string {
  state.nextId += 1;
  return `${prefix}${state.nextId}`;
}

export function addLog(state: GameState, kind: LogKind, text: string, district?: DistrictId) {
  state.log.unshift({ tick: state.tick, kind, text, district });
  if (state.log.length > MAX_LOG) state.log.length = MAX_LOG;
}
