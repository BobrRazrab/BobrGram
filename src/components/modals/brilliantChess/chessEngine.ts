export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export type Piece = {
  color: Color;
  type: PieceType;
};

// Squares are numbered from a8 (0) to h1 (63), like a compact 8x8 matrix.
export type Board = Array<Piece | undefined>;

export type GameState = {
  board: Board;
  turn: Color;
  castling: string;
  enPassant?: number;
  halfmove: number;
  fullmove: number;
};

export type Move = {
  from: number;
  to: number;
  promotion?: PieceType;
  isCastle?: boolean;
  isEnPassant?: boolean;
  captured?: Piece;
};

export type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate';
export type BossStyle = 'aggressive' | 'fast' | 'positional' | 'chaotic' | 'flank';

export type SearchOptions = {
  noise?: number;
  style?: BossStyle;
  chaos?: number;
};

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const MATE_SCORE = 100000;

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

export const FILES = 'abcdefgh';

const KNIGHT_DELTAS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_DELTAS = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1],
  [0, 1], [1, -1], [1, 0], [1, 1],
];
const BISHOP_DIRECTIONS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const QUEEN_DIRECTIONS = [...BISHOP_DIRECTIONS, ...ROOK_DIRECTIONS];

export const opposite = (color: Color): Color => (color === 'w' ? 'b' : 'w');
export const rowOf = (square: number): number => Math.floor(square / 8);
export const colOf = (square: number): number => square % 8;
export const squareOf = (row: number, col: number): number => row * 8 + col;
export const isInside = (row: number, col: number): boolean => (
  row >= 0 && row < 8 && col >= 0 && col < 8
);
export const squareName = (square: number): string => `${FILES[colOf(square)]}${8 - rowOf(square)}`;
export const squareFromName = (name: string): number => {
  const col = FILES.indexOf(name[0]);
  const row = 8 - Number(name[1]);
  if (col < 0 || row < 0 || row > 7) {
    throw new Error(`Invalid chess square: ${name}`);
  }
  return squareOf(row, col);
};

const pieceFromChar = (char: string): Piece => ({
  color: char === char.toUpperCase() ? 'w' : 'b',
  type: char.toLowerCase() as PieceType,
});

const charFromPiece = (piece: Piece): string => (
  piece.color === 'w' ? piece.type.toUpperCase() : piece.type
);

export function parseFen(fen: string): GameState {
  const [
    placement, turn = 'w', castling = '-', enPassant = '-', halfmove = '0', fullmove = '1',
  ] = fen.trim().split(/\s+/);
  const board: Board = Array(64).fill(undefined);
  const rows = placement.split('/');
  if (rows.length !== 8) {
    throw new Error(`Invalid FEN placement: ${placement}`);
  }

  rows.forEach((row, rowIndex) => {
    let col = 0;
    for (const char of row) {
      if (/\d/.test(char)) {
        col += Number(char);
      } else {
        if (col >= 8 || !/^[prnbqkPRNBQK]$/.test(char)) {
          throw new Error(`Invalid FEN piece: ${char}`);
        }
        board[squareOf(rowIndex, col)] = pieceFromChar(char);
        col += 1;
      }
    }
    if (col !== 8) {
      throw new Error(`Invalid FEN row: ${row}`);
    }
  });

  const enPassantSquare = enPassant === '-' ? undefined : squareFromName(enPassant);
  return {
    board,
    turn: turn === 'b' ? 'b' : 'w',
    castling: castling === '-' ? '' : castling,
    enPassant: enPassantSquare,
    halfmove: Number(halfmove),
    fullmove: Number(fullmove),
  };
}

export function serializeFen(state: GameState): string {
  const rows: string[] = [];
  for (let row = 0; row < 8; row += 1) {
    let rowText = '';
    let empty = 0;
    for (let col = 0; col < 8; col += 1) {
      const piece = state.board[squareOf(row, col)];
      if (piece) {
        if (empty) {
          rowText += empty;
          empty = 0;
        }
        rowText += charFromPiece(piece);
      } else {
        empty += 1;
      }
    }
    if (empty) {
      rowText += empty;
    }
    rows.push(rowText);
  }
  return [
    rows.join('/'),
    state.turn,
    state.castling || '-',
    state.enPassant === undefined ? '-' : squareName(state.enPassant),
    state.halfmove,
    state.fullmove,
  ].join(' ');
}

