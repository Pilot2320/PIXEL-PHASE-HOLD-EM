import { BOT_PERSONAS } from '../ai/personas';
import { createDeck, shuffleDeck } from './cards';
import { resolveShowdownPots } from './pots';
import {
  GameModeConfig,
  GameState,
  PlayerAction,
  SeatPlayer,
  Street,
} from './types';

export interface LegalActions {
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canRaise: boolean;
  minRaiseTo: number;
  maxRaiseTo: number;
}

function cloneSeats(seats: SeatPlayer[]): SeatPlayer[] {
  return seats.map((s) => ({
    ...s,
    holeCards: [...s.holeCards],
    lastAction: s.lastAction ? { ...s.lastAction } : undefined,
  }));
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    seats: cloneSeats(state.seats),
    deck: [...state.deck],
    communityCards: [...state.communityCards],
    awards: state.awards.map((a) => ({ ...a })),
    rebuyNotices: [...state.rebuyNotices],
  };
}

function findNextSeat(
  seats: SeatPlayer[],
  fromSeat: number,
  predicate: (seat: SeatPlayer) => boolean
): number {
  const n = seats.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (fromSeat + offset) % n;
    if (predicate(seats[idx])) {
      return idx;
    }
  }
  return -1;
}

function postBlind(
  seat: SeatPlayer,
  blindAmount: number,
  badgeType: 'sb' | 'bb'
): number {
  const paid = Math.min(seat.chips, blindAmount);
  seat.chips -= paid;
  seat.streetBet += paid;
  seat.totalCommitted += paid;
  if (seat.chips === 0) {
    seat.allIn = true;
  }
  seat.lastAction = { type: badgeType, amount: paid };
  return paid;
}

export function computeBlindsForHand(
  mode: GameModeConfig,
  handNumber: number
): {
  blindLevel: number;
  activeSmallBlind: number;
  activeBigBlind: number;
  handsUntilBlindUp: number | null;
} {
  if (!mode.blindDoubleEveryHands || mode.blindDoubleEveryHands <= 0) {
    return {
      blindLevel: 1,
      activeSmallBlind: mode.smallBlind,
      activeBigBlind: mode.bigBlind,
      handsUntilBlindUp: null,
    };
  }

  const interval = mode.blindDoubleEveryHands;
  const zeroBased = Math.max(0, handNumber - 1);
  const blindLevel = Math.min(8, 1 + Math.floor(zeroBased / interval));
  const mult = Math.pow(2, blindLevel - 1);
  const handsUntilBlindUp =
    blindLevel >= 8 ? null : interval - (zeroBased % interval);

  return {
    blindLevel,
    activeSmallBlind: mode.smallBlind * mult,
    activeBigBlind: mode.bigBlind * mult,
    handsUntilBlindUp,
  };
}

