import { GameModeConfig } from './types';

export const GAME_TITLE = "PIXEL PHASE HOLD'EM";

export const GAME_MODES: GameModeConfig[] = [
  {
    id: 'texas_holdem',
    title: 'Техасский Холдем',
    subtitle: 'Классика • Фиксированные блайнды 5/10 • 2 докупа',
    description:
      'Стандартный безлимитный Холдем против 5 соперников. Стек 1000 фишек, до 2 докупов по 1000 при вылете в 0. Разори весь стол.',
    smallBlind: 5,
    bigBlind: 10,
    startingChips: 1000,
    maxRebuys: 2,
    botCount: 5,
    available: true,
    badgeText: 'ДОСТУПНО',
  },
  {
    id: 'blood_moon_turbo',
    title: 'Турнир Кровавой Луны',
    subtitle: 'Хардкор-выживание • Рост блайндов ×2 • Без докупов',
    description:
      'Никаких вторых шансов — вылет с первого раза для тебя и ботов. Старт блайндов 10/20 с удвоением каждые 6 раздач!',
    smallBlind: 10,
    bigBlind: 20,
    blindDoubleEveryHands: 6,
    startingChips: 1000,
    maxRebuys: 0,
    botCount: 5,
    available: true,
    badgeText: 'НОВЫЙ РЕЖИМ',
  },
  {
    id: 'omaha_holdem',
    title: 'Четырёхкарточная Омаха',
    subtitle: '4 карманные карты • Скоро',
    description:
      'Четыре карты на руки и обязательное использование ровно двух из них для пробуждения старших фаз.',
    smallBlind: 10,
    bigBlind: 20,
    startingChips: 1500,
    maxRebuys: 2,
    botCount: 5,
    available: false,
    badgeText: 'СКОРО',
  },
];

export function getGameModeById(id: string): GameModeConfig {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}
