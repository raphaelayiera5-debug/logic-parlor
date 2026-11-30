import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronsDown,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import { soundFx } from '../utils/sound';

type TetriDifficulty = 'easy' | 'medium' | 'hard';
type PieceKey = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

const ROWS = 20;
const COLS = 10;

const PIECE_SHAPES: Record<PieceKey, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

const PIECE_STYLES: Record<PieceKey, string> = {
  I: 'bg-sky-500 border-sky-300',
  O: 'bg-amber-400 border-amber-200',
  T: 'bg-violet-500 border-violet-300',
  S: 'bg-emerald-500 border-emerald-300',
  Z: 'bg-rose-500 border-rose-300',
  J: 'bg-blue-600 border-blue-400',
  L: 'bg-orange-500 border-orange-300',
};

const BASE_INTERVAL_MS: Record<TetriDifficulty, number> = {
  easy: 800,
  medium: 580,
  hard: 380,
};

interface ActivePiece {
  key: PieceKey;
  matrix: number[][];
  row: number;
  col: number;
}

function createEmptyBoard(): Array<Array<PieceKey | null>> {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function createSevenBag(): PieceKey[] {
  const bag: PieceKey[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function rotateMatrixCW(matrix: number[][]): number[][] {
  const n = matrix.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => matrix[n - 1 - c][r])
  );
}

function canPlace(
  board: Array<Array<PieceKey | null>>,
  matrix: number[][],
  row: number,
  col: number
): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const nr = row + r;
      const nc = col + c;
      if (nc < 0 || nc >= COLS || nr >= ROWS) return false;
      if (nr >= 0 && board[nr][nc] !== null) return false;
    }
  }
  return true;
}

function spawnPiece(key: PieceKey): ActivePiece {
  const matrix = PIECE_SHAPES[key].map((r) => [...r]);
  return {
    key,
    matrix,
    row: key === 'I' ? -1 : 0,
    col: Math.floor((COLS - matrix[0].length) / 2),
  };
}

function MiniPiecePreview({
  pieceKey,
  label,
}: {
  pieceKey: PieceKey | null;
  label: string;
}) {
  const shape = pieceKey ? PIECE_SHAPES[pieceKey] : null;
  return (
    <div className="bg-[#F6F4EF] border border-slate-200 rounded-lg p-3 flex flex-col items-center">
      <span className="text-[11px] font-medium text-slate-500 mb-2">
        {label}
      </span>
      <div className="w-16 h-16 flex items-center justify-center">
        {shape && pieceKey ? (
          <div
            className="grid gap-0.5"
            style={{
              gridTemplateColumns: `repeat(${shape[0].length}, 14px)`,
            }}
          >
            {shape.map((row, r) =>
              row.map((cell, c) => (
                <div
                  key={`${r}-${c}`}
                  className={`w-3.5 h-3.5 rounded-[2px] ${
                    cell
                      ? `${PIECE_STYLES[pieceKey]} border`
                      : 'bg-transparent'
                  }`}
                />
              ))
            )}
          </div>
        ) : (
          <span className="text-xs font-mono text-slate-400">—</span>
        )}
      </div>
    </div>
  );
}

interface TetriGameProps {
  soundEnabled: boolean;
  onGameEnd: (score: number) => void;
  bestScore: number;
}

