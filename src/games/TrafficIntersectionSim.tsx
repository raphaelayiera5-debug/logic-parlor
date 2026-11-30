import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  TrafficCone,
} from 'lucide-react';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

export type TrafficDifficulty = 'easy' | 'medium' | 'hard';

type Approach = 'N' | 'S' | 'E' | 'W';
type TurnDir = 'straight' | 'left' | 'right';
type SignalState =
  | 'NS_GREEN'
  | 'NS_YELLOW'
  | 'TO_EW_RED'
  | 'EW_GREEN'
  | 'EW_YELLOW'
  | 'TO_NS_RED';
type VehicleKind = 'sedan' | 'taxi' | 'suv' | 'bus' | 'truck' | 'ambulance';

interface Point {
  x: number;
  y: number;
}

interface SimVehicle {
  id: number;
  approach: Approach;
  exitApproach: Approach;
  turn: TurnDir;
  kind: VehicleKind;
  color: string;
  accentColor: string;
  length: number;
  width: number;
  s: number;
  speed: number;
  maxSpeed: number;
  braking: boolean;
  waitTime: number;
  redPauseTimer: number;
  points: Point[];
  totalLen: number;
  enterS: number;
  exitS: number;
}

const CANVAS_SIZE = 640;
const ROAD_HALF = 80; // road 240..400
const CENTER = 320;
const BOX_MIN = CENTER - ROAD_HALF; // 240
const BOX_MAX = CENTER + ROAD_HALF; // 400
const STOP_OFFSET = 22;

const VEHICLE_SPECS: Record<
  VehicleKind,
  { length: number; width: number; maxSpeed: number; colors: string[] }
> = {
  sedan: {
    length: 34,
    width: 19,
    maxSpeed: 128,
    colors: ['#2563eb', '#0f766e', '#475569', '#7c3aed', '#0284c7'],
  },
  taxi: {
    length: 34,
    width: 19,
    maxSpeed: 132,
    colors: ['#eab308'],
  },
  suv: {
    length: 38,
    width: 21,
    maxSpeed: 120,
    colors: ['#1e293b', '#15803d', '#9a3412', '#334155'],
  },
  bus: {
    length: 56,
    width: 23,
    maxSpeed: 94,
    colors: ['#0369a1', '#047857'],
  },
  truck: {
    length: 52,
    width: 22,
    maxSpeed: 98,
    colors: ['#b45309', '#4b5563'],
  },
  ambulance: {
    length: 42,
    width: 21,
    maxSpeed: 145,
    colors: ['#f8fafc'],
  },
};

function getExitApproach(approach: Approach, turn: TurnDir): Approach {
  const order: Approach[] = ['N', 'E', 'S', 'W'];
  const idx = order.indexOf(approach);
  if (turn === 'straight') return approach;
  if (turn === 'right') return order[(idx + 1) % 4];
  return order[(idx + 3) % 4];
}

