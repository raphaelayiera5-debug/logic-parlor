import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  CheckCircle2,
  Compass,
  Feather,
  Flame,
  Flower2,
  Gem,
  Leaf,
  Moon,
  RotateCcw,
  Shell,
  Snowflake,
  Sun,
  Watch,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

type MemoryGridKey = '4x4' | '5x4' | '6x4';

const CARD_SYMBOLS = [
  { id: 'sun', label: 'Sunburst', Icon: Sun, color: 'text-amber-700' },
  { id: 'moon', label: 'Crescent', Icon: Moon, color: 'text-indigo-700' },
  { id: 'leaf', label: 'Botanical', Icon: Leaf, color: 'text-emerald-700' },
  { id: 'compass', label: 'Compass', Icon: Compass, color: 'text-sky-700' },
  { id: 'gem', label: 'Facet', Icon: Gem, color: 'text-violet-700' },
  { id: 'flame', label: 'Hearth', Icon: Flame, color: 'text-orange-700' },
  { id: 'anchor', label: 'Anchor', Icon: Anchor, color: 'text-slate-700' },
  { id: 'feather', label: 'Quill', Icon: Feather, color: 'text-rose-700' },
  { id: 'snowflake', label: 'Frost', Icon: Snowflake, color: 'text-cyan-700' },
  { id: 'flower', label: 'Lotus', Icon: Flower2, color: 'text-pink-700' },
  { id: 'shell', label: 'Nautilus', Icon: Shell, color: 'text-teal-700' },
  { id: 'watch', label: 'Chrono', Icon: Watch, color: 'text-stone-700' },
];

interface MemoryCard {
  uid: string;
  symbolId: string;
  flipped: boolean;
  matched: boolean;
}

