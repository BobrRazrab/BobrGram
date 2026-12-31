export const BOBR_CHESS_STATS_KEY = 'bobr_chess_stats';
export const STARTING_BOBR_ELO = 800;

export type BobrChessStats = {
  elo: number;
  winStreak: number;
  defeatedBosses: string[];
};

export type BobrBossResult = {
  id: string;
  name: string;
};

export const BOBR_RANKS = [
  { min: 1800, title: 'Лесной Гроссмейстер' },
  { min: 1500, title: 'Мастер бобрового гамбита' },
  { min: 1200, title: 'Строитель плотин' },
  { min: 1000, title: 'Грызун тактики' },
  { min: 0, title: 'Бобрёнок' },
] as const;

export function getBobrRank(elo: number): string {
  return BOBR_RANKS.find(({ min }) => elo >= min)?.title || 'Бобрёнок';
}

export function createDefaultBobrChessStats(): BobrChessStats {
  return { elo: STARTING_BOBR_ELO, winStreak: 0, defeatedBosses: [] };
}

function getStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function loadBobrChessStats(storage: Storage | undefined = getStorage()): BobrChessStats {
  if (!storage) {
    return createDefaultBobrChessStats();
  }
  try {
    const raw = storage.getItem(BOBR_CHESS_STATS_KEY);
    if (!raw) {
      return createDefaultBobrChessStats();
    }
    const value = JSON.parse(raw) as Partial<BobrChessStats>;
    return {
      elo: typeof value.elo === 'number' && Number.isFinite(value.elo)
        ? value.elo
        : STARTING_BOBR_ELO,
      winStreak: typeof value.winStreak === 'number' && Number.isFinite(value.winStreak)
        ? Math.max(0, value.winStreak)
        : 0,
      defeatedBosses: Array.isArray(value.defeatedBosses)
        ? value.defeatedBosses.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return createDefaultBobrChessStats();
  }
}

export function saveBobrChessStats(
  stats: BobrChessStats,
  storage: Storage | undefined = getStorage(),
): void {
  try {
    storage?.setItem(BOBR_CHESS_STATS_KEY, JSON.stringify(stats));
  } catch {
    // The current session still keeps the updated in-memory stats.
  }
}

export function applyBobrPuzzleWin(
  stats: BobrChessStats,
  firstAttempt: boolean,
): BobrChessStats {
  return {
    ...stats,
    elo: stats.elo + (firstAttempt ? 15 : 5),
    winStreak: stats.winStreak + 1,
  };
}

export function applyBobrHint(stats: BobrChessStats): BobrChessStats {
  return { ...stats, elo: stats.elo - 10 };
}

export function applyBobrBossWin(
  stats: BobrChessStats,
  boss: BobrBossResult,
): BobrChessStats {
  const hasSpecialBonus = boss.id === 'magnus' || boss.id === 'bobr'
    || boss.name === 'Magnus Carlsen' || boss.name === 'BobrBot 3000';
  return {
    ...stats,
    elo: stats.elo + (hasSpecialBonus ? 100 : 50),
    winStreak: stats.winStreak + 1,
    defeatedBosses: stats.defeatedBosses.includes(boss.id)
      ? stats.defeatedBosses
      : [...stats.defeatedBosses, boss.id],
  };
}

export function resetBobrWinStreak(stats: BobrChessStats): BobrChessStats {
  return stats.winStreak === 0 ? stats : { ...stats, winStreak: 0 };
}

export function buildBobrShareMessage(stats: BobrChessStats, bossNames: string[]): string {
  const defeated = bossNames.length ? bossNames.join(', ') : 'пока ни одного';
  return [
    '🦫 !!BRILLIANT!!',
    `BobrElo: ${stats.elo}`,
    `Звание: ${getBobrRank(stats.elo)}`,
    `Win Streak: ${stats.winStreak}`,
    `Поверженные боссы: ${defeated}`,
  ].join('\n');
}
