export type JamDifficulty = 'easy' | 'medium' | 'hard';
export type Orientation = 'H' | 'V';
export type JamVehicleStyle =
  | 'target'
  | 'taxi'
  | 'police'
  | 'bus'
  | 'truck'
  | 'sedan'
  | 'suv';

export interface JamVehicle {
  id: string;
  row: number;
  col: number;
  length: 2 | 3;
  orientation: Orientation;
  style: JamVehicleStyle;
  color: string;
}

export interface JamLevel {
  id: string;
  name: string;
  difficulty: JamDifficulty;
  optimalMoves: number;
  vehicles: JamVehicle[];
}

export interface SolverStep {
  vehicleId: string;
  fromPos: number;
  toPos: number;
}

interface RawCar {
  id: string;
  r: number;
  c: number;
  len: 2 | 3;
  dir: Orientation;
}

const LEN2_PALETTE: Array<{ style: JamVehicleStyle; color: string }> = [
  { style: 'taxi', color: '#eab308' },
  { style: 'sedan', color: '#0284c7' },
  { style: 'police', color: '#1e293b' },
  { style: 'suv', color: '#0f766e' },
  { style: 'sedan', color: '#7c3aed' },
  { style: 'suv', color: '#ea580c' },
  { style: 'sedan', color: '#475569' },
  { style: 'suv', color: '#15803d' },
];

const LEN3_PALETTE: Array<{ style: JamVehicleStyle; color: string }> = [
  { style: 'bus', color: '#0369a1' },
  { style: 'truck', color: '#d97706' },
  { style: 'bus', color: '#047857' },
  { style: 'truck', color: '#64748b' },
];

function hydrateCars(raw: RawCar[]): JamVehicle[] {
  let len2Idx = 0;
  let len3Idx = 0;
  return raw.map((c) => {
    if (c.id === 'T') {
      return {
        id: c.id,
        row: c.r,
        col: c.c,
        length: c.len,
        orientation: c.dir,
        style: 'target',
        color: '#dc2626',
      };
    }
    if (c.len === 3) {
      const spec = LEN3_PALETTE[len3Idx++ % LEN3_PALETTE.length];
      return {
        id: c.id,
        row: c.r,
        col: c.c,
        length: c.len,
        orientation: c.dir,
        style: spec.style,
        color: spec.color,
      };
    }
    const spec = LEN2_PALETTE[len2Idx++ % LEN2_PALETTE.length];
    return {
      id: c.id,
      row: c.r,
      col: c.c,
      length: c.len,
      orientation: c.dir,
      style: spec.style,
      color: spec.color,
    };
  });
}

