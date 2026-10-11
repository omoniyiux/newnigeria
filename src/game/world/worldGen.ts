import { BUILDINGS } from '../content/buildings';
import { DISTRICTS } from '../content/districts';
import type { Building, BuildingKind, CellKind, DistrictId } from '../domain/types';
import { DISTRICT_IDS } from '../domain/types';
import { Rng } from '../simulation/rng';
import { ARTERIAL_COLS, ARTERIAL_ROW, CELL_CODES, GRID, districtAt, isRoad } from './grid';
import { STREET_NAMES, SHOP_NAMES } from './names';

export interface GeneratedWorld {
  grid: string;
  buildings: Building[];
}

export function coastRow(i: number): number {
  if (i < 16) return 45;
  if (i < 32) return i % 5 === 0 ? 43 : 44;
  if (i < 36) return 42;
  if (i < 44) return 40 + ((i * 7) % 3 === 0 ? 1 : 0);
  return 38;
}

export function isWaterCell(i: number, j: number): boolean {
  if (j >= coastRow(i)) return true;
  if (i >= 46 && j >= 10) return true;
  if (i === 45 && j >= 30) return true;
  return false;
}

class Builder {
  cells: CellKind[] = new Array(GRID * GRID).fill('land');
  occ: (string | null)[] = new Array(GRID * GRID).fill(null);
  buildings: Building[] = [];
  streetName = new Map<number, string>();
  houseNumbers = new Map<string, number>();
  constructor(public rng: Rng) {}

