import { describe, expect, it } from 'vitest';
import { decideBotAction } from '../src/ai/botBrain';
import { buildBotObservation } from '../src/ai/botTypes';
import { DECK_THEMES, SUIT_VISUALS } from '../src/art/deckThemes';
import { RANKS, SUITS } from '../src/engine/cards';
import {
  computePlayerCardPhases,
  evaluateBestHand,
} from '../src/engine/evaluator';
import {
  applyPlayerAction,
  computeBlindsForHand,
  confirmPlayerRebuy,
  createNewMatch,
  getLegalActions,
  startNextHand,
  stepAllInRunout,
} from '../src/engine/gameEngine';
import { GAME_MODES, getGameModeById } from '../src/engine/modes';
import { resolveShowdownPots } from '../src/engine/pots';
import { Card, Rank, Suit } from '../src/engine/types';

function c(rank: Rank, suit: Suit): Card {
  return { id: `${rank}_${suit}`, rank, suit };
}

describe('Reactive Card Phases, 4-Color Suits & Multi-Universe Decks', () => {
  it('assigns 4 completely distinct high-contrast colors to the 4 suits', () => {
    const stripeColors = new Set(SUITS.map((s) => SUIT_VISUALS[s].stripeColor));
    const borderColors = new Set(SUITS.map((s) => SUIT_VISUALS[s].badgeBorder));
    expect(stripeColors.size).toBe(4);
    expect(borderColors.size).toBe(4);
  });

  it('provides complete 13-rank boss rosters for all 4 original pixel decks', () => {
    expect(DECK_THEMES.map((d) => d.id)).toEqual([
      'crimson_biome',
      'hellbreach',
      'blight_citadel',
      'void_nest',
    ]);
    for (const deck of DECK_THEMES) {
      for (const r of RANKS) {
        expect(deck.rankTitles[r]?.length).toBeGreaterThan(1);
      }
    }
  });

  it('transitions Jack from Phase 1 -> Phase 2 on pair -> Phase 3 on trips', () => {
    const hole = [c(11, 'spades'), c(8, 'diamonds')];

    const preflopPhases = computePlayerCardPhases(hole, []);
    expect(preflopPhases['11_spades']).toBe(1);
    expect(preflopPhases['8_diamonds']).toBe(1);

    const flop = [c(11, 'clubs'), c(4, 'hearts'), c(9, 'spades')];
    const flopPhases = computePlayerCardPhases(hole, flop);
    expect(flopPhases['11_spades']).toBe(2);
    expect(flopPhases['11_clubs']).toBe(2);
    expect(flopPhases['8_diamonds']).toBe(1);
    expect(flopPhases['4_hearts']).toBe(1);
    expect(flopPhases['9_spades']).toBe(1);

    const turn = [...flop, c(11, 'diamonds')];
    const turnPhases = computePlayerCardPhases(hole, turn);
    expect(turnPhases['11_spades']).toBe(3);
    expect(turnPhases['11_clubs']).toBe(3);
    expect(turnPhases['11_diamonds']).toBe(3);
    expect(turnPhases['8_diamonds']).toBe(1);
  });

  it('evaluates Wheel Straight (A-2-3-4-5) and sets Phase 3 on all 5 straight cards', () => {
    const hole = [c(14, 'spades'), c(2, 'hearts')];
    const board = [
      c(3, 'clubs'),
      c(4, 'diamonds'),
      c(5, 'spades'),
      c(13, 'hearts'),
    ];
    const ev = evaluateBestHand([...hole, ...board]);
    expect(ev.category).toBe(4);

    const phases = computePlayerCardPhases(hole, board);
    expect(phases['14_spades']).toBe(3);
    expect(phases['2_hearts']).toBe(3);
    expect(phases['3_clubs']).toBe(3);
    expect(phases['4_diamonds']).toBe(3);
    expect(phases['5_spades']).toBe(3);
    expect(phases['13_hearts']).toBe(1);
  });
});

