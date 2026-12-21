export interface BotPersona {
  id: string;
  name: string;
  title: string;
  avatarColor: string;
  /** 0..1: higher = folds trash preflop more often */
  tightness: number;
  /** 0..1: higher = raises instead of calling more often */
  aggression: number;
  /** 0..1: baseline tendency to bluff on scary boards or steal blinds */
  bluffFrequency: number;
  /** 0..1: tendency to call slightly wide / hate folding pairs ("calling station") */
  curiosityCall: number;
  /** 0..1: chance to "goof around" / make an unorthodox human-like gamble */
  wildFactor: number;
}

export const BOT_PERSONAS: BotPersona[] = [
  {
    id: 'ranger',
    name: 'Эндрю',
    title: 'Следопыт',
    avatarColor: '#4ea8de',
    tightness: 0.64,
    aggression: 0.52,
    bluffFrequency: 0.14,
    curiosityCall: 0.35,
    wildFactor: 0.06,
  },
  {
    id: 'gunsmith',
    name: 'Данте',
    title: 'Оружейник',
    avatarColor: '#e05353',
    tightness: 0.45,
    aggression: 0.78,
    bluffFrequency: 0.26,
    curiosityCall: 0.32,
    wildFactor: 0.12,
  },
  {
    id: 'tinker',
    name: 'Векс',
    title: 'Механик',
    avatarColor: '#72b043',
    tightness: 0.48,
    aggression: 0.66,
    bluffFrequency: 0.34,
    curiosityCall: 0.28,
    wildFactor: 0.18,
  },
  {
    id: 'alchemist',
    name: 'Ханна',
    title: 'Целитель',
    avatarColor: '#e574bc',
    tightness: 0.56,
    aggression: 0.34,
    bluffFrequency: 0.08,
    curiosityCall: 0.68,
    wildFactor: 0.05,
  },
  {
    id: 'sapper',
    name: 'Урист',
    title: 'Подрывник',
    avatarColor: '#f4a261',
    tightness: 0.34,
    aggression: 0.72,
    bluffFrequency: 0.24,
    curiosityCall: 0.46,
    wildFactor: 0.24,
  },
];

export function getBotPersona(id?: string): BotPersona {
  return BOT_PERSONAS.find((p) => p.id === id) ?? BOT_PERSONAS[0];
}