function buildDeck(gridKey: MemoryGridKey): MemoryCard[] {
  const pairCount = gridKey === '4x4' ? 8 : gridKey === '5x4' ? 10 : 12;
  const chosen = CARD_SYMBOLS.slice(0, pairCount);
  const deck: MemoryCard[] = [];

  for (const sym of chosen) {
    deck.push({
      uid: `${sym.id}-a`,
      symbolId: sym.id,
      flipped: false,
      matched: false,
    });
    deck.push({
      uid: `${sym.id}-b`,
      symbolId: sym.id,
      flipped: false,
      matched: false,
    });
  }

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

interface MemoryGameProps {
  soundEnabled: boolean;
  onSolved: (gridKey: string, moves: number) => void;
  preferMultiplayer?: boolean;
  bestMoves: Record<string, number>;
}

export function MemoryGame({
  soundEnabled,
  onSolved,
  preferMultiplayer = false,
  bestMoves,
}: MemoryGameProps) {
  const [playerMode, setPlayerMode] = useState<'solo' | 'duel'>(() =>
    preferMultiplayer ? 'duel' : 'solo'
  );
  const [gridKey, setGridKey] = useState<MemoryGridKey>('4x4');
  const [cards, setCards] = useState<MemoryCard[]>(() => buildDeck('4x4'));
  const [openIndices, setOpenIndices] = useState<number[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [activePlayer, setActivePlayer] = useState<1 | 2>(1);
  const [duelScores, setDuelScores] = useState<{ p1: number; p2: number }>({
    p1: 0,
    p2: 0,
  });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [showHelp, setShowHelp] = useState(false);

  const victoryRecordedRef = useRef(false);
  const timeoutRef = useRef<number | null>(null);

  const startNewGame = useCallback((nextGrid: MemoryGridKey) => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setGridKey(nextGrid);
    setCards(buildDeck(nextGrid));
    setOpenIndices([]);
    setIsLocked(false);
    setMoves(0);
    setStreak(0);
    setActivePlayer(1);
    setDuelScores({ p1: 0, p2: 0 });
    setElapsedSeconds(0);
    setPlayState('PLAYING');
    victoryRecordedRef.current = false;
  }, []);

  useEffect(() => {
    if (preferMultiplayer) {
      setPlayerMode('duel');
    }
  }, [preferMultiplayer]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (playState !== 'PLAYING') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [playState]);

  const matchedPairs = useMemo(
    () => cards.filter((c) => c.matched).length / 2,
    [cards]
  );
  const totalPairs = cards.length / 2;

  useEffect(() => {
    if (
      cards.length > 0 &&
      matchedPairs === totalPairs &&
      !victoryRecordedRef.current
    ) {
      victoryRecordedRef.current = true;
      setPlayState('VICTORY');
      soundFx.victory(soundEnabled);
      onSolved(gridKey, moves);
    }
  }, [cards.length, matchedPairs, totalPairs, gridKey, moves, onSolved, soundEnabled]);

  function handleCardClick(index: number) {
    if (playState !== 'PLAYING' || isLocked) return;
    const card = cards[index];
    if (!card || card.flipped || card.matched) return;

    soundFx.flip(soundEnabled);

    const updated = cards.map((c, idx) =>
      idx === index ? { ...c, flipped: true } : c
    );
    setCards(updated);

    const nextOpen = [...openIndices, index];
    setOpenIndices(nextOpen);

    if (nextOpen.length === 2) {
      const [firstIdx, secondIdx] = nextOpen;
      setMoves((m) => m + 1);

      if (updated[firstIdx].symbolId === updated[secondIdx].symbolId) {
        soundFx.match(soundEnabled);
        setCards((prev) =>
          prev.map((c, idx) =>
            idx === firstIdx || idx === secondIdx ? { ...c, matched: true } : c
          )
        );
        setOpenIndices([]);
        setStreak((s) => s + 1);
        if (playerMode === 'duel') {
          setDuelScores((prev) =>
            activePlayer === 1
              ? { ...prev, p1: prev.p1 + 1 }
              : { ...prev, p2: prev.p2 + 1 }
          );
        }
      } else {
        setIsLocked(true);
        setStreak(0);
        timeoutRef.current = window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c, idx) =>
              idx === firstIdx || idx === secondIdx
                ? { ...c, flipped: false }
                : c
            )
          );
          setOpenIndices([]);
          setIsLocked(false);
          if (playerMode === 'duel') {
            setActivePlayer((p) => (p === 1 ? 2 : 1));
          }
        }, 650);
      }
    }
  }

  const colClass =
    gridKey === '4x4'
      ? 'grid-cols-4 max-w-[460px]'
      : gridKey === '5x4'
        ? 'grid-cols-5 max-w-[560px]'
        : 'grid-cols-6 max-w-[660px]';

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Memory Pattern Recall
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Reveal and match every pair of illustrated emblems in as few moves
            as possible.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Pairs{' '}
              <strong className="font-mono text-slate-900">
                {matchedPairs}/{totalPairs}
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
              Streak{' '}
              <strong className="font-mono text-amber-700">{streak}</strong>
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
            {bestMoves[gridKey] !== undefined && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Best{' '}
                  <strong className="font-mono text-emerald-800">
                    {bestMoves[gridKey]} moves
                  </strong>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg">
            {(
              [
                { id: 'solo', label: 'Solo' },
                { id: 'duel', label: '2P Duel' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setPlayerMode(mode.id);
                  startNewGame(gridKey);
                }}
                aria-pressed={playerMode === mode.id}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  playerMode === mode.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg">
            {(['4x4', '5x4', '6x4'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  startNewGame(key);
                }}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  gridKey === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative bg-white border border-slate-200 rounded-xl p-6 flex flex-col items-center">
        {playerMode === 'duel' && (
          <div className="w-full max-w-[560px] mb-5 grid grid-cols-2 gap-3">
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs ${
                activePlayer === 1 && playState === 'PLAYING'
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-[#F6F4EF] border-slate-200'
              }`}
            >
              <div>
                <span className="font-semibold text-slate-900 block">
                  Player 1
                </span>
                <span className="text-[11px] text-emerald-800">
                  {activePlayer === 1 && playState === 'PLAYING'
                    ? 'Active Turn'
                    : 'Waiting'}
                </span>
              </div>
              <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {duelScores.p1}
              </span>
            </div>
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs ${
                activePlayer === 2 && playState === 'PLAYING'
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-[#F6F4EF] border-slate-200'
              }`}
            >
              <div>
                <span className="font-semibold text-slate-900 block">
                  Player 2
                </span>
                <span className="text-[11px] text-amber-800">
                  {activePlayer === 2 && playState === 'PLAYING'
                    ? 'Active Turn'
                    : 'Waiting'}
                </span>
              </div>
              <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {duelScores.p2}
              </span>
            </div>
          </div>
        )}
        <div className={`grid ${colClass} gap-3 w-full`}>
          {cards.map((card, index) => {
            const sym = CARD_SYMBOLS.find((s) => s.id === card.symbolId)!;
            const SymbolIcon = sym.Icon;
            const revealed = card.flipped || card.matched;

            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardClick(index)}
                disabled={revealed}
                className={`aspect-square rounded-xl border transition-all duration-150 flex flex-col items-center justify-center gap-1.5 select-none ${
                  card.matched
                    ? 'bg-emerald-50 border-emerald-300 cursor-default'
                    : revealed
                      ? 'bg-white border-slate-400 cursor-default'
                      : 'bg-[#0F5132] hover:bg-[#13653F] border-[#0C4128] cursor-pointer active:scale-[0.97]'
                }`}
                aria-label={revealed ? sym.label : `Face down card ${index + 1}`}
              >
                {revealed ? (
                  <>
                    <SymbolIcon className={`w-7 h-7 sm:w-8 sm:h-8 ${sym.color}`} />
                    <span className="text-[10px] font-medium text-slate-600 hidden sm:block">
                      {sym.label}
                    </span>
                  </>
                ) : (
                  <div className="w-5 h-5 rounded-full border border-emerald-200/35" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.click(soundEnabled);
            startNewGame(gridKey);
          }}
          className="mt-6 flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Deal New Deck
        </button>

        {playState === 'VICTORY' && (
          <div className="absolute inset-0 bg-slate-950/65 rounded-xl flex items-center justify-center p-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
              <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
              <h2 className="font-display text-xl font-semibold text-slate-900">
                {playerMode === 'duel'
                  ? duelScores.p1 === duelScores.p2
                    ? 'Draw Match!'
                    : duelScores.p1 > duelScores.p2
                      ? 'Player 1 Wins!'
                      : 'Player 2 Wins!'
                  : 'All Pairs Matched'}
              </h2>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                {playerMode === 'duel'
                  ? `P1 ${duelScores.p1} pairs · P2 ${duelScores.p2} pairs · ${moves} turns`
                  : `${moves} moves · ${formatDuration(elapsedSeconds)}`}
              </p>
              <button
                type="button"
                onClick={() => startNewGame(gridKey)}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>
      <HowToPlayModal
        gameId="memory"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