describe('Blood Moon Tournament Mode (Escalating Blinds & Zero Rebuys)', () => {
  it('doubles blinds every 6 hands and disables rebuys', () => {
    const bloodMoon = getGameModeById('blood_moon_turbo');
    expect(bloodMoon.available).toBe(true);
    expect(bloodMoon.maxRebuys).toBe(0);

    expect(computeBlindsForHand(bloodMoon, 1)).toMatchObject({
      blindLevel: 1,
      activeSmallBlind: 10,
      activeBigBlind: 20,
      handsUntilBlindUp: 6,
    });
    expect(computeBlindsForHand(bloodMoon, 6)).toMatchObject({
      blindLevel: 1,
      activeSmallBlind: 10,
      activeBigBlind: 20,
      handsUntilBlindUp: 1,
    });
    expect(computeBlindsForHand(bloodMoon, 7)).toMatchObject({
      blindLevel: 2,
      activeSmallBlind: 20,
      activeBigBlind: 40,
      handsUntilBlindUp: 6,
    });
    expect(computeBlindsForHand(bloodMoon, 13)).toMatchObject({
      blindLevel: 3,
      activeSmallBlind: 40,
      activeBigBlind: 80,
    });
  });
});

describe('Bot Isolation, Side Pots & Rebuy Conservation', () => {
  it('exposes zero opponent hole cards, zero deck cards, and zero UI phases to bots', () => {
    const state = createNewMatch(GAME_MODES[0]);
    const acting = state.actingSeat!;
    const legal = getLegalActions(state, acting);
    const obs = buildBotObservation(state, acting, legal);

    expect('deck' in (obs as unknown as Record<string, unknown>)).toBe(false);
    expect(
      'playerCardPhases' in (obs as unknown as Record<string, unknown>)
    ).toBe(false);
    for (const pubSeat of obs.publicSeats) {
      expect(
        'holeCards' in (pubSeat as unknown as Record<string, unknown>)
      ).toBe(false);
    }

    const decision = decideBotAction(obs);
    expect(['fold', 'check', 'call', 'raise', 'allin']).toContain(
      decision.action.type
    );
  });

  it('splits main and side pots accurately and refunds uncalled overbets', () => {
    const state = createNewMatch(GAME_MODES[0]);
    const seats = state.seats.slice(0, 3).map((s, idx) => ({
      ...s,
      seatIndex: idx,
      folded: false,
    }));

    seats[0].totalCommitted = 200;
    seats[0].holeCards = [c(14, 'spades'), c(13, 'spades')];

    seats[1].totalCommitted = 600;
    seats[1].holeCards = [c(13, 'hearts'), c(13, 'diamonds')];

    seats[2].totalCommitted = 1000;
    seats[2].holeCards = [c(7, 'clubs'), c(2, 'diamonds')];

    const board = [
      c(12, 'spades'),
      c(11, 'spades'),
      c(10, 'spades'),
      c(4, 'clubs'),
      c(8, 'hearts'),
    ];

    const result = resolveShowdownPots(seats, board, 0);
    expect(result.uncalledRefund).toEqual({ seatIndex: 2, amount: 400 });
    expect(result.awards.find((a) => a.seatIndex === 0)?.amount).toBe(600);
    expect(result.awards.find((a) => a.seatIndex === 1)?.amount).toBe(800);
  });

  it('conserves total chips across 15 simulated hands with rebuys', () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let state = createNewMatch(GAME_MODES[0], rng);

    for (let h = 0; h < 15; h++) {
      let guard = 0;
      while (!state.isHandComplete && guard < 200) {
        guard++;
        if (state.isAllInRunout) {
          state = stepAllInRunout(state);
          continue;
        }
        const actor = state.actingSeat!;
        const legal = getLegalActions(state, actor);
        const obs = buildBotObservation(state, actor, legal);
        const decision = decideBotAction(obs, rng);
        state = applyPlayerAction(state, actor, decision.action);
      }

      if (state.matchStatus === 'awaiting_player_rebuy') {
        state = confirmPlayerRebuy(state);
      }

      const usedRebuys = state.seats.reduce(
        (acc, s) => acc + (state.mode.maxRebuys - s.rebuysLeft),
        0
      );
      const totalChips = state.seats.reduce((acc, s) => acc + s.chips, 0);
      expect(totalChips).toBe(6000 + usedRebuys * 1000);

      if (state.matchStatus === 'victory' || state.matchStatus === 'defeat') {
        break;
      }
      state = startNextHand(state, rng);
    }
  });
});
