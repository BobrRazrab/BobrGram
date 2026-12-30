import { afterEach, describe, expect, it, vi } from 'vitest';

import { PUZZLES } from './puzzles';
import {
  fetchRandomPuzzle,
  parseLichessPuzzle,
  PUZZLE_FETCH_TIMEOUT_MS,
} from './puzzleService';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Lichess puzzle service', () => {
  it('parses a FEN starting position and the opponent first reply', () => {
    const source = PUZZLES.find((puzzle) => puzzle.solution.length > 1)!;
    const puzzle = parseLichessPuzzle({
      puzzle: {
        id: 'test-mate',
        fen: source.fen,
        lastMove: 'a2a3',
        solution: source.solution,
        themes: ['mateIn2'],
        rating: 1500,
      },
    });
    expect(puzzle.fen).toBe(source.fen);
    expect(puzzle.solution).toEqual(source.solution);
    expect(puzzle.opponentFirstMove).toBe(source.solution[1]);
    expect(puzzle.playerColor).toBe('white');
    expect(puzzle.source).toBe('lichess');
  });

  it('keeps the color of a black player move', () => {
    const puzzle = parseLichessPuzzle({
      puzzle: {
        id: 'black-to-move',
        fen: '7k/8/8/8/8/8/8/R6K b - - 0 1',
        solution: ['h8g8'],
        themes: ['mateIn1'],
      },
    });
    expect(puzzle.playerColor).toBe('black');
    expect(puzzle.fen).toContain(' b ');
  });

  it('replays a PGN when the response has no FEN', () => {
    const puzzle = parseLichessPuzzle({
      puzzle: {
        id: 'pgn-mate',
        solution: ['a1a8'],
        themes: ['mateIn1'],
      },
      game: {
        pgn: '[FEN "6k1/1R6/8/8/8/8/8/R5K1 b - - 0 1"]\n\nKh8',
      },
    });
    expect(puzzle.fen).toBe('7k/1R6/8/8/8/8/8/R5K1 w - - 1 2');
    expect(puzzle.solution).toEqual(['a1a8']);
  });

  it('uses the local fallback after a CORS/network failure', async () => {
    const fallback = PUZZLES[0];
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('CORS')));
    await expect(fetchRandomPuzzle(() => fallback)).resolves.toBe(fallback);
  });

  it('uses the local fallback without fetching while offline', async () => {
    const fallback = PUZZLES[0];
    const fetchMock = vi.fn();
    vi.stubGlobal('navigator', { onLine: false });
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchRandomPuzzle(() => fallback)).resolves.toBe(fallback);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the local fallback after the 2.5 second timeout', async () => {
    vi.useFakeTimers();
    const fallback = PUZZLES[0];
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)));
    const result = fetchRandomPuzzle(() => fallback);
    await vi.advanceTimersByTimeAsync(PUZZLE_FETCH_TIMEOUT_MS);
    await expect(result).resolves.toBe(fallback);
  });
});
