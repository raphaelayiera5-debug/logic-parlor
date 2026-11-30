import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import { soundFx } from '../utils/sound';

type NumpusDifficulty = 'easy' | 'medium' | 'hard';
type Direction = 'up' | 'down' | 'left' | 'right';

const TARGET_BY_DIFFICULTY: Record<NumpusDifficulty, number> = {
  easy: 512,
  medium: 1024,
  hard: 2048,
};

function spawnTile(grid: number[][]): number[][] {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return grid;
  const [rr, cc] = empty[Math.floor(Math.random() * empty.length)];
  const next = grid.map((row) => [...row]);
  next[rr][cc] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function createInitialGrid(): number[][] {
  const blank = Array.from({ length: 4 }, () => Array(4).fill(0));
  return spawnTile(spawnTile(blank));
}

function slideLineLeft(line: number[]): {
  merged: number[];
  gained: number;
  changed: boolean;
} {
  const nonZero = line.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;

  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const doubled = nonZero[i] * 2;
      out.push(doubled);
      gained += doubled;
      i++;
    } else {
      out.push(nonZero[i]);
    }
  }
  while (out.length < 4) out.push(0);

  const changed = out.some((val, idx) => val !== line[idx]);
  return { merged: out, gained, changed };
}

function moveGrid(
  grid: number[][],
  dir: Direction
): { nextGrid: number[][]; gained: number; moved: boolean } {
  let moved = false;
  let totalGained = 0;
  const nextGrid = Array.from({ length: 4 }, () => Array(4).fill(0));

  for (let i = 0; i < 4; i++) {
    let line: number[] = [];
    if (dir === 'left') {
      line = [...grid[i]];
    } else if (dir === 'right') {
      line = [...grid[i]].reverse();
    } else if (dir === 'up') {
      line = [grid[0][i], grid[1][i], grid[2][i], grid[3][i]];
    } else {
      line = [grid[3][i], grid[2][i], grid[1][i], grid[0][i]];
    }

    const { merged, gained, changed } = slideLineLeft(line);
    if (changed) moved = true;
    totalGained += gained;

    if (dir === 'left') {
      nextGrid[i] = merged;
    } else if (dir === 'right') {
      nextGrid[i] = [...merged].reverse();
    } else if (dir === 'up') {
      for (let r = 0; r < 4; r++) nextGrid[r][i] = merged[r];
    } else {
      for (let r = 0; r < 4; r++) nextGrid[3 - r][i] = merged[r];
    }
  }

  return { nextGrid, gained: totalGained, moved };
}

function hasValidMoves(grid: number[][]): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
    }
  }
  return false;
}

function getTileStyle(val: number): string {
  switch (val) {
    case 0:
      return 'bg-[#DFD9CC]/70 text-transparent border-transparent';
    case 2:
      return 'bg-white text-slate-900 border-slate-200';
    case 4:
      return 'bg-[#F4EFE4] text-slate-900 border-amber-200';
    case 8:
      return 'bg-amber-100 text-amber-950 border-amber-300';
    case 16:
      return 'bg-orange-200 text-orange-950 border-orange-300';
    case 32:
      return 'bg-orange-300 text-orange-950 border-orange-400';
    case 64:
      return 'bg-rose-500 text-white border-rose-600';
    case 128:
      return 'bg-emerald-600 text-white border-emerald-700';
    case 256:
      return 'bg-emerald-700 text-white border-emerald-800';
    case 512:
      return 'bg-emerald-800 text-white border-emerald-900';
    case 1024:
      return 'bg-slate-800 text-amber-300 border-slate-900';
    default:
      return 'bg-slate-900 text-amber-200 border-slate-950';
  }
}

interface NumpusGameProps {
  soundEnabled: boolean;
  onScoreChange: (score: number, reachedGoal: boolean) => void;
  bestScore: number;
}