export const CURATED_JAM_LEVELS: Record<JamDifficulty, JamLevel[]> = {
  easy: [
    {
      id: 'easy-1',
      name: 'Morning Curb',
      difficulty: 'easy',
      optimalMoves: 5,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 0, len: 2, dir: 'H' },
        { id: 'A', r: 1, c: 5, len: 2, dir: 'V' },
        { id: 'B', r: 0, c: 2, len: 2, dir: 'H' },
        { id: 'C', r: 1, c: 4, len: 2, dir: 'V' },
        { id: 'D', r: 3, c: 3, len: 2, dir: 'H' },
        { id: 'E', r: 5, c: 4, len: 2, dir: 'H' },
        { id: 'F', r: 3, c: 0, len: 2, dir: 'V' },
        { id: 'G', r: 4, c: 3, len: 2, dir: 'V' },
        { id: 'H', r: 3, c: 1, len: 2, dir: 'V' },
        { id: 'I', r: 5, c: 0, len: 2, dir: 'H' },
        { id: 'J', r: 1, c: 3, len: 2, dir: 'V' },
        { id: 'K', r: 0, c: 0, len: 2, dir: 'V' },
      ]),
    },
    {
      id: 'easy-2',
      name: 'Midtown Crosswalk',
      difficulty: 'easy',
      optimalMoves: 5,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 1, len: 2, dir: 'H' },
        { id: 'A', r: 3, c: 1, len: 3, dir: 'V' },
        { id: 'B', r: 3, c: 4, len: 2, dir: 'H' },
        { id: 'C', r: 1, c: 4, len: 2, dir: 'V' },
        { id: 'D', r: 0, c: 3, len: 3, dir: 'V' },
        { id: 'E', r: 2, c: 0, len: 2, dir: 'V' },
        { id: 'F', r: 4, c: 0, len: 2, dir: 'V' },
        { id: 'G', r: 0, c: 5, len: 2, dir: 'V' },
        { id: 'H', r: 4, c: 3, len: 2, dir: 'H' },
        { id: 'I', r: 5, c: 3, len: 2, dir: 'H' },
        { id: 'J', r: 3, c: 2, len: 2, dir: 'V' },
      ]),
    },
    {
      id: 'easy-3',
      name: 'Station Drop-Off',
      difficulty: 'easy',
      optimalMoves: 6,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 1, len: 2, dir: 'H' },
        { id: 'A', r: 4, c: 3, len: 2, dir: 'H' },
        { id: 'B', r: 0, c: 3, len: 2, dir: 'H' },
        { id: 'C', r: 0, c: 2, len: 2, dir: 'V' },
        { id: 'D', r: 4, c: 1, len: 2, dir: 'V' },
        { id: 'E', r: 1, c: 3, len: 2, dir: 'V' },
        { id: 'F', r: 2, c: 0, len: 2, dir: 'V' },
        { id: 'G', r: 0, c: 1, len: 2, dir: 'V' },
        { id: 'H', r: 1, c: 4, len: 2, dir: 'V' },
        { id: 'I', r: 3, c: 4, len: 2, dir: 'H' },
      ]),
    },
    {
      id: 'easy-4',
      name: 'Delivery Bay',
      difficulty: 'easy',
      optimalMoves: 7,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 1, len: 2, dir: 'H' },
        { id: 'A', r: 3, c: 3, len: 2, dir: 'V' },
        { id: 'B', r: 1, c: 5, len: 3, dir: 'V' },
        { id: 'C', r: 3, c: 1, len: 2, dir: 'V' },
        { id: 'D', r: 0, c: 3, len: 3, dir: 'H' },
        { id: 'E', r: 5, c: 3, len: 3, dir: 'H' },
        { id: 'F', r: 5, c: 1, len: 2, dir: 'H' },
        { id: 'G', r: 0, c: 0, len: 2, dir: 'V' },
        { id: 'H', r: 3, c: 2, len: 2, dir: 'V' },
        { id: 'I', r: 1, c: 3, len: 2, dir: 'V' },
      ]),
    },
  ],
  medium: [
    {
      id: 'med-1',
      name: 'Market Avenue',
      difficulty: 'medium',
      optimalMoves: 10,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 1, len: 2, dir: 'H' },
        { id: 'A', r: 0, c: 5, len: 3, dir: 'V' },
        { id: 'B', r: 4, c: 2, len: 2, dir: 'V' },
        { id: 'C', r: 4, c: 3, len: 3, dir: 'H' },
        { id: 'D', r: 0, c: 2, len: 2, dir: 'H' },
        { id: 'E', r: 1, c: 2, len: 3, dir: 'H' },
        { id: 'F', r: 3, c: 0, len: 2, dir: 'H' },
        { id: 'G', r: 1, c: 0, len: 2, dir: 'H' },
        { id: 'H', r: 2, c: 3, len: 2, dir: 'V' },
        { id: 'I', r: 5, c: 4, len: 2, dir: 'H' },
        { id: 'J', r: 5, c: 0, len: 2, dir: 'H' },
      ]),
    },
    {
      id: 'med-2',
      name: 'Depot Bottleneck',
      difficulty: 'medium',
      optimalMoves: 10,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 0, len: 2, dir: 'H' },
        { id: 'A', r: 2, c: 3, len: 2, dir: 'V' },
        { id: 'B', r: 1, c: 3, len: 2, dir: 'H' },
        { id: 'C', r: 0, c: 0, len: 2, dir: 'H' },
        { id: 'D', r: 4, c: 3, len: 2, dir: 'V' },
        { id: 'E', r: 4, c: 4, len: 2, dir: 'H' },
        { id: 'F', r: 0, c: 2, len: 2, dir: 'V' },
        { id: 'G', r: 3, c: 1, len: 2, dir: 'H' },
        { id: 'H', r: 0, c: 5, len: 3, dir: 'V' },
      ]),
    },
    {
      id: 'med-3',
      name: 'Central Tunnel',
      difficulty: 'medium',
      optimalMoves: 12,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 1, len: 2, dir: 'H' },
        { id: 'A', r: 3, c: 3, len: 3, dir: 'V' },
        { id: 'B', r: 4, c: 2, len: 2, dir: 'V' },
        { id: 'C', r: 0, c: 2, len: 2, dir: 'H' },
        { id: 'D', r: 3, c: 0, len: 2, dir: 'V' },
        { id: 'E', r: 5, c: 4, len: 2, dir: 'H' },
        { id: 'F', r: 1, c: 3, len: 2, dir: 'V' },
        { id: 'G', r: 1, c: 0, len: 2, dir: 'V' },
        { id: 'H', r: 0, c: 1, len: 2, dir: 'V' },
        { id: 'I', r: 2, c: 4, len: 2, dir: 'V' },
        { id: 'J', r: 0, c: 5, len: 3, dir: 'V' },
        { id: 'K', r: 3, c: 1, len: 2, dir: 'H' },
      ]),
    },
    {
      id: 'med-4',
      name: 'Harbor Bridge',
      difficulty: 'medium',
      optimalMoves: 13,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 0, len: 2, dir: 'H' },
        { id: 'A', r: 5, c: 2, len: 2, dir: 'H' },
        { id: 'B', r: 0, c: 3, len: 3, dir: 'H' },
        { id: 'C', r: 3, c: 0, len: 2, dir: 'H' },
        { id: 'D', r: 4, c: 2, len: 2, dir: 'H' },
        { id: 'E', r: 0, c: 1, len: 2, dir: 'V' },
        { id: 'F', r: 1, c: 3, len: 2, dir: 'V' },
        { id: 'G', r: 1, c: 5, len: 2, dir: 'V' },
        { id: 'H', r: 4, c: 1, len: 2, dir: 'V' },
        { id: 'I', r: 0, c: 2, len: 3, dir: 'V' },
        { id: 'J', r: 3, c: 4, len: 2, dir: 'V' },
        { id: 'K', r: 5, c: 4, len: 2, dir: 'H' },
      ]),
    },
  ],
  hard: [
    {
      id: 'hard-1',
      name: 'Downtown Snarl',
      difficulty: 'hard',
      optimalMoves: 16,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 0, len: 2, dir: 'H' },
        { id: 'A', r: 5, c: 0, len: 2, dir: 'H' },
        { id: 'B', r: 5, c: 2, len: 3, dir: 'H' },
        { id: 'C', r: 3, c: 4, len: 2, dir: 'V' },
        { id: 'D', r: 1, c: 2, len: 2, dir: 'H' },
        { id: 'E', r: 1, c: 4, len: 2, dir: 'V' },
        { id: 'F', r: 4, c: 0, len: 3, dir: 'H' },
        { id: 'G', r: 2, c: 2, len: 2, dir: 'V' },
        { id: 'H', r: 3, c: 5, len: 2, dir: 'V' },
        { id: 'I', r: 0, c: 0, len: 2, dir: 'V' },
        { id: 'J', r: 3, c: 3, len: 2, dir: 'V' },
        { id: 'K', r: 0, c: 2, len: 2, dir: 'H' },
      ]),
    },
    {
      id: 'hard-2',
      name: 'Rush Hour Gridlock',
      difficulty: 'hard',
      optimalMoves: 17,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 0, len: 2, dir: 'H' },
        { id: 'A', r: 5, c: 1, len: 3, dir: 'H' },
        { id: 'B', r: 0, c: 1, len: 2, dir: 'V' },
        { id: 'C', r: 4, c: 1, len: 3, dir: 'H' },
        { id: 'D', r: 1, c: 4, len: 2, dir: 'H' },
        { id: 'E', r: 2, c: 4, len: 2, dir: 'V' },
        { id: 'F', r: 4, c: 4, len: 2, dir: 'V' },
        { id: 'G', r: 0, c: 2, len: 2, dir: 'V' },
        { id: 'H', r: 0, c: 0, len: 2, dir: 'V' },
      ]),
    },
    {
      id: 'hard-3',
      name: 'Fifth Street Lock',
      difficulty: 'hard',
      optimalMoves: 17,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 0, len: 2, dir: 'H' },
        { id: 'A', r: 3, c: 2, len: 2, dir: 'V' },
        { id: 'B', r: 1, c: 4, len: 3, dir: 'V' },
        { id: 'C', r: 1, c: 5, len: 2, dir: 'V' },
        { id: 'D', r: 0, c: 2, len: 2, dir: 'H' },
        { id: 'E', r: 1, c: 1, len: 3, dir: 'H' },
        { id: 'F', r: 0, c: 0, len: 2, dir: 'H' },
        { id: 'G', r: 2, c: 3, len: 2, dir: 'V' },
        { id: 'H', r: 5, c: 2, len: 2, dir: 'H' },
        { id: 'I', r: 3, c: 0, len: 2, dir: 'H' },
        { id: 'J', r: 4, c: 3, len: 2, dir: 'H' },
        { id: 'K', r: 3, c: 5, len: 3, dir: 'V' },
        { id: 'L', r: 4, c: 0, len: 2, dir: 'V' },
      ]),
    },
    {
      id: 'hard-4',
      name: 'Grand Terminal Jam',
      difficulty: 'hard',
      optimalMoves: 19,
      vehicles: hydrateCars([
        { id: 'T', r: 2, c: 0, len: 2, dir: 'H' },
        { id: 'A', r: 4, c: 0, len: 2, dir: 'V' },
        { id: 'B', r: 0, c: 0, len: 2, dir: 'V' },
        { id: 'C', r: 4, c: 4, len: 2, dir: 'H' },
        { id: 'D', r: 4, c: 1, len: 3, dir: 'H' },
        { id: 'E', r: 1, c: 1, len: 2, dir: 'H' },
        { id: 'F', r: 5, c: 3, len: 2, dir: 'H' },
        { id: 'G', r: 0, c: 5, len: 3, dir: 'V' },
        { id: 'H', r: 0, c: 1, len: 2, dir: 'H' },
        { id: 'I', r: 5, c: 1, len: 2, dir: 'H' },
        { id: 'J', r: 3, c: 3, len: 2, dir: 'H' },
        { id: 'K', r: 2, c: 2, len: 2, dir: 'V' },
        { id: 'L', r: 1, c: 3, len: 2, dir: 'V' },
      ]),
    },
  ],
};

