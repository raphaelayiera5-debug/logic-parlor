import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  CheckCircle2,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  Square,
  Undo2,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';
import {
  CURATED_JAM_LEVELS,
  generateRandomJamLevel,
  getSlideBounds,
  solveTrafficJamBFS,
  type JamDifficulty,
  type JamLevel,
  type JamVehicle,
  type SolverStep,
} from './trafficData';
import { TrafficIntersectionSim } from './TrafficIntersectionSim';

type TrafficMode = 'jam' | 'simulation';

interface TrafficJamGameProps {
  soundEnabled: boolean;
  onSolved: (difficulty: JamDifficulty, moves: number) => void;
  bestMoves: Record<string, number>;
}

interface DragSession {
  vehicleId: string;
  startPointer: number;
  startPos: number;
  minPos: number;
  maxPos: number;
  currentFloatPos: number;
  cellPx: number;
  moved: boolean;
}

function VehicleArtwork({
  vehicle,
  isSelected,
  isMoving,
  isBumped,
}: {
  vehicle: JamVehicle;
  isSelected: boolean;
  isMoving: boolean;
  isBumped: boolean;
}) {
  const isH = vehicle.orientation === 'H';
  const vbW = isH ? vehicle.length * 100 : 100;
  const vbH = isH ? 100 : vehicle.length * 100;

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className="w-full h-full overflow-visible select-none pointer-events-none"
      aria-hidden="true"
    >
      <g
        transform={
          isH ? undefined : `translate(0, ${vbH}) rotate(-90)`
        }
      >
        {/* Main chassis */}
        <rect
          x="7"
          y="12"
          width={vehicle.length * 100 - 14}
          height="76"
          rx="16"
          fill={vehicle.color}
          stroke={isSelected ? '#ffffff' : '#0f172a'}
          strokeWidth={isSelected ? '5' : '3'}
        />

        {/* Wheels */}
        <rect x="26" y="7" width="30" height="8" rx="3" fill="#0f172a" />
        <rect
          x={vehicle.length * 100 - 58}
          y="7"
          width="30"
          height="8"
          rx="3"
          fill="#0f172a"
        />
        <rect x="26" y="85" width="30" height="8" rx="3" fill="#0f172a" />
        <rect
          x={vehicle.length * 100 - 58}
          y="85"
          width="30"
          height="8"
          rx="3"
          fill="#0f172a"
        />

        {/* Style-specific cabin & details */}
        {vehicle.style === 'truck' ? (
          <>
            <rect
              x="16"
              y="18"
              width={vehicle.length * 100 - 82}
              height="64"
              rx="6"
              fill="#f1f5f9"
              stroke="#cbd5e1"
              strokeWidth="2"
            />
            {[0, 1, 2, 3].map((i) => (
              <line
                key={i}
                x1={38 + i * 42}
                y1="22"
                x2={38 + i * 42}
                y2="78"
                stroke="#cbd5e1"
                strokeWidth="2.5"
              />
            ))}
            <rect
              x={vehicle.length * 100 - 54}
              y="21"
              width="24"
              height="58"
              rx="6"
              fill="#1e293b"
            />
          </>
        ) : vehicle.style === 'bus' ? (
          <>
            <rect
              x="22"
              y="20"
              width={vehicle.length * 100 - 70}
              height="60"
              rx="8"
              fill="rgba(255,255,255,0.22)"
            />
            <rect
              x="56"
              y="32"
              width="48"
              height="36"
              rx="5"
              fill="rgba(255,255,255,0.38)"
            />
            <rect
              x="148"
              y="32"
              width="48"
              height="36"
              rx="5"
              fill="rgba(255,255,255,0.38)"
            />
            <rect
              x={vehicle.length * 100 - 40}
              y="20"
              width="20"
              height="60"
              rx="5"
              fill="#e0f2fe"
            />
          </>
        ) : (
          <>
            {/* Cabin & windshields */}
            <rect
              x="36"
              y="22"
              width={vehicle.length * 100 - 82}
              height="56"
              rx="10"
              fill="rgba(15, 23, 42, 0.25)"
            />
            <rect
              x={vehicle.length * 100 - 66}
              y="23"
              width="28"
              height="54"
              rx="7"
              fill="#1e293b"
            />
            <rect
              x="26"
              y="25"
              width="18"
              height="50"
              rx="5"
              fill="#1e293b"
            />

            {vehicle.style === 'target' && (
              <>
                <rect
                  x="14"
                  y="41"
                  width={vehicle.length * 100 - 30}
                  height="6"
                  fill="#ffffff"
                  opacity="0.88"
                />
                <rect
                  x="14"
                  y="53"
                  width={vehicle.length * 100 - 30}
                  height="6"
                  fill="#ffffff"
                  opacity="0.88"
                />
              </>
            )}

            {vehicle.style === 'taxi' && (
              <rect
                x="86"
                y="34"
                width="18"
                height="32"
                rx="4"
                fill="#0f172a"
                stroke="#fef08a"
                strokeWidth="2"
              />
            )}

            {vehicle.style === 'police' && (
              <>
                <rect
                  x="62"
                  y="14"
                  width="64"
                  height="72"
                  rx="4"
                  fill="#f8fafc"
                />
                <rect x="86" y="24" width="14" height="24" rx="3" fill="#ef4444" />
                <rect x="86" y="52" width="14" height="24" rx="3" fill="#3b82f6" />
              </>
            )}
          </>
        )}

        {/* Headlights */}
        <rect
          x={vehicle.length * 100 - 13}
          y="18"
          width="7"
          height="15"
          rx="3"
          fill={isMoving || isSelected ? '#fef08a' : '#fde047'}
        />
        <rect
          x={vehicle.length * 100 - 13}
          y="67"
          width="7"
          height="15"
          rx="3"
          fill={isMoving || isSelected ? '#fef08a' : '#fde047'}
        />

        {/* Brake / Taillights */}
        <rect
          x="6"
          y="18"
          width="6"
          height="15"
          rx="2"
          fill={isBumped ? '#ff3b3b' : '#991b1b'}
        />
        <rect
          x="6"
          y="67"
          width="6"
          height="15"
          rx="2"
          fill={isBumped ? '#ff3b3b' : '#991b1b'}
        />
      </g>
    </svg>
  );
}

