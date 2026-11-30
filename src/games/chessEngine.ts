export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';
export type ChessDifficulty = 'easy' | 'medium' | 'hard';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export interface SquareCoord {
  r: number; // 0 = rank 8 (top), 7 = rank 1 (bottom)
  c: number; // 0 = file a (left), 7 = file h (right)
}

export interface CastlingRights {
  wk: boolean;
  wq: boolean;
  bk: boolean;
  bq: boolean;
}

export interface ChessMove {
  from: SquareCoord;
  to: SquareCoord;
  piece: ChessPiece;
  captured?: ChessPiece;
  promotion?: PromotionPiece;
  isCastle?: 'k' | 'q';
  isEnPassant?: boolean;
}

export type GameStatus =
  | 'PLAYING'
  | 'CHECKMATE_WHITE'
  | 'CHECKMATE_BLACK'
  | 'STALEMATE'
  | 'DRAW_INSUFFICIENT'
  | 'DRAW_FIFTY'
  | 'DRAW_REPETITION';

export interface ChessState {
  board: (ChessPiece | null)[][];
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: SquareCoord | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  positionCounts: Record<string, number>;
}

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 10, 12, 12, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const KING_END_PST = [
  [-50, -40, -30, -20, -20, -30, -40, -50],
  [-30, -20, -10, 0, 0, -10, -20, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -30, 0, 0, 0, 0, -30, -30],
  [-50, -30, -30, -30, -30, -30, -30, -50],
];

export function oppositeColor(color: PieceColor): PieceColor {
  return color === 'w' ? 'b' : 'w';
}

export function squareName(sq: SquareCoord): string {
  const file = String.fromCharCode(97 + sq.c);
  const rank = String(8 - sq.r);
  return `${file}${rank}`;
}

function positionKey(
  board: (ChessPiece | null)[][],
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: SquareCoord | null
): string {
  let rows = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rows += String(empty);
          empty = 0;
        }
        rows += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) rows += String(empty);
    if (r < 7) rows += '/';
  }
  const cast =
    `${castling.wk ? 'K' : ''}${castling.wq ? 'Q' : ''}${castling.bk ? 'k' : ''}${castling.bq ? 'q' : ''}` ||
    '-';
  const ep = enPassant ? squareName(enPassant) : '-';
  return `${rows} ${turn} ${cast} ${ep}`;
}

export function createInitialChessState(): ChessState {
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array<ChessPiece | null>(8).fill(null)
  );

  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }

  const castling: CastlingRights = { wk: true, wq: true, bk: true, bq: true };
  const key = positionKey(board, 'w', castling, null);

  return {
    board,
    turn: 'w',
    castling,
    enPassant: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    positionCounts: { [key]: 1 },
  };
}

function cloneBoard(board: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function findKing(
  board: (ChessPiece | null)[][],
  color: PieceColor
): SquareCoord | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return { r, c };
      }
    }
  }
  return null;
}

export function isSquareAttacked(
  board: (ChessPiece | null)[][],
  r: number,
  c: number,
  byColor: PieceColor
): boolean {
  // Pawns
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // Knights
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr;
      const kc = c + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  const ortho = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of ortho) {
    let nr: number = r + dr;
    let nc: number = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diag = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diag) {
    let nr: number = r + dr;
    let nc: number = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(
  board: (ChessPiece | null)[][],
  color: PieceColor
): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.r, king.c, oppositeColor(color));
}

