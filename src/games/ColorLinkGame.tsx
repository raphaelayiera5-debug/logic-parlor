import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { CheckCircle2, Lightbulb, RotateCcw, Shuffle } from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

type Difficulty = 'easy' | 'medium' | 'hard';

interface Coord {
  r: number;
  c: number;
}

interface ColorSpec {
  id: string;
  letter: string;
  name: string;
  stroke: string;
  fillLight: string;
  nodeBg: string;
  nodeText: string;
}

const COLOR_PALETTE: ColorSpec[] = [
  {
    id: 'emerald',
    letter: 'A',
    name: 'Emerald',
    stroke: '#047857',
    fillLight: 'rgba(16, 185, 129, 0.14)',
    nodeBg: '#065F46',
    nodeText: '#FFFFFF',
  },
  {
    id: 'amber',
    letter: 'B',
    name: 'Amber',
    stroke: '#D97706',
    fillLight: 'rgba(245, 158, 11, 0.16)',
    nodeBg: '#B45309',
    nodeText: '#FFFFFF',
  },
  {
    id: 'sky',
    letter: 'C',
    name: 'Cobalt',
    stroke: '#0284C7',
    fillLight: 'rgba(14, 165, 233, 0.14)',
    nodeBg: '#0369A1',
    nodeText: '#FFFFFF',
  },
  {
    id: 'rose',
    letter: 'D',
    name: 'Crimson',
    stroke: '#E11D48',
    fillLight: 'rgba(244, 63, 94, 0.14)',
    nodeBg: '#BE123C',
    nodeText: '#FFFFFF',
  },
  {
    id: 'violet',
    letter: 'E',
    name: 'Plum',
    stroke: '#7C3AED',
    fillLight: 'rgba(139, 92, 246, 0.14)',
    nodeBg: '#6D28D9',
    nodeText: '#FFFFFF',
  },
  {
    id: 'teal',
    letter: 'F',
    name: 'Teal',
    stroke: '#0D9488',
    fillLight: 'rgba(20, 184, 166, 0.15)',
    nodeBg: '#0F766E',
    nodeText: '#FFFFFF',
  },
  {
    id: 'slate',
    letter: 'G',
    name: 'Graphite',
    stroke: '#334155',
    fillLight: 'rgba(51, 65, 85, 0.14)',
    nodeBg: '#1E293B',
    nodeText: '#FFFFFF',
  },
];

// Each puzzle defines complete, mutually-disjoint orthogonal paths covering 100% of NxN cells.
type RawPath = Array<[number, number]>;