export function createNewMatch(
  mode: GameModeConfig,
  rng: () => number = Math.random
): GameState {
  const seats: SeatPlayer[] = [
    {
      seatIndex: 0,
      id: 'human',
      name: 'Ты',
      title: 'Искатель приключений',
      isHuman: true,
      avatarColor: '#ffd166',
      chips: mode.startingChips,
      rebuysLeft: mode.maxRebuys,
      eliminated: false,
      holeCards: [],
      folded: false,
      allIn: false,
      streetBet: 0,
      totalCommitted: 0,
      hasActedOnStreet: false,
      canRaiseOnStreet: true,
    },
  ];

  const personaPool = [...BOT_PERSONAS];
  if (mode.botCount < personaPool.length) {
    for (let i = personaPool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = personaPool[i];
      personaPool[i] = personaPool[j];
      personaPool[j] = tmp;
    }
  }

  for (let i = 0; i < mode.botCount; i++) {
    const persona = personaPool[i % personaPool.length];
    seats.push({
      seatIndex: i + 1,
      id: `bot_${persona.id}`,
      name: persona.name,
      title: persona.title,
      isHuman: false,
      personaId: persona.id,
      avatarColor: persona.avatarColor,
      chips: mode.startingChips,
      rebuysLeft: mode.maxRebuys,
      eliminated: false,
      holeCards: [],
      folded: false,
      allIn: false,
      streetBet: 0,
      totalCommitted: 0,
      hasActedOnStreet: false,
      canRaiseOnStreet: true,
    });
  }

  const initialState: GameState = {
    mode,
    handNumber: 0,
    blindLevel: 1,
    activeSmallBlind: mode.smallBlind,
    activeBigBlind: mode.bigBlind,
    handsUntilBlindUp: mode.blindDoubleEveryHands ?? null,
    matchStatus: 'playing',
    street: 'preflop',
    isHandComplete: true,
    isAllInRunout: false,
    revealAllActiveHands: false,
    seats,
    dealerSeat: seats.length - 1,
    smallBlindSeat: 0,
    bigBlindSeat: 1,
    actingSeat: null,
    deck: [],
    communityCards: [],
    pot: 0,
    currentBet: 0,
    lastRaiseSize: mode.bigBlind,
    awards: [],
    rebuyNotices: [],
  };

  return startNextHand(initialState, rng);
}

export function startNextHand(
  prevState: GameState,
  rng: () => number = Math.random
): GameState {
  const state = cloneState(prevState);
  const human = state.seats[0];

  if (human.eliminated || human.chips <= 0) {
    state.matchStatus = human.rebuysLeft > 0 ? 'awaiting_player_rebuy' : 'defeat';
    return state;
  }

  const activeSeats = state.seats.filter((s) => !s.eliminated && s.chips > 0);
  const aliveBots = activeSeats.filter((s) => !s.isHuman);
  if (aliveBots.length === 0) {
    state.matchStatus = 'victory';
    return state;
  }

  const nextHandNumber = state.handNumber + 1;
  const blindInfo = computeBlindsForHand(state.mode, nextHandNumber);

  const isEligible = (s: SeatPlayer) => !s.eliminated && s.chips > 0;
  const dealerSeat = findNextSeat(state.seats, state.dealerSeat, isEligible);

  const smallBlindSeat =
    activeSeats.length === 2
      ? dealerSeat
      : findNextSeat(state.seats, dealerSeat, isEligible);
  const bigBlindSeat = findNextSeat(state.seats, smallBlindSeat, isEligible);

  const deck = shuffleDeck(createDeck(), rng);

  for (const seat of state.seats) {
    if (!isEligible(seat)) {
      seat.eliminated = true;
      seat.holeCards = [];
      seat.folded = true;
      seat.allIn = false;
      seat.streetBet = 0;
      seat.totalCommitted = 0;
      seat.hasActedOnStreet = true;
      seat.canRaiseOnStreet = false;
      seat.lastAction = undefined;
    } else {
      seat.holeCards = [deck.pop()!, deck.pop()!];
      seat.folded = false;
      seat.allIn = false;
      seat.streetBet = 0;
      seat.totalCommitted = 0;
      seat.hasActedOnStreet = false;
      seat.canRaiseOnStreet = true;
      seat.lastAction = undefined;
    }
  }

  const sbPaid = postBlind(
    state.seats[smallBlindSeat],
    blindInfo.activeSmallBlind,
    'sb'
  );
  const bbPaid = postBlind(
    state.seats[bigBlindSeat],
    blindInfo.activeBigBlind,
    'bb'
  );

  state.handNumber = nextHandNumber;
  state.blindLevel = blindInfo.blindLevel;
  state.activeSmallBlind = blindInfo.activeSmallBlind;
  state.activeBigBlind = blindInfo.activeBigBlind;
  state.handsUntilBlindUp = blindInfo.handsUntilBlindUp;
  state.matchStatus = 'playing';
  state.street = 'preflop';
  state.isHandComplete = false;
  state.isAllInRunout = false;
  state.revealAllActiveHands = false;
  state.dealerSeat = dealerSeat;
  state.smallBlindSeat = smallBlindSeat;
  state.bigBlindSeat = bigBlindSeat;
  state.deck = deck;
  state.communityCards = [];
  state.pot = sbPaid + bbPaid;
  state.currentBet = Math.max(sbPaid, bbPaid);
  state.lastRaiseSize = blindInfo.activeBigBlind;
  state.awards = [];
  state.rebuyNotices = [];

  const nextActor = findNextActorOnStreet(state, bigBlindSeat);
  if (nextActor === -1) {
    state.actingSeat = null;
    advanceStreetOrShowdown(state);
  } else {
    state.actingSeat = nextActor;
  }

  return state;
}