export function TetriGame({
  soundEnabled,
  onGameEnd,
  bestScore,
}: TetriGameProps) {
  const [difficulty, setDifficulty] = useState<TetriDifficulty>('medium');
  const [board, setBoard] = useState<Array<Array<PieceKey | null>>>(() =>
    createEmptyBoard()
  );
  const [bag, setBag] = useState<PieceKey[]>(() => createSevenBag());
  const [current, setCurrent] = useState<ActivePiece>(() => {
    const first = createSevenBag()[0];
    return spawnPiece(first);
  });
  const [nextKey, setNextKey] = useState<PieceKey>('T');
  const [holdKey, setHoldKey] = useState<PieceKey | null>(null);
  const [canHold, setCanHold] = useState(true);

  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const gameOverNotifiedRef = useRef(false);

  const level = Math.floor(lines / 10) + 1;
  const tickMs = Math.max(
    110,
    BASE_INTERVAL_MS[difficulty] - (level - 1) * 45
  );

  const resetGame = useCallback((nextDiff: TetriDifficulty) => {
    const freshBag = createSevenBag();
    const first = freshBag[0];
    const second = freshBag[1];
    setDifficulty(nextDiff);
    setBoard(createEmptyBoard());
    setBag(freshBag.slice(2));
    setCurrent(spawnPiece(first));
    setNextKey(second);
    setHoldKey(null);
    setCanHold(true);
    setScore(0);
    setLines(0);
    setIsPaused(false);
    setIsGameOver(false);
    gameOverNotifiedRef.current = false;
  }, []);

  // Ensure initial bag/nextKey sync cleanly on first mount
  useEffect(() => {
    resetGame('medium');
  }, [resetGame]);

  const drawNextPiece = useCallback((): { next: PieceKey; rest: PieceKey[] } => {
    const pool = bag.length > 0 ? [...bag] : createSevenBag();
    const drawn = pool[0];
    const rest = pool.slice(1);
    return { next: drawn, rest: rest.length > 0 ? rest : createSevenBag() };
  }, [bag]);

  const lockPiece = useCallback(
    (pieceToLock: ActivePiece, dropBonus = 0) => {
      const nextBoard = board.map((r) => [...r]);
      let toppedOut = false;

      for (let r = 0; r < pieceToLock.matrix.length; r++) {
        for (let c = 0; c < pieceToLock.matrix[r].length; c++) {
          if (!pieceToLock.matrix[r][c]) continue;
          const nr = pieceToLock.row + r;
          const nc = pieceToLock.col + c;
          if (nr < 0) {
            toppedOut = true;
          } else if (nr < ROWS && nc >= 0 && nc < COLS) {
            nextBoard[nr][nc] = pieceToLock.key;
          }
        }
      }

      if (toppedOut) {
        setIsGameOver(true);
        soundFx.error(soundEnabled);
        if (!gameOverNotifiedRef.current) {
          gameOverNotifiedRef.current = true;
          onGameEnd(score);
        }
        return;
      }

      let cleared = 0;
      const filtered = nextBoard.filter((row) => {
        const full = row.every((cell) => cell !== null);
        if (full) cleared++;
        return !full;
      });

      while (filtered.length < ROWS) {
        filtered.unshift(Array(COLS).fill(null));
      }

      const linePoints = [0, 100, 300, 500, 800][cleared] * level;
      const updatedScore = score + linePoints + dropBonus;

      if (cleared > 0) {
        soundFx.match(soundEnabled);
      } else {
        soundFx.click(soundEnabled);
      }

      const { next: upcomingKey, rest } = drawNextPiece();
      const spawned = spawnPiece(nextKey);

      if (!canPlace(filtered, spawned.matrix, spawned.row, spawned.col)) {
        setBoard(filtered);
        setScore(updatedScore);
        setLines((l) => l + cleared);
        setIsGameOver(true);
        soundFx.error(soundEnabled);
        if (!gameOverNotifiedRef.current) {
          gameOverNotifiedRef.current = true;
          onGameEnd(updatedScore);
        }
        return;
      }

      setBoard(filtered);
      setScore(updatedScore);
      setLines((l) => l + cleared);
      setCurrent(spawned);
      setNextKey(upcomingKey);
      setBag(rest);
      setCanHold(true);
    },
    [board, score, level, nextKey, drawNextPiece, soundEnabled, onGameEnd]
  );

  const moveHorizontal = useCallback(
    (deltaCol: number) => {
      if (isPaused || isGameOver) return;
      if (
        canPlace(board, current.matrix, current.row, current.col + deltaCol)
      ) {
        soundFx.click(soundEnabled);
        setCurrent((prev) => ({ ...prev, col: prev.col + deltaCol }));
      }
    },
    [board, current, isPaused, isGameOver, soundEnabled]
  );

  const rotatePiece = useCallback(() => {
    if (isPaused || isGameOver) return;
    const rotated = rotateMatrixCW(current.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const dx of kicks) {
      if (canPlace(board, rotated, current.row, current.col + dx)) {
        soundFx.flip(soundEnabled);
        setCurrent((prev) => ({
          ...prev,
          matrix: rotated,
          col: prev.col + dx,
        }));
        return;
      }
    }
  }, [board, current, isPaused, isGameOver, soundEnabled]);

  const stepDown = useCallback(
    (softBonus = 0) => {
      if (isPaused || isGameOver) return;
      if (canPlace(board, current.matrix, current.row + 1, current.col)) {
        setCurrent((prev) => ({ ...prev, row: prev.row + 1 }));
        if (softBonus > 0) setScore((s) => s + softBonus);
      } else {
        lockPiece(current, 0);
      }
    },
    [board, current, isPaused, isGameOver, lockPiece]
  );

  const hardDrop = useCallback(() => {
    if (isPaused || isGameOver) return;
    let dropRow = current.row;
    while (canPlace(board, current.matrix, dropRow + 1, current.col)) {
      dropRow++;
    }
    const distance = Math.max(0, dropRow - current.row);
    lockPiece({ ...current, row: dropRow }, distance * 2);
  }, [board, current, isPaused, isGameOver, lockPiece]);

  const handleHold = useCallback(() => {
    if (isPaused || isGameOver || !canHold) return;
    soundFx.flip(soundEnabled);

    if (holdKey === null) {
      const { next: upcomingKey, rest } = drawNextPiece();
      setHoldKey(current.key);
      setCurrent(spawnPiece(nextKey));
      setNextKey(upcomingKey);
      setBag(rest);
    } else {
      const swapped = spawnPiece(holdKey);
      setHoldKey(current.key);
      setCurrent(swapped);
    }
    setCanHold(false);
  }, [isPaused, isGameOver, canHold, holdKey, current.key, nextKey, drawNextPiece, soundEnabled]);

  useEffect(() => {
    if (isPaused || isGameOver || showHelp) return;
    const id = window.setInterval(() => {
      stepDown(0);
    }, tickMs);
    return () => window.clearInterval(id);
  }, [tickMs, isPaused, isGameOver, showHelp, stepDown]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (isGameOver) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        moveHorizontal(-1);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        moveHorizontal(1);
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        rotatePiece();
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        stepDown(1);
      } else if (e.key === ' ') {
        e.preventDefault();
        hardDrop();
      } else if (e.key.toLowerCase() === 'c' || e.key === 'Shift') {
        e.preventDefault();
        handleHold();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    isGameOver,
    moveHorizontal,
    rotatePiece,
    stepDown,
    hardDrop,
    handleHold,
  ]);

  const ghostRow = useMemo(() => {
    let r = current.row;
    while (canPlace(board, current.matrix, r + 1, current.col)) {
      r++;
    }
    return r;
  }, [board, current]);

  // Precompute active + ghost overlays on the 10x20 board
  const activeMap = useMemo(() => {
    const active = new Map<string, PieceKey>();
    const ghost = new Set<string>();

    for (let r = 0; r < current.matrix.length; r++) {
      for (let c = 0; c < current.matrix[r].length; c++) {
        if (!current.matrix[r][c]) continue;
        const gr = ghostRow + r;
        const gc = current.col + c;
        if (gr >= 0 && gr < ROWS && gc >= 0 && gc < COLS) {
          ghost.add(`${gr}-${gc}`);
        }
        const ar = current.row + r;
        const ac = current.col + c;
        if (ar >= 0 && ar < ROWS && ac >= 0 && ac < COLS) {
          active.set(`${ar}-${ac}`, current.key);
        }
      }
    }
    return { active, ghost };
  }, [current, ghostRow]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Tetri Block Stack
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Arrows / WASD to move and rotate, Space to hard drop, C to hold
            piece, P to pause.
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
              Lines{' '}
              <strong className="font-mono text-slate-900">{lines}</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>
              Level{' '}
              <strong className="font-mono text-emerald-800">{level}</strong>
            </span>
            {bestScore > 0 && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Best{' '}
                  <strong className="font-mono text-emerald-800">
                    {Math.max(bestScore, score)}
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
              aria-label="Tetri speed difficulty"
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
                    resetGame(item.id);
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

      {/* Playfield + Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex justify-center">
          <div className="relative bg-slate-900 p-2.5 rounded-xl border border-slate-800 w-full max-w-[310px]">
            <div className="grid grid-cols-10 gap-px bg-slate-800/80 border border-slate-800">
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const key = `${r}-${c}`;
                  const activeKey = activeMap.active.get(key);
                  const isGhost = !activeKey && activeMap.ghost.has(key);
                  const fillKey = activeKey || cell;

                  return (
                    <div
                      key={key}
                      className={`aspect-square rounded-[2px] ${
                        fillKey
                          ? `${PIECE_STYLES[fillKey]} border`
                          : isGhost
                            ? 'bg-slate-700/70 border border-slate-500/70'
                            : 'bg-slate-950'
                      }`}
                    />
                  );
                })
              )}
            </div>

            {isPaused && !isGameOver && (
              <div className="absolute inset-0 bg-slate-950/75 rounded-xl flex items-center justify-center p-6">
                <div className="bg-white rounded-xl p-5 text-center space-y-3 max-w-[220px] w-full">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Game Paused
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsPaused(false)}
                    className="w-full py-2 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                  >
                    Resume
                  </button>
                </div>
              </div>
            )}

            {isGameOver && (
              <div className="absolute inset-0 bg-slate-950/75 rounded-xl flex items-center justify-center p-6">
                <div className="bg-white rounded-xl p-5 text-center space-y-3 max-w-[240px] w-full">
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Stack Topped Out
                  </h2>
                  <p className="text-xs font-mono text-slate-600 tabular-nums">
                    Score {score} · {lines} lines
                  </p>
                  <button
                    type="button"
                    onClick={() => resetGame(difficulty)}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <MiniPiecePreview pieceKey={holdKey} label="Hold (C)" />
            <MiniPiecePreview pieceKey={nextKey} label="Next Piece" />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600 mb-2.5">
              Touch &amp; Mouse Controls
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => moveHorizontal(-1)}
                className="py-2.5 px-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Left
              </button>
              <button
                type="button"
                onClick={rotatePiece}
                className="py-2.5 px-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                Rotate
              </button>
              <button
                type="button"
                onClick={() => moveHorizontal(1)}
                className="py-2.5 px-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              >
                Right
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepDown(1)}
                className="py-2.5 px-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
                Soft
              </button>
              <button
                type="button"
                onClick={hardDrop}
                className="py-2.5 px-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer"
              >
                <ChevronsDown className="w-4 h-4" />
                Drop
              </button>
              <button
                type="button"
                onClick={handleHold}
                disabled={!canHold}
                className="py-2.5 px-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center gap-1 text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                <Repeat className="w-4 h-4" />
                Hold
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              disabled={isGameOver}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              {isPaused ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                resetGame(difficulty);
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
        gameId="tetri"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