export function cloneState(state: GameState): GameState {
  return {
    ...state,
    board: state.board.slice(),
    castling: state.castling,
  };
}

export function findKing(state: GameState, color: Color): number | undefined {
  const king = state.board.findIndex((piece) => piece?.color === color && piece.type === 'k');
  return king >= 0 ? king : undefined;
}

// This deliberately uses pseudo-attacks. A pinned piece still controls squares for king safety.
export function isSquareAttacked(state: GameState, square: number, byColor: Color): boolean {
  const row = rowOf(square);
  const col = colOf(square);
  const pawnSourceRow = row + (byColor === 'w' ? 1 : -1);
  for (const sourceCol of [col - 1, col + 1]) {
    if (isInside(pawnSourceRow, sourceCol)) {
      const piece = state.board[squareOf(pawnSourceRow, sourceCol)];
      if (piece?.color === byColor && piece.type === 'p') {
        return true;
      }
    }
  }

  for (const [rowDelta, colDelta] of KNIGHT_DELTAS) {
    const sourceRow = row + rowDelta;
    const sourceCol = col + colDelta;
    if (isInside(sourceRow, sourceCol)) {
      const piece = state.board[squareOf(sourceRow, sourceCol)];
      if (piece?.color === byColor && piece.type === 'n') {
        return true;
      }
    }
  }

  for (const [rowDelta, colDelta] of KING_DELTAS) {
    const sourceRow = row + rowDelta;
    const sourceCol = col + colDelta;
    if (isInside(sourceRow, sourceCol)) {
      const piece = state.board[squareOf(sourceRow, sourceCol)];
      if (piece?.color === byColor && piece.type === 'k') {
        return true;
      }
    }
  }

  const checkRay = (directions: number[][], types: PieceType[]): boolean => {
    for (const [rowDelta, colDelta] of directions) {
      let sourceRow = row + rowDelta;
      let sourceCol = col + colDelta;
      while (isInside(sourceRow, sourceCol)) {
        const piece = state.board[squareOf(sourceRow, sourceCol)];
        if (piece) {
          if (piece.color === byColor && types.includes(piece.type)) {
            return true;
          }
          break;
        }
        sourceRow += rowDelta;
        sourceCol += colDelta;
      }
    }
    return false;
  };

  return checkRay(BISHOP_DIRECTIONS, ['b', 'q'])
    || checkRay(ROOK_DIRECTIONS, ['r', 'q']);
}

export function isInCheck(state: GameState, color: Color = state.turn): boolean {
  const king = findKing(state, color);
  return king === undefined ? false : isSquareAttacked(state, king, opposite(color));
}

function addPawnMove(moves: Move[], state: GameState, from: number, to: number, captured?: Piece): void {
  const piece = state.board[from]!;
  const promotionRow = piece.color === 'w' ? 0 : 7;
  if (rowOf(to) === promotionRow) {
    for (const promotion of ['q', 'r', 'b', 'n'] as PieceType[]) {
      moves.push({ from, to, promotion, captured });
    }
  } else {
    moves.push({ from, to, captured });
  }
}

function addSlidingMoves(
  moves: Move[],
  state: GameState,
  from: number,
  directions: number[][],
): void {
  const piece = state.board[from]!;
  const row = rowOf(from);
  const col = colOf(from);
  for (const [rowDelta, colDelta] of directions) {
    let targetRow = row + rowDelta;
    let targetCol = col + colDelta;
    while (isInside(targetRow, targetCol)) {
      const to = squareOf(targetRow, targetCol);
      const target = state.board[to];
      if (!target) {
        moves.push({ from, to });
      } else {
        if (target.color !== piece.color && target.type !== 'k') {
          moves.push({ from, to, captured: target });
        }
        break;
      }
      targetRow += rowDelta;
      targetCol += colDelta;
    }
  }
}