function buildRoute(approach: Approach, turn: TurnDir): {
  points: Point[];
  enterS: number;
  exitS: number;
  totalLen: number;
} {
  // Coordinates at box edges (RHT: right lane of travel direction)
  const entryMap: Record<Approach, Point> = {
    N: { x: 360, y: BOX_MAX },
    S: { x: 280, y: BOX_MIN },
    E: { x: BOX_MIN, y: 360 },
    W: { x: BOX_MAX, y: 280 },
  };
  const spawnMap: Record<Approach, Point> = {
    N: { x: 360, y: CANVAS_SIZE + 80 },
    S: { x: 280, y: -80 },
    E: { x: -80, y: 360 },
    W: { x: CANVAS_SIZE + 80, y: 280 },
  };
  const exitApproach = getExitApproach(approach, turn);
  const boxExitMap: Record<Approach, Point> = {
    N: { x: 360, y: BOX_MIN },
    S: { x: 280, y: BOX_MAX },
    E: { x: BOX_MAX, y: 360 },
    W: { x: BOX_MIN, y: 280 },
  };
  const despawnMap: Record<Approach, Point> = {
    N: { x: 360, y: -90 },
    S: { x: 280, y: CANVAS_SIZE + 90 },
    E: { x: CANVAS_SIZE + 90, y: 360 },
    W: { x: -90, y: 280 },
  };

  const spawn = spawnMap[approach];
  const entry = entryMap[approach];
  const exitEdge = boxExitMap[exitApproach];
  const despawn = despawnMap[exitApproach];

  const points: Point[] = [spawn, entry];
  const enterS = Math.hypot(entry.x - spawn.x, entry.y - spawn.y);

  if (turn === 'straight') {
    points.push(exitEdge);
  } else {
    // Quadratic bezier control point: intersection of entry line and exit line
    let ctrl: Point;
    if (approach === 'N' || approach === 'S') {
      ctrl = { x: entry.x, y: exitEdge.y };
    } else {
      ctrl = { x: exitEdge.x, y: entry.y };
    }
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const omt = 1 - t;
      points.push({
        x: omt * omt * entry.x + 2 * omt * t * ctrl.x + t * t * exitEdge.x,
        y: omt * omt * entry.y + 2 * omt * t * ctrl.y + t * t * exitEdge.y,
      });
    }
  }

  let exitS = enterS;
  for (let i = 2; i < points.length; i++) {
    exitS += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y
    );
  }

  points.push(despawn);
  const totalLen =
    exitS + Math.hypot(despawn.x - exitEdge.x, despawn.y - exitEdge.y);

  return { points, enterS, exitS, totalLen };
}

function sampleRoute(points: Point[], s: number): {
  x: number;
  y: number;
  angle: number;
} {
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const seg = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (acc + seg >= s || i === points.length - 1) {
      const t = seg > 0 ? Math.max(0, Math.min(1, (s - acc) / seg)) : 0;
      return {
        x: p0.x + (p1.x - p0.x) * t,
        y: p0.y + (p1.y - p0.y) * t,
        angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
      };
    }
    acc += seg;
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, angle: 0 };
}

interface TrafficIntersectionSimProps {
  soundEnabled: boolean;
  difficulty: TrafficDifficulty;
  onWaveComplete: (difficulty: TrafficDifficulty, clearedCount: number) => void;
}

