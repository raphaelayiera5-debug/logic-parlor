import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Lightbulb, RotateCcw, Sparkles } from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

function toggleCellOnGrid(grid: boolean[][], row: number, col: number): boolean[][] {
  const size = grid.length;
  const next = grid.map((r) => [...r]);
  const deltas = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      next[nr][nc] = !next[nr][nc];
    }
  }
  return next;
}

function generateSolvableLightsPuzzle(size: number): {
  initialGrid: boolean[][];
  solutionMask: boolean[][];
} {
  let grid = Array.from({ length: size }, () => Array(size).fill(false));
  const mask = Array.from({ length: size }, () => Array(size).fill(false));

  const scrambleCount = size === 4 ? 7 : size === 5 ? 10 : 12;
  const coords: Array<[number, number]> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      coords.push([r, c]);
    }
  }

  for (let i = coords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [coords[i], coords[j]] = [coords[j], coords[i]];
  }

  for (let i = 0; i < scrambleCount; i++) {
    const [r, c] = coords[i];
    grid = toggleCellOnGrid(grid, r, c);
    mask[r][c] = !mask[r][c];
  }

  // Ensure at least one light is on
  if (grid.every((row) => row.every((cell) => !cell))) {
    grid = toggleCellOnGrid(grid, 0, 0);
    mask[0][0] = !mask[0][0];
  }

  return { initialGrid: grid, solutionMask: mask };
}

interface LightsOutGameProps {
  soundEnabled: boolean;
  onSolved: (size: number, moves: number) => void;
  bestMoves: Record<number, number>;
}

export function LightsOutGame({
  soundEnabled,
  onSolved,
  bestMoves,
}: LightsOutGameProps) {
  const [size, setSize] = useState<number>(5);
  const [initialState, setInitialState] = useState(() =>
    generateSolvableLightsPuzzle(5)
  );
  const [grid, setGrid] = useState<boolean[][]>(initialState.initialGrid);
  const [remainingMask, setRemainingMask] = useState<boolean[][]>(
    initialState.solutionMask
  );
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [showHelp, setShowHelp] = useState(false);

  const victoryRecordedRef = useRef(false);

  const startNewPuzzle = useCallback((nextSize: number) => {
    const fresh = generateSolvableLightsPuzzle(nextSize);
    setSize(nextSize);
    setInitialState(fresh);
    setGrid(fresh.initialGrid);
    setRemainingMask(fresh.solutionMask);
    setHintCell(null);
    setMoves(0);
    setElapsedSeconds(0);
    setPlayState('PLAYING');
    victoryRecordedRef.current = false;
  }, []);

  useEffect(() => {
    if (playState !== 'PLAYING') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [playState]);

  const litCount = useMemo(
    () =>
      grid.reduce(
        (sum, row) => sum + row.filter((cell) => cell).length,
        0
      ),
    [grid]
  );

  useEffect(() => {
    if (litCount === 0 && !victoryRecordedRef.current) {
      victoryRecordedRef.current = true;
      setPlayState('VICTORY');
      soundFx.victory(soundEnabled);
      onSolved(size, moves);
    }
  }, [litCount, moves, size, onSolved, soundEnabled]);

  function handleCellPress(r: number, c: number) {
    if (playState !== 'PLAYING') return;
    soundFx.click(soundEnabled);
    setGrid((prev) => toggleCellOnGrid(prev, r, c));
    setRemainingMask((prev) =>
      prev.map((row, ri) =>
        row.map((val, ci) => (ri === r && ci === c ? !val : val))
      )
    );
    setHintCell(null);
    setMoves((m) => m + 1);
  }

  function handleHint() {
    if (playState !== 'PLAYING') return;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (remainingMask[r][c]) {
          soundFx.flip(soundEnabled);
          setHintCell([r, c]);
          return;
        }
      }
    }
  }

  function handleResetPuzzle() {
    soundFx.click(soundEnabled);
    setGrid(initialState.initialGrid);
    setRemainingMask(initialState.solutionMask);
    setHintCell(null);
    setMoves(0);
    setElapsedSeconds(0);
    setPlayState('PLAYING');
    victoryRecordedRef.current = false;
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Lights Out Logic Matrix
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Pressing any tile flips it and its four orthogonal neighbors. Turn
            every light off to clear the board.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Lit{' '}
              <strong className="font-mono text-amber-700">{litCount}</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>
              Moves{' '}
              <strong className="font-mono text-slate-900">{moves}</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>
              Time{' '}
              <strong className="font-mono text-slate-900">
                {formatDuration(elapsedSeconds)}
              </strong>
            </span>
            {bestMoves[size] !== undefined && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Best{' '}
                  <strong className="font-mono text-emerald-800">
                    {bestMoves[size]} moves
                  </strong>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg">
            {[4, 5, 6].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  startNewPuzzle(n);
                }}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  size === n
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {n}×{n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col items-center">
        <div className="relative w-full max-w-[430px] aspect-square bg-slate-900 rounded-xl p-3.5 border border-slate-800">
          <div
            className="grid gap-2.5 w-full h-full"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {grid.map((row, r) =>
              row.map((isOn, c) => {
                const isHinted = hintCell?.[0] === r && hintCell?.[1] === c;
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCellPress(r, c)}
                    className={`rounded-lg border transition-all duration-150 flex items-center justify-center cursor-pointer active:scale-[0.96] ${
                      isOn
                        ? 'bg-amber-400 border-amber-300 text-amber-950 shadow-sm'
                        : 'bg-slate-800 border-slate-700 text-slate-500 hover:bg-slate-750'
                    } ${
                      isHinted
                        ? 'ring-3 ring-emerald-400 ring-offset-2 ring-offset-slate-900'
                        : ''
                    }`}
                    aria-label={`Light cell row ${r + 1} column ${c + 1} ${
                      isOn ? 'on' : 'off'
                    }`}
                  >
                    <span className="text-[11px] font-mono font-semibold">
                      {isHinted ? 'HIT' : isOn ? 'ON' : ''}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {playState === 'VICTORY' && (
            <div className="absolute inset-0 bg-slate-950/75 rounded-xl flex items-center justify-center p-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Grid Cleared
                </h2>
                <p className="text-xs text-slate-600 font-mono tabular-nums">
                  {moves} moves · {formatDuration(elapsedSeconds)}
                </p>
                <button
                  type="button"
                  onClick={() => startNewPuzzle(size)}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                >
                  Next Matrix
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
          <button
            type="button"
            onClick={handleHint}
            disabled={playState !== 'PLAYING'}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
            Optimal Hint
          </button>
          <button
            type="button"
            onClick={handleResetPuzzle}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Board
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              startNewPuzzle(size);
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            New Puzzle
          </button>
        </div>
      </div>
      <HowToPlayModal
        gameId="lights"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