export function TrafficJamGame({
  soundEnabled,
  onSolved,
  bestMoves,
}: TrafficJamGameProps) {
  const [mode, setMode] = useState<TrafficMode>('jam');
  const [difficulty, setDifficulty] = useState<JamDifficulty>('easy');
  const [levelIdx, setLevelIdx] = useState(0);
  const [activeLevel, setActiveLevel] = useState<JamLevel>(
    () => CURATED_JAM_LEVELS.easy[0]
  );
  const [vehicles, setVehicles] = useState<JamVehicle[]>(() =>
    CURATED_JAM_LEVELS.easy[0].vehicles.map((v) => ({ ...v }))
  );
  const [history, setHistory] = useState<JamVehicle[][]>([]);
  const [moves, setMoves] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>('T');
  const [hintStep, setHintStep] = useState<SolverStep | null>(null);
  const [isAutoSolving, setIsAutoSolving] = useState(false);
  const [usedAutoSolve, setUsedAutoSolve] = useState(false);
  const [exitingCar, setExitingCar] = useState(false);
  const [bumpedId, setBumpedId] = useState<string | null>(null);
  const [dragVisual, setDragVisual] = useState<{
    id: string;
    pos: number;
  } | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [showHelp, setShowHelp] = useState(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const victoryRecordedRef = useRef(false);
  const autoTimerRef = useRef<number | null>(null);
  const vehiclesRef = useRef<JamVehicle[]>(vehicles);
  const movesRef = useRef<number>(moves);

  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  useEffect(() => {
    movesRef.current = moves;
  }, [moves]);

  const stopAutoSolve = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setIsAutoSolving(false);
  }, []);

  const loadLevel = useCallback(
    (level: JamLevel, nextIdx: number, nextDiff: JamDifficulty) => {
      stopAutoSolve();
      const fresh = level.vehicles.map((v) => ({ ...v }));
      vehiclesRef.current = fresh;
      movesRef.current = 0;
      setDifficulty(nextDiff);
      setLevelIdx(nextIdx);
      setActiveLevel(level);
      setVehicles(fresh);
      setHistory([]);
      setMoves(0);
      setSelectedId('T');
      setHintStep(null);
      setUsedAutoSolve(false);
      setExitingCar(false);
      setBumpedId(null);
      setDragVisual(null);
      setElapsedSeconds(0);
      setPlayState('PLAYING');
      victoryRecordedRef.current = false;
    },
    [stopAutoSolve]
  );

  useEffect(() => {
    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (mode !== 'jam' || playState !== 'PLAYING') return;
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [mode, playState]);

  const applyVehicleMove = useCallback(
    (vehicleId: string, toPos: number, countAsMove = true) => {
      const prev = vehiclesRef.current;
      const target = prev.find((v) => v.id === vehicleId);
      if (!target) return;
      const currentPos = target.orientation === 'H' ? target.col : target.row;
      if (currentPos === toPos) return;

      const { minPos, maxPos } = getSlideBounds(prev, vehicleId);
      const clamped = Math.max(minPos, Math.min(maxPos, toPos));
      if (clamped === currentPos) return;

      const next = prev.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              row: v.orientation === 'V' ? clamped : v.row,
              col: v.orientation === 'H' ? clamped : v.col,
            }
          : v
      );

      vehiclesRef.current = next;
      setVehicles(next);

      const nextMoves = countAsMove ? movesRef.current + 1 : movesRef.current;
      if (countAsMove) {
        movesRef.current = nextMoves;
        setHistory((h) => [...h.slice(-40), prev.map((v) => ({ ...v }))]);
        setMoves(nextMoves);
      }
      setHintStep(null);
      soundFx.snap(soundEnabled);

      const movedTarget = next.find((v) => v.id === 'T');
      if (movedTarget && movedTarget.col === 4 && !victoryRecordedRef.current) {
        victoryRecordedRef.current = true;
        stopAutoSolve();
        setExitingCar(true);
        window.setTimeout(() => {
          setPlayState('VICTORY');
          soundFx.victory(soundEnabled);
          onSolved(difficulty, nextMoves);
        }, 420);
      }
    },
    [difficulty, onSolved, soundEnabled, stopAutoSolve]
  );

  const nudgeSelected = useCallback(
    (delta: number) => {
      if (playState !== 'PLAYING' || !selectedId || isAutoSolving) return;
      const car = vehicles.find((v) => v.id === selectedId);
      if (!car) return;
      const curPos = car.orientation === 'H' ? car.col : car.row;
      const { minPos, maxPos } = getSlideBounds(vehicles, car.id);
      const nextPos = curPos + delta;
      if (nextPos < minPos || nextPos > maxPos) {
        soundFx.horn(soundEnabled);
        setBumpedId(car.id);
        window.setTimeout(() => setBumpedId(null), 260);
        return;
      }
      applyVehicleMove(car.id, nextPos);
    },
    [applyVehicleMove, isAutoSolving, playState, selectedId, soundEnabled, vehicles]
  );

  // Keyboard arrow / WASD movement for selected vehicle
  useEffect(() => {
    if (mode !== 'jam') return;
    function onKeyDown(e: KeyboardEvent) {
      if (playState !== 'PLAYING' || !selectedId || isAutoSolving) return;
      const car = vehicles.find((v) => v.id === selectedId);
      if (!car) return;

      if (car.orientation === 'H') {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          nudgeSelected(-1);
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          nudgeSelected(1);
        }
      } else {
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
          e.preventDefault();
          nudgeSelected(-1);
        } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
          e.preventDefault();
          nudgeSelected(1);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAutoSolving, mode, nudgeSelected, playState, selectedId, vehicles]);

  // Pointer drag handlers
  function handleVehiclePointerDown(
    e: React.PointerEvent<HTMLButtonElement>,
    car: JamVehicle
  ) {
    if (playState !== 'PLAYING' || isAutoSolving || exitingCar) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(car.id);
    setHintStep(null);

    const boardEl = boardRef.current;
    if (!boardEl) return;
    const rect = boardEl.getBoundingClientRect();
    const cellPx = rect.width / 6;
    const startPos = car.orientation === 'H' ? car.col : car.row;
    const { minPos, maxPos } = getSlideBounds(vehicles, car.id);

    dragRef.current = {
      vehicleId: car.id,
      startPointer: car.orientation === 'H' ? e.clientX : e.clientY,
      startPos,
      minPos,
      maxPos,
      currentFloatPos: startPos,
      cellPx,
      moved: false,
    };
  }

  function handleVehiclePointerMove(
    e: React.PointerEvent<HTMLButtonElement>,
    car: JamVehicle
  ) {
    const drag = dragRef.current;
    if (!drag || drag.vehicleId !== car.id) return;

    const pointer = car.orientation === 'H' ? e.clientX : e.clientY;
    const deltaCells = (pointer - drag.startPointer) / drag.cellPx;
    if (Math.abs(deltaCells) > 0.08) drag.moved = true;

    const rawFloat = drag.startPos + deltaCells;
    const clamped = Math.max(drag.minPos, Math.min(drag.maxPos, rawFloat));
    if (
      (rawFloat < drag.minPos - 0.12 || rawFloat > drag.maxPos + 0.12) &&
      drag.minPos === drag.maxPos
    ) {
      setBumpedId(car.id);
    } else {
      setBumpedId(null);
    }

    drag.currentFloatPos = clamped;
    setDragVisual({ id: car.id, pos: clamped });
  }

  function handleVehiclePointerUp(car: JamVehicle) {
    const drag = dragRef.current;
    if (!drag || drag.vehicleId !== car.id) return;

    const snapped = Math.round(drag.currentFloatPos);
    const finalPos = Math.max(drag.minPos, Math.min(drag.maxPos, snapped));
    const wasBlocked = drag.moved && drag.minPos === drag.maxPos;

    dragRef.current = null;
    setDragVisual(null);
    setBumpedId(null);

    if (wasBlocked) {
      soundFx.horn(soundEnabled);
    } else if (finalPos !== drag.startPos) {
      applyVehicleMove(car.id, finalPos);
    } else {
      soundFx.click(soundEnabled);
    }
  }

  function handleUndo() {
    if (history.length === 0 || playState !== 'PLAYING' || isAutoSolving) return;
    soundFx.click(soundEnabled);
    setVehicles(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setMoves((m) => Math.max(0, m - 1));
    setHintStep(null);
  }

  function handleHint() {
    if (playState !== 'PLAYING' || isAutoSolving) return;
    const steps = solveTrafficJamBFS(vehicles, 12000);
    if (!steps || steps.length === 0) {
      soundFx.error(soundEnabled);
      return;
    }
    soundFx.flip(soundEnabled);
    setHintStep(steps[0]);
    setSelectedId(steps[0].vehicleId);
  }

  function handleToggleAutoSolve() {
    if (isAutoSolving) {
      stopAutoSolve();
      return;
    }
    if (playState !== 'PLAYING') return;

    const steps = solveTrafficJamBFS(vehicles, 15000);
    if (!steps || steps.length === 0) {
      soundFx.error(soundEnabled);
      return;
    }

    setIsAutoSolving(true);
    setUsedAutoSolve(true);
    setHintStep(null);

    let stepIdx = 0;
    const runNext = () => {
      if (stepIdx >= steps.length) {
        setIsAutoSolving(false);
        return;
      }
      const step = steps[stepIdx++];
      setSelectedId(step.vehicleId);
      applyVehicleMove(step.vehicleId, step.toPos);
      if (stepIdx < steps.length) {
        autoTimerRef.current = window.setTimeout(runNext, 340);
      } else {
        setIsAutoSolving(false);
      }
    };
    autoTimerRef.current = window.setTimeout(runNext, 220);
  }

  function handleNextLevel() {
    const bank = CURATED_JAM_LEVELS[difficulty];
    const nextIdx = (levelIdx + 1) % bank.length;
    loadLevel(bank[nextIdx], nextIdx, difficulty);
  }

  const selectedCar = useMemo(
    () => vehicles.find((v) => v.id === selectedId) || null,
    [vehicles, selectedId]
  );

  const selectedBounds = useMemo(
    () =>
      selectedCar
        ? getSlideBounds(vehicles, selectedCar.id)
        : { minPos: 0, maxPos: 0 },
    [vehicles, selectedCar]
  );

  const targetCar = vehicles.find((v) => v.id === 'T');
  const exitClear = useMemo(() => {
    if (!targetCar) return false;
    const bounds = getSlideBounds(vehicles, 'T');
    return bounds.maxPos === 4;
  }, [vehicles, targetCar]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Traffic Jam Sort Out &amp; Vehicle Simulation
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'jam'
              ? 'Slide blocking vehicles along their lanes to clear an exit path for the red sports car.'
              : 'Orchestrate 4-way intersection signals in real time to clear rush-hour vehicle queues without gridlock.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {mode === 'jam' && (
            <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
              <span>
                Level{' '}
                <strong className="font-mono text-slate-900">
                  {activeLevel.name}
                </strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                Moves{' '}
                <strong className="font-mono text-slate-900">{moves}</strong>
                <span className="text-slate-400 font-mono">
                  {' '}
                  / Par {activeLevel.optimalMoves}
                </span>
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
          )}

          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="Traffic game mode"
            className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
          >
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setMode('jam');
              }}
              aria-pressed={mode === 'jam'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'jam'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Jam Escape
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                stopAutoSolve();
                setMode('simulation');
              }}
              aria-pressed={mode === 'simulation'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'simulation'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Intersection Sim
            </button>
          </div>

          {/* Difficulty Toggle */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">
              Difficulty
            </span>
            <div
              role="group"
              aria-label="Traffic difficulty"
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
                    if (mode === 'jam') {
                      loadLevel(CURATED_JAM_LEVELS[item.id][0], 0, item.id);
                    } else {
                      setDifficulty(item.id);
                    }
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

      {mode === 'simulation' ? (
        <TrafficIntersectionSim
          soundEnabled={soundEnabled}
          difficulty={difficulty}
          onWaveComplete={(diff, cleared) => {
            onSolved(diff, cleared);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Parking Lot Jam Board */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col items-center relative overflow-hidden">
            <div className="w-full max-w-[460px] relative pr-7">
              {/* Outer Curb Frame */}
              <div className="p-2.5 bg-slate-300 rounded-xl border-2 border-slate-400 relative">
                {/* Exit Opening on Row 2 Right */}
                <div
                  className="absolute -right-7 top-[34.5%] h-[15.2%] w-10 bg-slate-800 border-y-2 border-slate-400 flex items-center justify-end pr-1.5"
                  aria-hidden="true"
                >
                  <div
                    className={`w-1.5 h-full rounded-full transition-transform duration-300 origin-bottom ${
                      exitClear || exitingCar
                        ? 'bg-emerald-400 -rotate-45 -translate-y-4'
                        : 'bg-amber-400'
                    }`}
                  />
                </div>

                {/* Exit Text Marker */}
                <div
                  className="absolute -right-11 top-[39%] text-[10px] font-mono font-bold text-emerald-800 tracking-wider uppercase"
                  aria-hidden="true"
                >
                  EXIT
                </div>

                {/* 6x6 Asphalt Lot */}
                <div
                  ref={boardRef}
                  className="relative aspect-square w-full bg-[#2a3342] rounded-lg overflow-hidden select-none touch-none"
                >
                  {/* Parking Grid Lines */}
                  <div className="absolute inset-0 grid grid-cols-6 grid-rows-6 pointer-events-none">
                    {Array.from({ length: 36 }, (_, idx) => {
                      const r = Math.floor(idx / 6);
                      return (
                        <div
                          key={idx}
                          className={`border border-slate-600/45 ${
                            r === 2 ? 'bg-amber-400/5' : ''
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Exit Lane Dashed Center Stripe */}
                  <div
                    className="absolute left-0 right-0 top-[41.66%] h-0 border-t-2 border-dashed border-amber-400/40 pointer-events-none"
                    aria-hidden="true"
                  />

                  {/* Hint Ghost Target Indicator */}
                  {hintStep &&
                    (() => {
                      const hCar = vehicles.find(
                        (v) => v.id === hintStep.vehicleId
                      );
                      if (!hCar) return null;
                      const r = hCar.orientation === 'V' ? hintStep.toPos : hCar.row;
                      const c = hCar.orientation === 'H' ? hintStep.toPos : hCar.col;
                      return (
                        <div
                          className="absolute pointer-events-none border-2 border-dashed border-amber-300 bg-amber-300/15 rounded-lg transition-all"
                          style={{
                            left: `${(c / 6) * 100}%`,
                            top: `${(r / 6) * 100}%`,
                            width: `${
                              ((hCar.orientation === 'H' ? hCar.length : 1) / 6) *
                              100
                            }%`,
                            height: `${
                              ((hCar.orientation === 'V' ? hCar.length : 1) / 6) *
                              100
                            }%`,
                          }}
                        />
                      );
                    })()}

                  {/* Vehicles */}
                  {vehicles.map((car) => {
                    const isDragged = dragVisual?.id === car.id;
                    const displayRow =
                      car.orientation === 'V' && isDragged
                        ? dragVisual.pos
                        : car.row;
                    const displayCol =
                      car.orientation === 'H' && isDragged
                        ? dragVisual.pos
                        : car.id === 'T' && exitingCar
                          ? 6.3
                          : car.col;

                    const isSelected = selectedId === car.id;
                    const isHinted = hintStep?.vehicleId === car.id;

                    return (
                      <button
                        key={car.id}
                        type="button"
                        onPointerDown={(e) => handleVehiclePointerDown(e, car)}
                        onPointerMove={(e) => handleVehiclePointerMove(e, car)}
                        onPointerUp={() => handleVehiclePointerUp(car)}
                        onPointerCancel={() => handleVehiclePointerUp(car)}
                        style={{
                          left: `${(displayCol / 6) * 100}%`,
                          top: `${(displayRow / 6) * 100}%`,
                          width: `${
                            ((car.orientation === 'H' ? car.length : 1) / 6) * 100
                          }%`,
                          height: `${
                            ((car.orientation === 'V' ? car.length : 1) / 6) * 100
                          }%`,
                          transition: isDragged
                            ? 'none'
                            : exitingCar && car.id === 'T'
                              ? 'left 420ms cubic-bezier(0.22, 1, 0.36, 1)'
                              : 'left 160ms cubic-bezier(0.16, 1, 0.3, 1), top 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                        className={`absolute p-1 cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-amber-400 rounded-lg ${
                          isHinted ? 'ring-2 ring-amber-400 z-20' : isSelected ? 'z-10' : 'z-0'
                        }`}
                        aria-label={`${
                          car.id === 'T' ? 'Target red car' : `Vehicle ${car.id}`
                        }, ${car.orientation === 'H' ? 'horizontal' : 'vertical'}`}
                      >
                        <VehicleArtwork
                          vehicle={car}
                          isSelected={isSelected}
                          isMoving={isDragged || (car.id === 'T' && exitingCar)}
                          isBumped={bumpedId === car.id}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {playState === 'VICTORY' && (
              <div className="absolute inset-0 bg-slate-950/65 rounded-xl flex items-center justify-center p-6 z-30">
                <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                  <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Traffic Jam Cleared
                  </h2>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    {activeLevel.name} · {moves} moves (Par{' '}
                    {activeLevel.optimalMoves}) · {formatDuration(elapsedSeconds)}
                  </p>
                  {usedAutoSolve && (
                    <p className="text-[11px] text-slate-500">
                      Cleared with Auto-Simulate assist.
                    </p>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        loadLevel(activeLevel, levelIdx, difficulty)
                      }
                      className="flex-1 py-2 px-3 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
                    >
                      Replay
                    </button>
                    <button
                      type="button"
                      onClick={handleNextLevel}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                    >
                      Next Jam
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Controls & Vehicle Dispatcher */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            {/* Curated Level Switcher */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Traffic Scenario
                </span>
                <span className="font-mono text-slate-500">
                  Par {activeLevel.optimalMoves} moves
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CURATED_JAM_LEVELS[difficulty].map((lvl, idx) => {
                  const active = activeLevel.id === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        soundFx.click(soundEnabled);
                        loadLevel(lvl, idx, difficulty);
                      }}
                      className={`py-2 px-2 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-[#F6F4EF] text-slate-700 border-slate-200 hover:bg-[#EAE6DC]'
                      }`}
                    >
                      #{idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Vehicle Directional Pad */}
            <div className="p-4 bg-[#F6F4EF] border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-slate-600" />
                  {selectedCar
                    ? selectedCar.id === 'T'
                      ? 'Selected: Target Red Car'
                      : `Selected: Vehicle ${selectedCar.id}`
                    : 'Tap or Drag a Vehicle'}
                </span>
                {selectedCar && (
                  <span className="font-mono text-slate-500">
                    {selectedCar.orientation === 'H' ? 'Horizontal' : 'Vertical'}
                  </span>
                )}
              </div>

              {selectedCar && (
                <div className="flex items-center gap-2">
                  {selectedCar.orientation === 'H' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => nudgeSelected(-1)}
                        disabled={selectedCar.col <= selectedBounds.minPos}
                        className="flex-1 py-2.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Reverse Left
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeSelected(1)}
                        disabled={selectedCar.col >= selectedBounds.maxPos}
                        className="flex-1 py-2.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Drive Right
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => nudgeSelected(-1)}
                        disabled={selectedCar.row <= selectedBounds.minPos}
                        className="flex-1 py-2.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                        Move Up
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeSelected(1)}
                        disabled={selectedCar.row >= selectedBounds.maxPos}
                        className="flex-1 py-2.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Move Down
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0 || isAutoSolving || playState !== 'PLAYING'}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo Move
              </button>

              <button
                type="button"
                onClick={handleHint}
                disabled={isAutoSolving || playState !== 'PLAYING'}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                Optimal Hint
              </button>

              <button
                type="button"
                onClick={handleToggleAutoSolve}
                disabled={playState !== 'PLAYING'}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg border disabled:opacity-40 cursor-pointer ${
                  isAutoSolving
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-[#F6F4EF] text-slate-700 border-slate-200 hover:bg-[#EAE6DC]'
                }`}
              >
                {isAutoSolving ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    Stop Auto-Clear
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-emerald-800" />
                    Simulate Clear
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  loadLevel(activeLevel, levelIdx, difficulty);
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart Jam
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                const generated = generateRandomJamLevel(difficulty);
                loadLevel(generated, 0, difficulty);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Generate Random Traffic Jam
            </button>
          </div>
        </div>
      )}
      <HowToPlayModal
        gameId="traffic"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
