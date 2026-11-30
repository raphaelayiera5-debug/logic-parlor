import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  Gauge,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { soundFx } from '../utils/sound';

export type DriveDifficulty = 'easy' | 'medium' | 'hard';

interface TrackPoint {
  x: number;
  y: number;
  angle: number;
  nx: number;
  ny: number;
}

interface Racer {
  id: string;
  name: string;
  isPlayer: boolean;
  color: string;
  stripeColor: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  lap: number;
  progressIdx: number;
  maxCheckpoint: number;
  finished: boolean;
  finishTime: number;
  aiSpeedFactor: number;
  aiLaneOffset: number;
  aiLookahead: number;
}

interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

const W = 720;
const H = 480;
const ROAD_HALF_W = 42;
const NUM_SAMPLES = 240;

const CONTROL_PTS = [
  { x: 240, y: 392 },
  { x: 385, y: 392 },
  { x: 525, y: 392 },
  { x: 622, y: 342 },
  { x: 636, y: 226 },
  { x: 576, y: 108 },
  { x: 452, y: 92 },
  { x: 356, y: 184 },
  { x: 260, y: 102 },
  { x: 128, y: 102 },
  { x: 82, y: 222 },
  { x: 112, y: 344 },
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildTrack(): TrackPoint[] {
  const raw: Array<{ x: number; y: number }> = [];
  const n = CONTROL_PTS.length;
  const perSeg = 20;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_PTS[(i - 1 + n) % n];
    const p1 = CONTROL_PTS[i];
    const p2 = CONTROL_PTS[(i + 1) % n];
    const p3 = CONTROL_PTS[(i + 2) % n];
    for (let s = 0; s < perSeg; s++) {
      const t = s / perSeg;
      raw.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
      });
    }
  }

  return raw.map((pt, idx) => {
    const next = raw[(idx + 1) % raw.length];
    const prev = raw[(idx - 1 + raw.length) % raw.length];
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    return {
      x: pt.x,
      y: pt.y,
      angle,
      nx: -Math.sin(angle),
      ny: Math.cos(angle),
    };
  });
}

const TRACK_PTS = buildTrack();