export function NumpusGame({
  soundEnabled,
  onScoreChange,
  bestScore,
}: NumpusGameProps) {
  const [difficulty, setDifficulty] = useState<NumpusDifficulty>('hard');
  const [grid, setGrid] = useState<number[][]>(() => createInitialGrid());
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [history, setHistory] = useState<
    Array<{ grid: number[][]; score: number; moves: number }>
  >([]);
  const [keepPlayingAfterGoal, setKeepPlayingAfterGoal] = useState(false);
  const [goalReachedOnce, setGoalReachedOnce] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const targetTile = TARGET_BY_DIFFICULTY[difficulty];

  const highestTile = useMemo(
    () => Math.max(...grid.flat()),
    [grid]
  );

  const isGameOver = useMemo(() => !hasValidMoves(grid), [grid]);
  const showVictoryOverlay =
    highestTile >= targetTile && !keepPlayingAfterGoal;

  const startNewGame = useCallback((nextDiff: NumpusDifficulty) => {
    setDifficulty(nextDiff);
    setGrid(createInitialGrid());
    setScore(0);
    setMoves(0);
    setHistory([]);
    setKeepPlayingAfterGoal(false);
    setGoalReachedOnce(false);
  }, []);

  const performMove = useCallback(
    (dir: Direction) => {
      if (isGameOver || showVictoryOverlay) return;
      const { nextGrid, gained, moved } = moveGrid(grid, dir);
      if (!moved) return;

      const spawned = spawnTile(nextGrid);
      const nextScore = score + gained;
      const nextHighest = Math.max(...spawned.flat());
      const newlyReachedGoal =
        !goalReachedOnce && nextHighest >= targetTile;

      if (newlyReachedGoal) {
        setGoalReachedOnce(true);
        soundFx.victory(soundEnabled);
      } else if (gained > 0) {
        soundFx.snap(soundEnabled);
      } else {
        soundFx.click(soundEnabled);
      }

      setHistory((prev) => [
        ...prev.slice(-24),
        { grid: grid.map((r) => [...r]), score, moves },
      ]);
      setGrid(spawned);
      setScore(nextScore);
      setMoves((m) => m + 1);
      onScoreChange(nextScore, newlyReachedGoal);
    },
    [
      grid,
      score,
      moves,
      isGameOver,
      showVictoryOverlay,
      goalReachedOnce,
      targetTile,
      soundEnabled,
      onScoreChange,
    ]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        performMove('left');
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        performMove('right');
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        performMove('up');
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        performMove('down');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [performMove]);

  function handleUndo() {
    if (history.length === 0) return;
    soundFx.click(soundEnabled);
    const prev = history[history.length - 1];
    setGrid(prev.grid);
    setScore(prev.score);
    setMoves(prev.moves);
    setHistory((h) => h.slice(0, -1));
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Numpus {targetTile}
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Slide and merge matching numbers with arrow keys, WASD, swipe, or
            the directional pad to reach {targetTile}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Score{' '}
              <strong className="font-mono text-slate-900">{score}</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>
              Best{' '}
              <strong className="font-mono text-emerald-800">
                {Math.max(bestScore, score)}
              </strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>
              Moves{' '}
              <strong className="font-mono text-slate-900">{moves}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">
              Difficulty
            </span>
            <div
              role="group"
              aria-label="Numpus target difficulty"
              className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
            >
              {(
                [
                  { id: 'easy', label: 'Easy' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'hard', label: 'Hard' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundFx.click(soundEnabled);
                    startNewGame(item.id);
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

      {/* Main Board & Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col items-center">
          <div
            onPointerDown={(e) => {
              touchStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              if (!touchStartRef.current) return;
              const dx = e.clientX - touchStartRef.current.x;
              const dy = e.clientY - touchStartRef.current.y;
              touchStartRef.current = null;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
              if (Math.abs(dx) > Math.abs(dy)) {
                performMove(dx > 0 ? 'right' : 'left');
              } else {
                performMove(dy > 0 ? 'down' : 'up');
              }
            }}
            className="relative w-full max-w-[430px] aspect-square bg-[#EAE6DC] border border-slate-300 rounded-xl p-3 select-none touch-none"
          >
            <div className="grid grid-cols-4 grid-rows-4 gap-2.5 w-full h-full">
              {grid.map((row, r) =>
                row.map((val, c) => (
                  <div
                    key={`${r}-${c}`}
                    className={`rounded-lg border flex items-center justify-center font-mono font-bold tabular-nums transition-colors ${
                      val >= 1024
                        ? 'text-xl sm:text-2xl'
                        : val >= 128
                          ? 'text-2xl sm:text-3xl'
                          : 'text-2xl sm:text-4xl'
                    } ${getTileStyle(val)}`}
                  >
                    {val > 0 ? val : ''}
                  </div>
                ))
              )}
            </div>

            {showVictoryOverlay && (
              <div className="absolute inset-0 bg-slate-950/65 rounded-xl flex items-center justify-center p-6">
                <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                  <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Reached {targetTile}
                  </h2>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    Score {score} · {moves} moves
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setKeepPlayingAfterGoal(true)}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                    >
                      Keep Playing
                    </button>
                    <button
                      type="button"
                      onClick={() => startNewGame(difficulty)}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      New Game
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isGameOver && !showVictoryOverlay && (
              <div className="absolute inset-0 bg-slate-950/70 rounded-xl flex items-center justify-center p-6">
                <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    No Moves Remaining
                  </h2>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    Final Score {score} · Peak Tile {highestTile}
                  </p>
                  <button
                    type="button"
                    onClick={() => startNewGame(difficulty)}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Side Controls */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-600 pb-3 border-b border-slate-100">
            <span>Target Tile</span>
            <strong className="font-mono text-slate-900 tabular-nums">
              {targetTile} (Current peak: {highestTile})
            </strong>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600 mb-3">
              Directional Pad
            </p>
            <div className="grid grid-cols-3 gap-2 max-w-[200px] mx-auto">
              <div />
              <button
                type="button"
                onClick={() => performMove('up')}
                className="p-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center cursor-pointer"
                aria-label="Slide Up"
              >
                <ArrowUp className="w-5 h-5 text-slate-800" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => performMove('left')}
                className="p-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center cursor-pointer"
                aria-label="Slide Left"
              >
                <ArrowLeft className="w-5 h-5 text-slate-800" />
              </button>
              <button
                type="button"
                onClick={() => performMove('down')}
                className="p-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center cursor-pointer"
                aria-label="Slide Down"
              >
                <ArrowDown className="w-5 h-5 text-slate-800" />
              </button>
              <button
                type="button"
                onClick={() => performMove('right')}
                className="p-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center cursor-pointer"
                aria-label="Slide Right"
              >
                <ArrowRight className="w-5 h-5 text-slate-800" />
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                startNewGame(difficulty);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Game
            </button>
          </div>
        </div>
      </div>
      <HowToPlayModal
        gameId="numpus"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
