import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { HowToPlayButton, HowToPlayModal } from '../components/HowToPlayModal';
import type { JigsawArtwork, PlayState } from '../types/games';
import { soundFx } from '../utils/sound';
import { formatDuration } from '../utils/stats';

export const JIGSAW_ARTWORKS: JigsawArtwork[] = [
  {
    id: 'conservatory',
    title: 'Botanical Conservatory',
    subtitle: 'Orchids & Mosaic Glasshouse',
    imageUrl: '/src/assets/images/jigsaw_botanical_conservatory_1796035948755.jpg',
  },
  {
    id: 'lighthouse',
    title: 'Coastal Lighthouse',
    subtitle: 'Golden Hour Sea Cliffs',
    imageUrl: '/src/assets/images/jigsaw_coastal_lighthouse_1796035949814.jpg',
  },
  {
    id: 'observatory',
    title: 'Alpine Observatory',
    subtitle: 'Starlit Copper Dome',
    imageUrl: '/src/assets/images/jigsaw_mountain_observatory_1796035949930.jpg',
  },
  {
    id: 'kyoto',
    title: 'Kyoto Lantern Street',
    subtitle: 'Sakura & Timber Storefronts',
    imageUrl: '/src/assets/images/jigsaw_kyoto_market_1796035949602.jpg',
  },
];

interface JigsawPieceData {
  id: string;
  row: number;
  col: number;
  dataUrl: string;
  placed: boolean;
}

interface EdgeConfig {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

function drawJigsawEdge(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  polarity: number
) {
  if (polarity === 0) {
    ctx.lineTo(x2, y2);
    return;
  }

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  // Normal pointing outward for clockwise traversal
  const nx = uy * polarity;
  const ny = -ux * polarity;

  const tabDepth = len * 0.22;

  const pt = (along: number, out: number): [number, number] => [
    x1 + ux * (len * along) + nx * (tabDepth * out),
    y1 + uy * (len * along) + ny * (tabDepth * out),
  ];

  const [p1x, p1y] = pt(0.35, 0);
  const [c1x, c1y] = pt(0.4, 0.08);
  const [c2x, c2y] = pt(0.34, 0.72);
  const [p2x, p2y] = pt(0.42, 0.95);
  const [c3x, c3y] = pt(0.47, 1.12);
  const [c4x, c4y] = pt(0.53, 1.12);
  const [p3x, p3y] = pt(0.58, 0.95);
  const [c5x, c5y] = pt(0.66, 0.72);
  const [c6x, c6y] = pt(0.6, 0.08);
  const [p4x, p4y] = pt(0.65, 0);

  ctx.lineTo(p1x, p1y);
  ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2x, p2y);
  ctx.bezierCurveTo(c3x, c3y, c4x, c4y, p3x, p3y);
  ctx.bezierCurveTo(c5x, c5y, c6x, c6y, p4x, p4y);
  ctx.lineTo(x2, y2);
}

