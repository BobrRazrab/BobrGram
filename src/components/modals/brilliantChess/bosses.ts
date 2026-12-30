import type { BossStyle } from './chessEngine';

export type Boss = {
  id: string;
  name: string;
  badge: string;
  description: string;
  depth: 2 | 3;
  style: BossStyle;
  noise: number;
  chaos?: number;
  chat: string[];
};

export const BOSSES: Boss[] = [
  {
    id: 'levi',
    name: 'GothamChess / Levi Rozman',
    badge: 'GOTHAM',
    description: 'Агрессивный напор и постоянные атаки.',
    depth: 2,
    style: 'aggressive',
    noise: 12,
    chat: ['THE ROOOOOOK!', 'Danger levels!', 'Ещё одну атаку!'],
  },
  {
    id: 'hikaru',
    name: 'Hikaru Nakamura',
    badge: 'HIKARU',
    description: 'Быстрые взятия без лишних раздумий.',
    depth: 2,
    style: 'fast',
    noise: 32,
    chat: ['Takes, takes, takes... I don\'t care', 'Быстро! Ещё взятие...', 'Не думаю, просто играю.'],
  },
  {
    id: 'magnus',
    name: 'Magnus Carlsen',
    badge: 'MAGNUS',
    description: 'Глубокий поиск и точная позиционная игра.',
    depth: 3,
    style: 'positional',
    noise: 5,
    chat: ['Слишком легко...', 'Позиция под контролем.', 'Ещё один ход...'],
  },
  {
    id: 'alien',
    name: 'Witty Alien',
    badge: 'ALIEN',
    description: 'Хаотичный гамбит из другого измерения.',
    depth: 2,
    style: 'chaotic',
    noise: 70,
    chaos: 0.55,
    chat: ['Alien gambit incoming!', 'Чужой шахматный хаос!', 'Гамбит не по правилам!'],
  },
  {
    id: 'bobr',
    name: 'BobrBot 3000',
    badge: 'BOBR 3000',
    description: 'Фланговые атаки и плотины из пешек.',
    depth: 3,
    style: 'flank',
    noise: 8,
    chat: ['Бобры не сдаются!', 'Плотина из пешек!', 'Фланговый напор!'],
  },
];