function addCastlingMoves(moves: Move[], state: GameState, from: number): void {
  const piece = state.board[from];
  if (!piece || piece.type !== 'k') {
    return;
  }
  const color = piece.color;
  const home = color === 'w' ? 60 : 4;
  if (from !== home || isInCheck(state, color)) {
    return;
  }

  const enemy = opposite(color);
  const canCastle = (
    right: string,
    rookFrom: number,
    transit: number,
    kingTo: number,
    rookTo: number,
    empty: number[],
  ) => {
    const rook = state.board[rookFrom];
    if (!state.castling.includes(right) || rook?.color !== color || rook.type !== 'r'
      || empty.some((square) => state.board[square] !== undefined)) {
      return false;
    }
    const transitBoard = state.board.slice();
    transitBoard[from] = undefined;
    transitBoard[transit] = piece;
    const transitState = { ...state, board: transitBoard };
    if (isSquareAttacked(transitState, transit, enemy)) {
      return false;
    }
    const destinationBoard = state.board.slice();
    destinationBoard[from] = undefined;
    destinationBoard[kingTo] = piece;
    destinationBoard[rookFrom] = undefined;
    destinationBoard[rookTo] = rook;
    return !isSquareAttacked({ ...state, board: destinationBoard }, kingTo, enemy);
  };

  if (color === 'w') {
    if (canCastle('K', 63, 61, 62, 61, [61, 62])) {
      moves.push({ from, to: 62, isCastle: true });
    }
    if (canCastle('Q', 56, 59, 58, 59, [57, 58, 59])) {
      moves.push({ from, to: 58, isCastle: true });
    }
  } else {
    if (canCastle('k', 7, 5, 6, 5, [5, 6])) {
      moves.push({ from, to: 6, isCastle: true });
    }
    if (canCastle('q', 0, 3, 2, 3, [1, 2, 3])) {
      moves.push({ from, to: 2, isCastle: true });
    }
  }
}

function getPseudoMoves(state: GameState): Move[] {
  const moves: Move[] = [];
  const color = state.turn;
  for (let from = 0; from < 64; from += 1) {
    const piece = state.board[from];
    if (!piece || piece.color !== color) {
      continue;
    }
    const row = rowOf(from);
    const col = colOf(from);

    if (piece.type === 'p') {
      const direction = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const oneRow = row + direction;
      if (isInside(oneRow, col) && !state.board[squareOf(oneRow, col)]) {
        addPawnMove(moves, state, from, squareOf(oneRow, col));
        const twoRow = row + direction * 2;
        if (row === startRow && !state.board[squareOf(twoRow, col)]) {
          moves.push({ from, to: squareOf(twoRow, col) });
        }
      }
      for (const colDelta of [-1, 1]) {
        const targetRow = row + direction;
        const targetCol = col + colDelta;
        if (!isInside(targetRow, targetCol)) {
          continue;
        }
        const to = squareOf(targetRow, targetCol);
        const target = state.board[to];
        if (target && target.color !== color && target.type !== 'k') {
          addPawnMove(moves, state, from, to, target);
        } else if (!target && to === state.enPassant) {
          const capturedSquare = to + (color === 'w' ? 8 : -8);
          const captured = state.board[capturedSquare];
          if (captured?.color === opposite(color) && captured.type === 'p') {
            addPawnMove(moves, state, from, to, captured);
            moves[moves.length - 1].isEnPassant = true;
          }
        }
      }
      continue;
    }

    if (piece.type === 'n') {
      for (const [rowDelta, colDelta] of KNIGHT_DELTAS) {
        const targetRow = row + rowDelta;
        const targetCol = col + colDelta;
        if (!isInside(targetRow, targetCol)) {
          continue;
        }
        const to = squareOf(targetRow, targetCol);
        const target = state.board[to];
        if (!target) {
          moves.push({ from, to });
        } else if (target.color !== color && target.type !== 'k') {
          moves.push({ from, to, captured: target });
        }
      }
      continue;
    }

    if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
      const directions = piece.type === 'b'
        ? BISHOP_DIRECTIONS
        : piece.type === 'r' ? ROOK_DIRECTIONS : QUEEN_DIRECTIONS;
      addSlidingMoves(moves, state, from, directions);
      continue;
    }

    for (const [rowDelta, colDelta] of KING_DELTAS) {
      const targetRow = row + rowDelta;
      const targetCol = col + colDelta;
      if (!isInside(targetRow, targetCol)) {
        continue;
      }
      const to = squareOf(targetRow, targetCol);
      const target = state.board[to];
      if (!target) {
        moves.push({ from, to });
      } else if (target.color !== color && target.type !== 'k') {
        moves.push({ from, to, captured: target });
      }
    }
    addCastlingMoves(moves, state, from);
  }
  return moves;
}

