import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Crown,
  Lightbulb,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import { soundFx } from '../utils/sound';
import { ChessPieceSvg } from './ChessPieces';
import {
  applyMove,
  chooseBestMove,
  computeCapturedAndMaterial,
  createInitialChessState,
  formatMoveSAN,
  getGameStatus,
  getLegalMoves,
  isKingInCheck,
  oppositeColor,
  type ChessDifficulty,
  type ChessMove,
  type ChessState,
  type GameStatus,
  type PieceColor,
  type PromotionPiece,
  type SquareCoord,
} from './chessEngine';

type OpponentMode = 'bot' | 'local';

interface HistoryEntry {
  state: ChessState;
  san: string | null;
  lastMove: { from: SquareCoord; to: SquareCoord } | null;
}

interface ChessGameProps {
  soundEnabled: boolean;
  onSolved: (difficulty: string, moves: number) => void;
  onMatchEnd?: (outcome: 'win' | 'loss' | 'draw') => void;
  preferMultiplayer?: boolean;
  bestMoves: Record<string, number>;
}

const DIFFICULTY_LABEL: Record<ChessDifficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export function ChessGame({
  soundEnabled,
  onSolved,
  onMatchEnd,
  preferMultiplayer = false,
  bestMoves,
}: ChessGameProps) {
  const [opponentMode, setOpponentMode] = useState<OpponentMode>(() =>
    preferMultiplayer ? 'local' : 'bot'
  );
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('medium');
  const [humanColor, setHumanColor] = useState<PieceColor>('w');
  const [flipped, setFlipped] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => [
    { state: createInitialChessState(), san: null, lastMove: null },
  ]);
  const [selected, setSelected] = useState<SquareCoord | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: SquareCoord;
    to: SquareCoord;
    candidates: ChessMove[];
  } | null>(null);
  const [hintMove, setHintMove] = useState<{
    from: SquareCoord;
    to: SquareCoord;
  } | null>(null);
  const [botThinking, setBotThinking] = useState(false);

  const solvedReportedRef = useRef(false);
  const moveListRef = useRef<HTMLDivElement | null>(null);

  const currentEntry = history[history.length - 1];
  const state = currentEntry.state;

  const legalMoves = useMemo(() => getLegalMoves(state), [state]);
  const status: GameStatus = useMemo(
    () => getGameStatus(state, legalMoves),
    [state, legalMoves]
  );
  const inCheck = useMemo(
    () => isKingInCheck(state.board, state.turn),
    [state]
  );

  const capturedInfo = useMemo(
    () => computeCapturedAndMaterial(state.board),
    [state.board]
  );

  const selectedLegalMoves = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter(
      (m) => m.from.r === selected.r && m.from.c === selected.c
    );
  }, [legalMoves, selected]);

  const resetMatch = useCallback(
    (nextColor?: PieceColor) => {
      const targetColor = nextColor ?? humanColor;
      solvedReportedRef.current = false;
      setHistory([
        { state: createInitialChessState(), san: null, lastMove: null },
      ]);
      setSelected(null);
      setPendingPromotion(null);
      setHintMove(null);
      setBotThinking(false);
      setFlipped(targetColor === 'b');
    },
    [humanColor]
  );

  useEffect(() => {
    if (preferMultiplayer) {
      setOpponentMode('local');
      setFlipped(false);
    }
  }, [preferMultiplayer]);

  const commitMove = useCallback(
    (move: ChessMove) => {
      const prevEntry = history[history.length - 1];
      const prevState = prevEntry.state;
      const prevLegal = getLegalMoves(prevState);
      const nextState = applyMove(prevState, move, true);
      const nextLegal = getLegalMoves(nextState);
      const san = formatMoveSAN(
        prevState,
        move,
        prevLegal,
        nextState,
        nextLegal
      );
      const nextStatus = getGameStatus(nextState, nextLegal);
      const nextInCheck = isKingInCheck(nextState.board, nextState.turn);

      setHistory((prev) => [
        ...prev,
        {
          state: nextState,
          san,
          lastMove: { from: move.from, to: move.to },
        },
      ]);
      setSelected(null);
      setPendingPromotion(null);
      setHintMove(null);

      // Audio & completion trigger
      if (nextStatus === 'CHECKMATE_WHITE' || nextStatus === 'CHECKMATE_BLACK') {
        const winner: PieceColor =
          nextStatus === 'CHECKMATE_WHITE' ? 'w' : 'b';
        const isHumanWin =
          opponentMode === 'local' || winner === humanColor;
        if (isHumanWin) {
          soundFx.victory(soundEnabled);
          if (!solvedReportedRef.current) {
            solvedReportedRef.current = true;
            onSolved(
              opponentMode === 'bot' ? difficulty : '2p',
              prevState.fullMoveNumber
            );
            onMatchEnd?.('win');
          }
        } else {
          soundFx.error(soundEnabled);
          if (!solvedReportedRef.current) {
            solvedReportedRef.current = true;
            onMatchEnd?.('loss');
          }
        }
      } else if (nextStatus !== 'PLAYING') {
        soundFx.flip(soundEnabled);
        if (!solvedReportedRef.current) {
          solvedReportedRef.current = true;
          onMatchEnd?.('draw');
        }
      } else if (nextInCheck) {
        soundFx.horn(soundEnabled);
      } else if (move.captured || move.promotion) {
        soundFx.match(soundEnabled);
      } else {
        soundFx.snap(soundEnabled);
      }
    },
    [
      difficulty,
      history,
      humanColor,
      onMatchEnd,
      onSolved,
      opponentMode,
      soundEnabled,
    ]
  );

  // Bot turn scheduler
  useEffect(() => {
    if (opponentMode !== 'bot') {
      setBotThinking(false);
      return;
    }
    if (status !== 'PLAYING') {
      setBotThinking(false);
      return;
    }
    if (state.turn === humanColor) {
      setBotThinking(false);
      return;
    }

    setBotThinking(true);
    const timer = window.setTimeout(() => {
      const botMove = chooseBestMove(state, difficulty);
      setBotThinking(false);
      if (botMove) {
        commitMove(botMove);
      }
    }, 460);

    return () => {
      window.clearTimeout(timer);
    };
  }, [commitMove, difficulty, humanColor, opponentMode, state, status]);

  // Auto-scroll move list
  useEffect(() => {
    if (moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
    }
  }, [history.length]);

  const isHumanTurn =
    status === 'PLAYING' &&
    (opponentMode === 'local' || state.turn === humanColor) &&
    !botThinking;

  const handleSquareClick = (r: number, c: number) => {
    if (!isHumanTurn || pendingPromotion) return;

    const clickedPiece = state.board[r][c];

    // If a piece is already selected, check if clicked square is a legal target
    if (selected) {
      if (selected.r === r && selected.c === c) {
        setSelected(null);
        return;
      }

      const matchingMoves = selectedLegalMoves.filter(
        (m) => m.to.r === r && m.to.c === c
      );

      if (matchingMoves.length > 0) {
        if (matchingMoves.length > 1 || matchingMoves[0].promotion) {
          setPendingPromotion({
            from: selected,
            to: { r, c },
            candidates: matchingMoves,
          });
          soundFx.click(soundEnabled);
          return;
        }
        commitMove(matchingMoves[0]);
        return;
      }
    }

    // Select own piece on active turn
    if (clickedPiece && clickedPiece.color === state.turn) {
      soundFx.click(soundEnabled);
      setSelected({ r, c });
      return;
    }

    setSelected(null);
  };

  const handlePromotionPick = (promoType: PromotionPiece) => {
    if (!pendingPromotion) return;
    const chosen = pendingPromotion.candidates.find(
      (m) => m.promotion === promoType
    );
    if (chosen) {
      commitMove(chosen);
    }
  };

  const handleUndo = () => {
    if (history.length <= 1 || botThinking) return;
    soundFx.flip(soundEnabled);
    setPendingPromotion(null);
    setSelected(null);
    setHintMove(null);

    if (opponentMode === 'bot') {
      // Revert back to the human's previous turn
      let stepsBack = 1;
      if (state.turn === humanColor && history.length >= 3) {
        stepsBack = 2;
      }
      setHistory((prev) => prev.slice(0, Math.max(1, prev.length - stepsBack)));
      solvedReportedRef.current = false;
    } else {
      setHistory((prev) => prev.slice(0, prev.length - 1));
      solvedReportedRef.current = false;
    }
  };

  const handleHint = () => {
    if (!isHumanTurn) return;
    soundFx.click(soundEnabled);
    const recommended = chooseBestMove(state, 'medium');
    if (recommended) {
      setHintMove({ from: recommended.from, to: recommended.to });
      setSelected(recommended.from);
    }
  };

  // Build move pairs for SAN display
  const movePairs = useMemo(() => {
    const sans = history
      .slice(1)
      .map((entry) => entry.san || '');
    const pairs: Array<{ num: number; white: string; black?: string }> = [];
    for (let i = 0; i < sans.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: sans[i],
        black: sans[i + 1],
      });
    }
    return pairs;
  }, [history]);

  // Display order rows & cols based on flip
  const displayRows = useMemo(
    () => (flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]),
    [flipped]
  );
  const displayCols = useMemo(
    () => (flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]),
    [flipped]
  );

  const topPlayerColor: PieceColor = flipped ? 'w' : 'b';
  const bottomPlayerColor: PieceColor = flipped ? 'b' : 'w';

  const getPlayerLabel = (color: PieceColor) => {
    if (opponentMode === 'local') {
      return color === 'w' ? 'Player 1 (White)' : 'Player 2 (Black)';
    }
    if (color === humanColor) {
      return `You (${color === 'w' ? 'White' : 'Black'})`;
    }
    return `Parlor Bot · ${DIFFICULTY_LABEL[difficulty]}`;
  };

  const getCapturedForColor = (color: PieceColor) =>
    color === 'w' ? capturedInfo.capturedByWhite : capturedInfo.capturedByBlack;

  const getMaterialLead = (color: PieceColor) => {
    if (color === 'w' && capturedInfo.whiteAdvantage > 0) {
      return `+${capturedInfo.whiteAdvantage}`;
    }
    if (color === 'b' && capturedInfo.whiteAdvantage < 0) {
      return `+${Math.abs(capturedInfo.whiteAdvantage)}`;
    }
    return null;
  };

  const statusText = useMemo(() => {
    switch (status) {
      case 'CHECKMATE_WHITE':
        return 'Checkmate · White Wins';
      case 'CHECKMATE_BLACK':
        return 'Checkmate · Black Wins';
      case 'STALEMATE':
        return 'Draw by Stalemate';
      case 'DRAW_FIFTY':
        return 'Draw · 50-Move Rule';
      case 'DRAW_INSUFFICIENT':
        return 'Draw · Insufficient Material';
      case 'DRAW_REPETITION':
        return 'Draw · Threefold Repetition';
      default:
        if (botThinking) return 'Parlor Bot is thinking…';
        return `${state.turn === 'w' ? 'White' : 'Black'} to Move${
          inCheck ? ' · Check' : ''
        }`;
    }
  }, [botThinking, inCheck, state.turn, status]);

  const bestKey = opponentMode === 'bot' ? difficulty : '2p';
  const currentBest = bestMoves[bestKey];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Parlor Chess
            </h1>
            <HowToPlayButton
              soundEnabled={soundEnabled}
              onOpen={() => setShowHelp(true)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Full tournament rules with castling, en passant, pawn promotion,
            and tactical AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {currentBest !== undefined && (
            <div className="text-xs text-slate-600 tabular-nums">
              Best Win{' '}
              <strong className="font-mono text-emerald-800">
                {currentBest} moves
              </strong>
            </div>
          )}

          {/* Opponent Mode */}
          <div
            role="group"
            aria-label="Chess opponent mode"
            className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
          >
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setOpponentMode('bot');
                resetMatch();
              }}
              aria-pressed={opponentMode === 'bot'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                opponentMode === 'bot'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              vs Bot
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setOpponentMode('local');
                resetMatch('w');
              }}
              aria-pressed={opponentMode === 'local'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                opponentMode === 'local'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2 Players
            </button>
          </div>

          {/* Side Picker (Bot Mode) */}
          {opponentMode === 'bot' && (
            <div
              role="group"
              aria-label="Choose your piece color"
              className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
            >
              {(
                [
                  { id: 'w', label: 'Play White' },
                  { id: 'b', label: 'Play Black' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundFx.click(soundEnabled);
                    setHumanColor(item.id);
                    resetMatch(item.id);
                  }}
                  aria-pressed={humanColor === item.id}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    humanColor === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Difficulty Toggle (Bot Mode) */}
          {opponentMode === 'bot' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                Bot Level
              </span>
              <div
                role="group"
                aria-label="Chess bot difficulty"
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
                      resetMatch();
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
          )}
        </div>
      </div>

      {/* Main Board & Telemetry Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-6 items-start">
        {/* Chessboard Column */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          {/* Top Player Strip */}
          <div className="max-w-[540px] mx-auto flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-4 h-4 rounded-sm border shrink-0 ${
                  topPlayerColor === 'w'
                    ? 'bg-white gn-swatch border-slate-400'
                    : 'bg-slate-800 border-slate-900'
                }`}
              />
              <span className="text-sm font-semibold text-slate-900 truncate">
                {getPlayerLabel(topPlayerColor)}
              </span>
              {status === 'PLAYING' && state.turn === topPlayerColor && (
                <span className="text-xs font-medium text-emerald-800 whitespace-nowrap">
                  · Active Turn
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center -space-x-1">
                {getCapturedForColor(topPlayerColor).map((type, idx) => (
                  <div key={`${type}-${idx}`} className="w-4 h-4">
                    <ChessPieceSvg
                      color={oppositeColor(topPlayerColor)}
                      type={type}
                    />
                  </div>
                ))}
              </div>
              {getMaterialLead(topPlayerColor) && (
                <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                  {getMaterialLead(topPlayerColor)}
                </span>
              )}
            </div>
          </div>

          {/* 8x8 Interactive Board */}
          <div className="relative max-w-[540px] w-full mx-auto">
            <div
              role="grid"
              aria-label="Chess board"
              className="grid grid-cols-8 aspect-square w-full border border-slate-300 rounded-lg overflow-hidden select-none"
            >
              {displayRows.map((r, visualRowIdx) =>
                displayCols.map((c, visualColIdx) => {
                  const isDark = (r + c) % 2 === 1;
                  const piece = state.board[r][c];
                  const isSelected =
                    selected?.r === r && selected?.c === c;
                  const isLastFrom =
                    currentEntry.lastMove?.from.r === r &&
                    currentEntry.lastMove?.from.c === c;
                  const isLastTo =
                    currentEntry.lastMove?.to.r === r &&
                    currentEntry.lastMove?.to.c === c;
                  const isHintSquare =
                    (hintMove?.from.r === r && hintMove?.from.c === c) ||
                    (hintMove?.to.r === r && hintMove?.to.c === c);

                  const isLegalTarget = selectedLegalMoves.some(
                    (m) => m.to.r === r && m.to.c === c
                  );
                  const isKingChecked =
                    inCheck &&
                    piece?.type === 'k' &&
                    piece.color === state.turn;

                  let bgClass = isDark ? 'bg-[#5E7B6A]' : 'bg-[#EDE7D9]';
                  if (isLastFrom || isLastTo) {
                    bgClass = isDark ? 'bg-[#7A915B]' : 'bg-[#E3DC9B]';
                  }
                  if (isSelected) {
                    bgClass = isDark ? 'bg-[#3C7B63]' : 'bg-[#BFE3CF]';
                  }
                  if (isKingChecked) {
                    bgClass = 'bg-rose-500/80';
                  }

                  const coordTextClass = isDark
                    ? 'text-[#EDE7D9]/85'
                    : 'text-[#4B6355]/85';

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleSquareClick(r, c)}
                      aria-label={`Square ${String.fromCharCode(97 + c)}${8 - r}${
                        piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''
                      }`}
                      className={`relative flex items-center justify-center p-1 transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-emerald-800 cursor-pointer ${bgClass} ${
                        isHintSquare
                          ? 'ring-2 ring-inset ring-amber-400'
                          : ''
                      }`}
                    >
                      {/* Rank Coordinate on left-most column */}
                      {visualColIdx === 0 && (
                        <span
                          className={`absolute top-0.5 left-1 text-[10px] font-mono font-semibold leading-none tabular-nums pointer-events-none ${coordTextClass}`}
                        >
                          {8 - r}
                        </span>
                      )}

                      {/* File Coordinate on bottom-most row */}
                      {visualRowIdx === 7 && (
                        <span
                          className={`absolute bottom-0.5 right-1 text-[10px] font-mono font-semibold leading-none pointer-events-none ${coordTextClass}`}
                        >
                          {String.fromCharCode(97 + c)}
                        </span>
                      )}

                      {/* Chess Piece */}
                      {piece && (
                        <div className="w-[86%] h-[86%] transition-transform duration-150">
                          <ChessPieceSvg
                            color={piece.color}
                            type={piece.type}
                          />
                        </div>
                      )}

                      {/* Legal Move Affordance */}
                      {isLegalTarget && !piece && (
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-slate-900/25 pointer-events-none"
                        />
                      )}
                      {isLegalTarget && piece && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-1 rounded-full border-[3px] border-slate-900/35 pointer-events-none"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Pawn Promotion Selector Overlay */}
            {pendingPromotion && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Choose pawn promotion piece"
                className="absolute inset-0 z-20 bg-slate-950/55 rounded-lg flex items-center justify-center p-4"
              >
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 shadow-lg max-w-xs w-full text-center">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Promote Pawn
                  </h2>
                  <p className="text-xs text-slate-600">
                    Select which piece to promote into:
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {(['q', 'r', 'b', 'n'] as PromotionPiece[]).map((pType) => (
                      <button
                        key={pType}
                        type="button"
                        onClick={() => handlePromotionPick(pType)}
                        className="aspect-square p-2 bg-[#F6F4EF] hover:bg-emerald-50 border border-slate-200 hover:border-emerald-700 rounded-lg transition-colors cursor-pointer flex flex-col items-center justify-center"
                        aria-label={`Promote to ${pType}`}
                      >
                        <ChessPieceSvg color={state.turn} type={pType} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Player Strip */}
          <div className="max-w-[540px] mx-auto flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-4 h-4 rounded-sm border shrink-0 ${
                  bottomPlayerColor === 'w'
                    ? 'bg-white gn-swatch border-slate-400'
                    : 'bg-slate-800 border-slate-900'
                }`}
              />
              <span className="text-sm font-semibold text-slate-900 truncate">
                {getPlayerLabel(bottomPlayerColor)}
              </span>
              {status === 'PLAYING' && state.turn === bottomPlayerColor && (
                <span className="text-xs font-medium text-emerald-800 whitespace-nowrap">
                  · Active Turn
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center -space-x-1">
                {getCapturedForColor(bottomPlayerColor).map((type, idx) => (
                  <div key={`${type}-${idx}`} className="w-4 h-4">
                    <ChessPieceSvg
                      color={oppositeColor(bottomPlayerColor)}
                      type={type}
                    />
                  </div>
                ))}
              </div>
              {getMaterialLead(bottomPlayerColor) && (
                <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                  {getMaterialLead(bottomPlayerColor)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Side Match Controls & SAN Move Log */}
        <aside className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {/* Status Readout */}
          <div className="pb-4 border-b border-slate-100 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Match Status</span>
              <span className="font-mono tabular-nums">
                Move {state.fullMoveNumber}
              </span>
            </div>
            <div
              className={`px-3.5 py-2.5 rounded-lg border text-sm font-semibold flex items-center justify-between gap-2 ${
                status !== 'PLAYING'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : inCheck
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-[#F6F4EF] border-slate-200 text-slate-900'
              }`}
            >
              <span>{statusText}</span>
              {status !== 'PLAYING' && (
                <Crown className="w-4 h-4 text-emerald-800 shrink-0" />
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                resetMatch();
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Match
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length <= 1 || botThinking}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] disabled:opacity-45 disabled:pointer-events-none border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={handleHint}
              disabled={!isHumanTurn}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] disabled:opacity-45 disabled:pointer-events-none border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              Hint
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setFlipped((prev) => !prev);
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              Flip Board
            </button>
          </div>

          {/* SAN Move History */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-slate-700">Move History</span>
              <span className="font-mono tabular-nums">
                {history.length - 1} ply
              </span>
            </div>

            <div
              ref={moveListRef}
              className="h-60 overflow-y-auto border border-slate-200 rounded-lg bg-[#F6F4EF]/60 divide-y divide-slate-200/70"
            >
              {movePairs.length === 0 ? (
                <div className="h-full flex items-center justify-center px-4 text-xs text-slate-500 text-center">
                  Make the opening move to start recording notation.
                </div>
              ) : (
                movePairs.map((pair) => (
                  <div
                    key={pair.num}
                    className="grid grid-cols-[36px_1fr_1fr] items-center px-3 py-1.5 text-xs font-mono tabular-nums"
                  >
                    <span className="text-slate-400">{pair.num}.</span>
                    <span className="font-semibold text-slate-900">
                      {pair.white}
                    </span>
                    <span className="font-medium text-slate-700">
                      {pair.black ?? ''}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {status !== 'PLAYING' && (
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600">
                Match finished in {state.fullMoveNumber} moves.
              </span>
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  resetMatch();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Play Again
              </button>
            </div>
          )}
        </aside>
      </div>

      <HowToPlayModal
        gameId="chess"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
