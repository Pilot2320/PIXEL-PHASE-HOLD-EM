import { DeckThemeId, Rank, Suit } from '../engine/types';

export interface SuitVisualConfig {
  labelRu: string;
  badgeBg: string;
  badgeBorder: string;
  glyphColor: string;
  stripeColor: string;
}

/**
 * High-contrast 4-color poker deck palette so suited cards & flush draws
 * pop immediately at a glance without squinting:
 * - Hearts: Vivid Crimson Red
 * - Diamonds: Electric Cyan-Blue
 * - Clubs: Bright Emerald Green
 * - Spades: Royal Amethyst Violet
 */
export const SUIT_VISUALS: Record<Suit, SuitVisualConfig> = {
  hearts: {
    labelRu: 'Черви',
    badgeBg: '#4c0519',
    badgeBorder: '#ff3b5c',
    glyphColor: '#ffccd5',
    stripeColor: '#ff2a55',
  },
  diamonds: {
    labelRu: 'Бубны',
    badgeBg: '#082f49',
    badgeBorder: '#38bdf8',
    glyphColor: '#e0f2fe',
    stripeColor: '#00bbf9',
  },
  clubs: {
    labelRu: 'Трефы',
    badgeBg: '#052e16',
    badgeBorder: '#4ade80',
    glyphColor: '#dcfce7',
    stripeColor: '#22c55e',
  },
  spades: {
    labelRu: 'Пики',
    badgeBg: '#2e1065',
    badgeBorder: '#c084fc',
    glyphColor: '#f3e8ff',
    stripeColor: '#a855f7',
  },
};

export interface DeckThemeMeta {
  id: DeckThemeId;
  name: string;
  tag: string;
  accentColor: string;
  rankTitles: Record<Rank, string>;
}

export const DECK_THEMES: DeckThemeMeta[] = [
  {
    id: 'crimson_biome',
    name: 'CRIMSON BIOME',
    tag: 'Биомы и Титаны',
    accentColor: '#ff4d6d',
    rankTitles: {
      2: 'Лесной слизень',
      3: 'Ночной глаз',
      4: 'Пожиратель',
      5: 'Король слизи',
      6: 'Алый Разум',
      7: 'Матка улья',
      8: 'Хранитель склепа',
      9: 'Стена Бездны',
      10: 'Мех-Близнецы',
      11: 'Древний Глаз',
      12: 'Хищный Бутон',
      13: 'Левиафан',
      14: 'Лунный Титан',
    },
  },
  {
    id: 'hellbreach',
    name: 'HELLBREACH',
    tag: 'Разлом Преисподней',
    accentColor: '#fb5607',
    rankTitles: {
      2: 'Падший боец',
      3: 'Огненный бес',
      4: 'Бронезверь',
      5: 'Пылающий череп',
      6: 'Ракетный скелет',
      7: 'Огнемётчик',
      8: 'Алый Циклоп',
      9: 'Нейро-паук',
      10: 'Жрец Пепла',
      11: 'Кибер-Голиаф',
      12: 'Меха-Арахнид',
      13: 'Вестник Топора',
      14: 'Идол Бездны',
    },
  },
  {
    id: 'blight_citadel',
    name: 'BLIGHT CITADEL',
    tag: 'Чумная Цитадель',
    accentColor: '#00f5d4',
    rankTitles: {
      2: 'Узник',
      3: 'Страж-лучник',
      4: 'Щитоносец',
      5: 'Нетопырь',
      6: 'Инквизитор',
      7: 'Каменный голем',
      8: 'Надзиратель',
      9: 'Око Склепа',
      10: 'Болотная Матка',
      11: 'Страж Времени',
      12: 'Алая Рапира',
      13: 'Десница Тронов',
      14: 'Алхимик',
    },
  },
  {
    id: 'void_nest',
    name: 'VOID NEST',
    tag: 'Гнездо Пустоты',
    accentColor: '#90e0ef',
    rankTitles: {
      2: 'Панцирник',
      3: 'Ядовитый крылач',
      4: 'Рогатый страж',
      5: 'Рыцарь глубин',
      6: 'Страж кристалла',
      7: 'Треснувший сосуд',
      8: 'Магистр Душ',
      9: 'Мимик-паук',
      10: 'Лорды клинков',
      11: 'Шёлковая Игла',
      12: 'Маэстро Пламени',
      13: 'Пустой Рыцарь',
      14: 'Божество Света',
    },
  },
];

export function getDeckThemeMeta(id: DeckThemeId): DeckThemeMeta {
  return DECK_THEMES.find((d) => d.id === id) ?? DECK_THEMES[0];
}
