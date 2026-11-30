import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  Lightbulb,
  Pencil,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

type SudokuDifficulty = 'easy' | 'medium' | 'hard';

interface SudokuCell {
  value: number;
  given: boolean;
  notes: number[];
}

interface SudokuHistoryEntry {
  grid: SudokuCell[][];
}

function isValidPlacement(
  board: number[][],
  row: number,
  col: number,
  num: number
): boolean {
  for (let i = 0; i < 9; i++) {
    if (board[row][i] === num || board[i][col] === num) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (board[r][c] === num) return false;
    }
  }
  return true;
}

function shuffledDigits(): number[] {
  const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fillBoard(board: number[][]): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        for (const num of shuffledDigits()) {
          if (isValidPlacement(board, r, c, num)) {
            board[r][c] = num;
            if (fillBoard(board)) return true;
            board[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function countSolutions(board: number[][], limit = 2): number {
  let count = 0;
  const clone = board.map((row) => [...row]);

  function solve(): boolean {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (clone[r][c] === 0) {
          for (let num = 1; num <= 9; num++) {
            if (isValidPlacement(clone, r, c, num)) {
              clone[r][c] = num;
              if (solve()) return true;
              clone[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    count++;
    return count >= limit;
  }

  solve();
  return count;
}

function generateSudokuPuzzle(difficulty: SudokuDifficulty): {
  puzzle: SudokuCell[][];
  solution: number[][];
} {
  const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
  fillBoard(solution);

  const puzzleNums = solution.map((r) => [...r]);
  const targetRemovals =
    difficulty === 'easy' ? 40 : difficulty === 'medium' ? 49 : 56;

  const positions: Array<[number, number]> = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      positions.push([r, c]);
    }
  }
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  let removed = 0;
  for (const [r, c] of positions) {
    if (removed >= targetRemovals) break;
    const backup = puzzleNums[r][c];
    puzzleNums[r][c] = 0;
    if (countSolutions(puzzleNums, 2) !== 1) {
      puzzleNums[r][c] = backup;
    } else {
      removed++;
    }
  }

  const puzzle: SudokuCell[][] = puzzleNums.map((row) =>
    row.map((val) => ({
      value: val,
      given: val !== 0,
      notes: [],
    }))
  );

  return { puzzle, solution };
}

function cloneGrid(grid: SudokuCell[][]): SudokuCell[][] {
  return grid.map((row) =>
    row.map((cell) => ({
      ...cell,
      notes: [...cell.notes],
    }))
  );
}

interface SudokuGameProps {
  soundEnabled: boolean;
  onSolved: (difficulty: SudokuDifficulty, seconds: number) => void;
  bestSeconds: Record<string, number>;
}

export function SudokuGame({
  soundEnabled,
  onSolved,
  bestSeconds,
}: SudokuGameProps) {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('easy');
  const [grid, setGrid] = useState<SudokuCell[][]>([]);
  const [solution, setSolution] = useState<number[][]>([]);
  const [history, setHistory] = useState<SudokuHistoryEntry[]>([]);
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>([
    0, 0,
  ]);
  const [notesMode, setNotesMode] = useState(false);
  const [checkConflicts, setCheckConflicts] = useState(true);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showHelp, setShowHelp] = useState(false);

  const victoryRecordedRef = useRef(false);

  const startNewGame = useCallback((diff: SudokuDifficulty) => {
    const { puzzle, solution: sol } = generateSudokuPuzzle(diff);
    setGrid(puzzle);
    setSolution(sol);
    setHistory([]);
    setSelectedCell([0, 0]);
    setPlayState('PLAYING');
    setElapsedSeconds(0);
    victoryRecordedRef.current = false;
  }, []);

  useEffect(() => {
    startNewGame(difficulty);
  }, [difficulty, startNewGame]);

  useEffect(() => {
    if (playState !== 'PLAYING') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [playState]);

  const conflictSet = useMemo(() => {
    const conflicts = new Set<string>();
    if (!checkConflicts || grid.length !== 9) return conflicts;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const val = grid[r][c].value;
        if (val === 0) continue;
        if (solution[r]?.[c] && val !== solution[r][c]) {
          conflicts.add(`${r}-${c}`);
        }
      }
    }
    return conflicts;
  }, [grid, solution, checkConflicts]);

  const digitCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (let d = 1; d <= 9; d++) counts[d] = 0;
    for (const row of grid) {
      for (const cell of row) {
        if (cell.value > 0) counts[cell.value] = (counts[cell.value] || 0) + 1;
      }
    }
    return counts;
  }, [grid]);

  const isBoardComplete = useMemo(() => {
    if (grid.length !== 9 || solution.length !== 9) return false;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c].value !== solution[r][c]) return false;
      }
    }
    return true;
  }, [grid, solution]);

  useEffect(() => {
    if (isBoardComplete && !victoryRecordedRef.current) {
      victoryRecordedRef.current = true;
      setPlayState('VICTORY');
      soundFx.victory(soundEnabled);
      onSolved(difficulty, elapsedSeconds);
    }
  }, [isBoardComplete, difficulty, elapsedSeconds, onSolved, soundEnabled]);

  const applyDigit = useCallback(
    (num: number) => {
      if (!selectedCell || playState !== 'PLAYING') return;
      const [r, c] = selectedCell;
      const current = grid[r]?.[c];
      if (!current || current.given) return;

      setHistory((prev) => [...prev.slice(-30), { grid: cloneGrid(grid) }]);
      const next = cloneGrid(grid);

      if (num === 0) {
        next[r][c].value = 0;
        next[r][c].notes = [];
        soundFx.click(soundEnabled);
        setGrid(next);
        return;
      }

      if (notesMode) {
        const existingNotes = next[r][c].notes;
        next[r][c].value = 0;
        next[r][c].notes = existingNotes.includes(num)
          ? existingNotes.filter((n) => n !== num)
          : [...existingNotes, num].sort((a, b) => a - b);
        soundFx.click(soundEnabled);
      } else {
        next[r][c].value = next[r][c].value === num ? 0 : num;
        next[r][c].notes = [];
        // Clear matching pencil marks in row, col, and 3x3 box
        if (next[r][c].value === num) {
          for (let i = 0; i < 9; i++) {
            next[r][i].notes = next[r][i].notes.filter((n) => n !== num);
            next[i][c].notes = next[i][c].notes.filter((n) => n !== num);
          }
          const br = Math.floor(r / 3) * 3;
          const bc = Math.floor(c / 3) * 3;
          for (let rr = br; rr < br + 3; rr++) {
            for (let cc = bc; cc < bc + 3; cc++) {
              next[rr][cc].notes = next[rr][cc].notes.filter((n) => n !== num);
            }
          }
          if (solution[r]?.[c] === num) {
            soundFx.snap(soundEnabled);
          } else {
            soundFx.error(soundEnabled);
          }
        }
      }

      setGrid(next);
    },
    [selectedCell, playState, grid, notesMode, solution, soundEnabled]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (playState !== 'PLAYING') return;
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        applyDigit(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        applyDigit(0);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNotesMode((prev) => !prev);
      } else if (selectedCell) {
        const [r, c] = selectedCell;
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedCell([Math.max(0, r - 1), c]);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedCell([Math.min(8, r + 1), c]);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setSelectedCell([r, Math.max(0, c - 1)]);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setSelectedCell([r, Math.min(8, c + 1)]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [playState, applyDigit, selectedCell]);

  function handleUndo() {
    if (history.length === 0) return;
    soundFx.click(soundEnabled);
    const prev = history[history.length - 1];
    setGrid(prev.grid);
    setHistory((h) => h.slice(0, -1));
  }

  function handleHint() {
    if (playState !== 'PLAYING' || grid.length !== 9) return;
    const candidates: Array<[number, number]> = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (!grid[r][c].given && grid[r][c].value !== solution[r][c]) {
          candidates.push([r, c]);
        }
      }
    }
    if (candidates.length === 0) return;

    const target =
      selectedCell &&
      !grid[selectedCell[0]][selectedCell[1]].given &&
      grid[selectedCell[0]][selectedCell[1]].value !==
        solution[selectedCell[0]][selectedCell[1]]
        ? selectedCell
        : candidates[Math.floor(Math.random() * candidates.length)];

    const [tr, tc] = target;
    setHistory((prev) => [...prev.slice(-30), { grid: cloneGrid(grid) }]);
    const next = cloneGrid(grid);
    next[tr][tc].value = solution[tr][tc];
    next[tr][tc].notes = [];
    soundFx.snap(soundEnabled);
    setSelectedCell([tr, tc]);
    setGrid(next);
  }

  const selectedValue =
    selectedCell && grid[selectedCell[0]]?.[selectedCell[1]]?.value
      ? grid[selectedCell[0]][selectedCell[1]].value
      : 0;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Classic Sudoku
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Fill every row, column, and 3×3 box with digits 1–9. Keyboard
            arrows and keys 1–9 supported.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Mistakes{' '}
              <strong
                className={`font-mono ${
                  conflictSet.size > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {conflictSet.size}
              </strong>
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
            {bestSeconds[difficulty] !== undefined && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Best{' '}
                  <strong className="font-mono text-emerald-800">
                    {formatDuration(bestSeconds[difficulty])}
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
              aria-label="Sudoku difficulty"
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
                    setDifficulty(item.id);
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sudoku 9x9 Board */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center">
          <div className="relative w-full max-w-[490px] aspect-square border-2 border-slate-900 rounded-md overflow-hidden bg-white select-none">
            <div className="grid grid-cols-9 grid-rows-9 w-full h-full">
              {grid.map((row, r) =>
                row.map((cell, c) => {
                  const isSelected =
                    selectedCell?.[0] === r && selectedCell?.[1] === c;
                  const sameLineOrBox =
                    selectedCell &&
                    (selectedCell[0] === r ||
                      selectedCell[1] === c ||
                      (Math.floor(selectedCell[0] / 3) === Math.floor(r / 3) &&
                        Math.floor(selectedCell[1] / 3) === Math.floor(c / 3)));
                  const sameDigit =
                    selectedValue > 0 && cell.value === selectedValue;
                  const hasConflict = conflictSet.has(`${r}-${c}`);

                  const borderRight =
                    c === 2 || c === 5
                      ? 'border-r-2 border-r-slate-900'
                      : c < 8
                        ? 'border-r border-r-slate-200'
                        : '';
                  const borderBottom =
                    r === 2 || r === 5
                      ? 'border-b-2 border-b-slate-900'
                      : r < 8
                        ? 'border-b border-b-slate-200'
                        : '';

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => {
                        soundFx.click(soundEnabled);
                        setSelectedCell([r, c]);
                      }}
                      className={`relative flex items-center justify-center transition-colors cursor-pointer focus:outline-none ${borderRight} ${borderBottom} ${
                        isSelected
                          ? 'bg-emerald-800 text-white'
                          : hasConflict
                            ? 'bg-red-50 text-red-700'
                            : sameDigit
                              ? 'bg-emerald-100/80 text-slate-900'
                              : sameLineOrBox
                                ? 'bg-[#F6F4EF] text-slate-900'
                                : 'bg-white text-slate-900'
                      }`}
                      aria-label={`Row ${r + 1} Column ${c + 1} ${
                        cell.value ? `value ${cell.value}` : 'empty'
                      }`}
                    >
                      {cell.value > 0 ? (
                        <span
                          className={`text-lg sm:text-xl font-mono tabular-nums ${
                            cell.given ? 'font-bold' : 'font-medium'
                          } ${
                            isSelected
                              ? 'text-white'
                              : hasConflict
                                ? 'text-red-600'
                                : cell.given
                                  ? 'text-slate-900'
                                  : 'text-emerald-800'
                          }`}
                        >
                          {cell.value}
                        </span>
                      ) : cell.notes.length > 0 ? (
                        <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 text-[9px] sm:text-[10px] font-mono leading-none">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                            <span
                              key={n}
                              className={`flex items-center justify-center ${
                                isSelected ? 'text-white/85' : 'text-slate-500'
                              }`}
                            >
                              {cell.notes.includes(n) ? n : ''}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            {playState === 'VICTORY' && (
              <div className="absolute inset-0 bg-slate-950/65 flex items-center justify-center p-6">
                <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                  <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Sudoku Solved
                  </h2>
                  <p className="text-xs text-slate-600 font-mono capitalize tabular-nums">
                    {difficulty} · {formatDuration(elapsedSeconds)}
                  </p>
                  <button
                    type="button"
                    onClick={() => startNewGame(difficulty)}
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                  >
                    Play Another Puzzle
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Controls & Number Pad */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
              Undo
            </button>

            <button
              type="button"
              onClick={() => applyDigit(0)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
            >
              <Eraser className="w-4 h-4" />
              Erase
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setNotesMode((prev) => !prev);
              }}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                notesMode
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-[#F6F4EF] text-slate-700 border-slate-200 hover:bg-[#EAE6DC]'
              }`}
            >
              <Pencil className="w-4 h-4" />
              Notes {notesMode ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              onClick={handleHint}
              disabled={playState === 'VICTORY'}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-amber-600" />
              Hint
            </button>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">
              {notesMode
                ? 'Pencil Notes Pad (Toggle candidates)'
                : 'Number Pad'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const done = digitCounts[num] >= 9;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => applyDigit(num)}
                    className={`py-3 px-4 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      done && !notesMode
                        ? 'bg-slate-50 border-slate-200 text-slate-400'
                        : 'bg-[#F6F4EF] hover:bg-[#EAE6DC] border-slate-200 text-slate-900'
                    }`}
                  >
                    <span className="text-xl font-mono font-semibold tabular-nums">
                      {num}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                      {Math.max(0, 9 - (digitCounts[num] || 0))} left
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={checkConflicts}
                onChange={(e) => setCheckConflicts(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-800 focus:ring-emerald-800"
              />
              Highlight mistakes automatically
            </label>

            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                startNewGame(difficulty);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Board
            </button>
          </div>
        </div>
      </div>
      <HowToPlayModal
        gameId="sudoku"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