function buildJigsawPieces(
  img: HTMLImageElement,
  gridSize: number
): JigsawPieceData[] {
  const boardPx = 720;
  const cellPx = boardPx / gridSize;
  const padPx = Math.round(cellPx * 0.28);

  // Create normalized square source canvas
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = boardPx;
  srcCanvas.height = boardPx;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return [];

  srcCtx.drawImage(img, 0, 0, boardPx, boardPx);

  // Build deterministic-interlocking edge polarity grid
  const hEdges: number[][] = Array.from({ length: gridSize + 1 }, (_, r) =>
    Array.from({ length: gridSize }, () =>
      r === 0 || r === gridSize ? 0 : Math.random() > 0.5 ? 1 : -1
    )
  );
  const vEdges: number[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize + 1 }, (_, c) =>
      c === 0 || c === gridSize ? 0 : Math.random() > 0.5 ? 1 : -1
    )
  );

  const pieces: JigsawPieceData[] = [];

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const edges: EdgeConfig = {
        top: -hEdges[r][c],
        right: vEdges[r][c + 1],
        bottom: hEdges[r + 1][c],
        left: -vEdges[r][c],
      };

      const pieceCanvas = document.createElement('canvas');
      pieceCanvas.width = Math.round(cellPx + padPx * 2);
      pieceCanvas.height = Math.round(cellPx + padPx * 2);
      const ctx = pieceCanvas.getContext('2d');
      if (!ctx) continue;

      const x0 = padPx;
      const y0 = padPx;
      const x1 = padPx + cellPx;
      const y1 = padPx + cellPx;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      drawJigsawEdge(ctx, x0, y0, x1, y0, edges.top);
      drawJigsawEdge(ctx, x1, y0, x1, y1, edges.right);
      drawJigsawEdge(ctx, x1, y1, x0, y1, edges.bottom);
      drawJigsawEdge(ctx, x0, y1, x0, y0, edges.left);
      ctx.closePath();

      ctx.clip();
      ctx.drawImage(
        srcCanvas,
        c * cellPx - padPx,
        r * cellPx - padPx,
        cellPx + padPx * 2,
        cellPx + padPx * 2,
        0,
        0,
        pieceCanvas.width,
        pieceCanvas.height
      );
      ctx.restore();

      // Subtle bevel edge for tactile piece definition
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      drawJigsawEdge(ctx, x0, y0, x1, y0, edges.top);
      drawJigsawEdge(ctx, x1, y0, x1, y1, edges.right);
      drawJigsawEdge(ctx, x1, y1, x0, y1, edges.bottom);
      drawJigsawEdge(ctx, x0, y1, x0, y0, edges.left);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      pieces.push({
        id: `${r}-${c}`,
        row: r,
        col: c,
        dataUrl: pieceCanvas.toDataURL('image/png'),
        placed: false,
      });
    }
  }

  return pieces;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface JigsawGameProps {
  soundEnabled: boolean;
  onSolved: (gridSize: number, seconds: number) => void;
  bestSeconds?: number;
}

