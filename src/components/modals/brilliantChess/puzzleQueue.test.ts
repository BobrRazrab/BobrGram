import { describe, expect, it } from 'vitest';

import {
  createLocalQueue,
  readSolvedIds,
  shuffle,
  SOLVED_PUZZLE_IDS_KEY,
  writeSolvedIds,
} from './puzzleQueue';
import { PUZZLES } from './puzzles';

const makeStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) || undefined,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
};

describe('brilliant puzzle queue', () => {
  it('uses a non-mutating Fisher–Yates shuffle and filters solved IDs', () => {
    const input = [1, 2, 3, 4];
    const shuffled = shuffle(input, () => 0);
    expect(input).toEqual([1, 2, 3, 4]);
    expect(shuffled).toHaveLength(input.length);
    expect(new Set(shuffled)).toEqual(new Set(input));

    const solved = new Set([PUZZLES[0].id, PUZZLES[2].id]);
    const queue = createLocalQueue(PUZZLES, solved, () => 0.5);
    expect(queue).toHaveLength(PUZZLES.length - 2);
    expect(queue.some((puzzle) => solved.has(puzzle.id))).toBe(false);
  });

  it('persists solved IDs and tolerates unavailable or malformed storage', () => {
    const storage = makeStorage();
    const ids = new Set(['local-1', 'local-2']);
    writeSolvedIds(ids, storage);
    expect(storage.getItem(SOLVED_PUZZLE_IDS_KEY)).toContain('local-1');
    expect(readSolvedIds(storage)).toEqual(ids);

    storage.setItem(SOLVED_PUZZLE_IDS_KEY, '{bad json');
    expect(readSolvedIds(storage)).toEqual(new Set());
    expect(readSolvedIds(undefined)).toEqual(new Set());
  });
});
