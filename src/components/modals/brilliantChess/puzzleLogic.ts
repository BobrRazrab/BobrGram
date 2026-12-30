import type { GameState, Move } from './chessEngine';
import type { Puzzle } from './puzzles';

import {
  getLegalMoves,
  isCheckmate,
  makeMove,
  moveToSan,
  squareFromName,
  squareName,
} from './chessEngine';

export const moveToUci = (move: Move): string => (
  `${squareName(move.from)}${squareName(move.to)}${move.promotion || ''}`
);

export function findMoveByUci(state: GameState, uci: string): Move | undefined {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
    return undefined;
  }
  const from = squareFromName(uci.slice(0, 2));
  const to = squareFromName(uci.slice(2, 4));
  const promotion = uci[4] as Move['promotion'];
  return getLegalMoves(state, from).find((move) => (
    move.to === to && move.promotion === promotion
  ));
}

/** The state is after White's first move; every Black reply must allow mate. */
export function isForcedMateInTwo(state: GameState): boolean {
  const replies = getLegalMoves(state);
  return replies.length > 0 && replies.every((reply) => {
    const afterReply = makeMove(state, reply);
    return getLegalMoves(afterReply).some((move) => isCheckmate(makeMove(afterReply, move)));
  });
}

export type PuzzleAdvance = {
  status: 'playing' | 'won' | 'wrong';
  state: GameState;
  lastMove: Move;
  solutionPly: number;
  playerMove: Move;
  opponentMove?: Move;
  playerSan: string;
  opponentSan?: string;
};

/**
 * Applies a player move and, when required, the automatic opponent reply.
 * Any legal mate wins. Local compositions additionally accept any forcing
 * mate-in-two key, not just the printed principal variation.
 */
export function advancePuzzle(
  puzzle: Puzzle,
  state: GameState,
  solutionPly: number,
  move: Move,
): PuzzleAdvance {
  const playerSan = moveToSan(state, move);
  const next = makeMove(state, move);
  const base = {
    state: next,
    lastMove: move,
    solutionPly: solutionPly + 1,
    playerMove: move,
    playerSan,
  };

  if (isCheckmate(next)) {
    return { ...base, status: 'won' };
  }

  const expectedUci = puzzle.solution[solutionPly];
  const matchesExpected = moveToUci(move) === expectedUci;
  const forcingMate = isForcedMateInTwo(next);
  if (!matchesExpected && !forcingMate) {
    return { ...base, status: 'wrong' };
  }

  const hasPrintedReply = solutionPly + 1 < puzzle.solution.length;
  if (!hasPrintedReply) {
    // A printed online solution may end in a winning tactic rather than mate.
    if (puzzle.source === 'lichess' && matchesExpected) {
      return { ...base, status: 'won' };
    }
    return { ...base, status: 'wrong' };
  }

  const replies = getLegalMoves(next);
  if (!replies.length) {
    return { ...base, status: 'wrong' };
  }

  const preferredReplyUci = puzzle.solution[solutionPly + 1];
  const preferredReply = preferredReplyUci ? findMoveByUci(next, preferredReplyUci) : undefined;
  const reply = preferredReply || replies[0];
  const afterReply = makeMove(next, reply);
  if (isCheckmate(afterReply) || !getLegalMoves(afterReply).length) {
    return { ...base, status: 'wrong' };
  }

  return {
    ...base,
    status: 'playing',
    state: afterReply,
    lastMove: reply,
    solutionPly: solutionPly + 2,
    opponentMove: reply,
    opponentSan: moveToSan(next, reply),
  };
}

/** Returns the destination of the next useful move for the turquoise marker. */
export function getBrilliantTarget(
  puzzle: Puzzle,
  state: GameState,
  solutionPly: number,
): number | undefined {
  const expectedUci = puzzle.solution[solutionPly];
  const expectedMove = expectedUci ? findMoveByUci(state, expectedUci) : undefined;
  if (expectedMove) {
    return expectedMove.to;
  }
  const matingMove = getLegalMoves(state).find((move) => isCheckmate(makeMove(state, move)));
  return matingMove?.to;
}