function nearestTrackIndex(x: number, y: number): { idx: number; dist: number } {
  let bestIdx = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < TRACK_PTS.length; i++) {
    const dx = x - TRACK_PTS[i].x;
    const dy = y - TRACK_PTS[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  return { idx: bestIdx, dist: Math.sqrt(bestDistSq) };
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function formatRaceTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

interface CarRacingSimProps {
  soundEnabled: boolean;
  difficulty: DriveDifficulty;
  playerCount?: 1 | 2;
  onRaceFinished: (difficulty: DriveDifficulty, seconds: number) => void;
}

export function CarRacingSim({
  soundEnabled,
  difficulty,
  playerCount = 1,
  onRaceFinished,
}: CarRacingSimProps) {
  const totalLaps = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : 4;
  const aiPaceBase =
    difficulty === 'easy' ? 0.78 : difficulty === 'medium' ? 0.91 : 1.02;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [raceTime, setRaceTime] = useState(0);
  const [bestLap, setBestLap] = useState<number | null>(null);
  const [playerLap, setPlayerLap] = useState(1);
  const [p2Lap, setP2Lap] = useState(1);
  const [position, setPosition] = useState(4);
  const [p2Position, setP2Position] = useState(3);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [nitro, setNitro] = useState(100);
  const [finishedRank, setFinishedRank] = useState<number | null>(null);
  const [winnerLabel, setWinnerLabel] = useState<string | null>(null);

  const inputsRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  });
  const p2InputsRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  });
  const racersRef = useRef<Racer[]>([]);
  const skidsRef = useRef<SkidMark[]>([]);
  const nitroRef = useRef(100);
  const p2NitroRef = useRef(100);
  const countdownTimerRef = useRef(2.4);
  const raceElapsedRef = useRef(0);
  const lapStartRef = useRef(0);
  const bestLapRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const raceEndedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const initRace = useCallback(() => {
    const startIdx = [232, 234, 236, 238];
    const offsets = [-15, 15, -15, 15];
    const specs = [
      {
        id: 'P',
        name: playerCount === 2 ? 'P1 (Apex GT)' : 'You (Apex GT)',
        isPlayer: true,
        color: '#dc2626',
        stripe: '#ffffff',
        pace: 1,
        off: -15,
      },
      {
        id: 'AI1',
        name: playerCount === 2 ? 'P2 (Emerald RS)' : 'Emerald RS',
        isPlayer: playerCount === 2,
        color: '#059669',
        stripe: '#ecfdf5',
        pace: aiPaceBase * 1.03,
        off: 15,
      },
      {
        id: 'AI2',
        name: 'Cobalt V8',
        isPlayer: false,
        color: '#2563eb',
        stripe: '#eff6ff',
        pace: aiPaceBase * 0.97,
        off: -14,
      },
      {
        id: 'AI3',
        name: 'Amber Coupe',
        isPlayer: false,
        color: '#d97706',
        stripe: '#fef3c7',
        pace: aiPaceBase * 0.91,
        off: 14,
      },
    ];

    racersRef.current = specs.map((s, idx) => {
      const pt = TRACK_PTS[startIdx[idx]];
      return {
        id: s.id,
        name: s.name,
        isPlayer: s.isPlayer,
        color: s.color,
        stripeColor: s.stripe,
        x: pt.x + pt.nx * offsets[idx],
        y: pt.y + pt.ny * offsets[idx],
        angle: pt.angle,
        speed: 0,
        lap: 1,
        progressIdx: startIdx[idx],
        maxCheckpoint: 0,
        finished: false,
        finishTime: 0,
        aiSpeedFactor: s.pace,
        aiLaneOffset: s.off,
        aiLookahead: 10 + idx * 2,
      };
    });

    skidsRef.current = [];
    nitroRef.current = 100;
    p2NitroRef.current = 100;
    countdownTimerRef.current = 2.4;
    raceElapsedRef.current = 0;
    lapStartRef.current = 0;
    bestLapRef.current = null;
    raceEndedRef.current = false;

    setPaused(false);
    setCountdown(3);
    setRaceTime(0);
    setBestLap(null);
    setPlayerLap(1);
    setP2Lap(1);
    setPosition(4);
    setP2Position(3);
    setSpeedKmh(0);
    setNitro(100);
    setFinishedRank(null);
    setWinnerLabel(null);
  }, [aiPaceBase, playerCount]);

  useEffect(() => {
    initRace();
  }, [initRace]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent, pressed: boolean) {
      const k = e.key.toLowerCase();
      if (playerCount === 2) {
        // P1 = WASD + Shift, P2 = Arrow Keys + Space
        if (k === 'w') {
          inputsRef.current.up = pressed;
        } else if (k === 's') {
          inputsRef.current.down = pressed;
        } else if (k === 'a') {
          inputsRef.current.left = pressed;
        } else if (k === 'd') {
          inputsRef.current.right = pressed;
        } else if (e.key === 'Shift') {
          inputsRef.current.boost = pressed;
        } else if (e.key === 'ArrowUp') {
          if (pressed) e.preventDefault();
          p2InputsRef.current.up = pressed;
        } else if (e.key === 'ArrowDown') {
          if (pressed) e.preventDefault();
          p2InputsRef.current.down = pressed;
        } else if (e.key === 'ArrowLeft') {
          if (pressed) e.preventDefault();
          p2InputsRef.current.left = pressed;
        } else if (e.key === 'ArrowRight') {
          if (pressed) e.preventDefault();
          p2InputsRef.current.right = pressed;
        } else if (e.code === 'Space') {
          if (pressed) e.preventDefault();
          p2InputsRef.current.boost = pressed;
        }
        return;
      }

      if (e.key === 'ArrowUp' || k === 'w') {
        if (pressed) e.preventDefault();
        inputsRef.current.up = pressed;
      } else if (e.key === 'ArrowDown' || k === 's') {
        if (pressed) e.preventDefault();
        inputsRef.current.down = pressed;
      } else if (e.key === 'ArrowLeft' || k === 'a') {
        if (pressed) e.preventDefault();
        inputsRef.current.left = pressed;
      } else if (e.key === 'ArrowRight' || k === 'd') {
        if (pressed) e.preventDefault();
        inputsRef.current.right = pressed;
      } else if (e.code === 'Space') {
        if (pressed) e.preventDefault();
        inputsRef.current.boost = pressed;
      }
    }
    const down = (e: KeyboardEvent) => handleKey(e, true);
    const up = (e: KeyboardEvent) => handleKey(e, false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [playerCount]);

  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let hudSync = 0;

    function updateProgress(racer: Racer) {
      const { idx } = nearestTrackIndex(racer.x, racer.y);
      racer.progressIdx = idx;

      // Require hitting 3 checkpoints in order before crossing start line counts a lap
      if (idx >= 45 && idx <= 85 && racer.maxCheckpoint === 0) {
        racer.maxCheckpoint = 1;
      } else if (idx >= 105 && idx <= 145 && racer.maxCheckpoint === 1) {
        racer.maxCheckpoint = 2;
      } else if (idx >= 165 && idx <= 205 && racer.maxCheckpoint === 2) {
        racer.maxCheckpoint = 3;
      } else if (idx < 25 && racer.maxCheckpoint === 3) {
        racer.maxCheckpoint = 0;
        if (racer.isPlayer) {
          const lapDuration = raceElapsedRef.current - lapStartRef.current;
          lapStartRef.current = raceElapsedRef.current;
          if (bestLapRef.current === null || lapDuration < bestLapRef.current) {
            bestLapRef.current = lapDuration;
            setBestLap(lapDuration);
          }
          soundFx.match(soundEnabled);
        }

        if (racer.lap >= totalLaps) {
          racer.finished = true;
          racer.finishTime = raceElapsedRef.current;
          if (racer.isPlayer && !raceEndedRef.current) {
            raceEndedRef.current = true;
            const rank =
              racersRef.current.filter((o) => o.id !== racer.id && o.finished)
                .length + 1;
            setFinishedRank(rank);
            setWinnerLabel(racer.name);
            soundFx.victory(soundEnabled);
            onRaceFinished(difficulty, Math.round(raceElapsedRef.current));
          }
        } else {
          racer.lap += 1;
        }
      }
    }

    function stepPhysics(dt: number) {
      if (countdownTimerRef.current > 0) {
        const prevCount = Math.ceil(countdownTimerRef.current / 0.8);
        countdownTimerRef.current = Math.max(0, countdownTimerRef.current - dt);
        const nextCount = Math.ceil(countdownTimerRef.current / 0.8);
        if (nextCount !== prevCount) {
          setCountdown(nextCount);
          if (nextCount === 0) soundFx.match(soundEnabled);
          else soundFx.click(soundEnabled);
        }
        return;
      }

      if (!raceEndedRef.current) {
        raceElapsedRef.current += dt;
      }

      const racers = racersRef.current;

      for (const r of racers) {
        const { idx, dist } = nearestTrackIndex(r.x, r.y);
        const offTrack = dist > ROAD_HALF_W + 2;
        const prevX = r.x;
        const prevY = r.y;

        if (r.isPlayer && !r.finished) {
          const isP2 = r.id === 'AI1';
          const inp = isP2 ? p2InputsRef.current : inputsRef.current;
          const activeNitroRef = isP2 ? p2NitroRef : nitroRef;
          const boosting = inp.boost && activeNitroRef.current > 4 && inp.up;
          if (boosting) {
            activeNitroRef.current = Math.max(
              0,
              activeNitroRef.current - 36 * dt
            );
          } else {
            activeNitroRef.current = Math.min(
              100,
              activeNitroRef.current + 12 * dt
            );
          }

          const maxSpd = (offTrack ? 128 : 235) * (boosting ? 1.24 : 1);
          if (inp.up) {
            r.speed = Math.min(maxSpd, r.speed + (boosting ? 290 : 195) * dt);
          } else if (inp.down) {
            r.speed = Math.max(-75, r.speed - 250 * dt);
          } else {
            r.speed *= Math.pow(0.28, dt);
          }

          if (offTrack && r.speed > maxSpd) {
            r.speed = Math.max(maxSpd, r.speed - 260 * dt);
          }

          const steerFactor = Math.min(1, Math.abs(r.speed) / 90);
          const dirSign = r.speed >= 0 ? 1 : -1;
          if (inp.left) r.angle -= 3.05 * steerFactor * dirSign * dt;
          if (inp.right) r.angle += 3.05 * steerFactor * dirSign * dt;

          if (
            (Math.abs(r.speed) > 155 && (inp.left || inp.right)) ||
            (offTrack && Math.abs(r.speed) > 85)
          ) {
            skidsRef.current.push({
              x1: prevX,
              y1: prevY,
              x2: r.x + Math.cos(r.angle) * dt * r.speed,
              y2: r.y + Math.sin(r.angle) * dt * r.speed,
              alpha: offTrack ? 0.35 : 0.22,
            });
            if (skidsRef.current.length > 140) skidsRef.current.shift();
          }
        } else {
          // AI steering & corner speed modulation
          const targetIdx = (idx + r.aiLookahead) % NUM_SAMPLES;
          const farIdx = (idx + 22) % NUM_SAMPLES;
          const tp = TRACK_PTS[targetIdx];
          const tx = tp.x + tp.nx * r.aiLaneOffset;
          const ty = tp.y + tp.ny * r.aiLaneOffset;

          const desiredAngle = Math.atan2(ty - r.y, tx - r.x);
          const angleDiff = normalizeAngle(desiredAngle - r.angle);
          r.angle += Math.max(-3.2 * dt, Math.min(3.2 * dt, angleDiff * 5.2 * dt));

          const turnSeverity = Math.abs(
            normalizeAngle(TRACK_PTS[farIdx].angle - TRACK_PTS[idx].angle)
          );
          const cornerCap = turnSeverity > 0.7 ? 158 : turnSeverity > 0.35 ? 195 : 228;
          const aiMax = cornerCap * r.aiSpeedFactor * (r.finished ? 0.65 : 1);

          if (r.speed < aiMax) {
            r.speed = Math.min(aiMax, r.speed + 175 * dt);
          } else {
            r.speed = Math.max(aiMax, r.speed - 210 * dt);
          }
        }

        r.x = Math.max(24, Math.min(W - 24, r.x + Math.cos(r.angle) * r.speed * dt));
        r.y = Math.max(24, Math.min(H - 24, r.y + Math.sin(r.angle) * r.speed * dt));
        if (!r.finished) updateProgress(r);
      }

      // Elastic car-to-car collision separation
      for (let i = 0; i < racers.length; i++) {
        for (let j = i + 1; j < racers.length; j++) {
          const a = racers[i];
          const b = racers[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minSep = 22;
          if (dist > 0.01 && dist < minSep) {
            const push = (minSep - dist) * 0.5;
            const nx = dx / dist;
            const ny = dy / dist;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
            a.speed *= 0.94;
            b.speed *= 0.94;
          }
        }
      }
    }

    function drawRace() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Grass turf & alternating mowed bands
      ctx.fillStyle = '#3f6a34';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#47763b';
      for (let x = 0; x < W; x += 48) {
        ctx.fillRect(x, 0, 24, H);
      }

      // Infield pond / architectural pit canopy
      ctx.fillStyle = '#33572a';
      ctx.beginPath();
      ctx.roundRect(175, 225, 240, 86, 18);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(205, 252, 180, 28);
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('APEX CIRCUIT GRAND PRIX', 295, 266);

      // Helper to trace closed track centerline
      const traceCenterline = () => {
        ctx.beginPath();
        ctx.moveTo(TRACK_PTS[0].x, TRACK_PTS[0].y);
        for (let i = 1; i < TRACK_PTS.length; i++) {
          ctx.lineTo(TRACK_PTS[i].x, TRACK_PTS[i].y);
        }
        ctx.closePath();
      };

      // 2. Red & white FIA curbing border
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      traceCenterline();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = ROAD_HALF_W * 2 + 12;
      ctx.stroke();

      ctx.save();
      traceCenterline();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = ROAD_HALF_W * 2 + 12;
      ctx.setLineDash([14, 14]);
      ctx.stroke();
      ctx.restore();

      // 3. Dark asphalt track
      traceCenterline();
      ctx.strokeStyle = '#26303d';
      ctx.lineWidth = ROAD_HALF_W * 2;
      ctx.stroke();

      // Track centerline dash
      ctx.save();
      traceCenterline();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 14]);
      ctx.stroke();
      ctx.restore();

      // 4. Start/Finish checkered strip at point 0
      const sf = TRACK_PTS[0];
      ctx.save();
      ctx.translate(sf.x, sf.y);
      ctx.rotate(sf.angle);
      const squares = 8;
      const cellSz = (ROAD_HALF_W * 2) / squares;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < squares; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#0f172a';
          ctx.fillRect(
            row * 7 - 7,
            -ROAD_HALF_W + col * cellSz,
            7,
            cellSz
          );
        }
      }
      ctx.restore();

      // 5. Tire skidmarks
      for (const s of skidsRef.current) {
        ctx.strokeStyle = `rgba(15, 23, 42, ${s.alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      }

      // 6. Race Cars
      const boostingNow =
        inputsRef.current.boost &&
        nitroRef.current > 4 &&
        inputsRef.current.up &&
        countdownTimerRef.current <= 0;

      for (const r of racersRef.current) {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);

        // Nitro flame for player
        if (r.isPlayer && boostingNow) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(-14, -4);
          ctx.lineTo(-27 - Math.random() * 8, 0);
          ctx.lineTo(-14, 4);
          ctx.closePath();
          ctx.fill();
        }

        // Shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
        ctx.beginPath();
        ctx.roundRect(-13, -7, 28, 16, 4);
        ctx.fill();

        // Tires
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-11, -10, 7, 3);
        ctx.fillRect(5, -10, 7, 3);
        ctx.fillRect(-11, 7, 7, 3);
        ctx.fillRect(5, 7, 7, 3);

        // Chassis
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.roundRect(-14, -8.5, 28, 17, 4);
        ctx.fill();
        ctx.strokeStyle = r.isPlayer ? '#ffffff' : '#0f172a';
        ctx.lineWidth = r.isPlayer ? 1.5 : 1;
        ctx.stroke();

        // Racing Stripe & Windshield
        ctx.fillStyle = r.stripeColor;
        ctx.fillRect(-12, -1.5, 24, 3);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(1, -6, 7, 12);

        // Headlights
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(12.5, -6.5, 2, 3.5);
        ctx.fillRect(12.5, 3, 2, 3.5);

        ctx.restore();
      }
    }

    function loop(now: number) {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      if (!pausedRef.current) {
        stepPhysics(dt);
      }
      drawRace();

      hudSync += dt;
      if (hudSync >= 0.1) {
        hudSync = 0;
        const player = racersRef.current.find((r) => r.id === 'P');
        const p2 = racersRef.current.find((r) => r.id === 'AI1');
        const scoreOf = (r: Racer) =>
          r.finished
            ? 100000 - r.finishTime
            : r.lap * 1000 + r.maxCheckpoint * 250 + r.progressIdx;
        if (player) {
          setRaceTime(raceElapsedRef.current);
          setPlayerLap(player.lap);
          setSpeedKmh(Math.round(Math.abs(player.speed) * 0.85));
          setNitro(Math.round(nitroRef.current));

          const pScore = scoreOf(player);
          const rank =
            1 +
            racersRef.current.filter((o) => o.id !== 'P' && scoreOf(o) > pScore)
              .length;
          setPosition(rank);
        }
        if (p2) {
          setP2Lap(p2.lap);
          const p2Score = scoreOf(p2);
          const r2 =
            1 +
            racersRef.current.filter(
              (o) => o.id !== 'AI1' && scoreOf(o) > p2Score
            ).length;
          setP2Position(r2);
        }
      }

      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [difficulty, onRaceFinished, soundEnabled, totalLaps]);

  const setInput = (
    key: keyof typeof inputsRef.current,
    val: boolean
  ) => {
    inputsRef.current[key] = val;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 relative">
        <div className="relative w-full aspect-[3/2] rounded-lg overflow-hidden border border-slate-300 bg-[#3f6a34]">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="w-full h-full block"
          />

          {countdown > 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-slate-950/80 text-white px-7 py-4 rounded-xl border border-slate-700 text-center">
                <span className="font-mono text-4xl font-bold tabular-nums">
                  {countdown}
                </span>
                <p className="text-xs text-slate-300 mt-1">Engines Ready</p>
              </div>
            </div>
          )}

          {finishedRank !== null && (
            <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center p-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  {playerCount === 2 && winnerLabel
                    ? `${winnerLabel} Crossed First!`
                    : `Finished P${finishedRank} of 4`}
                </h2>
                <p className="text-xs text-slate-600 font-mono tabular-nums">
                  Time {formatRaceTime(raceTime)}
                  {bestLap !== null ? ` · Best Lap ${formatRaceTime(bestLap)}` : ''}
                </p>
                <button
                  type="button"
                  onClick={initRace}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                >
                  Race Again
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Telemetry & Touch Pedals */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Race Cockpit
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {formatRaceTime(raceTime)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block">Position</span>
            <strong className="font-mono text-lg text-slate-900 tabular-nums">
              {position}
              <span className="text-xs font-normal text-slate-500"> / 4</span>
            </strong>
          </div>
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block">Lap</span>
            <strong className="font-mono text-lg text-slate-900 tabular-nums">
              {playerLap}
              <span className="text-xs font-normal text-slate-500">
                {' '}
                / {totalLaps}
              </span>
            </strong>
          </div>
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block flex items-center gap-1">
              <Gauge className="w-3 h-3" /> Speed
            </span>
            <strong className="font-mono text-lg text-slate-900 tabular-nums">
              {speedKmh} <span className="text-xs font-normal">km/h</span>
            </strong>
          </div>
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-600" /> Nitro
            </span>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-amber-500 transition-all duration-100"
                style={{ width: `${nitro}%` }}
              />
            </div>
          </div>
        </div>

        {/* On-Screen Steering & Pedals */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-600">
            {playerCount === 2
              ? '2P Split Keyboard: P1 WASD + Shift | P2 Arrows + Space'
              : 'Steering & Pedals (or WASD / Arrows + Space)'}
          </p>
          {playerCount === 2 && (
            <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-emerald-800 font-semibold">
                P2 Emerald RS: Pos {p2Position}/4 · Lap {p2Lap}/{totalLaps}
              </span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onPointerDown={() => setInput('left', true)}
              onPointerUp={() => setInput('left', false)}
              onPointerLeave={() => setInput('left', false)}
              className="py-3 px-3 bg-[#F6F4EF] active:bg-slate-900 active:text-white border border-slate-200 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium select-none cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Steer Left
            </button>
            <button
              type="button"
              onPointerDown={() => setInput('right', true)}
              onPointerUp={() => setInput('right', false)}
              onPointerLeave={() => setInput('right', false)}
              className="py-3 px-3 bg-[#F6F4EF] active:bg-slate-900 active:text-white border border-slate-200 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium select-none cursor-pointer"
            >
              Steer Right
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={() => setInput('down', true)}
              onPointerUp={() => setInput('down', false)}
              onPointerLeave={() => setInput('down', false)}
              className="py-3 px-3 bg-[#F6F4EF] active:bg-rose-700 active:text-white border border-slate-200 rounded-lg text-xs font-medium select-none cursor-pointer"
            >
              Brake / Rev
            </button>
            <button
              type="button"
              onPointerDown={() => setInput('up', true)}
              onPointerUp={() => setInput('up', false)}
              onPointerLeave={() => setInput('up', false)}
              className="py-3 px-3 bg-emerald-800 active:bg-emerald-950 text-white rounded-lg text-xs font-semibold select-none cursor-pointer"
            >
              Throttle
            </button>
          </div>
          <button
            type="button"
            onPointerDown={() => {
              setInput('up', true);
              setInput('boost', true);
            }}
            onPointerUp={() => {
              setInput('boost', false);
              setInput('up', false);
            }}
            onPointerLeave={() => {
              setInput('boost', false);
              setInput('up', false);
            }}
            className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-amber-950 font-semibold text-xs rounded-lg flex items-center justify-center gap-1.5 select-none cursor-pointer"
          >
            <Flame className="w-4 h-4" />
            Hold for Nitro Boost
          </button>
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              setPaused((p) => !p);
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              initRace();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart Race
          </button>
        </div>
      </div>
    </div>
  );
}