export function JigsawGame({
  soundEnabled,
  onSolved,
  bestSeconds,
}: JigsawGameProps) {
  const [selectedArtwork, setSelectedArtwork] = useState<JigsawArtwork>(
    JIGSAW_ARTWORKS[0]
  );
  const [gridSize, setGridSize] = useState<number>(4);
  const [pieces, setPieces] = useState<JigsawPieceData[]>([]);
  const [trayOrder, setTrayOrder] = useState<string[]>([]);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [playState, setPlayState] = useState<PlayState>('PLAYING');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isLoadingBoard, setIsLoadingBoard] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [draggingPiece, setDraggingPiece] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const victoryRecordedRef = useRef(false);

  const initPuzzle = useCallback(
    (artwork: JigsawArtwork, size: number) => {
      setIsLoadingBoard(true);
      setPlayState('PLAYING');
      setElapsedSeconds(0);
      setSelectedPieceId(null);
      setDraggingPiece(null);
      victoryRecordedRef.current = false;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const built = buildJigsawPieces(img, size);
        setPieces(built);
        setTrayOrder(shuffleArray(built.map((p) => p.id)));
        setIsLoadingBoard(false);
      };
      img.src = artwork.imageUrl;
    },
    []
  );

  useEffect(() => {
    initPuzzle(selectedArtwork, gridSize);
  }, [selectedArtwork, gridSize, initPuzzle]);

  useEffect(() => {
    if (playState !== 'PLAYING' || isLoadingBoard) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [playState, isLoadingBoard]);

  const placedCount = useMemo(
    () => pieces.filter((p) => p.placed).length,
    [pieces]
  );

  useEffect(() => {
    if (
      pieces.length > 0 &&
      placedCount === pieces.length &&
      !victoryRecordedRef.current
    ) {
      victoryRecordedRef.current = true;
      setPlayState('VICTORY');
      soundFx.victory(soundEnabled);
      onSolved(gridSize, elapsedSeconds);
    }
  }, [pieces.length, placedCount, elapsedSeconds, gridSize, onSolved, soundEnabled]);

  const placePieceIfMatches = useCallback(
    (pieceId: string, targetRow: number, targetCol: number) => {
      const piece = pieces.find((p) => p.id === pieceId);
      if (!piece || piece.placed) return false;

      if (piece.row === targetRow && piece.col === targetCol) {
        soundFx.snap(soundEnabled);
        setPieces((prev) =>
          prev.map((p) => (p.id === pieceId ? { ...p, placed: true } : p))
        );
        setSelectedPieceId(null);
        return true;
      }

      soundFx.error(soundEnabled);
      return false;
    },
    [pieces, soundEnabled]
  );

  const handleBoardDropAtClientPos = useCallback(
    (pieceId: string, clientX: number, clientY: number) => {
      const board = boardRef.current;
      if (!board) return;
      const rect = board.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return;
      }

      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;
      const col = Math.min(gridSize - 1, Math.max(0, Math.floor(relX * gridSize)));
      const row = Math.min(gridSize - 1, Math.max(0, Math.floor(relY * gridSize)));
      placePieceIfMatches(pieceId, row, col);
    },
    [gridSize, placePieceIfMatches]
  );

  useEffect(() => {
    if (!draggingPiece) return;

    const handleMove = (e: PointerEvent) => {
      setDraggingPiece((prev) =>
        prev ? { ...prev, x: e.clientX, y: e.clientY } : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      handleBoardDropAtClientPos(draggingPiece.id, e.clientX, e.clientY);
      setDraggingPiece(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [draggingPiece, handleBoardDropAtClientPos]);

  function handleHintPiece() {
    const remaining = pieces.filter((p) => !p.placed);
    if (remaining.length === 0) return;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    soundFx.snap(soundEnabled);
    setPieces((prev) =>
      prev.map((p) => (p.id === pick.id ? { ...p, placed: true } : p))
    );
    setSelectedPieceId(null);
  }

  function handleShuffleTray() {
    soundFx.click(soundEnabled);
    setTrayOrder((prev) => shuffleArray(prev));
  }

  const trayPieces = useMemo(() => {
    const map = new Map(pieces.map((p) => [p.id, p]));
    return trayOrder
      .map((id) => map.get(id))
      .filter((p): p is JigsawPieceData => Boolean(p && !p.placed));
  }, [pieces, trayOrder]);

  const draggedData = draggingPiece
    ? pieces.find((p) => p.id === draggingPiece.id)
    : null;

  // Percentage geometry for rendering overhanging interlocking tabs on the board
  const cellPct = 100 / gridSize;
  const padRatio = 0.28;
  const pieceBoxPct = cellPct * (1 + padRatio * 2);
  const pieceOffsetFactor = padRatio;

  return (
    <div className="space-y-5">
      {/* Compact Game Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-xl font-semibold text-slate-900">
                Interlocking Jigsaw
              </h1>
              <HowToPlayButton
                soundEnabled={soundEnabled}
                onOpen={() => setShowHelp(true)}
              />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Drag pieces onto the board, or click a piece then click its target
              square.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Progress{' '}
              <strong className="font-mono text-slate-900">
                {placedCount}/{pieces.length}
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
            {bestSeconds !== undefined && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Best{' '}
                  <strong className="font-mono text-emerald-800">
                    {formatDuration(bestSeconds)}
                  </strong>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg">
            {[3, 4, 5].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setGridSize(size);
                }}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  gridSize === size
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {size}×{size}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Puzzle Board */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center">
          <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="text-sm font-semibold text-slate-800">
              {selectedArtwork.title}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setShowGuide((prev) => !prev);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                {showGuide ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                {showGuide ? 'Guide On' : 'Guide Off'}
              </button>
              <button
                type="button"
                onClick={handleHintPiece}
                disabled={playState === 'VICTORY'}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                Hint
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  initPuzzle(selectedArtwork, gridSize);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div
            ref={boardRef}
            className="relative w-full max-w-[520px] aspect-square bg-[#EAE6DC] border border-slate-300 rounded-lg overflow-hidden select-none touch-none"
          >
            {/* Ghost reference artwork */}
            {showGuide && (
              <img
                src={selectedArtwork.imageUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
              />
            )}

            {/* Target grid cells */}
            <div
              className="absolute inset-0 grid"
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
                const r = Math.floor(idx / gridSize);
                const c = idx % gridSize;
                const isOccupied = pieces.some(
                  (p) => p.row === r && p.col === c && p.placed
                );
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => {
                      if (selectedPieceId && !isOccupied) {
                        placePieceIfMatches(selectedPieceId, r, c);
                      }
                    }}
                    className={`border border-slate-400/30 transition-colors ${
                      selectedPieceId && !isOccupied
                        ? 'hover:bg-emerald-700/15 cursor-pointer'
                        : 'cursor-default'
                    }`}
                    aria-label={`Board slot row ${r + 1} column ${c + 1}`}
                  />
                );
              })}
            </div>

            {/* Placed interlocking pieces */}
            {pieces
              .filter((p) => p.placed)
              .map((piece) => (
                <img
                  key={piece.id}
                  src={piece.dataUrl}
                  alt=""
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: `${(piece.col - pieceOffsetFactor) * cellPct}%`,
                    top: `${(piece.row - pieceOffsetFactor) * cellPct}%`,
                    width: `${pieceBoxPct}%`,
                    height: `${pieceBoxPct}%`,
                    pointerEvents: 'none',
                  }}
                />
              ))}

            {isLoadingBoard && (
              <div className="absolute inset-0 bg-[#F6F4EF]/85 flex flex-col items-center justify-center">
                <div className="w-7 h-7 border-2 border-slate-300 border-t-emerald-800 rounded-full animate-spin mb-2" />
                <p className="text-xs font-medium text-slate-700">
                  Cutting interlocking pieces...
                </p>
              </div>
            )}

            {playState === 'VICTORY' && (
              <div className="absolute inset-0 bg-slate-950/65 flex items-center justify-center p-6">
                <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xs w-full text-center space-y-3">
                  <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Puzzle Complete
                  </h2>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    {gridSize}×{gridSize} ({pieces.length} pieces) ·{' '}
                    {formatDuration(elapsedSeconds)}
                  </p>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => initPuzzle(selectedArtwork, gridSize)}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                    >
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx =
                          (JIGSAW_ARTWORKS.findIndex(
                            (a) => a.id === selectedArtwork.id
                          ) +
                            1) %
                          JIGSAW_ARTWORKS.length;
                        setSelectedArtwork(JIGSAW_ARTWORKS[nextIdx]);
                      }}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      Next Artwork
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Piece Tray & Artwork Picker */}
        <div className="lg:col-span-5 space-y-5">
          {/* Piece Tray */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Piece Tray ({trayPieces.length} remaining)
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedPieceId
                    ? 'Now click the matching slot on the board.'
                    : 'Drag a piece or click to select.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleShuffleTray}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle
              </button>
            </div>

            {trayPieces.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 bg-[#F6F4EF] rounded-lg border border-slate-200">
                All pieces placed on the board.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto p-2 bg-[#F6F4EF] rounded-lg border border-slate-200">
                {trayPieces.map((piece) => {
                  const isSelected = selectedPieceId === piece.id;
                  const isBeingDragged = draggingPiece?.id === piece.id;
                  return (
                    <button
                      key={piece.id}
                      type="button"
                      onPointerDown={(e) => {
                        if (e.button !== 0 && e.pointerType === 'mouse') return;
                        setSelectedPieceId(piece.id);
                        setDraggingPiece({
                          id: piece.id,
                          x: e.clientX,
                          y: e.clientY,
                        });
                      }}
                      onClick={() => {
                        soundFx.click(soundEnabled);
                        setSelectedPieceId((prev) =>
                          prev === piece.id ? null : piece.id
                        );
                      }}
                      className={`aspect-square p-1 rounded-lg border transition-transform cursor-grab active:cursor-grabbing flex items-center justify-center touch-none ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-700 ring-2 ring-emerald-700/30'
                          : 'bg-white border-slate-200 hover:border-slate-400'
                      } ${isBeingDragged ? 'opacity-35' : ''}`}
                      aria-label={`Puzzle piece ${piece.row + 1}-${piece.col + 1}`}
                    >
                      <img
                        src={piece.dataUrl}
                        alt=""
                        draggable={false}
                        className="w-full h-full object-contain pointer-events-none"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Artwork Selector */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Select Puzzle Artwork
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {JIGSAW_ARTWORKS.map((art) => {
                const active = art.id === selectedArtwork.id;
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      soundFx.click(soundEnabled);
                      setSelectedArtwork(art);
                    }}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-50/70 border-emerald-700 text-slate-900'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <img
                      src={art.imageUrl}
                      alt={art.title}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded object-cover shrink-0 border border-slate-200"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        {art.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {art.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Drag Ghost */}
      {draggingPiece && draggedData && (
        <img
          src={draggedData.dataUrl}
          alt=""
          className="fixed z-50 pointer-events-none w-24 h-24 object-contain drop-shadow-lg"
          style={{
            left: draggingPiece.x - 48,
            top: draggingPiece.y - 48,
          }}
        />
      )}

      <HowToPlayModal
        gameId="jigsaw"
        open={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </div>
  );
}