const PUZZLE_BANK: Record<Difficulty, { size: number; templates: RawPath[][] }> = {
  easy: {
    size: 5,
    templates: [
      [
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [3, 0],
          [4, 0],
          [4, 1],
          [4, 2],
        ],
        [
          [0, 1],
          [0, 2],
          [0, 3],
          [0, 4],
          [1, 4],
        ],
        [
          [1, 1],
          [2, 1],
          [3, 1],
          [3, 2],
        ],
        [
          [1, 2],
          [1, 3],
          [2, 3],
          [2, 2],
        ],
        [
          [2, 4],
          [3, 4],
          [3, 3],
          [4, 3],
          [4, 4],
        ],
      ],
      [
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [3, 0],
          [4, 0],
        ],
        [
          [0, 2],
          [0, 1],
          [1, 1],
          [2, 1],
        ],
        [
          [0, 3],
          [0, 4],
          [1, 4],
          [2, 4],
        ],
        [
          [1, 2],
          [1, 3],
          [2, 3],
          [3, 3],
          [3, 4],
          [4, 4],
          [4, 3],
        ],
        [
          [2, 2],
          [3, 2],
          [3, 1],
          [4, 1],
          [4, 2],
        ],
      ],
      [
        [
          [0, 0],
          [0, 1],
          [1, 1],
          [1, 2],
          [2, 2],
        ],
        [
          [0, 2],
          [0, 3],
          [0, 4],
          [1, 4],
          [2, 4],
        ],
        [
          [1, 0],
          [2, 0],
          [3, 0],
          [4, 0],
          [4, 1],
          [3, 1],
          [2, 1],
        ],
        [
          [1, 3],
          [2, 3],
          [3, 3],
          [3, 2],
          [4, 2],
        ],
        [
          [3, 4],
          [4, 4],
          [4, 3],
        ],
      ],
    ],
  },
  medium: {
    size: 6,
    templates: [
      [
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [3, 0],
          [4, 0],
          [5, 0],
          [5, 1],
        ],
        [
          [0, 1],
          [1, 1],
          [2, 1],
          [3, 1],
          [4, 1],
          [4, 2],
        ],
        [
          [0, 2],
          [0, 3],
          [0, 4],
          [0, 5],
          [1, 5],
          [2, 5],
        ],
        [
          [1, 2],
          [1, 3],
          [1, 4],
          [2, 4],
          [2, 3],
          [2, 2],
        ],
        [
          [3, 2],
          [3, 3],
          [3, 4],
          [3, 5],
          [4, 5],
          [5, 5],
        ],
        [
          [4, 3],
          [4, 4],
          [5, 4],
          [5, 3],
          [5, 2],
        ],
      ],
      [
        [
          [0, 2],
          [0, 1],
          [0, 0],
          [1, 0],
          [2, 0],
          [3, 0],
          [3, 1],
        ],
        [
          [0, 3],
          [0, 4],
          [0, 5],
          [1, 5],
          [2, 5],
          [3, 5],
          [3, 4],
        ],
        [
          [1, 1],
          [2, 1],
          [2, 2],
          [1, 2],
          [1, 3],
        ],
        [
          [1, 4],
          [2, 4],
          [2, 3],
          [3, 3],
          [3, 2],
          [4, 2],
        ],
        [
          [4, 1],
          [4, 0],
          [5, 0],
          [5, 1],
          [5, 2],
          [5, 3],
        ],
        [
          [4, 3],
          [4, 4],
          [4, 5],
          [5, 5],
          [5, 4],
        ],
      ],
      [
        [
          [1, 0],
          [0, 0],
          [0, 1],
          [0, 2],
          [1, 2],
          [1, 1],
          [2, 1],
        ],
        [
          [0, 3],
          [1, 3],
          [2, 3],
          [2, 2],
          [3, 2],
          [3, 1],
        ],
        [
          [0, 4],
          [0, 5],
          [1, 5],
          [1, 4],
          [2, 4],
          [2, 5],
        ],
        [
          [2, 0],
          [3, 0],
          [4, 0],
          [5, 0],
          [5, 1],
          [4, 1],
        ],
        [
          [3, 3],
          [4, 3],
          [4, 2],
          [5, 2],
          [5, 3],
        ],
        [
          [3, 4],
          [3, 5],
          [4, 5],
          [5, 5],
          [5, 4],
          [4, 4],
        ],
      ],
    ],
  },
  hard: {
    size: 7,
    templates: [
      [
        [
          [2, 0],
          [1, 0],
          [0, 0],
          [0, 1],
          [0, 2],
          [1, 2],
          [1, 1],
          [2, 1],
        ],
        [
          [0, 3],
          [0, 4],
          [0, 5],
          [1, 5],
          [1, 4],
          [1, 3],
          [2, 3],
        ],
        [
          [0, 6],
          [1, 6],
          [2, 6],
          [3, 6],
          [4, 6],
          [4, 5],
          [3, 5],
        ],
        [
          [3, 0],
          [4, 0],
          [5, 0],
          [6, 0],
          [6, 1],
          [5, 1],
          [4, 1],
          [3, 1],
        ],
        [
          [2, 2],
          [3, 2],
          [4, 2],
          [5, 2],
          [6, 2],
          [6, 3],
        ],
        [
          [2, 5],
          [2, 4],
          [3, 4],
          [3, 3],
          [4, 3],
          [4, 4],
        ],
        [
          [5, 3],
          [5, 4],
          [5, 5],
          [5, 6],
          [6, 6],
          [6, 5],
          [6, 4],
        ],
      ],
      [
        [
          [0, 0],
          [0, 1],
          [0, 2],
          [0, 3],
          [1, 3],
          [1, 2],
          [2, 2],
        ],
        [
          [1, 0],
          [1, 1],
          [2, 1],
          [2, 0],
          [3, 0],
          [4, 0],
          [4, 1],
          [3, 1],
        ],
        [
          [0, 4],
          [0, 5],
          [0, 6],
          [1, 6],
          [1, 5],
          [1, 4],
          [2, 4],
        ],
        [
          [2, 3],
          [3, 3],
          [3, 2],
          [4, 2],
          [5, 2],
          [5, 1],
          [5, 0],
        ],
        [
          [2, 6],
          [2, 5],
          [3, 5],
          [3, 4],
          [4, 4],
          [4, 3],
        ],
        [
          [3, 6],
          [4, 6],
          [4, 5],
          [5, 5],
          [5, 6],
          [6, 6],
          [6, 5],
        ],
        [
          [5, 3],
          [5, 4],
          [6, 4],
          [6, 3],
          [6, 2],
          [6, 1],
          [6, 0],
        ],
      ],
      [
        [
          [0, 1],
          [0, 0],
          [1, 0],
          [2, 0],
          [3, 0],
          [3, 1],
          [2, 1],
        ],
        [
          [1, 1],
          [1, 2],
          [0, 2],
          [0, 3],
          [0, 4],
          [0, 5],
          [1, 5],
        ],
        [
          [0, 6],
          [1, 6],
          [2, 6],
          [2, 5],
          [2, 4],
          [1, 4],
          [1, 3],
        ],
        [
          [2, 2],
          [2, 3],
          [3, 3],
          [3, 2],
          [4, 2],
          [4, 1],
          [4, 0],
        ],
        [
          [5, 0],
          [6, 0],
          [6, 1],
          [5, 1],
          [5, 2],
          [6, 2],
          [6, 3],
        ],
        [
          [3, 4],
          [3, 5],
          [3, 6],
          [4, 6],
          [4, 5],
          [4, 4],
          [4, 3],
        ],
        [
          [5, 3],
          [5, 4],
          [5, 5],
          [5, 6],
          [6, 6],
          [6, 5],
          [6, 4],
        ],
      ],
    ],
  },
};