export function TrafficIntersectionSim({
  soundEnabled,
  difficulty,
  onWaveComplete,
}: TrafficIntersectionSimProps) {
  const targetVehicles =
    difficulty === 'easy' ? 20 : difficulty === 'medium' ? 30 : 40;
  const maxQueueLimit =
    difficulty === 'easy' ? 7 : difficulty === 'medium' ? 6 : 5;
  const spawnInterval =
    difficulty === 'easy' ? 1.55 : difficulty === 'medium' ? 1.15 : 0.85;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [signal, setSignal] = useState<SignalState>('NS_GREEN');
  const [rightOnRed, setRightOnRed] = useState(true);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);
  const [paused, setPaused] = useState(false);
  const [endlessMode, setEndlessMode] = useState(false);
  const [clearedCount, setClearedCount] = useState(0);
  const [avgWait, setAvgWait] = useState(0);
  const [maxCurrentQueue, setMaxCurrentQueue] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [simStatus, setSimStatus] = useState<'RUNNING' | 'VICTORY' | 'GRIDLOCK'>(
    'RUNNING'
  );
  const [gridlockWarning, setGridlockWarning] = useState(false);

  const signalRef = useRef<SignalState>('NS_GREEN');
  const signalTimerRef = useRef(0);
  const vehiclesRef = useRef<SimVehicle[]>([]);
  const nextIdRef = useRef(1);
  const spawnTimerRef = useRef(0.3);
  const totalClearedRef = useRef(0);
  const totalWaitSumRef = useRef(0);
  const gridlockDurationRef = useRef(0);
  const rightOnRedRef = useRef(rightOnRed);
  const simSpeedRef = useRef(simSpeed);
  const pausedRef = useRef(paused);
  const endlessRef = useRef(endlessMode);
  const statusRef = useRef<'RUNNING' | 'VICTORY' | 'GRIDLOCK'>('RUNNING');
  const waveReportedRef = useRef(false);

  useEffect(() => {
    rightOnRedRef.current = rightOnRed;
  }, [rightOnRed]);

  useEffect(() => {
    simSpeedRef.current = simSpeed;
  }, [simSpeed]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    endlessRef.current = endlessMode;
  }, [endlessMode]);

  const resetSimulation = useCallback(() => {
    vehiclesRef.current = [];
    nextIdRef.current = 1;
    spawnTimerRef.current = 0.2;
    totalClearedRef.current = 0;
    totalWaitSumRef.current = 0;
    gridlockDurationRef.current = 0;
    signalRef.current = 'NS_GREEN';
    signalTimerRef.current = 0;
    statusRef.current = 'RUNNING';
    waveReportedRef.current = false;

    setSignal('NS_GREEN');
    setClearedCount(0);
    setAvgWait(0);
    setMaxCurrentQueue(0);
    setActiveCount(0);
    setElapsedSeconds(0);
    setGridlockWarning(false);
    setSimStatus('RUNNING');
    setPaused(false);
  }, []);

  useEffect(() => {
    resetSimulation();
  }, [difficulty, resetSimulation]);

  const toggleSignalPhase = useCallback(() => {
    if (statusRef.current !== 'RUNNING') return;
    const curr = signalRef.current;
    if (curr === 'NS_GREEN') {
      soundFx.click(soundEnabled);
      signalRef.current = 'NS_YELLOW';
      signalTimerRef.current = 1.0;
      setSignal('NS_YELLOW');
    } else if (curr === 'EW_GREEN') {
      soundFx.click(soundEnabled);
      signalRef.current = 'EW_YELLOW';
      signalTimerRef.current = 1.0;
      setSignal('EW_YELLOW');
    }
  }, [soundEnabled]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code === 'Space') {
        e.preventDefault();
        toggleSignalPhase();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSignalPhase]);

  useEffect(() => {
    if (simStatus !== 'RUNNING' || paused) return;
    const t = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [simStatus, paused]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    let animId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    function spawnVehicle() {
      const approaches: Approach[] = ['N', 'S', 'E', 'W'];
      // Bias slightly toward busy rush directions, pick least congested or random
      const approach =
        approaches[Math.floor(Math.random() * approaches.length)];

      // Prevent spawning directly on top of another vehicle near spawn
      const minSpawnS = Math.min(
        ...vehiclesRef.current
          .filter((v) => v.approach === approach)
          .map((v) => v.s),
        999
      );
      if (minSpawnS < 76) return;

      const r = Math.random();
      let kind: VehicleKind = 'sedan';
      if (r < 0.06) kind = 'ambulance';
      else if (r < 0.18) kind = 'bus';
      else if (r < 0.3) kind = 'truck';
      else if (r < 0.45) kind = 'taxi';
      else if (r < 0.65) kind = 'suv';

      const spec = VEHICLE_SPECS[kind];
      const color =
        spec.colors[Math.floor(Math.random() * spec.colors.length)];
      const tr = Math.random();
      const turn: TurnDir =
        tr < 0.56 ? 'straight' : tr < 0.78 ? 'right' : 'left';
      const route = buildRoute(approach, turn);

      vehiclesRef.current.push({
        id: nextIdRef.current++,
        approach,
        exitApproach: getExitApproach(approach, turn),
        turn,
        kind,
        color,
        accentColor: kind === 'ambulance' ? '#dc2626' : '#0f172a',
        length: spec.length,
        width: spec.width,
        s: 0,
        speed: spec.maxSpeed * 0.75,
        maxSpeed: spec.maxSpeed,
        braking: false,
        waitTime: 0,
        redPauseTimer: 0,
        points: route.points,
        totalLen: route.totalLen,
        enterS: route.enterS,
        exitS: route.exitS,
      });
    }

    function stepSimulation(rawDt: number, nowMs: number) {
      const dt = Math.min(0.05, rawDt) * simSpeedRef.current;

      // Signal state machine
      if (signalTimerRef.current > 0) {
        signalTimerRef.current -= dt;
        if (signalTimerRef.current <= 0) {
          if (signalRef.current === 'NS_YELLOW') {
            signalRef.current = 'TO_EW_RED';
            signalTimerRef.current = 0.65;
          } else if (signalRef.current === 'TO_EW_RED') {
            signalRef.current = 'EW_GREEN';
            signalTimerRef.current = 0;
          } else if (signalRef.current === 'EW_YELLOW') {
            signalRef.current = 'TO_NS_RED';
            signalTimerRef.current = 0.65;
          } else if (signalRef.current === 'TO_NS_RED') {
            signalRef.current = 'NS_GREEN';
            signalTimerRef.current = 0;
          }
          setSignal(signalRef.current);
        }
      }

      // Spawn timer
      spawnTimerRef.current -= dt;
      if (spawnTimerRef.current <= 0) {
        spawnVehicle();
        spawnTimerRef.current = spawnInterval * (0.75 + Math.random() * 0.5);
      }

      const vehicles = vehiclesRef.current;
      const curSignal = signalRef.current;

      // Update each vehicle
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const stopLineS = v.enterS - STOP_OFFSET - v.length / 2;
        const isNS = v.approach === 'N' || v.approach === 'S';
        const isGreen = isNS
          ? curSignal === 'NS_GREEN'
          : curSignal === 'EW_GREEN';
        const isYellow = isNS
          ? curSignal === 'NS_YELLOW'
          : curSignal === 'EW_YELLOW';

        let desiredMax = v.maxSpeed;
        let mustStopAtLine = false;

        // Before entering box: obey traffic signal
        if (v.s < stopLineS + 4) {
          if (!isGreen) {
            if (isYellow && v.s > stopLineS - 32 && v.speed > 70) {
              // Commit on yellow if already close at speed
              mustStopAtLine = false;
            } else if (
              v.turn === 'right' &&
              rightOnRedRef.current &&
              !isYellow
            ) {
              // Pause at stop line, yield to cross traffic, then turn right on red
              if (v.s < stopLineS - 4) {
                mustStopAtLine = true;
              } else {
                v.redPauseTimer += dt;
                const crossConflict = vehicles.some((o) => {
                  if (o.id === v.id) return false;
                  return (
                    o.exitApproach === v.exitApproach &&
                    o.s >= o.enterS - 40 &&
                    o.s <= o.exitS + 25
                  );
                });
                if (v.redPauseTimer < 0.55 || crossConflict) {
                  mustStopAtLine = true;
                }
              }
            } else {
              mustStopAtLine = true;
            }
          }
        }

        // Left-turn yield to oncoming straight/right inside or entering box
        if (
          v.turn === 'left' &&
          v.s >= stopLineS - 2 &&
          v.s < v.enterS + 42
        ) {
          const opposite: Record<Approach, Approach> = {
            N: 'S',
            S: 'N',
            E: 'W',
            W: 'E',
          };
          const opp = opposite[v.approach];
          const oncoming = vehicles.some(
            (o) =>
              o.approach === opp &&
              o.turn !== 'left' &&
              o.s > o.enterS - 75 &&
              o.s < o.exitS - 25
          );
          if (oncoming) {
            desiredMax = 0;
          }
        }

        // Car-following on same approach (before exit)
        let minGapAhead = Infinity;
        for (let j = 0; j < vehicles.length; j++) {
          if (i === j) continue;
          const other = vehicles[j];
          if (v.s < v.exitS && other.approach === v.approach && other.s > v.s) {
            const gap = other.s - v.s - (other.length / 2 + v.length / 2 + 12);
            if (gap < minGapAhead) minGapAhead = gap;
          } else if (
            v.s >= v.enterS &&
            other.exitApproach === v.exitApproach &&
            other.s >= other.enterS
          ) {
            const vRem = v.totalLen - v.s;
            const oRem = other.totalLen - other.s;
            if (oRem < vRem) {
              const gap = vRem - oRem - (other.length / 2 + v.length / 2 + 14);
              if (gap < minGapAhead) minGapAhead = gap;
            }
          }
        }

        if (mustStopAtLine) {
          const distToStop = Math.max(0, stopLineS - v.s);
          if (distToStop < 110) {
            desiredMax = Math.min(desiredMax, distToStop * 1.45);
            if (distToStop < 2.5) desiredMax = 0;
          }
        }

        if (minGapAhead < 120) {
          const safeSpeed = Math.max(0, minGapAhead * 1.65);
          desiredMax = Math.min(desiredMax, safeSpeed);
        }

        // Smooth acceleration & braking
        const prevSpeed = v.speed;
        if (v.speed < desiredMax) {
          v.speed = Math.min(desiredMax, v.speed + 115 * dt);
          v.braking = false;
        } else {
          v.speed = Math.max(desiredMax, v.speed - 210 * dt);
          v.braking = v.speed < prevSpeed - 0.5 || v.speed < 8;
        }

        if (v.speed < 10 && v.s < v.enterS) {
          v.waitTime += dt;
        }

        v.s += v.speed * dt;
      }

      // Remove cleared vehicles
      let newlyCleared = 0;
      const remaining: SimVehicle[] = [];
      for (const v of vehicles) {
        if (v.s >= v.totalLen - 20) {
          newlyCleared++;
          totalWaitSumRef.current += v.waitTime;
        } else {
          remaining.push(v);
        }
      }
      if (newlyCleared > 0) {
        vehiclesRef.current = remaining;
        totalClearedRef.current += newlyCleared;
        if (
          !endlessRef.current &&
          totalClearedRef.current >= targetVehicles &&
          !waveReportedRef.current
        ) {
          waveReportedRef.current = true;
          statusRef.current = 'VICTORY';
          setSimStatus('VICTORY');
          soundFx.victory(soundEnabled);
          onWaveComplete(difficulty, totalClearedRef.current);
        }
      }

      // Compute queue per approach
      const queueCounts: Record<Approach, number> = { N: 0, S: 0, E: 0, W: 0 };
      for (const v of vehiclesRef.current) {
        if (v.s < v.enterS && v.speed < 18) {
          queueCounts[v.approach]++;
        }
      }
      const peakQ = Math.max(
        queueCounts.N,
        queueCounts.S,
        queueCounts.E,
        queueCounts.W
      );

      if (!endlessRef.current && peakQ >= maxQueueLimit) {
        gridlockDurationRef.current += dt;
        if (gridlockDurationRef.current >= 2.2) {
          statusRef.current = 'GRIDLOCK';
          setSimStatus('GRIDLOCK');
          soundFx.error(soundEnabled);
        }
      } else {
        gridlockDurationRef.current = Math.max(
          0,
          gridlockDurationRef.current - dt * 1.5
        );
      }

      hudSyncAcc += rawDt;
      if (hudSyncAcc >= 0.16) {
        hudSyncAcc = 0;
        setClearedCount(totalClearedRef.current);
        setMaxCurrentQueue(peakQ);
        setActiveCount(vehiclesRef.current.length);
        setGridlockWarning(!endlessRef.current && peakQ >= maxQueueLimit - 1);
        setAvgWait(
          totalClearedRef.current > 0
            ? Math.round(
                (totalWaitSumRef.current / totalClearedRef.current) * 10
              ) / 10
            : 0
        );
      }

      drawScene(nowMs);
    }

    function drawScene(nowMs: number) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Grass / Urban Block Corners
      ctx.fillStyle = '#dde5d5';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Subtle architectural urban blocks in 4 quadrants
      const blocks = [
        [16, 16, 200, 200],
        [424, 16, 200, 200],
        [16, 424, 200, 200],
        [424, 424, 200, 200],
      ];
      for (const [bx, by, bw, bh] of blocks) {
        ctx.fillStyle = '#cfdac5';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bx + 22, by + 22, bw - 44, bh - 44);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 22, by + 22, bw - 44, bh - 44);
      }

      // 2. Sidewalk curbs
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(BOX_MIN - 12, 0, ROAD_HALF * 2 + 24, CANVAS_SIZE);
      ctx.fillRect(0, BOX_MIN - 12, CANVAS_SIZE, ROAD_HALF * 2 + 24);

      // 3. Asphalt Roads
      ctx.fillStyle = '#283240';
      ctx.fillRect(BOX_MIN, 0, ROAD_HALF * 2, CANVAS_SIZE);
      ctx.fillRect(0, BOX_MIN, CANVAS_SIZE, ROAD_HALF * 2);

      // Center double-yellow lane dividers (outside box)
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2;
      const drawDoubleCenter = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        dx: number,
        dy: number
      ) => {
        ctx.beginPath();
        ctx.moveTo(x1 - dx, y1 - dy);
        ctx.lineTo(x2 - dx, y2 - dy);
        ctx.moveTo(x1 + dx, y1 + dy);
        ctx.lineTo(x2 + dx, y2 + dy);
        ctx.stroke();
      };
      drawDoubleCenter(CENTER, 0, CENTER, BOX_MIN - 26, 2.5, 0);
      drawDoubleCenter(CENTER, BOX_MAX + 26, CENTER, CANVAS_SIZE, 2.5, 0);
      drawDoubleCenter(0, CENTER, BOX_MIN - 26, CENTER, 0, 2.5);
      drawDoubleCenter(BOX_MAX + 26, CENTER, CANVAS_SIZE, CENTER, 0, 2.5);

      // 4. Crosswalks
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < 6; i++) {
        const offset = BOX_MIN + 10 + i * 24;
        ctx.fillRect(offset, BOX_MIN - 20, 14, 16);
        ctx.fillRect(offset, BOX_MAX + 4, 14, 16);
        ctx.fillRect(BOX_MIN - 20, offset, 16, 14);
        ctx.fillRect(BOX_MAX + 4, offset, 16, 14);
      }

      // Stop lines
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(CENTER + 4, BOX_MAX + STOP_OFFSET, ROAD_HALF - 8, 4); // N
      ctx.fillRect(BOX_MIN + 4, BOX_MIN - STOP_OFFSET - 4, ROAD_HALF - 8, 4); // S
      ctx.fillRect(BOX_MIN - STOP_OFFSET - 4, CENTER + 4, 4, ROAD_HALF - 8); // E
      ctx.fillRect(BOX_MAX + STOP_OFFSET, BOX_MIN + 4, 4, ROAD_HALF - 8); // W

      // 5. Traffic Signal Heads at corners
      const curSignal = signalRef.current;
      const nsColor =
        curSignal === 'NS_GREEN'
          ? '#22c55e'
          : curSignal === 'NS_YELLOW'
            ? '#f59e0b'
            : '#ef4444';
      const ewColor =
        curSignal === 'EW_GREEN'
          ? '#22c55e'
          : curSignal === 'EW_YELLOW'
            ? '#f59e0b'
            : '#ef4444';

      const drawSignalLight = (x: number, y: number, color: string, label: string) => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(x - 12, y - 12, 24, 24, 6);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y + 0.5);
      };

      drawSignalLight(BOX_MAX + 18, BOX_MAX + 18, nsColor, 'N');
      drawSignalLight(BOX_MIN - 18, BOX_MIN - 18, nsColor, 'S');
      drawSignalLight(BOX_MIN - 18, BOX_MAX + 18, ewColor, 'E');
      drawSignalLight(BOX_MAX + 18, BOX_MIN - 18, ewColor, 'W');

      // 6. Vehicles
      const blinkOn = Math.floor(nowMs / 280) % 2 === 0;
      const sirenRed = Math.floor(nowMs / 180) % 2 === 0;

      for (const v of vehiclesRef.current) {
        const pose = sampleRoute(v.points, v.s);
        ctx.save();
        ctx.translate(pose.x, pose.y);
        ctx.rotate(pose.angle);

        const hl = v.length / 2;
        const hw = v.width / 2;

        // Ground shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.roundRect(-hl + 2, -hw + 2, v.length, v.width, 4);
        ctx.fill();

        // Headlight beams when moving or green
        if (v.speed > 15) {
          const grad = ctx.createLinearGradient(hl, 0, hl + 26, 0);
          grad.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
          grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(hl, -hw + 2);
          ctx.lineTo(hl + 26, -hw - 6);
          ctx.lineTo(hl + 26, hw + 6);
          ctx.lineTo(hl, hw - 2);
          ctx.closePath();
          ctx.fill();
        }

        // Body
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.roundRect(-hl, -hw, v.length, v.width, 4);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Truck cargo trailer or Taxi sign or Ambulance cross
        if (v.kind === 'truck') {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-hl + 2, -hw + 2, v.length * 0.65, v.width - 4);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(hl - 13, -hw + 3, 6, v.width - 6); // windshield
        } else if (v.kind === 'bus') {
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(hl - 9, -hw + 3, 5, v.width - 6);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(-hl + 5, -hw + 4, v.length - 18, v.width - 8);
        } else {
          // Cabin windshield & rear glass
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(hl - 13, -hw + 3, 7, v.width - 6);
          ctx.fillRect(-hl + 4, -hw + 3.5, 4, v.width - 7);
          if (v.kind === 'taxi') {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-3, -4, 6, 8);
          }
          if (v.kind === 'ambulance') {
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(-7, -1.5, 8, 3);
            ctx.fillRect(-4.5, -4, 3, 8);
            // Flashing beacon
            ctx.fillStyle = sirenRed ? '#ef4444' : '#3b82f6';
            ctx.beginPath();
            ctx.arc(3, 0, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Headlights
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(hl - 2, -hw + 2, 2.5, 4);
        ctx.fillRect(hl - 2, hw - 6, 2.5, 4);

        // Brake lights
        ctx.fillStyle = v.braking ? '#ff2a2a' : '#7f1d1d';
        ctx.fillRect(-hl - 0.5, -hw + 2, 2.5, 4.5);
        ctx.fillRect(-hl - 0.5, hw - 6.5, 2.5, 4.5);

        // Turn signal blinker
        if (v.turn !== 'straight' && v.s < v.exitS && blinkOn) {
          ctx.fillStyle = '#f59e0b';
          const sideY = v.turn === 'left' ? -hw - 1 : hw - 2.5;
          ctx.fillRect(hl - 5, sideY, 4, 3.5);
          ctx.fillRect(-hl + 1, sideY, 4, 3.5);
        }

        ctx.restore();
      }
    }

    function loop(now: number) {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (statusRef.current === 'RUNNING' && !pausedRef.current) {
        stepSimulation(dt, now);
      } else {
        drawScene(now);
      }
      animId = requestAnimationFrame(loop);
    }

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [difficulty, maxQueueLimit, onWaveComplete, soundEnabled, spawnInterval, targetVehicles]);

  const nsGreenActive = signal === 'NS_GREEN' || signal === 'NS_YELLOW';
  const isTransitioning =
    signal === 'NS_YELLOW' ||
    signal === 'EW_YELLOW' ||
    signal === 'TO_EW_RED' ||
    signal === 'TO_NS_RED';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left/Center Live Intersection Canvas */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center relative">
        <div className="w-full max-w-[520px] aspect-square rounded-lg overflow-hidden border border-slate-300 bg-slate-800 relative">
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            className="w-full h-full block"
          />

          {simStatus === 'VICTORY' && (
            <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center p-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Rush Hour Cleared
                </h2>
                <p className="text-xs text-slate-600 font-mono tabular-nums">
                  {clearedCount} vehicles · Avg wait {avgWait}s ·{' '}
                  {formatDuration(elapsedSeconds)}
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEndlessMode(true);
                      statusRef.current = 'RUNNING';
                      setSimStatus('RUNNING');
                    }}
                    className="flex-1 py-2 px-3 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
                  >
                    Keep Flowing
                  </button>
                  <button
                    type="button"
                    onClick={resetSimulation}
                    className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                  >
                    New Wave
                  </button>
                </div>
              </div>
            </div>
          )}

          {simStatus === 'GRIDLOCK' && (
            <div className="absolute inset-0 bg-slate-950/75 flex items-center justify-center p-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                <AlertTriangle className="w-9 h-9 text-amber-600 mx-auto" />
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Intersection Gridlock
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Queue backed up to {maxQueueLimit} vehicles on an approach.
                  Switch phases earlier to keep lanes moving.
                </p>
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Restart Simulation
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Control Console */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Signal Dispatch Console
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Alternate North–South and East–West green lights (or press Space) to
            keep queues below {maxQueueLimit} cars.
          </p>
        </div>

        {/* Live Telemetry */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block">Vehicles Cleared</span>
            <strong className="font-mono text-lg text-slate-900 tabular-nums">
              {clearedCount}
              {!endlessMode && (
                <span className="text-xs text-slate-500 font-normal">
                  {' '}
                  / {targetVehicles}
                </span>
              )}
            </strong>
          </div>
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block">Longest Queue</span>
            <strong
              className={`font-mono text-lg tabular-nums ${
                gridlockWarning ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {maxCurrentQueue}
              {!endlessMode && (
                <span className="text-xs text-slate-500 font-normal">
                  {' '}
                  / {maxQueueLimit} max
                </span>
              )}
            </strong>
          </div>
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block">Avg Wait Time</span>
            <strong className="font-mono text-base text-slate-900 tabular-nums">
              {avgWait}s
            </strong>
          </div>
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block">On Road Now</span>
            <strong className="font-mono text-base text-slate-900 tabular-nums">
              {activeCount} vehicles
            </strong>
          </div>
        </div>

        {/* Traffic Signal Switch */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Active Phase</span>
            <span className="font-mono text-slate-600">
              {signal === 'NS_GREEN'
                ? 'N/S Green · E/W Red'
                : signal === 'EW_GREEN'
                  ? 'E/W Green · N/S Red'
                  : signal.includes('YELLOW')
                    ? 'Amber Clearance'
                    : 'All-Red Safety Buffer'}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleSignalPhase}
            disabled={isTransitioning || simStatus !== 'RUNNING'}
            className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <TrafficCone className="w-4 h-4" />
            {isTransitioning
              ? 'Switching Signals...'
              : nsGreenActive
                ? 'Switch to East–West Green'
                : 'Switch to North–South Green'}
          </button>
        </div>

        {/* Simulation Options */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">
              Right Turn on Red
            </span>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setRightOnRed((r) => !r);
              }}
              aria-pressed={rightOnRed}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                rightOnRed
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-[#F6F4EF] text-slate-700 border-slate-200'
              }`}
            >
              {rightOnRed ? 'Yield & Turn On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">
              Simulation Mode
            </span>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setEndlessMode((m) => !m);
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border bg-[#F6F4EF] hover:bg-[#EAE6DC] text-slate-700 border-slate-200 transition-colors cursor-pointer"
            >
              {endlessMode ? 'Endless Sandbox' : `Wave (${targetVehicles} Cars)`}
            </button>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              setPaused((p) => !p);
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
          >
            {paused ? (
              <>
                <Play className="w-3.5 h-3.5" />
                Resume
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              setSimSpeed((s) => (s === 1 ? 2 : 1));
            }}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-mono font-medium rounded-lg border cursor-pointer ${
              simSpeed === 2
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-[#F6F4EF] text-slate-700 border-slate-200 hover:bg-[#EAE6DC]'
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            {simSpeed}× Speed
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              resetSimulation();
            }}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