export function getSlideBounds(
  vehicles: JamVehicle[],
  vehicleId: string
): { minPos: number; maxPos: number } {
  const target = vehicles.find((v) => v.id === vehicleId);
  if (!target) return { minPos: 0, maxPos: 0 };

  const grid = Array.from({ length: 6 }, () => Array<string | null>(6).fill(null));
  for (const v of vehicles) {
    if (v.id === vehicleId) continue;
    for (let i = 0; i < v.length; i++) {
      const r = v.orientation === 'H' ? v.row : v.row + i;
      const c = v.orientation === 'H' ? v.col + i : v.col;
      if (r >= 0 && r < 6 && c >= 0 && c < 6) {
        grid[r][c] = v.id;
      }
    }
  }

  const startPos: number = target.orientation === 'H' ? target.col : target.row;
  let minPos: number = startPos;
  while (minPos > 0) {
    const checkPos: number = minPos - 1;
    const r: number = target.orientation === 'H' ? target.row : checkPos;
    const c: number = target.orientation === 'H' ? checkPos : target.col;
    if (grid[r][c] !== null) break;
    minPos--;
  }

  let maxPos: number = startPos;
  while (maxPos + target.length < 6) {
    const checkPos: number = maxPos + target.length;
    const r: number = target.orientation === 'H' ? target.row : checkPos;
    const c: number = target.orientation === 'H' ? checkPos : target.col;
    if (grid[r][c] !== null) break;
    maxPos++;
  }

  return { minPos, maxPos };
}

