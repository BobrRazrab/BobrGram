import { describe, expect, it } from 'vitest';

import {
  findBestMove,
  getGameStatus,
  getLegalMoves,
  isCheckmate,
  isInCheck,
  makeMove,
  moveToSan,
  parseFen,
  serializeFen,
  squareFromName,
  START_FEN,
} from './chessEngine';
import { advancePuzzle, findMoveByUci } from './puzzleLogic';
import { PUZZLES } from './puzzles';

const perft = (state: ReturnType<typeof parseFen>, depth: number): number => (
  depth === 0 ? 1 : getLegalMoves(state).reduce((count, move) => count + perft(makeMove(state, move), depth - 1), 0)
);

const moveBetween = (fen: string, from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
  const state = parseFen(fen);
  const move = getLegalMoves(state, squareFromName(from)).find((candidate) => (
    candidate.to === squareFromName(to) && candidate.promotion === promotion
  ));
  expect(move).toBeDefined();
  return { state, move: move! };
};

describe('brilliant chess engine', () => {
  it('generates the initial legal moves and FEN state', () => {
    const state = parseFen(START_FEN);
    expect(getLegalMoves(state)).toHaveLength(20);
    expect(getGameStatus(state)).toBe('playing');

    const { move } = moveBetween(START_FEN, 'e2', 'e4');
    const next = makeMove(state, move);
    expect(next.enPassant).toBe(squareFromName('e3'));
    expect(serializeFen(parseFen(serializeFen(next)))).toBe(serializeFen(next));
  });

  it('matches standard perft counts for castling and tactics', () => {
    const initial = parseFen(START_FEN);
    expect([1, 2, 3].map((depth) => perft(initial, depth))).toEqual([20, 400, 8902]);

    const kiwipete = parseFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
    expect([1, 2, 3].map((depth) => perft(kiwipete, depth))).toEqual([48, 2039, 97862]);
  });

  it('distinguishes checkmate from stalemate', () => {
    expect(getGameStatus(parseFen('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'))).toBe('checkmate');
    expect(getGameStatus(parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toBe('stalemate');
  });

  it('supports both castling sides and moves the rook', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const state = parseFen(fen);
    const kingSide = getLegalMoves(state, squareFromName('e1')).find((move) => move.to === squareFromName('g1'));
    const queenSide = getLegalMoves(state, squareFromName('e1')).find((move) => move.to === squareFromName('c1'));
    expect(kingSide?.isCastle).toBe(true);
    expect(queenSide?.isCastle).toBe(true);

    const next = makeMove(state, kingSide!);
    expect(next.board[squareFromName('f1')]?.type).toBe('r');
    expect(next.board[squareFromName('h1')]).toBeUndefined();
    expect(next.castling).not.toContain('K');
    expect(next.castling).not.toContain('Q');
  });

  it('handles en passant capture', () => {
    const fen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    const { state, move } = moveBetween(fen, 'e5', 'd6');
    expect(move.isEnPassant).toBe(true);
    const next = makeMove(state, move);
    expect(next.board[squareFromName('d5')]).toBeUndefined();
    expect(next.board[squareFromName('d6')]?.color).toBe('w');
  });

  it('offers all promotion pieces and can mate with an automatic queen', () => {
    const fen = '7k/5P1p/8/8/8/8/8/K7 w - - 0 1';
    const state = parseFen(fen);
    const promotions = getLegalMoves(state, squareFromName('f7')).filter((move) => move.to === squareFromName('f8'));
    expect(promotions.map((move) => move.promotion).sort()).toEqual(['b', 'n', 'q', 'r']);
    const queen = promotions.find((move) => move.promotion === 'q')!;
    expect(isCheckmate(makeMove(state, queen))).toBe(true);
  });

  it('has a verified bank of mate-in-one and forced mate-in-two puzzles', () => {
    expect(PUZZLES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(PUZZLES.map((puzzle) => puzzle.fen)).size).toBe(PUZZLES.length);
    for (const puzzle of PUZZLES) {
      const state = parseFen(puzzle.fen);
      expect(getGameStatus(state), puzzle.title).toBe('playing');
      expect(isInCheck(state, 'w'), puzzle.title).toBe(false);
      expect(isInCheck(state, 'b'), puzzle.title).toBe(false);
      const first = findMoveByUci(state, puzzle.solution[0]);
      expect(first, `${puzzle.title}: named first move`).toBeDefined();
      const advance = advancePuzzle(puzzle, state, 0, first!);
      if (puzzle.solution.length === 1) {
        expect(advance.status, puzzle.title).toBe('won');
        expect(isCheckmate(advance.state), puzzle.title).toBe(true);
      } else {
        expect(advance.status, puzzle.title).toBe('playing');
        const matingMove = getLegalMoves(advance.state).find((move) => (
          isCheckmate(makeMove(advance.state, move))
        ));
        expect(matingMove, `${puzzle.title}: any legal mate is accepted`).toBeDefined();
        const won = advancePuzzle(puzzle, advance.state, advance.solutionPly, matingMove!);
        expect(won.status, puzzle.title).toBe('won');
        expect(isCheckmate(won.state), puzzle.title).toBe(true);
      }
    }
  });

  it('accepts an alternate mate instead of requiring the printed move', () => {
    const puzzle = PUZZLES.find((item) => item.id === 'local-3')!;
    const state = parseFen(puzzle.fen);
    const alternate = getLegalMoves(state).find((move) => moveToSan(state, move) === 'Qh8#');
    expect(alternate).toBeDefined();
    expect(advancePuzzle(puzzle, state, 0, alternate!).status).toBe('won');
  });

  it('finds a mating move with minimax search', () => {
    const state = parseFen(PUZZLES[0].fen);
    const result = findBestMove(state, 2);
    expect(result).toBeDefined();
    expect(result!.move.to).toBe(squareFromName('a8'));
    expect(isCheckmate(makeMove(state, result!.move))).toBe(true);
  });
});
