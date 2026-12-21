export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export type DeckThemeId =
  | 'crimson_biome'
  | 'hellbreach'
  | 'blight_citadel'
  | 'void_nest';

export interface Card {
  id: string;
  rank: Rank;
  suit: Suit;
}

export type CardPhase = 1 | 2 | 3;

export type HandCategory =
  | 0 // High Card
  | 1 // One Pair
  | 2 // Two Pair
  | 3 // Three of a Kind
  | 4 // Straight
  | 5 // Flush
  | 6 // Full House
  | 7 // Four of a Kind
  | 8 // Straight Flush
  | 9; // Royal Flush

export interface EvaluatedHand {
  category: HandCategory;
  categoryNameRu: string;
  score: number;
  bestFiveIds: string[];
  coreCardIds: string[];
}

export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

export type MatchStatus =
  | 'playing'
  | 'awaiting_player_rebuy'
  | 'victory'
  | 'defeat';

export type ActionType = 'fold' | 'check' | 'call' | 'raise' | 'allin';

export interface PlayerAction {
  type: ActionType;
  /** Target total bet on current street (for raise) */
  amount?: number;
}

export interface LastActionBadge {
  type: ActionType | 'sb' | 'bb' | 'rebuy';
  amount?: number;
}

export interface SeatPlayer {
  seatIndex: number;
  id: string;
  name: string;
  title: string;
  isHuman: boolean;
  personaId?: string;
  avatarColor: string;
  chips: number;
  rebuysLeft: number;
  eliminated: boolean;
  holeCards: Card[];
  folded: boolean;
  allIn: boolean;
  streetBet: number;
  totalCommitted: number;
  hasActedOnStreet: boolean;
  canRaiseOnStreet: boolean;
  lastAction?: LastActionBadge;
}

export interface SidePot {
  amount: number;
  eligibleSeatIndices: number[];
}

export interface PotAward {
  seatIndex: number;
  playerName: string;
  amount: number;
  handNameRu?: string;
  winningCardIds?: string[];
}

export type GameModeId =
  | 'texas_holdem'
  | 'blood_moon_turbo'
  | 'throne_carnage';

export interface GameModeConfig {
  id: GameModeId;
  title: string;
  subtitle: string;
  description: string;
  smallBlind: number;
  bigBlind: number;
  /** If set, blinds double every N hands (e.g. 6 in Blood Moon Tournament) */
  blindDoubleEveryHands?: number;
  startingChips: number;
  maxRebuys: number;
  botCount: number;
  available: boolean;
  badgeText: string;
}

export interface GameState {
  mode: GameModeConfig;
  handNumber: number;
  blindLevel: number;
  activeSmallBlind: number;
  activeBigBlind: number;
  handsUntilBlindUp: number | null;
  matchStatus: MatchStatus;
  street: Street;
  isHandComplete: boolean;
  isAllInRunout: boolean;
  revealAllActiveHands: boolean;
  seats: SeatPlayer[];
  dealerSeat: number;
  smallBlindSeat: number;
  bigBlindSeat: number;
  actingSeat: number | null;
  deck: Card[];
  communityCards: Card[];
  pot: number;
  currentBet: number;
  lastRaiseSize: number;
  awards: PotAward[];
  rebuyNotices: string[];
}
