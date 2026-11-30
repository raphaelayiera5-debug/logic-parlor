import { useEffect, useState } from 'react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';
import { BusRouteSim } from './BusRouteSim';
import { CarRacingSim, type DriveDifficulty } from './CarRacingSim';

type DriveMode = 'racing' | 'bus';

interface DriveSimGameProps {
  soundEnabled: boolean;
  onSolved: (difficulty: DriveDifficulty, seconds: number) => void;
  preferMultiplayer?: boolean;
  bestSeconds: Record<string, number>;
}

export function DriveSimGame({
  soundEnabled,
  onSolved,
  preferMultiplayer = false,
  bestSeconds,
}: DriveSimGameProps) {
  const [mode, setMode] = useState<DriveMode>('racing');
  const [playerCount, setPlayerCount] = useState<1 | 2>(() =>
    preferMultiplayer ? 2 : 1
  );
  const [difficulty, setDifficulty] = useState<DriveDifficulty>('medium');
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (preferMultiplayer) {
      setMode('racing');
      setPlayerCount(2);
    }
  }, [preferMultiplayer]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Car Racing &amp; Bus Simulation
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'racing'
              ? playerCount === 2
                ? '2-Player local split-keyboard race (WASD + Shift vs Arrows + Space) on Apex Circuit.'
                : 'Race 3 rivals around Apex Circuit with nitro boosts and lap timing.'
              : 'Drive the Metro transit corridor, obey signals, and serve every bus bay smoothly.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {bestSeconds[difficulty] !== undefined && (
            <div className="text-xs text-slate-600 tabular-nums">
              Best{' '}
              <strong className="font-mono text-emerald-800">
                {formatDuration(bestSeconds[difficulty])}
              </strong>
            </div>
          )}

          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="Driving simulation mode"
            className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
          >
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setMode('racing');
              }}
              aria-pressed={mode === 'racing'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'racing'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Car Racing
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setMode('bus');
              }}
              aria-pressed={mode === 'bus'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'bus'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bus Route Sim
            </button>
          </div>

          {/* 1P / 2P Toggle for Car Racing */}
          {mode === 'racing' && (
            <div
              role="group"
              aria-label="Racing player count"
              className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
            >
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setPlayerCount(1);
                }}
                aria-pressed={playerCount === 1}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  playerCount === 1
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1 Player
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setPlayerCount(2);
                }}
                aria-pressed={playerCount === 2}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  playerCount === 2
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2 Players
              </button>
            </div>
          )}

          {/* Difficulty Toggle */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">
              Difficulty
            </span>
            <div
              role="group"
              aria-label="Driving simulation difficulty"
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

      {mode === 'racing' ? (
        <CarRacingSim
          soundEnabled={soundEnabled}
          difficulty={difficulty}
          playerCount={playerCount}
          onRaceFinished={onSolved}
        />
      ) : (
        <BusRouteSim
          soundEnabled={soundEnabled}
          difficulty={difficulty}
          onRouteComplete={onSolved}
        />
      )}

      <HowToPlayModal
        gameId="drive"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
