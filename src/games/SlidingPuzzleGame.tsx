import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw, Shuffle, Undo2 } from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

function isSolvable(tiles: number[], size: number): boolean {
  let inversions = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === 0) continue;
    for (let j = i + 1; j < tiles.length; j++) {
      if (tiles[j] === 0) continue;
      if (tiles[i] > tiles[j]) inversions++;
    }
  }

  if (size % 2 === 1) {
    return inversions % 2 === 0;
  }

  const blankIndex = tiles.indexOf(0);
  const blankRowFromBottom = size - Math.floor(blankIndex / size);
  if (blankRowFromBottom % 2 === 0) {
    return inversions % 2 === 1;
  }
  return inversions % 2 === 0;
}

function isSolved(tiles: number[]): boolean {
  for (let i = 0; i < tiles.length - 1; i++) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[tiles.length - 1] === 0;
}

function createSolvableBoard(size: number): number[] {
  const total = size * size;
  const arr = Array.from({ length: total }, (_, i) =>
    i === total - 1 ? 0 : i + 1
  );

  do {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  } while (!isSolvable(arr, size) || isSolved(arr));

  return arr;
}

interface SlidingPuzzleGameProps {
  soundEnabled: boolean;
  onSolved: (size: number, moves: number) => void;
  onMoveMade?: () => void;
  bestMoves: Record<number, number>;
}

export function SlidingPuzzleGame({
  soundEnabled,
  onSolved,
  onMoveMade,
  bestMoves,
}: SlidingPuzzleGameProps) {
  const [size, setSize] = useState<number>(4);
  const [initialBoard, setInitialBoard] = useState<number[]>(() =>
    createSolvableBoard(4)
  );
  const [board, setBoard] = useState<number[]>(initialBoard);
  const [history, setHistory] = useState<number[][]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [showHelp, setShowHelp] = useState(false);

  const victoryRecordedRef = useRef(false);

  const startNewShuffle = useCallback((nextSize: number) => {
    const fresh = createSolvableBoard(nextSize);
    setSize(nextSize);
    setInitialBoard(fresh);
    setBoard(fresh);
    setHistory([]);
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

  const correctCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < board.length - 1; i++) {
      if (board[i] === i + 1) count++;
    }
    return count;
  }, [board]);

  useEffect(() => {
    if (isSolved(board) && !victoryRecordedRef.current) {
      victoryRecordedRef.current = true;
      setPlayState('VICTORY');
      soundFx.victory(soundEnabled);
      onSolved(size, moves);
    }
  }, [board, moves, size, onSolved, soundEnabled]);

  const slideAtIndex = useCallback(
    (tileIdx: number) => {
      if (playState !== 'PLAYING') return;
      const blankIdx = board.indexOf(0);
      if (tileIdx === blankIdx) return;

      const tileRow = Math.floor(tileIdx / size);
      const tileCol = tileIdx % size;
      const blankRow = Math.floor(blankIdx / size);
      const blankCol = blankIdx % size;

      if (tileRow !== blankRow && tileCol !== blankCol) return;

      const next = [...board];
      if (tileRow === blankRow) {
        const step = tileCol < blankCol ? -1 : 1;
        for (let c = blankCol; c !== tileCol; c += step) {
          next[blankRow * size + c] = next[blankRow * size + c + step];
        }
        next[tileIdx] = 0;
      } else {
        const step = tileRow < blankRow ? -1 : 1;
        for (let r = blankRow; r !== tileRow; r += step) {
          next[r * size + blankCol] = next[(r + step) * size + blankCol];
        }
        next[tileIdx] = 0;
      }

      soundFx.click(soundEnabled);
      setHistory((prev) => [...prev.slice(-40), board]);
      setBoard(next);
      setMoves((m) => m + 1);
      onMoveMade?.();
    },
    [board, onMoveMade, playState, size, soundEnabled]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (playState !== 'PLAYING') return;
      const blankIdx = board.indexOf(0);
      const br = Math.floor(blankIdx / size);
      const bc = blankIdx % size;

      let targetRow = br;
      let targetCol = bc;

      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        targetRow = br + 1;
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        targetRow = br - 1;
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        targetCol = bc + 1;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        targetCol = bc - 1;
      } else {
        return;
      }

      if (
        targetRow >= 0 &&
        targetRow < size &&
        targetCol >= 0 &&
        targetCol < size
      ) {
        e.preventDefault();
        slideAtIndex(targetRow * size + targetCol);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [board, playState, size, slideAtIndex]);

  function handleUndo() {
    if (history.length === 0 || playState !== 'PLAYING') return;
    soundFx.click(soundEnabled);
    setBoard(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setMoves((m) => Math.max(0, m - 1));
  }

  function handleResetBoard() {
    soundFx.click(soundEnabled);
    setBoard(initialBoard);
    setHistory([]);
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
              Sliding {size * size - 1} Puzzle
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Order tiles sequentially from 1 to {size * size - 1}. Click any tile
            in the blank row or column, or use arrow keys.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Grid{' '}
              <strong className="font-mono text-slate-900">
                {size}×{size}
              </strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>
              In Place{' '}
              <strong className="font-mono text-slate-900">
                {correctCount}/{size * size - 1}
              </strong>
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

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">
              Difficulty
            </span>
            <div
              role="group"
              aria-label="Sliding puzzle difficulty"
              className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
            >
              {(
                [
                  { size: 3, label: 'Easy' },
                  { size: 4, label: 'Medium' },
                  { size: 5, label: 'Hard' },
                ] as const
              ).map((level) => (
                <button
                  key={level.size}
                  type="button"
                  onClick={() => {
                    soundFx.click(soundEnabled);
                    startNewShuffle(level.size);
                  }}
                  aria-pressed={size === level.size}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    size === level.size
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col items-center">
        <div className="relative w-full max-w-[440px] aspect-square bg-[#EAE6DC] border border-slate-300 rounded-xl p-3">
          <div
            className="grid gap-2 w-full h-full"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {board.map((tile, idx) => {
              if (tile === 0) {
                return (
                  <div
                    key="blank"
                    className="rounded-lg bg-[#DFD9CC]/70 border border-dashed border-slate-400/40"
                    aria-hidden="true"
                  />
                );
              }
              const inPlace = tile === idx + 1;
              return (
                <button
                  key={tile}
                  type="button"
                  onClick={() => slideAtIndex(idx)}
                  className={`rounded-lg border font-mono font-bold transition-transform active:scale-[0.97] flex items-center justify-center cursor-pointer select-none ${
                    size === 5 ? 'text-xl' : 'text-2xl sm:text-3xl'
                  } ${
                    inPlace
                      ? 'bg-emerald-800 text-white border-emerald-900'
                      : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {tile}
                </button>
              );
            })}
          </div>

          {playState === 'VICTORY' && (
            <div className="absolute inset-0 bg-slate-950/65 rounded-xl flex items-center justify-center p-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Sequence Complete
                </h2>
                <p className="text-xs text-slate-600 font-mono tabular-nums">
                  {moves} moves · {formatDuration(elapsedSeconds)}
                </p>
                <button
                  type="button"
                  onClick={() => startNewShuffle(size)}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                >
                  Shuffle New Board
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || playState !== 'PLAYING'}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo Move
          </button>
          <button
            type="button"
            onClick={handleResetBoard}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart Deal
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              startNewShuffle(size);
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            New Shuffle
          </button>
        </div>
      </div>
      <HowToPlayModal
        gameId="sliding"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