  get(i: number, j: number): CellKind {
    if (i < 0 || j < 0 || i >= GRID || j >= GRID) return 'water';
    return this.cells[j * GRID + i];
  }
  set(i: number, j: number, k: CellKind) {
    if (i < 0 || j < 0 || i >= GRID || j >= GRID) return;
    this.cells[j * GRID + i] = k;
  }
  free(i: number, j: number): boolean {
    return this.get(i, j) === 'land' && this.occ[j * GRID + i] === null;
  }
  fits(i: number, j: number, w: number, d: number, district: DistrictId): boolean {
    for (let y = j; y < j + d; y++)
      for (let x = i; x < i + w; x++) {
        if (!this.free(x, y) || districtAt(x, y) !== district) return false;
      }
    return true;
  }
  touchesRoad(i: number, j: number, w: number, d: number): boolean {
    return this.facingFor(i, j, w, d) !== null;
  }
  facingFor(i: number, j: number, w: number, d: number): 0 | 1 | 2 | 3 | null {
    const sides: [0 | 1 | 2 | 3, [number, number][]][] = [
      [0, Array.from({ length: w }, (_, k) => [i + k, j + d] as [number, number])],
      [1, Array.from({ length: d }, (_, k) => [i + w, j + k] as [number, number])],
      [2, Array.from({ length: w }, (_, k) => [i + k, j - 1] as [number, number])],
      [3, Array.from({ length: d }, (_, k) => [i - 1, j + k] as [number, number])],
    ];
    let best: 0 | 1 | 2 | 3 | null = null;
    let bestScore = 0;
    for (const [f, cells] of sides) {
      let score = 0;
      for (const [x, y] of cells) {
        const k = this.get(x, y);
        if (k === 'arterial') score += 2;
        else if (k === 'road') score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = f;
      }
    }
    return best;
  }
  add(kind: BuildingKind, i: number, j: number, w: number, d: number, district: DistrictId, name?: string, onWater = false): Building {
    const id = `b${this.buildings.length + 1}`;
    for (let y = j; y < j + d; y++) for (let x = i; x < i + w; x++) this.occ[y * GRID + x] = id;
    const facing = this.facingFor(i, j, w, d) ?? (onWater ? 2 : 0);
    const def = BUILDINGS[kind];
    const b: Building = {
      id,
      kind,
      variant: this.rng.int(0, Math.max(0, def.variants - 1)),
      district,
      i, j, w, d,
      facing,
      name: name ?? this.autoName(kind, i, j, w, d, facing),
      condition: 0.5,
      level: 1,
      capacity: 0,
      colorSeed: this.rng.int(0, 9999),
      status: 'active',
    };
    this.buildings.push(b);
    return b;
  }
  autoName(kind: BuildingKind, i: number, j: number, w: number, d: number, facing: number): string {
    const def = BUILDINGS[kind];
    if (kind === 'shopRow' || kind === 'kiosk' || kind === 'mixedUse') {
      return this.rng.pick(SHOP_NAMES);
    }
    const street = this.streetFor(i, j, w, d, facing);
    const n = (this.houseNumbers.get(street) ?? 0) + this.rng.int(1, 3);
    this.houseNumbers.set(street, n);
    return `${def.label}, ${n} ${street}`;
  }
  streetFor(i: number, j: number, w: number, d: number, facing: number): string {
    // Key streets by line: vertical lines keyed by column, horizontal by row.
    let key: number;
    if (facing === 0) key = 1000 + (j + d);
    else if (facing === 2) key = 1000 + (j - 1);
    else if (facing === 1) key = i + w;
    else key = i - 1;
    if (key === 1000 + ARTERIAL_ROW) return 'Herbert Macaulay Way';
    if (ARTERIAL_COLS.includes(key)) return key === 16 ? 'Ikorodu Road' : 'Murtala Muhammed Way';
    let name = this.streetName.get(key);
    if (!name) {
      const list = STREET_NAMES[districtAt(i, j)];
      const used = [...this.streetName.values()].filter((n) => list.includes(n)).length;
      name = list[used % list.length];
      this.streetName.set(key, name);
    }
    return name;
  }
  /** Force a footprint, converting local streets inside it back to land. */
  force(kind: BuildingKind, i: number, j: number, w: number, d: number, name: string): Building {
    const district = districtAt(i, j);
    for (let y = j; y < j + d; y++)
      for (let x = i; x < i + w; x++) {
        if (this.get(x, y) === 'road') this.set(x, y, 'land');
      }
    return this.add(kind, i, j, w, d, district, name);
  }
  /** Spiral search around a preferred cell for a valid road-facing site. */
  near(kind: BuildingKind, district: DistrictId, pi: number, pj: number, name: string, extra?: (i: number, j: number) => boolean): Building | null {
    const [w, d] = BUILDINGS[kind].footprint;
    for (let r = 0; r < 14; r++) {
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const i = pi + dx;
          const j = pj + dy;
          if (this.fits(i, j, w, d, district) && this.touchesRoad(i, j, w, d) && (!extra || extra(i, j))) {
            return this.add(kind, i, j, w, d, district, name);
          }
        }
    }
    return null;
  }
}

