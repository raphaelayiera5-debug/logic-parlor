import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bus,
  CheckCircle2,
  DoorOpen,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Users,
} from 'lucide-react';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';
import type { DriveDifficulty } from './CarRacingSim';

interface BusStop {
  id: number;
  name: string;
  x: number;
  waiting: number;
  alighting: number;
  served: boolean;
}

interface TrafficSignal {
  x: number;
  cycleOffset: number;
  violated: boolean;
}

interface CityCar {
  id: number;
  x: number;
  laneIdx: number; // 0 = oncoming leftbound, 1 = eastbound inner, 2 = eastbound outer
  speed: number;
  length: number;
  color: string;
}

const CANVAS_W = 720;
const CANVAS_H = 440;
const LANE_Y = [150, 206, 256, 304]; // 0: oncoming, 1: inner E, 2: mid E, 3: curb bus bay E
const STOP_NAMES = [
  'Central Station',
  'Civic Library',
  'Botanical Park',
  'Market Square',
  'Harbor Gate',
  'Riverfront Pier',
  'North Hospital',
  'Grand Terminal',
];

function signalPhaseAt(timeSec: number, offset: number): 'GREEN' | 'YELLOW' | 'RED' {
  const t = (timeSec + offset) % 14;
  if (t < 7.5) return 'GREEN';
  if (t < 9.5) return 'YELLOW';
  return 'RED';
}

interface BusRouteSimProps {
  soundEnabled: boolean;
  difficulty: DriveDifficulty;
  onRouteComplete: (difficulty: DriveDifficulty, seconds: number) => void;
}