function generatePseudoMoves(state: ChessState): ChessMove[] {
  const moves: ChessMove[] = [];
  const { board, turn, castling, enPassant } = state;
  const enemy = oppositeColor(turn);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== turn) continue;

      const from: SquareCoord = { r, c };

      if (piece.type === 'p') {
        const dir = turn === 'w' ? -1 : 1;
        const startRow = turn === 'w' ? 6 : 1;
        const promoRow = turn === 'w' ? 0 : 7;

        // Forward 1
        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            for (const promotion of ['q', 'r', 'b', 'n'] as PromotionPiece[]) {
              moves.push({ from, to: { r: r1, c }, piece, promotion });
            }
          } else {
            moves.push({ from, to: { r: r1, c }, piece });
            // Forward 2 from starting rank
            const r2 = r + dir * 2;
            if (r === startRow && inBounds(r2, c) && !board[r2][c]) {
              moves.push({ from, to: { r: r2, c }, piece });
            }
          }
        }

        // Captures & En Passant
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          if (target && target.color === enemy) {
            if (r1 === promoRow) {
              for (const promotion of ['q', 'r', 'b', 'n'] as PromotionPiece[]) {
                moves.push({
                  from,
                  to: { r: r1, c: nc },
                  piece,
                  captured: target,
                  promotion,
                });
              }
            } else {
              moves.push({
                from,
                to: { r: r1, c: nc },
                piece,
                captured: target,
              });
            }
          } else if (
            enPassant &&
            enPassant.r === r1 &&
            enPassant.c === nc &&
            board[r][nc]?.color === enemy &&
            board[r][nc]?.type === 'p'
          ) {
            moves.push({
              from,
              to: { r: r1, c: nc },
              piece,
              captured: board[r][nc] || undefined,
              isEnPassant: true,
            });
          }
        }
      } else if (piece.type === 'n') {
        const offsets = [
          [-2, -1],
          [-2, 1],
          [-1, -2],
          [-1, 2],
          [1, -2],
          [1, 2],
          [2, -1],
          [2, 1],
        ];
        for (const [dr, dc] of offsets) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = board[nr][nc];
          if (!target || target.color === enemy) {
            moves.push({
              from,
              to: { r: nr, c: nc },
              piece,
              captured: target || undefined,
            });
          }
        }
      } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
        const dirs: [number, number][] = [];
        if (piece.type === 'b' || piece.type === 'q') {
          dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        }
        if (piece.type === 'r' || piece.type === 'q') {
          dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        }
        for (const [dr, dc] of dirs) {
          let nr: number = r + dr;
          let nc: number = c + dc;
          while (inBounds(nr, nc)) {
            const target = board[nr][nc];
            if (!target) {
              moves.push({ from, to: { r: nr, c: nc }, piece });
            } else {
              if (target.color === enemy) {
                moves.push({
                  from,
                  to: { r: nr, c: nc },
                  piece,
                  captured: target,
                });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = board[nr][nc];
            if (!target || target.color === enemy) {
              moves.push({
                from,
                to: { r: nr, c: nc },
                piece,
                captured: target || undefined,
              });
            }
          }
        }

        // Castling
        const homeRow = turn === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(board, r, c, enemy)) {
          const canKingSide = turn === 'w' ? castling.wk : castling.bk;
          const canQueenSide = turn === 'w' ? castling.wq : castling.bq;

          if (
            canKingSide &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7]?.color === turn &&
            board[homeRow][7]?.type === 'r' &&
            !isSquareAttacked(board, homeRow, 5, enemy) &&
            !isSquareAttacked(board, homeRow, 6, enemy)
          ) {
            moves.push({
              from,
              to: { r: homeRow, c: 6 },
              piece,
              isCastle: 'k',
            });
          }

          if (
            canQueenSide &&
            !board[homeRow][3] &&
            !board[homeRow][2] &&
            !board[homeRow][1] &&
            board[homeRow][0]?.color === turn &&
            board[homeRow][0]?.type === 'r' &&
            !isSquareAttacked(board, homeRow, 3, enemy) &&
            !isSquareAttacked(board, homeRow, 2, enemy)
          ) {
            moves.push({
              from,
              to: { r: homeRow, c: 2 },
              piece,
              isCastle: 'q',
            });
          }
        }
      }
    }
  }

  return moves;
}