function findNextActorOnStreet(state: GameState, fromSeat: number): number {
  const canBetSeats = state.seats.filter((s) => !s.folded && !s.allIn);
  if (canBetSeats.length === 0) {
    return -1;
  }
  if (
    canBetSeats.length === 1 &&
    canBetSeats[0].streetBet >= state.currentBet
  ) {
    return -1;
  }

  return findNextSeat(
    state.seats,
    fromSeat,
    (s) =>
      !s.folded &&
      !s.allIn &&
      (!s.hasActedOnStreet || s.streetBet < state.currentBet)
  );
}

export function getLegalActions(
  state: GameState,
  seatIndex: number
): LegalActions {
  const seat = state.seats[seatIndex];
  if (
    !seat ||
    state.isHandComplete ||
    state.actingSeat !== seatIndex ||
    seat.folded ||
    seat.allIn
  ) {
    return {
      canFold: false,
      canCheck: false,
      canCall: false,
      callAmount: 0,
      canRaise: false,
      minRaiseTo: 0,
      maxRaiseTo: 0,
    };
  }

  const rawToCall = Math.max(0, state.currentBet - seat.streetBet);
  const callAmount = Math.min(seat.chips, rawToCall);
  const canCheck = rawToCall === 0;
  const canCall = rawToCall > 0;

  const opponentsAbleToAct = state.seats.filter(
    (s) => s.seatIndex !== seatIndex && !s.folded && !s.allIn
  );

  const maxRaiseTo = seat.streetBet + seat.chips;
  const canRaise =
    seat.canRaiseOnStreet &&
    seat.chips > rawToCall &&
    opponentsAbleToAct.length > 0;

  const baseMinRaise =
    state.currentBet === 0
      ? state.activeBigBlind
      : state.currentBet + state.lastRaiseSize;
  const minRaiseTo = canRaise ? Math.min(maxRaiseTo, baseMinRaise) : 0;

  return {
    canFold: true,
    canCheck,
    canCall,
    callAmount,
    canRaise,
    minRaiseTo,
    maxRaiseTo,
  };
}

