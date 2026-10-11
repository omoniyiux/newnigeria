import { create } from 'zustand';
import type { DistrictId, GameState, LogEntry, Policies } from '../domain/types';
import {
  actCancelProject,
  actChooseEvent,
  actCommissionAudit,
  actCommitPolicyLog,
  actRecordInspection,
  actAcceptDemand,
  actDeclineDemand,
  actSetPolicy,
  actStartProject,
  type ActionResult,
} from '../simulation/actions';
import type { ProjectRequest } from '../simulation/projects';
import { createInitialState } from '../simulation/scenario';
import { tick } from '../simulation/tick';
import { deserialise, loadFromSlot, saveToSlot, serialise, type SaveSlot } from './saveLoad';

export type OverlayMode = 'none' | 'power' | 'mobility' | 'housing' | 'services' | 'income' | 'flood' | 'trust' | 'construction';
export type PanelId =
  | 'overview' | 'build' | 'policies' | 'budget' | 'people' | 'services' | 'mobility' | 'utilities' | 'projects' | 'events' | 'audit';
export type Speed = 0 | 1 | 2 | 4;

export type Selection =
  | { type: 'building'; id: string }
  | { type: 'road'; i: number; j: number; district: DistrictId }
  | { type: 'district'; id: DistrictId }
  | null;

export interface Toast {
  id: number;
  kind: LogEntry['kind'] | 'error';
  text: string;
}

export interface Placement {
  defId: string;
  cell: { i: number; j: number } | null;
  /** Road drawing: start cell and current path. */
  start?: { i: number; j: number } | null;
  path?: [number, number][];
}

export interface Settings {
  quality: 'high' | 'medium' | 'low';
  labels: boolean;
  edgePan: boolean;
  postFx: boolean;
  timeOfDay: 'day' | 'dusk' | 'night' | 'cycle';
}

interface Store {
  screen: 'title' | 'game';
  game: GameState | null;
  speed: Speed;
  lastSpeed: Speed;
  selection: Selection;
  hover: Selection;
  overlay: OverlayMode;
  panel: PanelId | null;
  placement: Placement | null;
  toasts: Toast[];
  tutorialStep: number;
  showSummary: boolean;
  menuOpen: boolean;
  settings: Settings;
  interiorId: string | null;
  setInterior: (id: string | null) => void;
  /** Increments whenever buildings change structurally, so the renderer can rebuild instances. */
  worldVersion: number;

  newGame: (scenarioId: string) => void;
  loadState: (s: GameState) => void;
  quitToTitle: () => void;
  setSpeed: (s: Speed) => void;
  togglePause: () => void;
  advance: () => void;
  select: (s: Selection) => void;
  setHover: (s: Selection) => void;
  setOverlay: (o: OverlayMode) => void;
  setPanel: (p: PanelId | null) => void;
  startPlacement: (defId: string) => void;
  setPlacementCell: (c: { i: number; j: number } | null) => void;
  cancelPlacement: () => void;
  setRoadDrag: (start: { i: number; j: number } | null, end: { i: number; j: number } | null) => void;
  confirmRoad: () => void;
  confirmPlacement: () => boolean;
  startProject: (req: ProjectRequest) => boolean;
  cancelProject: (id: string) => void;
  setPolicy: <K extends keyof Policies>(k: K, v: Policies[K]) => void;
  commitPolicy: (k: keyof Policies) => void;
  chooseEvent: (optionId: string) => void;
  audit: (projectId: string) => void;
  acceptDemand: (id: string, reward: number) => void;
  declineDemand: (id: string) => void;
  toast: (kind: Toast['kind'], text: string) => void;
  dismissToast: (id: number) => void;
  setTutorialStep: (n: number) => void;
  setShowSummary: (v: boolean) => void;
  setMenuOpen: (v: boolean) => void;
  setSettings: (s: Partial<Settings>) => void;
  save: (slot: SaveSlot) => void;
  load: (slot: SaveSlot) => void;
  exportSave: () => string | null;
  importSave: (text: string) => boolean;
}

let toastId = 0;

function structuralKey(s: GameState | null): string {
  if (!s) return '';
  const pending = s.buildings.filter((b) => b.status !== 'active').map((b) => b.id + b.status).join(',');
  return `${s.buildings.length}|${s.buildings[s.buildings.length - 1]?.id}|${pending}`;
}

function loadSettings(): Settings {
  const d: Settings = { quality: 'medium', labels: true, edgePan: false, postFx: true, timeOfDay: 'day' };
  try {
    const raw = localStorage.getItem('naija-reimagined:settings:v2');
    return raw ? { ...d, ...JSON.parse(raw) } : d;
  } catch {
    return d;
  }
}