export function solveTrafficJamBFS(
  vehicles: JamVehicle[],
  maxStates = 12000
): SolverStep[] | null {
  const targetIdx = vehicles.findIndex((v) => v.id === 'T');
  if (targetIdx === -1) return null;

  const initPos = vehicles.map((v) => (v.orientation === 'H' ? v.col : v.row));
  if (initPos[targetIdx] === 4) return [];

  const keyOf = (pos: number[]) => pos.join(',');
  const queue: number[][] = [initPos];
  const parent = new Map<
    string,
    { prevKey: string | null; step: SolverStep | null }
  >();
  const initKey = keyOf(initPos);
  parent.set(initKey, { prevKey: null, step: null });

  let head = 0;
  let solvedKey: string | null = null;

  while (head < queue.length && parent.size < maxStates) {
    const pos = queue[head++];
    const currKey = keyOf(pos);
    if (pos[targetIdx] === 4) {
      solvedKey = currKey;
      break;
    }

    const board = Array.from({ length: 6 }, () => Array<number>(6).fill(-1));
    for (let idx = 0; idx < vehicles.length; idx++) {
      const v = vehicles[idx];
      const p = pos[idx];
      for (let i = 0; i < v.length; i++) {
        const r = v.orientation === 'H' ? v.row : p + i;
        const c = v.orientation === 'H' ? p + i : v.col;
        board[r][c] = idx;
      }
    }

    for (let idx = 0; idx < vehicles.length; idx++) {
      const v = vehicles[idx];
      const p = pos[idx];

      for (let np = p - 1; np >= 0; np--) {
        const r = v.orientation === 'H' ? v.row : np;
        const c = v.orientation === 'H' ? np : v.col;
        if (board[r][c] !== -1) break;
        const npos = pos.slice();
        npos[idx] = np;
        const nk = keyOf(npos);
        if (!parent.has(nk)) {
          parent.set(nk, {
            prevKey: currKey,
            step: { vehicleId: v.id, fromPos: p, toPos: np },
          });
          queue.push(npos);
        }
      }

      for (let np = p + 1; np + v.length <= 6; np++) {
        const r = v.orientation === 'H' ? v.row : np + v.length - 1;
        const c = v.orientation === 'H' ? np + v.length - 1 : v.col;
        if (board[r][c] !== -1) break;
        const npos = pos.slice();
        npos[idx] = np;
        const nk = keyOf(npos);
        if (!parent.has(nk)) {
          parent.set(nk, {
            prevKey: currKey,
            step: { vehicleId: v.id, fromPos: p, toPos: np },
          });
          queue.push(npos);
        }
      }
    }
  }

  if (!solvedKey) return null;

  const steps: SolverStep[] = [];
  let traceKey: string | null = solvedKey;
  while (traceKey) {
    const node = parent.get(traceKey);
    if (!node || !node.step) break;
    steps.push(node.step);
    traceKey = node.prevKey;
  }
  return steps.reverse();
}