export function BusRouteSim({
  soundEnabled,
  difficulty,
  onRouteComplete,
}: BusRouteSimProps) {
  const stopCount = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 8;
  const stopSpacing = 820;
  const routeLength = stopCount * stopSpacing + 380;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [passengers, setPassengers] = useState(6);
  const [comfort, setComfort] = useState(100);
  const [stopsServed, setStopsServed] = useState(0);
  const [nextStopDist, setNextStopDist] = useState(stopSpacing);
  const [nextStopName, setNextStopName] = useState(STOP_NAMES[0]);
  const [inStopBay, setInStopBay] = useState(false);
  const [boardingProgress, setBoardingProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [notice, setNotice] = useState<string>('Pull into Curb Lane at yellow bays to board passengers.');
  const [routeFinished, setRouteFinished] = useState(false);

  const busRef = useRef({
    x: 160,
    laneIdx: 2, // starts in middle eastbound lane
    y: LANE_Y[2],
    speed: 0,
    doorsOpen: false,
    passengers: 6,
    comfort: 100,
    boardingTimer: 0,
  });
  const stopsRef = useRef<BusStop[]>([]);
  const signalsRef = useRef<TrafficSignal[]>([]);
  const cityCarsRef = useRef<CityCar[]>([]);
  const keysRef = useRef({ gas: false, brake: false });
  const simTimeRef = useRef(0);
  const pausedRef = useRef(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const initRoute = useCallback(() => {
    const stops: BusStop[] = [];
    for (let i = 0; i < stopCount; i++) {
      stops.push({
        id: i + 1,
        name: STOP_NAMES[i % STOP_NAMES.length],
        x: 680 + i * stopSpacing,
        waiting: 3 + (i % 4),
        alighting: i === stopCount - 1 ? 8 : 1 + (i % 3),
        served: false,
      });
    }
    stopsRef.current = stops;

    const signals: TrafficSignal[] = [];
    for (let sx = 1090; sx < routeLength - 220; sx += stopSpacing) {
      signals.push({
        x: sx,
        cycleOffset: (sx / 300) % 14,
        violated: false,
      });
    }
    signalsRef.current = signals;

    const cars: CityCar[] = [];
    const carColors = ['#0284c7', '#475569', '#eab308', '#15803d', '#64748b'];
    const totalCars = difficulty === 'easy' ? 14 : difficulty === 'medium' ? 20 : 26;
    for (let i = 0; i < totalCars; i++) {
      const laneIdx = i % 3 === 0 ? 0 : i % 2 === 0 ? 1 : 2;
      cars.push({
        id: i + 1,
        x: 420 + i * Math.floor(routeLength / totalCars),
        laneIdx,
        speed: laneIdx === 0 ? -115 : laneIdx === 1 ? 105 : 85,
        length: i % 5 === 0 ? 52 : 34,
        color: carColors[i % carColors.length],
      });
    }
    cityCarsRef.current = cars;

    busRef.current = {
      x: 160,
      laneIdx: 2,
      y: LANE_Y[2],
      speed: 0,
      doorsOpen: false,
      passengers: 6,
      comfort: 100,
      boardingTimer: 0,
    };
    simTimeRef.current = 0;
    finishedRef.current = false;

    setPaused(false);
    setSpeedKmh(0);
    setDoorsOpen(false);
    setPassengers(6);
    setComfort(100);
    setStopsServed(0);
    setNextStopDist(stops[0].x - 160);
    setNextStopName(stops[0].name);
    setInStopBay(false);
    setBoardingProgress(0);
    setElapsedSeconds(0);
    setNotice('Pull into Curb Lane at yellow bays to board passengers.');
    setRouteFinished(false);
  }, [difficulty, routeLength, stopCount]);

  useEffect(() => {
    initRoute();
  }, [initRoute]);

  const shiftLane = useCallback(
    (delta: -1 | 1) => {
      const b = busRef.current;
      if (b.doorsOpen || finishedRef.current) return;
      const nextLane = Math.max(1, Math.min(3, b.laneIdx + delta));
      if (nextLane !== b.laneIdx) {
        b.laneIdx = nextLane;
        soundFx.click(soundEnabled);
      }
    },
    [soundEnabled]
  );

  const toggleDoors = useCallback(() => {
    const b = busRef.current;
    if (finishedRef.current) return;
    if (b.speed > 6) {
      soundFx.error(soundEnabled);
      setNotice('Stop the bus completely before opening passenger doors.');
      return;
    }

    const activeStop = stopsRef.current.find(
      (s) => !s.served && Math.abs(b.x - s.x) <= 58 && b.laneIdx === 3
    );

    if (!b.doorsOpen) {
      if (!activeStop) {
        soundFx.horn(soundEnabled);
        setNotice('Align in Curb Lane inside a yellow Bus Stop bay to board.');
        return;
      }
      b.doorsOpen = true;
      b.boardingTimer = 0;
      setDoorsOpen(true);
      soundFx.snap(soundEnabled);
      setNotice(`Boarding at ${activeStop.name}...`);
    } else {
      b.doorsOpen = false;
      setDoorsOpen(false);
      soundFx.click(soundEnabled);
    }
  }, [soundEnabled]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowRight' || k === 'd') {
        e.preventDefault();
        keysRef.current.gas = true;
      } else if (e.key === 'ArrowLeft' || k === 'a') {
        e.preventDefault();
        keysRef.current.brake = true;
      } else if (e.key === 'ArrowUp' || k === 'w') {
        e.preventDefault();
        shiftLane(-1);
      } else if (e.key === 'ArrowDown' || k === 's') {
        e.preventDefault();
        shiftLane(1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        toggleDoors();
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowRight' || k === 'd') keysRef.current.gas = false;
      if (e.key === 'ArrowLeft' || k === 'a') keysRef.current.brake = false;
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [shiftLane, toggleDoors]);

  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let hudSync = 0;

    function stepSim(dt: number) {
      if (finishedRef.current) return;
      simTimeRef.current += dt;
      const b = busRef.current;

      // Smooth lateral lane transition
      const targetY = LANE_Y[b.laneIdx];
      b.y += (targetY - b.y) * Math.min(1, 10 * dt);

      // Longitudinal bus physics
      if (b.doorsOpen) {
        b.speed = 0;
        const stop = stopsRef.current.find(
          (s) => !s.served && Math.abs(b.x - s.x) <= 62 && b.laneIdx === 3
        );
        if (stop) {
          b.boardingTimer += dt;
          const pct = Math.min(100, Math.round((b.boardingTimer / 1.8) * 100));
          setBoardingProgress(pct);
          if (b.boardingTimer >= 1.8) {
            stop.served = true;
            b.passengers = Math.max(
              0,
              b.passengers - stop.alighting + stop.waiting
            );
            b.doorsOpen = false;
            setDoorsOpen(false);
            setBoardingProgress(0);
            soundFx.match(soundEnabled);
            const remaining = stopsRef.current.filter((s) => !s.served).length;
            if (remaining === 0) {
              finishedRef.current = true;
              setRouteFinished(true);
              soundFx.victory(soundEnabled);
              onRouteComplete(difficulty, Math.round(simTimeRef.current));
            } else {
              setNotice(
                `${stop.name} complete (+${stop.waiting} boarded). Continue to next stop!`
              );
            }
          }
        }
      } else {
        const prevSpeed = b.speed;
        if (keysRef.current.gas) {
          b.speed = Math.min(185, b.speed + 92 * dt);
        } else if (keysRef.current.brake) {
          b.speed = Math.max(0, b.speed - 205 * dt);
          if (prevSpeed > 135 && b.speed < prevSpeed - 180 * dt) {
            b.comfort = Math.max(20, b.comfort - 4 * dt);
          }
        } else {
          b.speed = Math.max(0, b.speed - 38 * dt);
        }
        b.x = Math.min(routeLength - 40, b.x + b.speed * dt);
      }

      // Red-light check
      for (const sig of signalsRef.current) {
        const phase = signalPhaseAt(simTimeRef.current, sig.cycleOffset);
        if (
          !sig.violated &&
          phase === 'RED' &&
          b.x > sig.x - 10 &&
          b.x < sig.x + 28 &&
          b.speed > 18
        ) {
          sig.violated = true;
          b.comfort = Math.max(10, b.comfort - 12);
          soundFx.error(soundEnabled);
          setNotice('Red light crossed! Watch intersections to keep Comfort high.');
        }
      }

      // Move city traffic cars & check bus bumps
      for (const car of cityCarsRef.current) {
        let carSpd = car.speed;
        // Eastbound cars slow for red signals ahead
        if (car.laneIdx > 0) {
          for (const sig of signalsRef.current) {
            const phase = signalPhaseAt(simTimeRef.current, sig.cycleOffset);
            const dSig = sig.x - 24 - car.x;
            if (phase !== 'GREEN' && dSig > 0 && dSig < 95) {
              carSpd = Math.min(carSpd, Math.max(0, dSig * 1.1));
            }
          }
        }
        car.x += carSpd * dt;
        if (car.laneIdx === 0 && car.x < -80) car.x = routeLength + 60;
        if (car.laneIdx > 0 && car.x > routeLength + 80) car.x = -60;

        // Collision check with bus
        if (
          Math.abs(car.x - b.x) < car.length / 2 + 34 &&
          Math.abs(LANE_Y[car.laneIdx] - b.y) < 18
        ) {
          if (b.speed > car.speed) {
            b.speed = Math.max(0, car.speed - 15);
            b.comfort = Math.max(10, b.comfort - 8);
            soundFx.horn(soundEnabled);
            setNotice('Traffic bump! Change lanes to pass slower city vehicles.');
          }
        }
      }
    }

    function drawBusScene() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const b = busRef.current;
      const camX = b.x - 180;

      // 1. Urban City Backdrop & Sidewalks
      ctx.fillStyle = '#dfe6da';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Architectural blocks top & bottom
      for (let bx = Math.floor(camX / 260) * 260; bx < camX + CANVAS_W + 260; bx += 260) {
        const sx = bx - camX;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(sx + 20, 14, 180, 74);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(sx + 34, 26, 152, 50);

        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(sx + 40, 354, 170, 68);
      }

      // Sidewalk curbs
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 108, CANVAS_W, 232);

      // 2. Asphalt 4-lane avenue
      ctx.fillStyle = '#283240';
      ctx.fillRect(0, 122, CANVAS_W, 206);

      // Double yellow center divider between oncoming lane 0 and eastbound lanes
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 176);
      ctx.lineTo(CANVAS_W, 176);
      ctx.moveTo(0, 181);
      ctx.lineTo(CANVAS_W, 181);
      ctx.stroke();

      // Dashed white lane dividers
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([22, 22]);
      ctx.lineDashOffset = camX % 44;
      for (const ly of [231, 280]) {
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(CANVAS_W, ly);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Bus Stop Bays & Waiting Passengers
      for (const stop of stopsRef.current) {
        const sx = stop.x - camX;
        if (sx < -140 || sx > CANVAS_W + 140) continue;

        // Yellow curb bus bay markings
        ctx.fillStyle = stop.served
          ? 'rgba(16, 185, 129, 0.22)'
          : 'rgba(245, 158, 11, 0.28)';
        ctx.fillRect(sx - 56, 282, 112, 44);
        ctx.strokeStyle = stop.served ? '#10b981' : '#f59e0b';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx - 56, 282, 112, 44);

        // Bus shelter roof on sidewalk
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(sx - 34, 336, 68, 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(stop.name.toUpperCase(), sx, 347);

        // Waiting passengers
        if (!stop.served) {
          for (let p = 0; p < stop.waiting; p++) {
            ctx.fillStyle = p % 2 === 0 ? '#0284c7' : '#d97706';
            ctx.beginPath();
            ctx.arc(sx - 22 + p * 12, 331, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 4. Intersections & Traffic Signals
      for (const sig of signalsRef.current) {
        const sx = sig.x - camX;
        if (sx < -80 || sx > CANVAS_W + 120) continue;

        // Crosswalk stripes
        ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
        for (let cy = 130; cy < 320; cy += 22) {
          ctx.fillRect(sx + 6, cy, 16, 12);
        }

        // Stop line
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(sx - 8, 184, 4, 140);

        const phase = signalPhaseAt(simTimeRef.current, sig.cycleOffset);
        const lightCol =
          phase === 'GREEN'
            ? '#22c55e'
            : phase === 'YELLOW'
              ? '#f59e0b'
              : '#ef4444';

        // Signal overhead mast
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(sx - 11, 88, 22, 22);
        ctx.fillStyle = lightCol;
        ctx.beginPath();
        ctx.arc(sx, 99, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. City Traffic Vehicles
      for (const car of cityCarsRef.current) {
        const cx = car.x - camX;
        if (cx < -90 || cx > CANVAS_W + 90) continue;
        const cy = LANE_Y[car.laneIdx];
        ctx.save();
        ctx.translate(cx, cy);
        if (car.laneIdx === 0) ctx.rotate(Math.PI);

        const hl = car.length / 2;
        ctx.fillStyle = 'rgba(15,23,42,0.35)';
        ctx.beginPath();
        ctx.roundRect(-hl + 2, -8, car.length, 18, 4);
        ctx.fill();

        ctx.fillStyle = car.color;
        ctx.beginPath();
        ctx.roundRect(-hl, -9, car.length, 18, 4);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(hl - 12, -6, 6, 12);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(hl - 2, -7, 2, 4);
        ctx.fillRect(hl - 2, 3, 2, 4);
        ctx.restore();
      }

      // 6. Player Metro Bus
      const bx = b.x - camX;
      ctx.save();
      ctx.translate(bx, b.y);

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
      ctx.beginPath();
      ctx.roundRect(-36, -11, 76, 26, 6);
      ctx.fill();

      // Main Bus Body
      ctx.fillStyle = '#065f46';
      ctx.beginPath();
      ctx.roundRect(-38, -13, 76, 26, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Roof AC units & skylights
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(-24, -7, 16, 14);
      ctx.fillRect(-2, -7, 16, 14);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(26, -10, 9, 20); // Front panoramic windshield

      // Headlights & Brake lights
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(36, -10, 3, 5);
      ctx.fillRect(36, 5, 3, 5);

      ctx.fillStyle = keysRef.current.brake || b.speed < 2 ? '#ff2a2a' : '#7f1d1d';
      ctx.fillRect(-39, -10, 2.5, 5);
      ctx.fillRect(-39, 5, 2.5, 5);

      // Open door indicator on curb side
      if (b.doorsOpen) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(10, 12, 16, 4);
      }

      ctx.restore();
    }

    function loop(now: number) {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      if (!pausedRef.current) stepSim(dt);
      drawBusScene();

      hudSync += dt;
      if (hudSync >= 0.1) {
        hudSync = 0;
        const b = busRef.current;
        const nextStop = stopsRef.current.find((s) => !s.served);
        setSpeedKmh(Math.round(b.speed * 0.42));
        setPassengers(b.passengers);
        setComfort(Math.round(b.comfort));
        setStopsServed(stopsRef.current.filter((s) => s.served).length);
        setElapsedSeconds(Math.floor(simTimeRef.current));
        if (nextStop) {
          setNextStopName(nextStop.name);
          setNextStopDist(Math.max(0, Math.round((nextStop.x - b.x) / 6)));
          setInStopBay(Math.abs(b.x - nextStop.x) <= 58 && b.laneIdx === 3);
        }
      }

      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [difficulty, onRouteComplete, routeLength, soundEnabled]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 relative">
        <div className="relative w-full aspect-[18/11] rounded-lg overflow-hidden border border-slate-300 bg-[#dfe6da]">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="w-full h-full block"
          />

          {routeFinished && (
            <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center p-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Route Complete
                </h2>
                <p className="text-xs text-slate-600 font-mono tabular-nums">
                  {stopCount} stops · {comfort}% comfort ·{' '}
                  {formatDuration(elapsedSeconds)}
                </p>
                <button
                  type="button"
                  onClick={initRoute}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                >
                  Run Route Again
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-600 px-1">{notice}</p>
      </div>

      {/* Bus Driver Cabin Console */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Bus className="w-4 h-4 text-emerald-800" />
            Transit Cabin
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {formatDuration(elapsedSeconds)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block">Stops Served</span>
            <strong className="font-mono text-lg text-slate-900 tabular-nums">
              {stopsServed}
              <span className="text-xs font-normal text-slate-500">
                {' '}
                / {stopCount}
              </span>
            </strong>
          </div>
          <div className="p-3 bg-[#F6F4EF] border border-slate-200 rounded-lg">
            <span className="text-slate-500 block flex items-center gap-1">
              <Users className="w-3 h-3" /> Onboard
            </span>
            <strong className="font-mono text-lg text-slate-900 tabular-nums">
              {passengers}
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
            <span className="text-slate-500 block">Comfort</span>
            <strong
              className={`font-mono text-lg tabular-nums ${
                comfort >= 80 ? 'text-emerald-800' : 'text-amber-700'
              }`}
            >
              {comfort}%
            </strong>
          </div>
        </div>

        <div className="p-3.5 bg-[#F6F4EF] border border-slate-200 rounded-xl text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Next Stop</span>
            <span className="font-mono font-semibold text-slate-900">
              {nextStopName} ({nextStopDist}m)
            </span>
          </div>
          {doorsOpen && (
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-700 transition-all duration-100"
                style={{ width: `${boardingProgress}%` }}
              />
            </div>
          )}
        </div>

        {/* Bus Controls */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => shiftLane(-1)}
              className="py-2.5 px-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              Inner Lane
            </button>
            <button
              type="button"
              onClick={() => shiftLane(1)}
              className="py-2.5 px-3 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              Curb Lane
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.brake = true)}
              onPointerUp={() => (keysRef.current.brake = false)}
              onPointerLeave={() => (keysRef.current.brake = false)}
              className="py-3 px-3 bg-[#F6F4EF] active:bg-rose-700 active:text-white border border-slate-200 rounded-lg text-xs font-medium select-none cursor-pointer"
            >
              Air Brake (A)
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.gas = true)}
              onPointerUp={() => (keysRef.current.gas = false)}
              onPointerLeave={() => (keysRef.current.gas = false)}
              className="py-3 px-3 bg-emerald-800 active:bg-emerald-950 text-white rounded-lg text-xs font-semibold select-none cursor-pointer"
            >
              Throttle (D)
            </button>
          </div>

          <button
            type="button"
            onClick={toggleDoors}
            className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              doorsOpen
                ? 'bg-amber-500 text-amber-950'
                : inStopBay
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <DoorOpen className="w-4 h-4" />
            {doorsOpen
              ? 'Doors Open (Boarding...)'
              : inStopBay
                ? 'Stop & Open Doors (Space)'
                : 'Open Doors at Bay (Space)'}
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
              initRoute();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Route
          </button>
        </div>
      </div>
    </div>
  );
}
