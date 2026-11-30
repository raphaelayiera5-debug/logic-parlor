import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  Plus,
  RotateCcw,
  Shuffle,
  Undo2,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

type SortDifficulty = 'easy' | 'medium' | 'hard';

const TUBE_CAPACITY = 4;

interface TokenSpec {
  id: string;
  label: string;
  bg: string;
  text: string;
  border: string;
}

const TOKEN_TYPES: TokenSpec[] = [
  { id: 'A', label: 'A', bg: 'bg-emerald-700', text: 'text-white', border: 'border-emerald-900' },
  { id: 'B', label: 'B', bg: 'bg-amber-400', text: 'text-amber-950', border: 'border-amber-600' },
  { id: 'C', label: 'C', bg: 'bg-sky-600', text: 'text-white', border: 'border-sky-800' },
  { id: 'D', label: 'D', bg: 'bg-rose-600', text: 'text-white', border: 'border-rose-800' },
  { id: 'E', label: 'E', bg: 'bg-violet-600', text: 'text-white', border: 'border-violet-800' },
  { id: 'F', label: 'F', bg: 'bg-orange-500', text: 'text-white', border: 'border-orange-700' },
  { id: 'G', label: 'G', bg: 'bg-teal-600', text: 'text-white', border: 'border-teal-800' },
  { id: 'H', label: 'H', bg: 'bg-slate-800', text: 'text-white', border: 'border-slate-950' },
];

function isTubeComplete(tube: string[]): boolean {
  return (
    tube.length === TUBE_CAPACITY && tube.every((token) => token === tube[0])
  );
}

function isBoardSolved(tubes: string[][]): boolean {
  return tubes.every((tube) => tube.length === 0 || isTubeComplete(tube));
}

function generateSortingDeal(difficulty: SortDifficulty): string[][] {
  const colorCount =
    difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 8;
  const emptyTubes = 2;

  const pool: string[] = [];
  for (let i = 0; i < colorCount; i++) {
    for (let k = 0; k < TUBE_CAPACITY; k++) {
      pool.push(TOKEN_TYPES[i].id);
    }
  }

  let tubes: string[][] = [];
  do {
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    tubes = [];
    for (let t = 0; t < colorCount; t++) {
      tubes.push(shuffled.slice(t * TUBE_CAPACITY, (t + 1) * TUBE_CAPACITY));
    }
    for (let e = 0; e < emptyTubes; e++) {
      tubes.push([]);
    }
  } while (tubes.some((t) => isTubeComplete(t)));

  return tubes;
}

function canPour(fromTube: string[], toTube: string[]): boolean {
  if (fromTube.length === 0) return false;
  if (toTube.length >= TUBE_CAPACITY) return false;
  if (toTube.length === 0) return true;
  return fromTube[fromTube.length - 1] === toTube[toTube.length - 1];
}

interface SortingGameProps {
  soundEnabled: boolean;
  onSolved: (difficulty: SortDifficulty, moves: number) => void;
  bestMoves: Record<string, number>;
}

