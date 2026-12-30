import type { GameState, Move, PieceType } from './chessEngine';
import type { Puzzle } from './puzzles';

import {
  findKing,
  getLegalMoves,
  makeMove,
  moveToSan,
  parseFen,
  serializeFen,
  squareFromName,
  squareName,
  START_FEN,
} from './chessEngine';
import { findMoveByUci } from './puzzleLogic';

export const LICHESS_PUZZLE_NEXT_URL = 'https://lichess.org/api/puzzle/next';
export const PUZZLE_FETCH_TIMEOUT_MS = 2500;

type LichessPuzzleData = {
  id?: string;
  fen?: string;
  lastMove?: string;
  initialPly?: number;
  rating?: number;
  themes?: string[];
  solution?: string[];
  moves?: string | string[];
};

export type LichessPuzzlePayload = {
  puzzle?: LichessPuzzleData;
  game?: {
    pgn?: string;
    fen?: string;
  };
};

const normalizeSan = (san: string): string => san
  .replace(/[+#?!]+$/g, '')
  .replace(/^0-0-0$/, 'O-O-O')
  .replace(/^0-0$/, 'O-O')
  .replace(/=/g, '');

function findMoveBySan(state: GameState, san: string) {
  const normalized = normalizeSan(san);
  const legalMoves = getLegalMoves(state);
  const exact = legalMoves.find((move) => normalizeSan(moveToSan(state, move)) === normalized);
  if (exact) {
    return exact;
  }

  // Fallback for SAN producers that omit disambiguation or use a P prefix.
  const destinationMatch = normalized.match(/([a-h][1-8])([QRBN])?$/);
  if (!destinationMatch || destinationMatch.index === undefined) {
    return undefined;
  }
  const destination = squareFromName(destinationMatch[1]);
  const promotion = destinationMatch[2]?.toLowerCase() as Move['promotion'];
  let prefix = normalized.slice(0, destinationMatch.index);
  const isCapture = prefix.endsWith('x');
  if (isCapture) {
    prefix = prefix.slice(0, -1);
  }
  let pieceType: PieceType = 'p';
  if (/^[KQRBN]/.test(prefix)) {
    pieceType = prefix[0].toLowerCase() as PieceType;
    prefix = prefix.slice(1);
  } else if (prefix.startsWith('P')) {
    prefix = prefix.slice(1);
  }
  const fromFile = prefix.match(/^[a-h]/)?.[0];
  const fromRank = prefix.match(/[1-8]$/)?.[0];
  const candidates = legalMoves.filter((move) => {
    if (move.to !== destination || state.board[move.from]?.type !== pieceType) {
      return false;
    }
    if (move.promotion !== promotion) {
      return false;
    }
    const captured = Boolean(move.captured || state.board[move.to] || move.isEnPassant);
    if (captured !== isCapture) {
      return false;
    }
    const from = squareName(move.from);
    return (!fromFile || from[0] === fromFile) && (!fromRank || from[1] === fromRank);
  });
  return candidates.length === 1 ? candidates[0] : undefined;
}

function pgnTokens(pgn: string): string[] {
  let text = pgn
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/;[^\n\r]*/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ');
  // PGN annotations and variations are not part of the main line.
  let previous = '';
  while (previous !== text) {
    previous = text;
    text = text.replace(/\([^()]*\)/g, ' ');
  }
  return text.split(/\s+/).flatMap((token) => {
    const withoutNumber = token.replace(/^\d+\.(?:\.\.)?/, '');
    if (!withoutNumber || /^\$?\d+$/.test(withoutNumber)
      || /^(?:1-0|0-1|1\/2-1\/2|\*)$/.test(withoutNumber)
      || withoutNumber === 'e.p.') {
      return [];
    }
    return [withoutNumber];
  });
}

function replayPgn(pgn: string): GameState[] {
  const fenHeader = pgn.match(/\[FEN\s+"([^"]+)"\]/);
  let state = parseFen(fenHeader?.[1] || START_FEN);
  const states = [state];
  for (const san of pgnTokens(pgn)) {
    const move = findMoveBySan(state, san);
    if (!move) {
      throw new Error(`Unable to parse PGN move: ${san}`);
    }
    state = makeMove(state, move);
    states.push(state);
  }
  return states;
}

function rawSolution(data: LichessPuzzleData): string[] {
  const value = data.solution || data.moves;
  const moves = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\s+/) : [];
  const result = moves.filter((move): move is string => typeof move === 'string' && move.length > 0);
  if (!result.length || result.some((move) => !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))) {
    throw new Error('Lichess returned an invalid UCI solution');
  }
  return result;
}

type BuiltLine = {
  state: GameState;
  solution: string[];
  opponentFirstMove?: string;
};