export function applyPlayerAction(
  prevState: GameState,
  seatIndex: number,
  action: PlayerAction
): GameState {
  if (prevState.isHandComplete || prevState.actingSeat !== seatIndex) {
    return prevState;
  }

  const state = cloneState(prevState);
  const seat = state.seats[seatIndex];
  const legal = getLegalActions(state, seatIndex);
  const rawToCall = Math.max(0, state.currentBet - seat.streetBet);

  if (action.type === 'fold') {
    seat.folded = true;
    seat.hasActedOnStreet = true;
    seat.canRaiseOnStreet = false;
    seat.lastAction = { type: 'fold' };
  } else if (action.type === 'check') {
    if (!legal.canCheck) {
      return prevState;
    }
    seat.hasActedOnStreet = true;
    seat.lastAction = { type: 'check' };
  } else if (action.type === 'call') {
    if (rawToCall === 0) {
      seat.hasActedOnStreet = true;
      seat.lastAction = { type: 'check' };
    } else {
      const paid = Math.min(seat.chips, rawToCall);
      seat.chips -= paid;
      seat.streetBet += paid;
      seat.totalCommitted += paid;
      state.pot += paid;
      seat.hasActedOnStreet = true;
      if (seat.chips === 0) {
        seat.allIn = true;
      }
      seat.lastAction = {
        type: seat.allIn ? 'allin' : 'call',
        amount: seat.streetBet,
      };
    }
  } else if (action.type === 'raise' || action.type === 'allin') {
    const maxTarget = seat.streetBet + seat.chips;
    let targetBet =
      action.type === 'allin'
        ? maxTarget
        : Math.max(
            legal.minRaiseTo,
            Math.min(maxTarget, action.amount ?? legal.minRaiseTo)
          );

    if (!legal.canRaise && action.type === 'raise') {
      targetBet = Math.min(maxTarget, state.currentBet);
    }

    const paid = Math.max(0, targetBet - seat.streetBet);
    seat.chips -= paid;
    seat.streetBet += paid;
    seat.totalCommitted += paid;
    state.pot += paid;
    if (seat.chips === 0) {
      seat.allIn = true;
    }

    if (seat.streetBet > state.currentBet) {
      const raiseDiff = seat.streetBet - state.currentBet;
      const isFullRaise = raiseDiff >= state.lastRaiseSize;

      if (isFullRaise) {
        state.lastRaiseSize = raiseDiff;
        for (const other of state.seats) {
          if (
            other.seatIndex !== seatIndex &&
            !other.folded &&
            !other.allIn
          ) {
            other.hasActedOnStreet = false;
            other.canRaiseOnStreet = true;
          }
        }
      } else {
        for (const other of state.seats) {
          if (
            other.seatIndex !== seatIndex &&
            !other.folded &&
            !other.allIn &&
            other.streetBet < seat.streetBet
          ) {
            if (other.hasActedOnStreet) {
              other.canRaiseOnStreet = false;
            }
            other.hasActedOnStreet = false;
          }
        }
      }

      state.currentBet = seat.streetBet;
    }

    seat.hasActedOnStreet = true;
    seat.canRaiseOnStreet = false;
    seat.lastAction = {
      type: seat.allIn ? 'allin' : 'raise',
      amount: seat.streetBet,
    };
  }

  const nonFolded = state.seats.filter((s) => !s.folded);
  if (nonFolded.length === 1) {
    finishHand(state, false);
    return state;
  }

  const nextActor = findNextActorOnStreet(state, seatIndex);
  if (nextActor !== -1) {
    state.actingSeat = nextActor;
    return state;
  }

  advanceStreetOrShowdown(state);
  return state;
}

function dealNextStreetCards(state: GameState): void {
  const nextStreetMap: Record<Exclude<Street, 'river' | 'showdown'>, Street> = {
    preflop: 'flop',
    flop: 'turn',
    turn: 'river',
  };

  if (state.street === 'preflop') {
    state.deck.pop();
    state.communityCards.push(
      state.deck.pop()!,
      state.deck.pop()!,
      state.deck.pop()!
    );
    state.street = nextStreetMap.preflop;
  } else if (state.street === 'flop') {
    state.deck.pop();
    state.communityCards.push(state.deck.pop()!);
    state.street = nextStreetMap.flop;
  } else if (state.street === 'turn') {
    state.deck.pop();
    state.communityCards.push(state.deck.pop()!);
    state.street = nextStreetMap.turn;
  }
}

function resetStreetBetting(state: GameState): void {
  state.currentBet = 0;
  state.lastRaiseSize = state.activeBigBlind;
  for (const seat of state.seats) {
    seat.streetBet = 0;
    if (!seat.folded && !seat.allIn) {
      seat.hasActedOnStreet = false;
      seat.canRaiseOnStreet = true;
      seat.lastAction = undefined;
    }
  }
}