export function applyMove(
  state: ChessState,
  move: ChessMove,
  trackRepetition = true
): ChessState {
  const board = cloneBoard(state.board);
  const { from, to, piece } = move;

  // Move piece
  board[from.r][from.c] = null;
  board[to.r][to.c] = move.promotion
    ? { color: piece.color, type: move.promotion }
    : { ...piece };

  // En passant capture removes the pawn beside origin
  if (move.isEnPassant) {
    board[from.r][to.c] = null;
  }

  // Castling moves the rook
  if (move.isCastle === 'k') {
    board[from.r][5] = board[from.r][7];
    board[from.r][7] = null;
  } else if (move.isCastle === 'q') {
    board[from.r][3] = board[from.r][0];
    board[from.r][0] = null;
  }

  // Update castling rights
  const castling: CastlingRights = { ...state.castling };
  if (piece.type === 'k') {
    if (piece.color === 'w') {
      castling.wk = false;
      castling.wq = false;
    } else {
      castling.bk = false;
      castling.bq = false;
    }
  }
  if (piece.type === 'r') {
    if (from.r === 7 && from.c === 7) castling.wk = false;
    if (from.r === 7 && from.c === 0) castling.wq = false;
    if (from.r === 0 && from.c === 7) castling.bk = false;
    if (from.r === 0 && from.c === 0) castling.bq = false;
  }
  if (to.r === 7 && to.c === 7) castling.wk = false;
  if (to.r === 7 && to.c === 0) castling.wq = false;
  if (to.r === 0 && to.c === 7) castling.bk = false;
  if (to.r === 0 && to.c === 0) castling.bq = false;

  // En passant square
  let enPassant: SquareCoord | null = null;
  if (piece.type === 'p' && Math.abs(to.r - from.r) === 2) {
    enPassant = { r: (from.r + to.r) / 2, c: from.c };
  }

  const nextTurn = oppositeColor(state.turn);
  const isResetHalfMove = piece.type === 'p' || Boolean(move.captured);
  const halfMoveClock = isResetHalfMove ? 0 : state.halfMoveClock + 1;
  const fullMoveNumber =
    state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  let positionCounts = state.positionCounts;
  if (trackRepetition) {
    const key = positionKey(board, nextTurn, castling, enPassant);
    positionCounts = {
      ...state.positionCounts,
      [key]: (state.positionCounts[key] || 0) + 1,
    };
  }

  return {
    board,
    turn: nextTurn,
    castling,
    enPassant,
    halfMoveClock,
    fullMoveNumber,
    positionCounts,
  };
}

export function getLegalMoves(state: ChessState): ChessMove[] {
  const pseudo = generatePseudoMoves(state);
  const movingColor = state.turn;
  return pseudo.filter((move) => {
    const next = applyMove(state, move, false);
    return !isKingInCheck(next.board, movingColor);
  });
}

export function hasInsufficientMaterial(
  board: (ChessPiece | null)[][]
): boolean {
  const whiteMinors: { type: PieceType; squareColor: number }[] = [];
  const blackMinors: { type: PieceType; squareColor: number }[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
      const item = { type: p.type, squareColor: (r + c) % 2 };
      if (p.color === 'w') whiteMinors.push(item);
      else blackMinors.push(item);
    }
  }

  const total = whiteMinors.length + blackMinors.length;
  if (total === 0) return true; // K vs K
  if (total === 1) return true; // K+B/N vs K
  if (
    whiteMinors.length === 1 &&
    blackMinors.length === 1 &&
    whiteMinors[0].type === 'b' &&
    blackMinors[0].type === 'b' &&
    whiteMinors[0].squareColor === blackMinors[0].squareColor
  ) {
    return true; // K+B vs K+B same color
  }
  return false;
}

export function getGameStatus(
  state: ChessState,
  legalMoves?: ChessMove[]
): GameStatus {
  const moves = legalMoves ?? getLegalMoves(state);
  if (moves.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return state.turn === 'w' ? 'CHECKMATE_BLACK' : 'CHECKMATE_WHITE';
    }
    return 'STALEMATE';
  }
  if (state.halfMoveClock >= 100) return 'DRAW_FIFTY';
  if (hasInsufficientMaterial(state.board)) return 'DRAW_INSUFFICIENT';
  const currentKey = positionKey(
    state.board,
    state.turn,
    state.castling,
    state.enPassant
  );
  if ((state.positionCounts[currentKey] || 0) >= 3) {
    return 'DRAW_REPETITION';
  }
  return 'PLAYING';
}

