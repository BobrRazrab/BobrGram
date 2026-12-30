import type { Puzzle } from './puzzles';

export const SOLVED_PUZZLE_IDS_KEY = 'brilliant-chess.solved-ids.v1';

type PuzzleStorage = {
  getItem: (key: string) => string | null | undefined;
  setItem: (key: string, value: string) => void;
};

const getStorage = (): PuzzleStorage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

/** Fisher–Yates shuffle; the input array is never mutated. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function readSolvedIds(storage: PuzzleStorage | undefined = getStorage()): Set<string> {
  if (!storage) {
    return new Set();
  }
  try {
    const value: unknown = JSON.parse(storage.getItem(SOLVED_PUZZLE_IDS_KEY) || '[]');
    if (!Array.isArray(value)) {
      return new Set();
    }
    return new Set(value.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

export function writeSolvedIds(
  ids: ReadonlySet<string>,
  storage: PuzzleStorage | undefined = getStorage(),
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(SOLVED_PUZZLE_IDS_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage can be unavailable in private mode; the in-memory queue still works.
  }
}

export function createLocalQueue(
  puzzles: readonly Puzzle[],
  solvedIds: ReadonlySet<string>,
  random: () => number = Math.random,
): Puzzle[] {
  return shuffle(puzzles.filter((puzzle) => !solvedIds.has(puzzle.id)), random);
}