function advanceStreetOrShowdown(state: GameState): void {
  if (state.street === 'river' || state.street === 'showdown') {
    finishHand(state, true);
    return;
  }

  const activeCanBet = state.seats.filter((s) => !s.folded && !s.allIn);
  resetStreetBetting(state);
  dealNextStreetCards(state);

  if (activeCanBet.length < 2) {
    state.revealAllActiveHands = true;
    state.isAllInRunout = true;
    state.actingSeat = null;
    return;
  }

  const firstPostflopActor = findNextSeat(
    state.seats,
    state.dealerSeat,
    (s) => !s.folded && !s.allIn
  );

  if (firstPostflopActor === -1) {
    state.revealAllActiveHands = true;
    state.isAllInRunout = true;
    state.actingSeat = null;
  } else {
    state.actingSeat = firstPostflopActor;
  }
}

export function stepAllInRunout(prevState: GameState): GameState {
  if (!prevState.isAllInRunout || prevState.isHandComplete) {
    return prevState;
  }

  const state = cloneState(prevState);
  if (state.street === 'river') {
    finishHand(state, true);
  } else {
    dealNextStreetCards(state);
  }
  return state;
}

function finishHand(state: GameState, revealHands: boolean): void {
  const resolution = resolveShowdownPots(
    state.seats,
    state.communityCards,
    state.dealerSeat
  );

  if (resolution.uncalledRefund) {
    const refundedSeat = state.seats[resolution.uncalledRefund.seatIndex];
    refundedSeat.chips += resolution.uncalledRefund.amount;
    state.pot = Math.max(0, state.pot - resolution.uncalledRefund.amount);
  }

  for (const award of resolution.awards) {
    state.seats[award.seatIndex].chips += award.amount;
  }

  state.awards = resolution.awards;
  state.isHandComplete = true;
  state.isAllInRunout = false;
  state.revealAllActiveHands = revealHands;
  state.actingSeat = null;
  state.street = 'showdown';

  for (const seat of state.seats) {
    seat.streetBet = 0;
  }

  for (const seat of state.seats) {
    if (!seat.isHuman && !seat.eliminated && seat.chips === 0) {
      if (seat.rebuysLeft > 0) {
        seat.chips = state.mode.startingChips;
        seat.rebuysLeft -= 1;
        seat.allIn = false;
        seat.lastAction = { type: 'rebuy', amount: state.mode.startingChips };
        state.rebuyNotices.push(
          `${seat.name} (${seat.title}) сделал докуп ${state.mode.startingChips} (осталось докупов: ${seat.rebuysLeft})`
        );
      } else {
        seat.eliminated = true;
        state.rebuyNotices.push(`${seat.name} (${seat.title}) выбыл из-за стола!`);
      }
    }
  }

  const human = state.seats[0];
  if (human.chips === 0) {
    if (human.rebuysLeft > 0) {
      state.matchStatus = 'awaiting_player_rebuy';
    } else {
      human.eliminated = true;
      state.matchStatus = 'defeat';
    }
    return;
  }

  const anyBotRemaining = state.seats.some((s) => !s.isHuman && !s.eliminated);
  state.matchStatus = anyBotRemaining ? 'playing' : 'victory';
}

export function confirmPlayerRebuy(prevState: GameState): GameState {
  const human = prevState.seats[0];
  if (
    prevState.matchStatus !== 'awaiting_player_rebuy' ||
    human.chips > 0 ||
    human.rebuysLeft <= 0
  ) {
    return prevState;
  }

  const state = cloneState(prevState);
  const player = state.seats[0];
  player.chips = state.mode.startingChips;
  player.rebuysLeft -= 1;
  player.allIn = false;
  player.lastAction = { type: 'rebuy', amount: state.mode.startingChips };
  state.matchStatus = 'playing';
  return state;
}

export function declinePlayerRebuy(prevState: GameState): GameState {
  if (prevState.matchStatus !== 'awaiting_player_rebuy') {
    return prevState;
  }
  const state = cloneState(prevState);
  state.seats[0].eliminated = true;
  state.matchStatus = 'defeat';
  return state;
}
