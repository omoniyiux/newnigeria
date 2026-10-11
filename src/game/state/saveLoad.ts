import type { GameState } from '../domain/types';
import { DISTRICT_IDS } from '../domain/types';
import { DEFAULT_FACTIONS, GAME_VERSION, SCHEMA_VERSION } from '../simulation/scenario';
import { initialCitizens } from '../simulation/citizens';

export interface SaveGame {
  schemaVersion: number;
  gameVersion: string;
  scenarioId: string;
  tick: number;
  seed: number;
  rngState: number;
  savedAt: string;
  state: GameState;
}

export type LoadResult = { ok: true; state: GameState } | { ok: false; error: string };

const STORAGE_PREFIX = 'naija-reimagined:save:';
export const SAVE_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const;
export type SaveSlot = (typeof SAVE_SLOTS)[number];

export function serialise(state: GameState): string {
  const save: SaveGame = {
    schemaVersion: SCHEMA_VERSION,
    gameVersion: GAME_VERSION,
    scenarioId: state.scenarioId,
    tick: state.tick,
    seed: state.seed,
    rngState: state.rngState,
    savedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(save);
}

/** Migrations from older schema versions. Index n migrates n -> n+1. */
const MIGRATIONS: Record<number, (s: SaveGame) => SaveGame> = {
  // v1 -> v2: everyday-extortion systems, new policies and faction demands.
  1: (s) => {
    const st = s.state as GameState;
    const base: Record<string, [number, number]> = { isale: [0.42, 0.38], iwaju: [0.55, 0.5], estate: [0.14, 0.2], ironworks: [0.62, 0.7], oja: [0.74, 0.55], ebute: [0.5, 0.52] };
    for (const id of DISTRICT_IDS) {
      const d = st.districts[id] as GameState['districts'][typeof id];
      d.extortion ??= base[id][0];
      d.harassment ??= base[id][1];
      d.meters ??= id === 'estate';
      d.youthProgramme ??= false;
    }
    const pol = st.policies as Partial<GameState['policies']>;
    st.policies = { ...st.policies, policeAccountability: pol.policeAccountability ?? false, parkReform: pol.parkReform ?? false, tenancyLaw: pol.tenancyLaw ?? false, okadaBan: pol.okadaBan ?? false };
    st.demands ??= [];
    st.factions ??= { ...DEFAULT_FACTIONS };
    st.lastDemandTick ??= st.tick;
    return { ...s, schemaVersion: 2, state: st };
  },
  // v2 -> v3: representative residents.
  2: (s) => {
    const st = s.state as GameState;
    st.citizens ??= initialCitizens();
    st.factions = { ...DEFAULT_FACTIONS, ...st.factions };
    return { ...s, schemaVersion: 3, state: st };
  },
};

export function deserialise(text: string): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON. It may be corrupt or not a Naija Reimagined save.' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'The save file is empty or malformed.' };
  let save = raw as SaveGame;
  if (typeof save.schemaVersion !== 'number') return { ok: false, error: 'Missing schema version: not a Naija Reimagined save.' };
  if (save.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: `This save was made with a newer version of the game (schema ${save.schemaVersion}). Update the game to load it.` };
  }
  while (save.schemaVersion < SCHEMA_VERSION) {
    const m = MIGRATIONS[save.schemaVersion];
    if (!m) return { ok: false, error: `No migration available from schema ${save.schemaVersion}.` };
    try {
      save = m(save);
    } catch {
      return { ok: false, error: `The save is damaged and could not be upgraded from schema ${save.schemaVersion}.` };
    }
  }
  const problem = validateState(save.state);
  if (problem) return { ok: false, error: `The save is damaged: ${problem}` };
  if (save.state.tick !== save.tick || save.state.rngState !== save.rngState) {
    return { ok: false, error: 'The save header does not match its contents. It may have been edited or truncated.' };
  }
  return { ok: true, state: save.state };
}

export function validateState(s: unknown): string | null {
  if (!s || typeof s !== 'object') return 'missing game state.';
  const st = s as GameState;
  if (typeof st.tick !== 'number' || st.tick < 0) return 'invalid tick.';
  if (typeof st.grid !== 'string' || st.grid.length !== st.gridSize * st.gridSize) return 'map grid has the wrong size.';
  if (!Array.isArray(st.buildings) || st.buildings.length === 0) return 'no buildings found.';
  for (const b of st.buildings) {
    if (typeof b.id !== 'string' || typeof b.kind !== 'string' || typeof b.i !== 'number') return 'a building record is malformed.';
  }
  if (!st.districts) return 'missing districts.';
  for (const id of DISTRICT_IDS) if (!st.districts[id]) return `missing district ${id}.`;
  if (!st.finance || typeof st.finance.treasury !== 'number' || !Number.isFinite(st.finance.treasury)) return 'treasury is invalid.';
  if (!st.policies || !st.metrics || !st.baseline) return 'policies or metrics are missing.';
  if (!Array.isArray(st.projects) || !Array.isArray(st.history)) return 'projects or history are missing.';
  return null;
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function saveToSlot(slot: SaveSlot, state: GameState): string | null {
  const ls = storage();
  if (!ls) return 'Browser storage is unavailable. Use Export instead.';
  try {
    ls.setItem(STORAGE_PREFIX + slot, serialise(state));
    return null;
  } catch {
    return 'Saving failed: browser storage is full or blocked. Use Export instead.';
  }
}

export function loadFromSlot(slot: SaveSlot): LoadResult {
  const ls = storage();
  if (!ls) return { ok: false, error: 'Browser storage is unavailable.' };
  const text = ls.getItem(STORAGE_PREFIX + slot);
  if (!text) return { ok: false, error: 'This slot is empty.' };
  return deserialise(text);
}

export function slotInfo(slot: SaveSlot): { tick: number; savedAt: string; scenarioId: string } | null {
  const ls = storage();
  const text = ls?.getItem(STORAGE_PREFIX + slot);
  if (!text) return null;
  try {
    const s = JSON.parse(text) as SaveGame;
    return { tick: s.tick, savedAt: s.savedAt, scenarioId: s.scenarioId };
  } catch {
    return null;
  }
}