export function formatMoveSAN(
  state: ChessState,
  move: ChessMove,
  allLegalBeforeMove: ChessMove[],
  nextState: ChessState,
  nextLegalMoves: ChessMove[]
): string {
  let san = '';

  if (move.isCastle === 'k') {
    san = 'O-O';
  } else if (move.isCastle === 'q') {
    san = 'O-O-O';
  } else {
    const pieceLetter =
      move.piece.type === 'p' ? '' : move.piece.type.toUpperCase();
    const isCapture = Boolean(move.captured);

    if (move.piece.type === 'p') {
      if (isCapture) {
        san += String.fromCharCode(97 + move.from.c);
      }
    } else {
      san += pieceLetter;
      // Disambiguate if another same-type piece can also reach move.to
      const competitors = allLegalBeforeMove.filter(
        (m) =>
          m.piece.type === move.piece.type &&
          m.to.r === move.to.r &&
          m.to.c === move.to.c &&
          (m.from.r !== move.from.r || m.from.c !== move.from.c)
      );
      if (competitors.length > 0) {
        const sameFile = competitors.some((m) => m.from.c === move.from.c);
        const sameRank = competitors.some((m) => m.from.r === move.from.r);
        if (!sameFile) {
          san += String.fromCharCode(97 + move.from.c);
        } else if (!sameRank) {
          san += String(8 - move.from.r);
        } else {
          san += squareName(move.from);
        }
      }
    }

    if (isCapture) san += 'x';
    san += squareName(move.to);
    if (move.promotion) {
      san += `=${move.promotion.toUpperCase()}`;
    }
  }

  const inCheck = isKingInCheck(nextState.board, nextState.turn);
  if (inCheck) {
    san += nextLegalMoves.length === 0 ? '#' : '+';
  }

  return san;
}

export function computeCapturedAndMaterial(board: (ChessPiece | null)[][]): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  whiteAdvantage: number;
} {
  const startCounts: Record<PieceType, number> = {
    p: 8,
    n: 2,
    b: 2,
    r: 2,
    q: 1,
    k: 1,
  };
  const currentWhite: Record<PieceType, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
    k: 0,
  };
  const currentBlack: Record<PieceType, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
    k: 0,
  };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.color === 'w') {
        currentWhite[p.type]++;
        if (p.type !== 'k') whiteMaterial += PIECE_VALUES[p.type];
      } else {
        currentBlack[p.type]++;
        if (p.type !== 'k') blackMaterial += PIECE_VALUES[p.type];
      }
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const t of order) {
    const missingBlack = Math.max(0, startCounts[t] - currentBlack[t]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(t);

    const missingWhite = Math.max(0, startCounts[t] - currentWhite[t]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(t);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: Math.round((whiteMaterial - blackMaterial) / 100),
  };
}

// ============================================================================
// AI Engine: Alpha-Beta Search + Quiescence + Piece-Square Tables
// ============================================================================

function pstValue(type: PieceType, color: PieceColor, r: number, c: number, isEndgame: boolean): number {
  const row = color === 'w' ? r : 7 - r;
  switch (type) {
    case 'p':
      return PAWN_PST[row][c];
    case 'n':
      return KNIGHT_PST[row][c];
    case 'b':
      return BISHOP_PST[row][c];
    case 'r':
      return ROOK_PST[row][c];
    case 'q':
      return QUEEN_PST[row][c];
    case 'k':
      return isEndgame ? KING_END_PST[row][c] : KING_MID_PST[row][c];
  }
}

function evaluateBoard(board: (ChessPiece | null)[][]): number {
  let nonPawnMaterial = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== 'p' && p.type !== 'k') {
        nonPawnMaterial += PIECE_VALUES[p.type];
      }
    }
  }
  const isEndgame = nonPawnMaterial <= 2600;

  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type === 'b') {
        if (p.color === 'w') whiteBishops++;
        else blackBishops++;
      }
      const val = PIECE_VALUES[p.type] + pstValue(p.type, p.color, r, c, isEndgame);
      score += p.color === 'w' ? val : -val;
    }
  }

  if (whiteBishops >= 2) score += 28;
  if (blackBishops >= 2) score -= 28;

  return score;
}