function removeCastlingRight(rights: string, right: string): string {
  return rights.split('').filter((char) => char !== right).join('');
}

export function makeMove(state: GameState, move: Move): GameState {
  const next = cloneState(state);
  const piece = state.board[move.from];
  if (!piece) {
    throw new Error(`No piece on ${squareName(move.from)}`);
  }
  const color = piece.color;
  let captured = move.captured || state.board[move.to];
  let capturedSquare = move.to;

  if (move.isEnPassant) {
    capturedSquare = move.to + (color === 'w' ? 8 : -8);
    captured = state.board[capturedSquare];
    next.board[capturedSquare] = undefined;
  }

  next.board[move.from] = undefined;
  next.board[move.to] = move.promotion
    ? { color, type: move.promotion }
    : piece;

  if (move.isCastle) {
    const rookFrom = move.to > move.from ? move.from + 3 : move.from - 4;
    const rookTo = move.to > move.from ? move.to - 1 : move.to + 1;
    next.board[rookTo] = next.board[rookFrom];
    next.board[rookFrom] = undefined;
  }

  let castling = state.castling;
  if (piece.type === 'k') {
    castling = removeCastlingRight(castling, color === 'w' ? 'K' : 'k');
    castling = removeCastlingRight(castling, color === 'w' ? 'Q' : 'q');
  }
  const rookRights: Record<number, string> = { 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
  if (rookRights[move.from]) {
    castling = removeCastlingRight(castling, rookRights[move.from]);
  }
  if (rookRights[capturedSquare]) {
    castling = removeCastlingRight(castling, rookRights[capturedSquare]);
  }

  next.castling = castling;
  next.enPassant = piece.type === 'p' && Math.abs(move.to - move.from) === 16
    ? (move.from + move.to) / 2
    : undefined;
  next.halfmove = piece.type === 'p' || captured ? 0 : state.halfmove + 1;
  next.fullmove = state.fullmove + (color === 'b' ? 1 : 0);
  next.turn = opposite(color);
  return next;
}

export function getLegalMoves(state: GameState, from?: number): Move[] {
  const color = state.turn;
  return getPseudoMoves(state).filter((move) => {
    if (from !== undefined && move.from !== from) {
      return false;
    }
    const next = makeMove(state, move);
    return !isInCheck(next, color);
  });
}

export function getGameStatus(state: GameState): GameStatus {
  if (getLegalMoves(state).length > 0) {
    return isInCheck(state) ? 'check' : 'playing';
  }
  return isInCheck(state) ? 'checkmate' : 'stalemate';
}

export const isCheckmate = (state: GameState): boolean => getGameStatus(state) === 'checkmate';
export const isStalemate = (state: GameState): boolean => getGameStatus(state) === 'stalemate';

export function moveToSan(state: GameState, move: Move): string {
  const piece = state.board[move.from];
  if (!piece) {
    return '';
  }
  if (move.isCastle) {
    return move.to > move.from ? 'O-O' : 'O-O-O';
  }
  const isCapture = Boolean(move.captured || state.board[move.to] || move.isEnPassant);
  let san = '';
  if (piece.type === 'p') {
    if (isCapture) {
      san += FILES[colOf(move.from)];
    }
  } else {
    san += piece.type.toUpperCase();
    const alternatives = getLegalMoves(state).filter((candidate) => (
      candidate.from !== move.from && candidate.to === move.to
      && state.board[candidate.from]?.type === piece.type
    ));
    if (alternatives.length) {
      if (alternatives.every((candidate) => colOf(candidate.from) !== colOf(move.from))) {
        san += FILES[colOf(move.from)];
      } else if (alternatives.every((candidate) => rowOf(candidate.from) !== rowOf(move.from))) {
        san += 8 - rowOf(move.from);
      } else {
        san += squareName(move.from);
      }
    }
  }
  if (isCapture) {
    san += 'x';
  }
  san += squareName(move.to);
  if (move.promotion) {
    san += `=${move.promotion.toUpperCase()}`;
  }
  const next = makeMove(state, move);
  const status = getGameStatus(next);
  if (status === 'checkmate') {
    san += '#';
  } else if (status === 'check') {
    san += '+';
  }
  return san;
}

export function evaluatePosition(state: GameState): number {
  let score = 0;
  for (let square = 0; square < 64; square += 1) {
    const piece = state.board[square];
    if (!piece) {
      continue;
    }
    const row = rowOf(square);
    const col = colOf(square);
    const centerDistance = Math.abs(3.5 - row) + Math.abs(3.5 - col);
    let positional = 0;
    if (piece.type === 'p') {
      positional = piece.color === 'w' ? (6 - row) * 7 : (row - 1) * 7;
    } else if (piece.type === 'n' || piece.type === 'b') {
      positional = (7 - centerDistance) * 3;
    }
    const value = PIECE_VALUES[piece.type] + positional;
    score += piece.color === 'w' ? value : -value;
  }
  return score;
}

const evaluateForSide = (state: GameState, color: Color): number => (
  color === 'w' ? evaluatePosition(state) : -evaluatePosition(state)
);

function orderedMoves(state: GameState): Move[] {
  return getLegalMoves(state).sort((a, b) => {
    const aValue = (a.captured ? PIECE_VALUES[a.captured.type] : 0) + (a.promotion ? 800 : 0);
    const bValue = (b.captured ? PIECE_VALUES[b.captured.type] : 0) + (b.promotion ? 800 : 0);
    return bValue - aValue;
  });
}

function search(state: GameState, depth: number, alpha: number, beta: number): number {
  const moves = orderedMoves(state);
  if (!moves.length) {
    return isInCheck(state) ? -MATE_SCORE + (10 - depth) : 0;
  }
  if (depth <= 0) {
    return evaluateForSide(state, state.turn);
  }

  let best = -Infinity;
  for (const move of moves) {
    const score = -search(makeMove(state, move), depth - 1, -beta, -alpha);
    if (score > best) {
      best = score;
    }
    alpha = Math.max(alpha, best);
    if (alpha >= beta) {
      break;
    }
  }
  return best;
}

function styleBonus(state: GameState, move: Move, style?: BossStyle): number {
  if (!style) {
    return 0;
  }
  const next = makeMove(state, move);
  const piece = state.board[move.from];
  if (!piece) {
    return 0;
  }
  if (style === 'aggressive') {
    return (isInCheck(next, opposite(state.turn)) ? 45 : 0) + (move.captured ? 25 : 0);
  }
  if (style === 'fast') {
    return (move.captured ? 18 : 0) + (isInCheck(next, opposite(state.turn)) ? 20 : 0);
  }
  if (style === 'flank' && piece.type === 'p') {
    const col = colOf(move.to);
    const row = rowOf(move.to);
    const flank = col === 0 || col === 1 || col === 6 || col === 7 ? 14 : 0;
    const doublePush = move.to - move.from === 16 ? 8 : 0;
    const pawnChain = row >= 3 && row <= 4 ? 12 : 0;
    return flank + doublePush + pawnChain;
  }
  if (style === 'positional') {
    return move.captured ? 12 : 0;
  }
  return 0;
}

export function findBestMove(
  state: GameState,
  depth = 2,
  options: SearchOptions = {},
): { move: Move; score: number } | undefined {
  const moves = orderedMoves(state);
  if (!moves.length) {
    return undefined;
  }
  if (options.chaos && Math.random() < options.chaos) {
    const move = moves[Math.floor(Math.random() * moves.length)];
    return { move, score: evaluateForSide(makeMove(state, move), state.turn) };
  }

  let alpha = -Infinity;
  let bestScore = -Infinity;
  let bestMove = moves[0];
  let bestNoisyScore = -Infinity;
  for (const move of moves) {
    const next = makeMove(state, move);
    const score = -search(next, depth - 1, -Infinity, -alpha);
    const noisyScore = score + styleBonus(state, move, options.style)
      + (Math.random() * 2 - 1) * (options.noise || 0);
    if (noisyScore > bestNoisyScore) {
      bestNoisyScore = noisyScore;
      bestScore = score;
      bestMove = move;
    }
    alpha = Math.max(alpha, score);
  }
  return { move: bestMove, score: bestScore };
}
