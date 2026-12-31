import { describe, expect, it } from 'vitest';

import {
  applyBobrBossWin,
  applyBobrHint,
  applyBobrPuzzleWin,
  BOBR_CHESS_STATS_KEY,
  buildBobrShareMessage,
  createDefaultBobrChessStats,
  getBobrRank,
  loadBobrChessStats,
  saveBobrChessStats,
} from './bobrElo';

const makeStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key),
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  } as unknown as Storage;
};

describe('BobrElo', () => {
  it('uses the requested starting rating and rank boundaries', () => {
    expect(createDefaultBobrChessStats().elo).toBe(800);
    expect(getBobrRank(999)).toBe('Бобрёнок');
    expect(getBobrRank(1000)).toBe('Грызун тактики');
    expect(getBobrRank(1200)).toBe('Строитель плотин');
    expect(getBobrRank(1500)).toBe('Мастер бобрового гамбита');
    expect(getBobrRank(1800)).toBe('Лесной Гроссмейстер');
  });

  it('awards puzzle, hint, and boss results', () => {
    const initial = createDefaultBobrChessStats();
    expect(applyBobrPuzzleWin(initial, true).elo).toBe(815);
    expect(applyBobrPuzzleWin(initial, false).elo).toBe(805);
    expect(applyBobrHint(initial).elo).toBe(790);
    expect(applyBobrBossWin(initial, { id: 'levi', name: 'Levi' }).elo).toBe(850);
    expect(applyBobrBossWin(initial, { id: 'magnus', name: 'Magnus Carlsen' }).elo).toBe(900);
    expect(applyBobrBossWin(initial, { id: 'bobr', name: 'BobrBot 3000' }).elo).toBe(900);
  });

  it('persists stats and builds a share message', () => {
    const storage = makeStorage();
    const stats = applyBobrBossWin(createDefaultBobrChessStats(), { id: 'levi', name: 'Levi' });
    saveBobrChessStats(stats, storage);
    expect(storage.getItem(BOBR_CHESS_STATS_KEY)).toContain('"elo":850');
    expect(loadBobrChessStats(storage)).toEqual(stats);
    expect(buildBobrShareMessage(stats, ['Levi'])).toContain('BobrElo: 850');
    expect(buildBobrShareMessage(stats, ['Levi'])).toContain('Поверженные боссы: Levi');
  });
});