function scoreMoveOrdering(move: ChessMove): number {
  let score = 0;
  if (move.captured) {
    score += 10 * PIECE_VALUES[move.captured.type] - PIECE_VALUES[move.piece.type];
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion] + 300;
  }
  if (move.isCastle) score += 120;
  // Slight central preference for quiet moves
  const centerDist = Math.abs(3.5 - move.to.r) + Math.abs(3.5 - move.to.c);
  score += Math.round((7 - centerDist) * 4);
  return score;
}

function orderMoves(moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));
}

function quiescence(
  state: ChessState,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number
): number {
  const standPat = evaluateBoard(state.board);
  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const captures = orderMoves(
      getLegalMoves(state).filter((m) => m.captured || m.promotion)
    );
    for (const move of captures) {
      const next = applyMove(state, move, false);
      const val = quiescence(next, alpha, beta, false, qDepth - 1);
      if (val >= beta) return beta;
      if (val > alpha) alpha = val;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;

    const captures = orderMoves(
      getLegalMoves(state).filter((m) => m.captured || m.promotion)
    );
    for (const move of captures) {
      const next = applyMove(state, move, false);
      const val = quiescence(next, alpha, beta, true, qDepth - 1);
      if (val <= alpha) return alpha;
      if (val < beta) beta = val;
    }
    return beta;
  }
}

function alphaBeta(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  useQuiescence: boolean
): number {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      // Prefer faster checkmates
      return maximizing ? -50000 - depth * 100 : 50000 + depth * 100;
    }
    return 0; // Stalemate
  }
  if (state.halfMoveClock >= 100 || hasInsufficientMaterial(state.board)) {
    return 0;
  }

  if (depth === 0) {
    return useQuiescence
      ? quiescence(state, alpha, beta, maximizing, 2)
      : evaluateBoard(state.board);
  }

  const ordered = orderMoves(legal);

  if (maximizing) {
    let best = -Infinity;
    for (const move of ordered) {
      const next = applyMove(state, move, false);
      const evalScore = alphaBeta(next, depth - 1, alpha, beta, false, useQuiescence);
      if (evalScore > best) best = evalScore;
      if (evalScore > alpha) alpha = evalScore;
      if (alpha >= beta) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of ordered) {
      const next = applyMove(state, move, false);
      const evalScore = alphaBeta(next, depth - 1, alpha, beta, true, useQuiescence);
      if (evalScore < best) best = evalScore;
      if (evalScore < beta) beta = evalScore;
      if (alpha >= beta) break;
    }
    return best;
  }
}

export function chooseBestMove(
  state: ChessState,
  difficulty: ChessDifficulty
): ChessMove | null {
  const legal = orderMoves(getLegalMoves(state));
  if (legal.length === 0) return null;

  const maximizing = state.turn === 'w';
  const depth = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;
  const useQuiescence = difficulty !== 'easy';

  const scored: Array<{ move: ChessMove; score: number }> = [];
  let alpha = -Infinity;
  let beta = Infinity;

  for (const move of legal) {
    const next = applyMove(state, move, false);
    // Avoid obvious repetition draws if ahead
    const score = alphaBeta(
      next,
      depth - 1,
      alpha,
      beta,
      !maximizing,
      useQuiescence
    );
    scored.push({ move, score });

    if (maximizing) {
      if (score > alpha) alpha = score;
    } else {
      if (score < beta) beta = score;
    }
  }

  scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

  if (difficulty === 'easy') {
    // Pick among top 3 moves with weighted bias so beginners get engaging, beatable play
    const pool = scored.slice(0, Math.min(3, scored.length));
    const r = Math.random();
    if (r < 0.5 || pool.length === 1) return pool[0].move;
    if (r < 0.85 || pool.length === 2) return pool[1].move;
    return pool[2].move;
  }

  if (difficulty === 'medium') {
    const topScore = scored[0].score;
    const close = scored.filter((s) => Math.abs(s.score - topScore) <= 22);
    return close[Math.floor(Math.random() * close.length)].move;
  }

  // Hard: pick among strictly tied best moves for subtle opening variety
  const bestScore = scored[0].score;
  const tied = scored.filter((s) => Math.abs(s.score - bestScore) <= 4);
  return tied[Math.floor(Math.random() * tied.length)].move;
}