function buildLine(base: GameState, solution: string[]): BuiltLine | undefined {
  if (!solution.length || !findKing(base, 'w') || !findKing(base, 'b')) {
    return undefined;
  }
  let state = base;
  const played: Move[] = [];
  for (const uci of solution) {
    const move = findMoveByUci(state, uci);
    if (!move) {
      return undefined;
    }
    played.push(move);
    state = makeMove(state, move);
  }
  const first = played[0];
  const afterFirst = makeMove(base, first);
  const opponentFirstMove = solution[1]
    && findMoveByUci(afterFirst, solution[1]) ? solution[1] : undefined;
  return { state: base, solution, opponentFirstMove };
}

function motifFor(themes: string[] | undefined): string {
  const mateTheme = themes?.find((theme) => /^mateIn\d+$/.test(theme));
  return mateTheme ? `Lichess · ${mateTheme}` : 'Тактика Lichess';
}

function makePuzzle(
  data: LichessPuzzleData,
  line: BuiltLine,
): Puzzle {
  const id = data.id || 'random';
  return {
    id: `lichess-${id}`,
    title: `Lichess · ${id}`,
    motif: motifFor(data.themes),
    fen: serializeFen(line.state),
    playerColor: line.state.turn === 'b' ? 'black' : 'white',
    solution: line.solution,
    opponentFirstMove: line.opponentFirstMove,
    hint: 'Найдите лучший ход. Ответ соперника будет сыгран автоматически.',
    source: 'lichess',
    rating: data.rating,
  };
}

/** Parses both the current FEN+PGN response and older PGN-only responses. */
export function parseLichessPuzzle(payload: LichessPuzzlePayload): Puzzle {
  const data = payload.puzzle;
  if (!data) {
    throw new Error('Lichess response has no puzzle');
  }
  const solution = rawSolution(data);
  const explicitFen = data.fen || payload.game?.fen;
  let pgnStates: GameState[] = [];
  if (payload.game?.pgn) {
    try {
      pgnStates = replayPgn(payload.game.pgn);
    } catch (error) {
      if (!explicitFen) {
        throw error;
      }
      // A valid explicit FEN is sufficient even if an old PGN uses an SAN
      // extension this small parser does not understand.
    }
  }
  const fenStates: GameState[] = [];
  if (explicitFen) {
    try {
      fenStates.push(parseFen(explicitFen));
    } catch {
      // The PGN below remains a useful fallback for malformed FEN payloads.
    }
  }
  const initialPly = data.initialPly;
  const pgnCandidates = [
    ...pgnStates.slice().reverse(),
    ...(initialPly === undefined ? [] : [pgnStates[initialPly], pgnStates[initialPly + 1]]),
  ].filter((state): state is GameState => Boolean(state));
  const candidates = [...fenStates, ...pgnCandidates];
  if (!candidates.length) {
    throw new Error('Lichess response has neither a usable FEN nor PGN');
  }

  // In the old `moves` representation the first UCI move was the opponent's
  // move and the FEN preceded it. Current `solution` starts with the player.
  const legacyMoves = Boolean(data.moves && !data.solution && explicitFen && !data.lastMove);
  for (const candidate of candidates) {
    const attempts = legacyMoves
      ? [{ state: candidate, moves: solution, strip: true }, { state: candidate, moves: solution, strip: false }]
      : [{ state: candidate, moves: solution, strip: false }, { state: candidate, moves: solution, strip: true }];
    for (const attempt of attempts) {
      let base = attempt.state;
      let moves = attempt.moves;
      if (attempt.strip) {
        const opponentMove = findMoveByUci(base, moves[0]);
        if (!opponentMove || moves.length < 2) {
          continue;
        }
        base = makeMove(base, opponentMove);
        moves = moves.slice(1);
      }
      const line = buildLine(base, moves);
      if (line) {
        return makePuzzle(data, line);
      }
    }
  }
  throw new Error('Lichess solution does not fit the starting position');
}

/**
 * Fetches one random Lichess puzzle. Network, CORS, offline and parse failures
 * can optionally resolve directly to a local fallback puzzle.
 */
export async function fetchRandomPuzzle(fallback?: () => Puzzle): Promise<Puzzle> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('Offline');
    }
    const controller = typeof AbortController === 'undefined' ? undefined : new AbortController();
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        controller?.abort();
        reject(new Error('Lichess request timed out'));
      }, PUZZLE_FETCH_TIMEOUT_MS);
    });
    const request = (async () => {
      const response = await fetch(LICHESS_PUZZLE_NEXT_URL, {
        headers: { Accept: 'application/json' },
        signal: controller?.signal,
      });
      if (!response.ok) {
        throw new Error(`Lichess returned ${response.status}`);
      }
      const payload = await response.json() as LichessPuzzlePayload;
      return parseLichessPuzzle(payload);
    })();
    return await Promise.race([request, timeoutPromise]);
  } catch (error) {
    if (fallback) {
      return fallback();
    }
    throw error;
  } finally {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
  }
}
