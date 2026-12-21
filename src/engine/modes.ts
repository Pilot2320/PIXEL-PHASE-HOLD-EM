import { GameModeConfig } from './types';

export const GAME_TITLE = "PIXEL PHASE HOLD'EM";

export const GAME_MODES: GameModeConfig[] = [
  {
    id: 'texas_holdem',
    title: 'Техасский Холдем',
    subtitle: '6 игроков • Блайнды 5/10 • Стек 1000 • 2 докупа',
    description:
      'Классический безлимитный стол на шестерых. Стек 1000 фишек, блайнды 5/10 и до 2 докупов по 1000 при вылете в 0.',
    smallBlind: 5,
    bigBlind: 10,
    startingChips: 1000,
    maxRebuys: 2,
    botCount: 5,
    available: true,
    badgeText: 'ДОСТУПЕН',
  },
  {
    id: 'blood_moon_turbo',
    title: 'Турнир Кровавой Луны',
    subtitle: '6 игроков • Рост блайндов ×2 • Без докупов',
    description:
      'Хардкор-выживание без права на ошибку: 0 докупов, старт блайндов 10/20 с удвоением каждые 6 раздач.',
    smallBlind: 10,
    bigBlind: 20,
    blindDoubleEveryHands: 6,
    startingChips: 1000,
    maxRebuys: 0,
    botCount: 5,
    available: true,
    badgeText: 'ДОСТУПЕН',
  },
  {
    id: 'throne_carnage',
    title: 'Тронная Резня',
    subtitle: '3 игрока • Блайнды 50/100 • Стек 5000 • 1 докуп',
    description:
      'Короткий стол на троих и чистая мясорубка высоких ставок: огромные стеки по 5000 фишек, блайнд 100 и всего 1 докуп.',
    smallBlind: 50,
    bigBlind: 100,
    startingChips: 5000,
    maxRebuys: 1,
    botCount: 2,
    available: true,
    badgeText: 'ДОСТУПЕН',
  },
];

export function getGameModeById(id: string): GameModeConfig {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}