function transformCoord(
  r: number,
  c: number,
  size: number,
  rot: number,
  mirror: boolean
): Coord {
  let nr = r;
  let nc = mirror ? size - 1 - c : c;
  for (let i = 0; i < rot; i++) {
    const prevR = nr;
    nr = nc;
    nc = size - 1 - prevR;
  }
  return { r: nr, c: nc };
}

interface GeneratedPuzzle {
  size: number;
  pairs: Array<{
    color: ColorSpec;
    start: Coord;
    end: Coord;
    solution: Coord[];
  }>;
}

function buildPuzzle(difficulty: Difficulty, seedIndex?: number): GeneratedPuzzle {
  const bank = PUZZLE_BANK[difficulty];
  const tplIdx =
    seedIndex !== undefined
      ? seedIndex % bank.templates.length
      : Math.floor(Math.random() * bank.templates.length);
  const template = bank.templates[tplIdx];
  const rot = Math.floor(Math.random() * 4);
  const mirror = Math.random() > 0.5;

  const pairs = template.map((rawPath, idx) => {
    const transformed = rawPath.map(([r, c]) =>
      transformCoord(r, c, bank.size, rot, mirror)
    );
    return {
      color: COLOR_PALETTE[idx],
      start: transformed[0],
      end: transformed[transformed.length - 1],
      solution: transformed,
    };
  });

  return { size: bank.size, pairs };
}

function sameCoord(a: Coord, b: Coord): boolean {
  return a.r === b.r && a.c === b.c;
}

function isAdjacent(a: Coord, b: Coord): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

interface ColorLinkGameProps {
  soundEnabled: boolean;
  onSolved: (difficulty: string, moves: number) => void;
  bestMoves: Record<string, number>;
}