export const useGame = create<Store>((set, get) => {
  const apply = (r: ActionResult, success?: string): boolean => {
    if (r.error) {
      get().toast('error', r.error);
      return false;
    }
    const prev = get().game;
    const changed = structuralKey(prev) !== structuralKey(r.state);
    set((st) => ({ game: r.state, worldVersion: changed ? st.worldVersion + 1 : st.worldVersion }));
    if (success) get().toast('good', success);
    return true;
  };

  return {
    screen: 'title',
    game: null,
    speed: 0,
    lastSpeed: 1,
    selection: null,
    hover: null,
    overlay: 'none',
    panel: null,
    placement: null,
    toasts: [],
    tutorialStep: 0,
    showSummary: false,
    menuOpen: false,
    settings: loadSettings(),
    worldVersion: 0,
    interiorId: null,
    setInterior: (interiorId) => set({ interiorId }),

    newGame: (scenarioId) => {
      const game = createInitialState(scenarioId);
      set((st) => ({
        screen: 'game', game, speed: 0, selection: null, hover: null, overlay: 'none', panel: null, placement: null,
        tutorialStep: game.scenarioId === 'lagos_transformation' ? 1 : 0, showSummary: false, worldVersion: st.worldVersion + 1, toasts: [],
      }));
    },
    loadState: (game) => set((st) => ({ screen: 'game', game, speed: 0, selection: null, placement: null, worldVersion: st.worldVersion + 1, tutorialStep: 0, showSummary: game.ended })),
    quitToTitle: () => set({ screen: 'title', game: null, speed: 0, menuOpen: false }),
    setSpeed: (speed) => set((st) => ({ speed, lastSpeed: speed > 0 ? speed : st.lastSpeed })),
    togglePause: () => {
      const { speed, lastSpeed, game } = get();
      if (game?.activeEvent) return;
      set({ speed: speed === 0 ? lastSpeed || 1 : 0 });
    },
    advance: () => {
      const { game } = get();
      if (!game || game.ended) return;
      if (game.activeEvent) {
        set({ speed: 0 });
        return;
      }
      const prevLogTop = game.log[0];
      const next = tick(game);
      const changed = structuralKey(game) !== structuralKey(next);
      const toasts: Toast[] = [];
      for (const entry of next.log) {
        if (entry === prevLogTop || (prevLogTop && entry.tick === prevLogTop.tick && entry.text === prevLogTop.text)) break;
        if (entry.kind === 'good' || entry.kind === 'bad' || entry.kind === 'project') toasts.push({ id: ++toastId, kind: entry.kind, text: entry.text });
      }
      // Street news: one notable moment from a resident's week.
      const story = next.citizens.find((c) => c.log[0]?.tick === next.tick && Math.abs(c.log[0].mood) >= 10);
      if (story && next.tick % 2 === 0) toasts.push({ id: ++toastId, kind: story.log[0].mood > 0 ? 'good' : 'bad', text: `${story.name.split(' ')[0]}: ${story.log[0].text}` });
      set((st) => ({
        game: next,
        worldVersion: changed ? st.worldVersion + 1 : st.worldVersion,
        speed: next.activeEvent || next.ended || next.demands.some((d) => d.status === 'offered' && d.offeredTick === next.tick) ? 0 : st.speed,
        showSummary: next.ended && !game.ended ? true : st.showSummary,
        toasts: [...st.toasts, ...toasts.slice(0, 3)].slice(-5),
      }));
      if (next.tick % 13 === 0) saveToSlot('auto', next);
    },
    select: (selection) => {
      set({ selection });
      const g = get().game;
      if (g && selection?.type === 'building') {
        const r = actRecordInspection(g, selection.id);
        if (r.state !== g) {
          set({ game: r.state });
          get().toast('good', 'Service gap noted for diagnosis.');
        }
      }
    },
    setHover: (hover) => {
      const h = get().hover;
      if (h === hover) return;
      if (h && hover && h.type === hover.type) {
        if (h.type === 'building' && hover.type === 'building' && h.id === hover.id) return;
        if (h.type === 'road' && hover.type === 'road' && h.i === hover.i && h.j === hover.j) return;
      }
      set({ hover });
    },
    setOverlay: (overlay) => set({ overlay }),
    setPanel: (panel) => set((st) => ({ panel: st.panel === panel ? null : panel })),
    startPlacement: (defId) => set({ placement: { defId, cell: null }, selection: null, overlay: 'none' }),
    setPlacementCell: (cell) => {
      const p = get().placement;
      if (!p) return;
      if (p.cell && cell && p.cell.i === cell.i && p.cell.j === cell.j) return;
      set({ placement: { ...p, cell } });
    },
    cancelPlacement: () => set({ placement: null }),
    setRoadDrag: (start, end) => {
      const p = get().placement;
      if (!p) return;
      if (!start || !end) {
        set({ placement: { ...p, start, path: [] } });
        return;
      }
      // L-shaped route: along the longer axis first, then the other.
      const path: [number, number][] = [];
      const di = Math.sign(end.i - start.i), dj = Math.sign(end.j - start.j);
      const horizFirst = Math.abs(end.i - start.i) >= Math.abs(end.j - start.j);
      let i = start.i, j = start.j;
      path.push([i, j]);
      if (horizFirst) {
        while (i !== end.i) path.push([(i += di), j]);
        while (j !== end.j) path.push([i, (j += dj)]);
      } else {
        while (j !== end.j) path.push([i, (j += dj)]);
        while (i !== end.i) path.push([(i += di), j]);
      }
      set({ placement: { ...p, start, path, cell: end } });
    },
    confirmRoad: () => {
      const { placement, game } = get();
      if (!placement?.path?.length || !game) return;
      const ok = apply(actStartProject(game, { defId: 'new_road', cells: placement.path }), 'Road approved. Works start next week.');
      set({ placement: ok ? { defId: 'new_road', cell: null, path: [] } : { ...placement, start: null, path: [] } });
    },
    confirmPlacement: () => {
      const { placement, game } = get();
      if (!placement || !placement.cell || !game) return false;
      const ok = apply(actStartProject(game, { defId: placement.defId, placement: placement.cell }), 'Project approved. Procurement has started.');
      if (ok) set({ placement: null });
      return ok;
    },
    startProject: (req) => {
      const g = get().game;
      if (!g) return false;
      return apply(actStartProject(g, req), 'Project approved. Procurement has started.');
    },
    cancelProject: (id) => {
      const g = get().game;
      if (g) apply(actCancelProject(g, id));
    },
    setPolicy: (k, v) => {
      const g = get().game;
      if (g) apply(actSetPolicy(g, k, v));
    },
    commitPolicy: (k) => {
      const g = get().game;
      if (g) apply(actCommitPolicyLog(g, k));
    },
    chooseEvent: (optionId) => {
      const g = get().game;
      if (!g) return;
      if (apply(actChooseEvent(g, optionId))) set((st) => ({ speed: st.lastSpeed || 1 }));
    },
    audit: (projectId) => {
      const g = get().game;
      if (g) apply(actCommissionAudit(g, projectId), 'Audit published.');
    },
    acceptDemand: (id, reward) => {
      const g = get().game;
      if (g && apply(actAcceptDemand(g, id, reward), 'Request accepted. Track it on the left.')) set((st) => ({ speed: st.lastSpeed || 1 }));
    },
    declineDemand: (id) => {
      const g = get().game;
      if (g && apply(actDeclineDemand(g, id))) set((st) => ({ speed: st.lastSpeed || 1 }));
    },
    toast: (kind, text) => set((st) => ({ toasts: [...st.toasts, { id: ++toastId, kind, text }].slice(-5) })),
    dismissToast: (id) => set((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) })),
    setTutorialStep: (tutorialStep) => set({ tutorialStep }),
    setShowSummary: (showSummary) => set({ showSummary }),
    setMenuOpen: (menuOpen) => set({ menuOpen }),
    setSettings: (s) => {
      const settings = { ...get().settings, ...s };
      try {
        localStorage.setItem('naija-reimagined:settings:v2', JSON.stringify(settings));
      } catch {
        /* settings are a convenience only */
      }
      set({ settings });
    },
    save: (slot) => {
      const g = get().game;
      if (!g) return;
      const err = saveToSlot(slot, g);
      get().toast(err ? 'error' : 'good', err ?? `Saved to ${slot === 'auto' ? 'autosave' : slot.replace('slot', 'slot ')}.`);
    },
    load: (slot) => {
      const r = loadFromSlot(slot);
      if (!r.ok) {
        get().toast('error', r.error);
        return;
      }
      get().loadState(r.state);
      get().toast('good', 'Game loaded.');
    },
    exportSave: () => {
      const g = get().game;
      return g ? serialise(g) : null;
    },
    importSave: (text) => {
      const r = deserialise(text);
      if (!r.ok) {
        get().toast('error', r.error);
        return false;
      }
      get().loadState(r.state);
      get().toast('good', 'Save imported.');
      return true;
    },
  };
});
