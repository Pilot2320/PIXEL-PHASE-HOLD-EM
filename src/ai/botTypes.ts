import { LegalActions } from '../engine/gameEngine';
import { Card, GameState, LastActionBadge, Street } from '../engine/types';

export interface PublicSeatInfo {
  seatIndex: number;
  name: string;
  chips: number;
  rebuysLeft: number;
  eliminated: boolean;
  folded: boolean;
  allIn: boolean;
  streetBet: number;
  lastAction?: LastActionBadge;
}

/**
 * Strictly isolated public state passed to a bot.
 * Notice: NO deck, NO opponent holeCards, and NO player UI cardPhases exist here.
 */
export interface BotObservation {
  seatIndex: number;
  personaId: string;
  myHoleCards: Card[];
  communityCards: Card[];
  street: Street;
  pot: number;
  currentBet: number;
  bigBlind: number;
  dealerSeat: number;
  myChips: number;
  myStreetBet: number;
  publicSeats: PublicSeatInfo[];
  legal: LegalActions;
}

export function buildBotObservation(
  state: GameState,
  seatIndex: number,
  legal: LegalActions
): BotObservation {
  const me = state.seats[seatIndex];
  return {
    seatIndex,
    personaId: me.personaId ?? 'ranger',
    myHoleCards: [...me.holeCards],
    communityCards: [...state.communityCards],
    street: state.street,
    pot: state.pot,
    currentBet: state.currentBet,
    bigBlind: state.activeBigBlind,
    dealerSeat: state.dealerSeat,
    myChips: me.chips,
    myStreetBet: me.streetBet,
    publicSeats: state.seats.map((s) => ({
      seatIndex: s.seatIndex,
      name: s.name,
      chips: s.chips,
      rebuysLeft: s.rebuysLeft,
      eliminated: s.eliminated,
      folded: s.folded,
      allIn: s.allIn,
      streetBet: s.streetBet,
      lastAction: s.lastAction ? { ...s.lastAction } : undefined,
    })),
    legal,
  };
}