export function ColorLinkGame({
  soundEnabled,
  onSolved,
  bestMoves,
}: ColorLinkGameProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [puzzle, setPuzzle] = useState<GeneratedPuzzle>(() =>
    buildPuzzle('easy', 0)
  );
  const [paths, setPaths] = useState<Record<string, Coord[]>>({});
  const [activeColorId, setActiveColorId] = useState<string | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [showHelp, setShowHelp] = useState(false);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const victoryRecordedRef = useRef(false);
  const strokeMovedRef = useRef(false);

  const startFreshPuzzle = useCallback((nextDiff: Difficulty) => {
    setPuzzle(buildPuzzle(nextDiff));
    setPaths({});
    setActiveColorId(null);
    setMoves(0);
    setElapsedSeconds(0);
    setPlayState('PLAYING');
    victoryRecordedRef.current = false;
    strokeMovedRef.current = false;
  }, []);

  // Quick lookup for endpoint cells & color metadata
  const endpointLookup = useMemo(() => {
    const map = new Map<string, ColorSpec>();
    for (const pair of puzzle.pairs) {
      map.set(`${pair.start.r},${pair.start.c}`, pair.color);
      map.set(`${pair.end.r},${pair.end.c}`, pair.color);
    }
    return map;
  }, [puzzle]);

  const colorById = useMemo(() => {
    const map = new Map<string, ColorSpec>();
    for (const pair of puzzle.pairs) {
      map.set(pair.color.id, pair.color);
    }
    return map;
  }, [puzzle]);

  // Which color currently occupies each cell
  const cellOccupancy = useMemo(() => {
    const map = new Map<string, string>();
    for (const [colorId, coords] of Object.entries(paths)) {
      for (const pt of coords) {
        map.set(`${pt.r},${pt.c}`, colorId);
      }
    }
    return map;
  }, [paths]);

  // Linked pair status + total coverage
  const { linkedCount, filledCells, allSolved } = useMemo(() => {
    let linked = 0;
    const uniqueCells = new Set<string>();

    for (const pair of puzzle.pairs) {
      const path = paths[pair.color.id] || [];
      for (const pt of path) {
        uniqueCells.add(`${pt.r},${pt.c}`);
      }
      if (path.length >= 2) {
        const first = path[0];
        const last = path[path.length - 1];
        const connectsBoth =
          (sameCoord(first, pair.start) && sameCoord(last, pair.end)) ||
          (sameCoord(first, pair.end) && sameCoord(last, pair.start));
        if (connectsBoth) {
          linked += 1;
        }
      }
    }

    const totalCells = puzzle.size * puzzle.size;
    return {
      linkedCount: linked,
      filledCells: uniqueCells.size,
      allSolved: linked === puzzle.pairs.length && uniqueCells.size === totalCells,
    };
  }, [paths, puzzle]);

  useEffect(() => {
    if (playState !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playState]);

  useEffect(() => {
    if (allSolved && !victoryRecordedRef.current) {
      victoryRecordedRef.current = true;
      setPlayState('VICTORY');
      setActiveColorId(null);
      soundFx.victory(soundEnabled);
      onSolved(difficulty, Math.max(1, moves));
    }
  }, [allSolved, difficulty, moves, onSolved, soundEnabled]);

  const getCellFromClient = useCallback(
    (clientX: number, clientY: number): Coord | null => {
      const gridEl = gridRef.current;
      if (!gridEl) return null;
      const rect = gridEl.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const c = Math.floor(((clientX - rect.left) / rect.width) * puzzle.size);
      const r = Math.floor(((clientY - rect.top) / rect.height) * puzzle.size);
      if (r < 0 || r >= puzzle.size || c < 0 || c >= puzzle.size) return null;
      return { r, c };
    },
    [puzzle.size]
  );

  const extendActivePathTo = useCallback(
    (target: Coord, colorId: string) => {
      setPaths((prev) => {
        const current = prev[colorId] || [];
        if (current.length === 0) return prev;
        const head = current[current.length - 1];
        if (sameCoord(head, target)) return prev;

        const pair = puzzle.pairs.find((p) => p.color.id === colorId);
        if (!pair) return prev;

        // If target is already earlier in this path, truncate back to target (smooth backtrack)
        const existingIdx = current.findIndex((pt) => sameCoord(pt, target));
        if (existingIdx !== -1) {
          if (existingIdx === current.length - 1) return prev;
          strokeMovedRef.current = true;
          soundFx.click(soundEnabled);
          return {
            ...prev,
            [colorId]: current.slice(0, existingIdx + 1),
          };
        }

        // Prevent drawing past an already completed pair unless backtracking above
        const first = current[0];
        const headIsDest =
          (sameCoord(first, pair.start) && sameCoord(head, pair.end)) ||
          (sameCoord(first, pair.end) && sameCoord(head, pair.start));
        if (headIsDest) return prev;

        // Must be orthogonal step
        if (!isAdjacent(head, target)) return prev;

        // Disallow stepping on another color's endpoint node
        const epColor = endpointLookup.get(`${target.r},${target.c}`);
        if (epColor && epColor.id !== colorId) {
          return prev;
        }

        // Cut any other color's pipe that currently occupies the target cell
        const nextPaths: Record<string, Coord[]> = { ...prev };
        for (const [otherId, otherPath] of Object.entries(prev)) {
          if (otherId === colorId) continue;
          const hitIdx = otherPath.findIndex((pt) => sameCoord(pt, target));
          if (hitIdx !== -1) {
            nextPaths[otherId] = otherPath.slice(0, hitIdx);
          }
        }

        nextPaths[colorId] = [...current, target];
        strokeMovedRef.current = true;

        // Audio cue on completing link vs extending segment
        const completedNow =
          (sameCoord(first, pair.start) && sameCoord(target, pair.end)) ||
          (sameCoord(first, pair.end) && sameCoord(target, pair.start));
        if (completedNow) {
          soundFx.match(soundEnabled);
        } else {
          soundFx.snap(soundEnabled);
        }

        return nextPaths;
      });
    },
    [endpointLookup, puzzle.pairs, soundEnabled]
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (playState !== 'PLAYING') return;
    const cell = getCellFromClient(e.clientX, e.clientY);
    if (!cell) return;

    const epColor = endpointLookup.get(`${cell.r},${cell.c}`);
    if (epColor) {
      e.currentTarget.setPointerCapture(e.pointerId);
      soundFx.click(soundEnabled);
      strokeMovedRef.current = false;
      setActiveColorId(epColor.id);
      setPaths((prev) => ({
        ...prev,
        [epColor.id]: [cell],
      }));
      return;
    }

    const occupiedColor = cellOccupancy.get(`${cell.r},${cell.c}`);
    if (occupiedColor) {
      const existingPath = paths[occupiedColor] || [];
      const idx = existingPath.findIndex((pt) => sameCoord(pt, cell));
      if (idx !== -1) {
        e.currentTarget.setPointerCapture(e.pointerId);
        soundFx.click(soundEnabled);
        strokeMovedRef.current = false;
        setActiveColorId(occupiedColor);
        setPaths((prev) => ({
          ...prev,
          [occupiedColor]: existingPath.slice(0, idx + 1),
        }));
      }
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!activeColorId || playState !== 'PLAYING') return;
    const cell = getCellFromClient(e.clientX, e.clientY);
    if (!cell) return;
    extendActivePathTo(cell, activeColorId);
  };

  const handlePointerUp = () => {
    if (!activeColorId) return;
    if (strokeMovedRef.current) {
      setMoves((m) => m + 1);
    }
    setActiveColorId(null);
    strokeMovedRef.current = false;
  };

  const handleClearPaths = () => {
    soundFx.flip(soundEnabled);
    setPaths({});
    setActiveColorId(null);
    setMoves(0);
    if (playState === 'VICTORY') {
      setPlayState('PLAYING');
      victoryRecordedRef.current = false;
    }
  };

  const handleHint = () => {
    if (playState !== 'PLAYING') return;
    // Find first unlinked color pair and lay down its verified full path cleanly
    const incompletePair = puzzle.pairs.find((pair) => {
      const p = paths[pair.color.id] || [];
      if (p.length !== pair.solution.length) return true;
      const first = p[0];
      const last = p[p.length - 1];
      return !(
        (sameCoord(first, pair.start) && sameCoord(last, pair.end)) ||
        (sameCoord(first, pair.end) && sameCoord(last, pair.start))
      );
    });
    if (!incompletePair) return;

    soundFx.match(soundEnabled);
    setMoves((m) => m + 1);
    setPaths((prev) => {
      const next: Record<string, Coord[]> = { ...prev };
      // Trim any paths conflicting with this hinted solution
      for (const pt of incompletePair.solution) {
        for (const [otherId, otherPath] of Object.entries(next)) {
          if (otherId === incompletePair.color.id) continue;
          const cutIdx = otherPath.findIndex((o) => sameCoord(o, pt));
          if (cutIdx !== -1) {
            next[otherId] = otherPath.slice(0, cutIdx);
          }
        }
      }
      next[incompletePair.color.id] = [...incompletePair.solution];
      return next;
    });
  };

  const totalCells = puzzle.size * puzzle.size;
  const coveragePct = Math.round((filledCells / totalCells) * 100);
  const currentBest = bestMoves[difficulty];

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Color Link
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Connect every matching color pair without crossing lines and fill
            all {totalCells} squares.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {currentBest !== undefined && (
            <div className="text-xs text-slate-600 tabular-nums">
              Best{' '}
              <strong className="font-mono text-emerald-800">
                {currentBest} moves
              </strong>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Grid</span>
            <div
              role="group"
              aria-label="Color Link difficulty"
              className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
            >
              {(
                [
                  { id: 'easy', label: '5×5 Easy' },
                  { id: 'medium', label: '6×6 Med' },
                  { id: 'hard', label: '7×7 Hard' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundFx.click(soundEnabled);
                    setDifficulty(item.id);
                    startFreshPuzzle(item.id);
                  }}
                  aria-pressed={difficulty === item.id}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    difficulty === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Board & Telemetry Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-6 items-start">
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col items-center">
          {/* Interactive Square Grid + SVG Pipe Overlay */}
          <div
            ref={gridRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="application"
            aria-label={`Color Link ${puzzle.size} by ${puzzle.size} puzzle grid`}
            className="relative w-full max-w-[440px] aspect-square bg-[#F6F4EF] border-2 border-slate-300 rounded-xl overflow-hidden touch-none select-none cursor-crosshair"
          >
            {/* Base CSS Grid Cells */}
            <div
              className="grid w-full h-full"
              style={{
                gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalCells }, (_, idx) => {
                const r = Math.floor(idx / puzzle.size);
                const c = idx % puzzle.size;
                const occColorId = cellOccupancy.get(`${r},${c}`);
                const occSpec = occColorId
                  ? colorById.get(occColorId)
                  : undefined;

                return (
                  <div
                    key={`${r}-${c}`}
                    className="border border-slate-200/90 transition-colors duration-100"
                    style={{
                      backgroundColor: occSpec
                        ? occSpec.fillLight
                        : 'transparent',
                    }}
                  />
                );
              })}
            </div>

            {/* SVG Continuous Pipes Layer */}
            <svg
              viewBox={`0 0 ${puzzle.size * 100} ${puzzle.size * 100}`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              {puzzle.pairs.map((pair) => {
                const path = paths[pair.color.id] || [];
                if (path.length < 2) return null;
                const points = path
                  .map((pt) => `${pt.c * 100 + 50},${pt.r * 100 + 50}`)
                  .join(' ');
                return (
                  <polyline
                    key={pair.color.id}
                    fill="none"
                    stroke={pair.color.stroke}
                    strokeWidth={34}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={points}
                  />
                );
              })}
            </svg>

            {/* Endpoint Nodes Overlay */}
            <div
              className="absolute inset-0 grid w-full h-full pointer-events-none"
              style={{
                gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalCells }, (_, idx) => {
                const r = Math.floor(idx / puzzle.size);
                const c = idx % puzzle.size;
                const ep = endpointLookup.get(`${r},${c}`);
                if (!ep) return <div key={`ep-${r}-${c}`} />;
                const isActive = activeColorId === ep.id;
                return (
                  <div
                    key={`ep-${r}-${c}`}
                    className="flex items-center justify-center p-1.5"
                  >
                    <div
                      className={`w-[68%] h-[68%] rounded-full flex items-center justify-center font-mono text-xs sm:text-sm font-bold shadow-xs transition-transform ${
                        isActive ? 'scale-110 ring-3 ring-slate-900/25' : ''
                      }`}
                      style={{
                        backgroundColor: ep.nodeBg,
                        color: ep.nodeText,
                      }}
                    >
                      {ep.letter}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-4 text-center">
            Click and drag from any lettered circle to its matching twin. Step
            backward to erase or cross an old line to trim it.
          </p>
        </div>

        {/* Side Telemetry & Action Panel */}
        <aside className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-100">
            <div className="p-3 bg-[#F6F4EF] rounded-lg">
              <p className="text-[11px] font-medium text-slate-500">
                Linked Pairs
              </p>
              <p className="text-lg font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {linkedCount}/{puzzle.pairs.length}
              </p>
            </div>
            <div className="p-3 bg-[#F6F4EF] rounded-lg">
              <p className="text-[11px] font-medium text-slate-500">
                Grid Coverage
              </p>
              <p className="text-lg font-mono font-semibold text-emerald-800 tabular-nums mt-0.5">
                {coveragePct}%
              </p>
            </div>
            <div className="p-3 bg-[#F6F4EF] rounded-lg">
              <p className="text-[11px] font-medium text-slate-500">Moves</p>
              <p className="text-lg font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {moves}
              </p>
            </div>
            <div className="p-3 bg-[#F6F4EF] rounded-lg">
              <p className="text-[11px] font-medium text-slate-500">Time</p>
              <p className="text-lg font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {formatDuration(elapsedSeconds)}
              </p>
            </div>
          </div>

          {/* Color Pair Status List */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">
              Channel Status
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {puzzle.pairs.map((pair) => {
                const path = paths[pair.color.id] || [];
                const isLinked =
                  path.length >= 2 &&
                  ((sameCoord(path[0], pair.start) &&
                    sameCoord(path[path.length - 1], pair.end)) ||
                    (sameCoord(path[0], pair.end) &&
                      sameCoord(path[path.length - 1], pair.start)));
                return (
                  <div
                    key={pair.color.id}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs ${
                      isLinked
                        ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <span
                        className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono font-bold text-white shrink-0"
                        style={{ backgroundColor: pair.color.nodeBg }}
                      >
                        {pair.color.letter}
                      </span>
                      {pair.color.name}
                    </span>
                    <span className="font-mono text-[10px]">
                      {isLinked ? 'OK' : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleHint}
                disabled={playState !== 'PLAYING'}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-[#F6F4EF] hover:bg-[#EAE6DC] disabled:opacity-45 disabled:pointer-events-none border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                Hint
              </button>
              <button
                type="button"
                onClick={handleClearPaths}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                startFreshPuzzle(difficulty);
              }}
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5" />
              New Puzzle
            </button>
          </div>

          {playState === 'VICTORY' && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                All {puzzle.pairs.length} Channels Linked!
              </div>
              <p className="text-xs text-emerald-800">
                Full {puzzle.size}×{puzzle.size} board completed in {moves}{' '}
                moves ({formatDuration(elapsedSeconds)}).
              </p>
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  startFreshPuzzle(difficulty);
                }}
                className="w-full px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Play Next Board
              </button>
            </div>
          )}
        </aside>
      </div>

      <HowToPlayModal
        gameId="colorlink"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