export function generateRandomJamLevel(difficulty: JamDifficulty): JamLevel {
  const minMoves =
    difficulty === 'easy' ? 4 : difficulty === 'medium' ? 9 : 15;
  const maxMoves =
    difficulty === 'easy' ? 7 : difficulty === 'medium' ? 14 : 26;
  const carCount =
    difficulty === 'easy' ? 9 : difficulty === 'medium' ? 11 : 12;

  for (let attempt = 0; attempt < 260; attempt++) {
    const occupied = Array.from({ length: 6 }, () => Array(6).fill(false));
    const raw: RawCar[] = [];
    const targetCol = Math.floor(Math.random() * 2);
    raw.push({ id: 'T', r: 2, c: targetCol, len: 2, dir: 'H' });
    occupied[2][targetCol] = true;
    occupied[2][targetCol + 1] = true;

    let tries = 0;
    while (raw.length < carCount && tries < 100) {
      tries++;
      const dir: Orientation = Math.random() < 0.5 ? 'H' : 'V';
      const len: 2 | 3 = Math.random() < 0.26 ? 3 : 2;
      const r = Math.floor(Math.random() * (dir === 'H' ? 6 : 7 - len));
      const c = Math.floor(Math.random() * (dir === 'V' ? 6 : 7 - len));
      if (dir === 'H' && r === 2) continue;

      let fits = true;
      for (let i = 0; i < len; i++) {
        const rr = dir === 'H' ? r : r + i;
        const cc = dir === 'H' ? c + i : c;
        if (occupied[rr][cc]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;

      for (let i = 0; i < len; i++) {
        const rr = dir === 'H' ? r : r + i;
        const cc = dir === 'H' ? c + i : c;
        occupied[rr][cc] = true;
      }
      raw.push({
        id: String.fromCharCode(64 + raw.length),
        r,
        c,
        len,
        dir,
      });
    }

    const hydrated = hydrateCars(raw);
    const solution = solveTrafficJamBFS(hydrated, 4500);
    if (
      solution &&
      solution.length >= minMoves &&
      solution.length <= maxMoves
    ) {
      return {
        id: `custom-${Date.now()}`,
        name: 'Custom Traffic Deal',
        difficulty,
        optimalMoves: solution.length,
        vehicles: hydrated,
      };
    }
  }

  // Fallback to a curated level if random search hits cap
  const bank = CURATED_JAM_LEVELS[difficulty];
  return bank[Math.floor(Math.random() * bank.length)];
}
