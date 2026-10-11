import type { CellKind, DistrictId } from '../domain/types';
import { DISTRICTS } from '../content/districts';

export const GRID = 48;
export const CELL = 7;
export const HALF = (GRID * CELL) / 2;
export const GROUND_Y = 0.35;

export const CELL_CODES: Record<CellKind, string> = {
  water: 'w',
  land: 'l',
  road: 'r',
  arterial: 'a',
  canal: 'c',
  park: 'p',
};
const CODE_TO_KIND: Record<string, CellKind> = Object.fromEntries(
  Object.entries(CELL_CODES).map(([k, v]) => [v, k as CellKind]),
);

export function decodeCell(code: string): CellKind {
  return CODE_TO_KIND[code] ?? 'land';
}

export function cellAt(grid: string, i: number, j: number): CellKind {
  if (i < 0 || j < 0 || i >= GRID || j >= GRID) return 'water';
  return decodeCell(grid[j * GRID + i]);
}

export function isRoad(kind: CellKind): boolean {
  return kind === 'road' || kind === 'arterial';
}

/** World-space centre of a cell. */
export function cellCenter(i: number, j: number): [number, number] {
  return [(i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF];
}

export function worldToCell(x: number, z: number): [number, number] {
  return [Math.floor((x + HALF) / CELL), Math.floor((z + HALF) / CELL)];
}

/** District owning a cell, by rectangle. Arterials belong to the nearest district. */
export function districtAt(i: number, j: number): DistrictId {
  for (const d of Object.values(DISTRICTS)) {
    const [i0, j0, i1, j1] = d.rect;
    if (i >= i0 && i < i1 && j >= j0 && j < j1) return d.id;
  }
  const north = j < 24;
  if (i < 16) return north ? 'isale' : 'ironworks';
  if (i < 33) return north ? 'iwaju' : 'oja';
  return north ? 'estate' : 'ebute';
}

export const ARTERIAL_ROW = 24;
export const ARTERIAL_COLS = [16, 32];