export function SortingGame({
  soundEnabled,
  onSolved,
  bestMoves,
}: SortingGameProps) {
  const [difficulty, setDifficulty] = useState<SortDifficulty>('medium');
  const [initialTubes, setInitialTubes] = useState<string[][]>(() =>
    generateSortingDeal('medium')
  );
  const [tubes, setTubes] = useState<string[][]>(initialTubes);
  const [selectedTubeIdx, setSelectedTubeIdx] = useState<number | null>(null);
  const [history, setHistory] = useState<string[][][]>([]);
  const [moves, setMoves] = useState(0);
  const [usedExtraTube, setUsedExtraTube] = useState(false);
  const [hintMove, setHintMove] = useState<[number, number] | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [showHelp, setShowHelp] = useState(false);

  const victoryRecordedRef = useRef(false);

  const startNewDeal = useCallback((nextDiff: SortDifficulty) => {
    const deal = generateSortingDeal(nextDiff);
    setDifficulty(nextDiff);
    setInitialTubes(deal);
    setTubes(deal.map((t) => [...t]));
    setSelectedTubeIdx(null);
    setHistory([]);
    setMoves(0);
    setUsedExtraTube(false);
    setHintMove(null);
    setElapsedSeconds(0);
    setPlayState('PLAYING');
    victoryRecordedRef.current = false;
  }, []);

  useEffect(() => {
    if (playState !== 'PLAYING') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [playState]);

  const completedTubeCount = useMemo(
    () => tubes.filter((t) => isTubeComplete(t)).length,
    [tubes]
  );

  useEffect(() => {
    if (isBoardSolved(tubes) && !victoryRecordedRef.current) {
      victoryRecordedRef.current = true;
      setPlayState('VICTORY');
      soundFx.victory(soundEnabled);
      onSolved(difficulty, moves);
    }
  }, [tubes, difficulty, moves, onSolved, soundEnabled]);

  function handleTubeClick(idx: number) {
    if (playState !== 'PLAYING') return;
    setHintMove(null);

    if (selectedTubeIdx === null) {
      if (tubes[idx].length === 0) return;
      soundFx.click(soundEnabled);
      setSelectedTubeIdx(idx);
      return;
    }

    if (selectedTubeIdx === idx) {
      soundFx.click(soundEnabled);
      setSelectedTubeIdx(null);
      return;
    }

    const fromTube = tubes[selectedTubeIdx];
    const toTube = tubes[idx];

    if (!canPour(fromTube, toTube)) {
      // Switch selection if clicking another non-empty tube, else error
      if (toTube.length > 0 && toTube.length < TUBE_CAPACITY) {
        soundFx.click(soundEnabled);
        setSelectedTubeIdx(idx);
      } else {
        soundFx.error(soundEnabled);
        setSelectedTubeIdx(null);
      }
      return;
    }

    const movingToken = fromTube[fromTube.length - 1];
    const nextTubes = tubes.map((t) => [...t]);

    // Move consecutive matching top tokens while space remains
    let movedCount = 0;
    while (
      nextTubes[selectedTubeIdx].length > 0 &&
      nextTubes[selectedTubeIdx][nextTubes[selectedTubeIdx].length - 1] ===
        movingToken &&
      nextTubes[idx].length < TUBE_CAPACITY
    ) {
      const popped = nextTubes[selectedTubeIdx].pop()!;
      nextTubes[idx].push(popped);
      movedCount++;
    }

    if (movedCount > 0) {
      if (isTubeComplete(nextTubes[idx])) {
        soundFx.match(soundEnabled);
      } else {
        soundFx.snap(soundEnabled);
      }
      setHistory((prev) => [...prev.slice(-40), tubes.map((t) => [...t])]);
      setTubes(nextTubes);
      setMoves((m) => m + 1);
    }
    setSelectedTubeIdx(null);
  }

  function handleUndo() {
    if (history.length === 0 || playState !== 'PLAYING') return;
    soundFx.click(soundEnabled);
    setTubes(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setSelectedTubeIdx(null);
    setMoves((m) => Math.max(0, m - 1));
  }

  function handleRestartDeal() {
    soundFx.click(soundEnabled);
    setTubes(initialTubes.map((t) => [...t]));
    setSelectedTubeIdx(null);
    setHistory([]);
    setMoves(0);
    setUsedExtraTube(false);
    setHintMove(null);
    setElapsedSeconds(0);
    setPlayState('PLAYING');
    victoryRecordedRef.current = false;
  }

  function handleAddBufferTube() {
    if (usedExtraTube || playState !== 'PLAYING') return;
    soundFx.flip(soundEnabled);
    setTubes((prev) => [...prev, []]);
    setUsedExtraTube(true);
  }

  function handleHint() {
    if (playState !== 'PLAYING') return;
    // Prioritize pouring into non-empty matching tubes first, then empty tubes
    for (let pass = 0; pass < 2; pass++) {
      for (let from = 0; from < tubes.length; from++) {
        if (tubes[from].length === 0 || isTubeComplete(tubes[from])) continue;
        // Avoid pointless move of a uniform partial tube into an empty tube
        const allSame = tubes[from].every((tok) => tok === tubes[from][0]);
        for (let to = 0; to < tubes.length; to++) {
          if (from === to) continue;
          if (pass === 0 && tubes[to].length === 0) continue;
          if (pass === 1 && allSame && tubes[to].length === 0) continue;
          if (canPour(tubes[from], tubes[to])) {
            soundFx.flip(soundEnabled);
            setHintMove([from, to]);
            setSelectedTubeIdx(from);
            return;
          }
        }
      }
    }
    soundFx.error(soundEnabled);
  }

  const tokenMap = useMemo(
    () => new Map(TOKEN_TYPES.map((t) => [t.id, t])),
    []
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Token Sorting Problem
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Sort tokens so each stack holds 4 matching letters. You may only
            place onto an empty stack or matching top token.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Sorted{' '}
              <strong className="font-mono text-slate-900">
                {completedTubeCount}/
                {difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 8}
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
            {bestMoves[difficulty] !== undefined && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Best{' '}
                  <strong className="font-mono text-emerald-800">
                    {bestMoves[difficulty]} moves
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
              aria-label="Sorting puzzle difficulty"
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
                    startNewDeal(item.id);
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

      {/* Main Sorting Board */}
      <div className="relative bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col items-center">
        <div className="flex flex-wrap items-end justify-center gap-4 sm:gap-6 py-4 max-w-4xl">
          {tubes.map((tube, idx) => {
            const isSelected = selectedTubeIdx === idx;
            const isHintSource = hintMove?.[0] === idx;
            const isHintTarget = hintMove?.[1] === idx;
            const complete = isTubeComplete(tube);

            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleTubeClick(idx)}
                className={`relative w-16 sm:w-[72px] h-52 sm:h-56 p-2 rounded-b-3xl rounded-t-lg border-2 flex flex-col-reverse gap-1.5 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-800 ${
                  complete
                    ? 'bg-emerald-50/70 border-emerald-600'
                    : isSelected
                      ? 'bg-[#F6F4EF] border-slate-900 -translate-y-2'
                      : isHintTarget
                        ? 'bg-amber-50 border-amber-500'
                        : isHintSource
                          ? 'bg-amber-50 border-amber-500 -translate-y-1'
                          : 'bg-[#F6F4EF] border-slate-300 hover:border-slate-500'
                }`}
                aria-label={`Tube ${idx + 1} with ${tube.length} tokens`}
              >
                {tube.map((tokId, tIdx) => {
                  const spec = tokenMap.get(tokId)!;
                  const isTopLifted = isSelected && tIdx === tube.length - 1;
                  return (
                    <div
                      key={`${tIdx}-${tokId}`}
                      className={`w-full h-10 sm:h-11 rounded-full border flex items-center justify-center font-mono text-sm font-bold transition-transform ${
                        spec.bg
                      } ${spec.text} ${spec.border} ${
                        isTopLifted ? '-translate-y-2 shadow-sm' : ''
                      }`}
                    >
                      {spec.label}
                    </div>
                  );
                })}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6 pt-5 border-t border-slate-100 w-full">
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
            onClick={handleHint}
            disabled={playState !== 'PLAYING'}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
            Hint
          </button>

          <button
            type="button"
            onClick={handleAddBufferTube}
            disabled={usedExtraTube || playState !== 'PLAYING'}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Extra Stack
          </button>

          <button
            type="button"
            onClick={handleRestartDeal}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart Deal
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              startNewDeal(difficulty);
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            New Deal
          </button>
        </div>

        {playState === 'VICTORY' && (
          <div className="absolute inset-0 bg-slate-950/65 rounded-xl flex items-center justify-center p-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
              <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
              <h2 className="font-display text-xl font-semibold text-slate-900">
                All Stacks Sorted
              </h2>
              <p className="text-xs text-slate-600 font-mono capitalize tabular-nums">
                {difficulty} · {moves} moves · {formatDuration(elapsedSeconds)}
              </p>
              <button
                type="button"
                onClick={() => startNewDeal(difficulty)}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
              >
                Next Sorting Puzzle
              </button>
            </div>
          </div>
        )}
      </div>
      <HowToPlayModal
        gameId="sorting"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
