import { buildTerrain, type TerrainData } from '../game/world/terrain';

let cached: { grid: string; terrain: TerrainData } | null = null;

/** Terrain derived from the (static) base grid. Water cells never change during play. */
export function getTerrain(grid: string): TerrainData {
  const waterSig = grid.replace(/[^w]/g, '.');
  if (cached && cached.grid === waterSig) return cached.terrain;
  const terrain = buildTerrain(grid);
  cached = { grid: waterSig, terrain };
  return terrain;
}