export function generateWorld(seed: number): GeneratedWorld {
  const rng = new Rng(seed);
  const b = new Builder(rng);

  // 1. Water and the drainage canal.
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (isWaterCell(i, j)) b.set(i, j, 'water');

  // 2. Arterials.
  for (let i = 0; i < GRID; i++) if (b.get(i, ARTERIAL_ROW) !== 'water') b.set(i, ARTERIAL_ROW, 'arterial');
  for (const c of ARTERIAL_COLS) for (let j = 0; j < GRID; j++) if (b.get(c, j) !== 'water') b.set(c, j, 'arterial');

  // 3. Local streets per district.
  for (const id of DISTRICT_IDS) {
    const def = DISTRICTS[id];
    const [i0, j0, i1, j1] = def.rect;
    const s = def.streetSpacing;
    const cols: number[] = [];
    const rows: number[] = [];
    for (let x = i0 + def.streetOffset; x < i1 - 1; x += s) cols.push(x);
    for (let y = j0 + def.streetOffset; y < j1 - 1; y += s) rows.push(y);
    for (const x of cols) {
      for (let y = j0; y < j1; y++) {
        if (b.get(x, y) === 'land') b.set(x, y, 'road');
      }
    }
    for (const y of rows) {
      for (let x = i0; x < i1; x++) {
        if (b.get(x, y) === 'land') b.set(x, y, 'road');
      }
    }
    // Irregular lanes: drop short street segments between crossings.
    if (def.irregularity > 0) {
      for (const x of cols) {
        for (let y = j0; y < j1; y++) {
          if (rows.includes(y)) continue;
          const segStart = y;
          let segEnd = y;
          while (segEnd + 1 < j1 && !rows.includes(segEnd + 1)) segEnd++;
          if (rng.chance(def.irregularity)) for (let k = segStart; k <= segEnd; k++) if (b.get(x, k) === 'road') b.set(x, k, 'land');
          y = segEnd;
        }
      }
    }
  }

  // Remove dead-end stubs left by the irregular lanes so every street joins another at both ends.
  for (let pass = 0; pass < 40; pass++) {
    let changed = false;
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        if (b.get(i, j) !== 'road') continue;
        let n = 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = b.get(i + di, j + dj);
          if (k === 'road' || k === 'arterial') n++;
        }
        if (n <= 1) {
          b.set(i, j, 'land');
          changed = true;
        }
      }
    if (!changed) break;
  }

  // Drainage canal through the waterside community.
  for (let j = 26; j < GRID; j++) {
    if (b.get(40, j) === 'water') break;
    if (b.get(40, j) !== 'arterial') b.set(40, j, 'canal');
  }

  // 4. Parks and the football field.
  for (let y = 8; y < 11; y++) for (let x = 38; x < 41; x++) if (b.get(x, y) !== 'arterial') b.set(x, y, 'park');
  for (let y = 18; y < 20; y++) for (let x = 2; x < 5; x++) if (b.get(x, y) !== 'arterial') b.set(x, y, 'park');

  // 5. Large civic and economic anchors.
  b.force('market', 21, 31, 5, 4, 'Oyingbo Market');
  b.force('motorPark', 26, 25, 3, 2, 'Iddo Motor Park');
  b.force('school', 5, 9, 3, 2, 'Surulere Model Primary School');
  b.force('school', 2, 33, 3, 2, 'Apapa Community Primary School');
  b.force('port', 4, 43, 4, 2, 'Apapa Container Terminal');
  b.force('substation', 10, 30, 2, 2, 'Apapa Injection Substation');
  b.force('secretariat', 23, 22, 2, 2, 'Yaba LCDA Secretariat');
  b.force('clinic', 27, 14, 2, 2, 'Yaba Primary Health Centre');
  b.force('mosque', 28, 37, 2, 2, 'Ebute Metta Central Mosque');
  b.force('mall', 43, 4, 3, 3, 'Akoka Shopping Mall');
  b.force('hotel', 24, 9, 2, 1, 'Hotel, Commercial Avenue');

  // 6. Smaller civic, utility and transport assets.
  const tf: [DistrictId, number, number][] = [
    ['isale', 4, 4], ['isale', 12, 14],
    ['iwaju', 20, 6], ['iwaju', 29, 19],
    ['estate', 40, 15],
    ['ironworks', 6, 28], ['ironworks', 12, 38],
    ['oja', 19, 28], ['oja', 29, 41],
    ['ebute', 38, 32],
  ];
  const tfCount: Partial<Record<DistrictId, number>> = {};
  for (const [d, x, y] of tf) {
    tfCount[d] = (tfCount[d] ?? 0) + 1;
    b.near('transformer', d, x, y, `Transformer ${DISTRICTS[d].name.split(' ')[0]}-${tfCount[d]}`);
  }
  b.near('healthPost', 'ebute', 42, 34, 'Makoko Health Post');
  b.near('healthPost', 'isale', 12, 6, 'Surulere Health Post');
  const adjacentArterial = (i: number, j: number) =>
    b.get(i, j + 1) === 'arterial' || b.get(i, j - 1) === 'arterial' || b.get(i + 1, j) === 'arterial' || b.get(i - 1, j) === 'arterial';
  b.near('busStop', 'isale', 8, 23, 'Ojuelegba Bus Stop', adjacentArterial);
  b.near('busStop', 'iwaju', 19, 23, 'Yaba Bus Stop', adjacentArterial);
  b.near('busStop', 'iwaju', 31, 10, 'Jibowu Bus Stop', adjacentArterial);
  b.near('busStop', 'ironworks', 6, 25, 'Apapa Wharf Bus Stop', adjacentArterial);
  b.near('busStop', 'estate', 36, 23, 'UNILAG Gate Bus Stop', adjacentArterial);
  b.near('police', 'iwaju', 19, 12, 'Sabo Police Division');
  b.near('bank', 'iwaju', 26, 8, 'Bank branch, Herbert Macaulay Way');
  b.near('bank', 'estate', 35, 20, 'Bank branch, Akoka Road');
  b.near('church', 'isale', 8, 2, 'St. Paul’s Anglican Church');
  b.near('church', 'iwaju', 21, 16, 'Redemption Parish');
  b.near('church', 'ebute', 36, 39, 'Celestial Church, Makoko');
  b.near('mosque', 'isale', 10, 16, 'Surulere Central Mosque');
  b.near('petrol', 'ironworks', 12, 25, 'Filling station, Wharf Road');
  b.near('petrol', 'estate', 44, 21, 'Filling station, University Road');
  b.near('waterTower', 'isale', 14, 9, 'Surulere Water Tower');
  b.near('waterTower', 'oja', 30, 30, 'Ebute Metta Water Tower');

  // 7. Fill the remaining land with the district lot mix.
  for (const id of DISTRICT_IDS) {
    const def = DISTRICTS[id];
    const [i0, j0, i1, j1] = def.rect;
    for (let y = j0; y < j1; y++) {
      for (let x = i0; x < i1; x++) {
        if (!b.free(x, y)) continue;
        if (rng.chance(def.vacantShare)) {
          b.add('vacant', x, y, 1, 1, id, 'Vacant plot');
          continue;
        }
        let placed = false;
        for (let attempt = 0; attempt < 4 && !placed; attempt++) {
          const kind = rng.weighted(def.lotMix);
          const [fw, fd] = BUILDINGS[kind].footprint;
          const opts: [number, number][] = fw === fd ? [[fw, fd]] : rng.chance(0.5) ? [[fw, fd], [fd, fw]] : [[fd, fw], [fw, fd]];
          for (const [w, d] of opts) {
            if (b.fits(x, y, w, d, id)) {
              b.add(kind, x, y, w, d, id);
              placed = true;
              break;
            }
          }
        }
        if (!placed) {
          const small = def.lotMix.filter(([k]) => BUILDINGS[k].footprint[0] === 1 && BUILDINGS[k].footprint[1] === 1);
          b.add(small.length ? rng.weighted(small) : 'vacant', x, y, 1, 1, id);
        }
      }
    }
  }

  // 8. Stilt houses on the shallow water edge of the waterside community.
  for (let j = 36; j < GRID; j++) {
    for (let i = 33; i < 46; i++) {
      if (b.get(i, j) !== 'water' || b.occ[j * GRID + i]) continue;
      const depth = j - coastRow(i);
      if (depth < 0 || depth > 2) continue;
      if (i === 40) continue; // canal mouth stays open
      if (rng.chance(depth === 0 ? 0.75 : depth === 1 ? 0.55 : 0.3)) {
        b.add('stilt', i, j, 1, 1, 'ebute', undefined, true);
      }
    }
  }

  const grid = b.cells.map((k) => CELL_CODES[k]).join('');
  return { grid, buildings: b.buildings };
}

export function buildOccupancy(buildings: Building[]): (string | null)[] {
  const occ: (string | null)[] = new Array(GRID * GRID).fill(null);
  for (const b of buildings) {
    for (let y = b.j; y < b.j + b.d; y++) for (let x = b.i; x < b.i + b.w; x++) occ[y * GRID + x] = b.id;
  }
  return occ;
}

export { isRoad };
