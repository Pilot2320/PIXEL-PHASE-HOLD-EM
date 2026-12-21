import { createDeck } from '../engine/cards';
import { evaluateBestHand } from '../engine/evaluator';
import { Card, PlayerAction } from '../engine/types';
import { BotObservation } from './botTypes';
import { getBotPersona } from './personas';

export interface BotDecision {
  action: PlayerAction;
  thinkMs: number;
}

/**
 * Estimates win+tie equity by running fast Monte Carlo rollouts using ONLY
 * cards unknown to this bot (never peeks at real deck or opponents' cards).
 */
export function estimateHandEquity(
  myHoleCards: Card[],
  communityCards: Card[],
  activeOpponents: number,
  iterations = 140,
  rng: () => number = Math.random
): number {
  if (myHoleCards.length < 2) return 0.5;
  if (activeOpponents <= 0) return 1;

  const knownIds = new Set<string>([
    ...myHoleCards.map((c) => c.id),
    ...communityCards.map((c) => c.id),
  ]);
  const unseenPool = createDeck().filter((c) => !knownIds.has(c.id));
  const boardNeeded = Math.max(0, 5 - communityCards.length);
  const cardsNeededPerRollout = boardNeeded + activeOpponents * 2;

  if (unseenPool.length < cardsNeededPerRollout) {
    return 0.5;
  }

  let totalPoints = 0;

  for (let sim = 0; sim < iterations; sim++) {
    // Partial Fisher-Yates draw of only cardsNeededPerRollout cards
    for (let i = 0; i < cardsNeededPerRollout; i++) {
      const j = i + Math.floor(rng() * (unseenPool.length - i));
      const tmp = unseenPool[i];
      unseenPool[i] = unseenPool[j];
      unseenPool[j] = tmp;
    }

    let cursor = 0;
    const simBoard = [...communityCards];
    for (let b = 0; b < boardNeeded; b++) {
      simBoard.push(unseenPool[cursor++]);
    }

    const myScore = evaluateBestHand([...myHoleCards, ...simBoard]).score;
    let beaten = false;
    let tiedCount = 1;

    for (let opp = 0; opp < activeOpponents; opp++) {
      const oppCard1 = unseenPool[cursor++];
      const oppCard2 = unseenPool[cursor++];
      const oppScore = evaluateBestHand([oppCard1, oppCard2, ...simBoard]).score;
      if (oppScore > myScore) {
        beaten = true;
        break;
      } else if (oppScore === myScore) {
        tiedCount += 1;
      }
    }

    if (!beaten) {
      totalPoints += 1 / tiedCount;
    }
  }

  return totalPoints / iterations;
}

function computePositionBonus(obs: BotObservation): number {
  const alive = obs.publicSeats.filter((s) => !s.eliminated && !s.folded);
  if (alive.length <= 1) return 0;
  const n = obs.publicSeats.length;
  const distFromDealer = (obs.seatIndex - obs.dealerSeat + n) % n;
  // Closer to button (dist 0 or high relative seat) gets a slight positional looseness bonus
  if (distFromDealer === 0) return 0.06;
  if (distFromDealer >= n - 2) return 0.04;
  return 0;
}

function roundToBlindStep(amount: number, step = 5): number {
  return Math.max(step, Math.round(amount / step) * step);
}

export function decideBotAction(
  obs: BotObservation,
  rng: () => number = Math.random
): BotDecision {
  const persona = getBotPersona(obs.personaId);
  const { legal } = obs;

  const opponentsInHand = obs.publicSeats.filter(
    (s) => s.seatIndex !== obs.seatIndex && !s.eliminated && !s.folded
  ).length;

  const rawEquity = estimateHandEquity(
    obs.myHoleCards,
    obs.communityCards,
    Math.max(1, opponentsInHand),
    130,
    rng
  );

  // Human-like imperfect perception: slight random misread (+/- 6%) + positional confidence
  const humanNoise = (rng() - 0.5) * 0.12;
  const posBonus = computePositionBonus(obs);
  const perceivedEquity = Math.max(
    0.02,
    Math.min(0.99, rawEquity + humanNoise + posBonus)
  );

  const toCall = legal.callAmount;
  const effectivePot = obs.pot + toCall;
  const potOdds = effectivePot > 0 ? toCall / effectivePot : 0;

  // Fair share baseline equity against N opponents (e.g. ~0.50 heads-up, ~0.25 4-way)
  const fairShare = 1 / (Math.max(1, opponentsInHand) + 1);
  const strengthRatio = perceivedEquity / fairShare;

  //Scary board texture (Ace/King or paired/flushy board makes bluffs more believable)
  const hasHighScareCard = obs.communityCards.some((c) => c.rank >= 13);
  const boardBluffBoost = hasHighScareCard && obs.street !== 'preflop' ? 0.06 : 0;

  // Human-like "goofing around" impulse (rare unorthodox hero-call or cheeky bluff)
  const isGoofing = rng() < persona.wildFactor * 0.42;

  const baseThink = 650 + Math.floor(rng() * 750);
  const pressureThink = toCall > obs.bigBlind * 6 ? 450 : 0;
  const thinkMs = baseThink + pressureThink;

  const chipStep = Math.max(5, Math.floor(obs.bigBlind / 2));

  const pickRaiseAmount = (sizingPotMultiplier: number): PlayerAction => {
    if (!legal.canRaise) {
      return legal.canCall ? { type: 'call' } : { type: 'check' };
    }
    const desired =
      obs.currentBet +
      roundToBlindStep(
        Math.max(obs.bigBlind * 2, obs.pot * sizingPotMultiplier),
        chipStep
      );
    const clamped = Math.max(
      legal.minRaiseTo,
      Math.min(legal.maxRaiseTo, desired)
    );
    // If raise commits > 82% of stack, human players normally just shove all-in
    if (clamped - obs.myStreetBet >= obs.myChips * 0.82) {
      return { type: 'allin' };
    }
    return { type: 'raise', amount: clamped };
  };

  // CASE 1: Free to check (no bet facing us)
  if (legal.canCheck) {
    // Strong hand: value bet or slowplay trap
    if (strengthRatio >= 1.55 || perceivedEquity >= 0.68) {
      const slowplayChance = (1 - persona.aggression) * 0.35;
      if (legal.canRaise && rng() > slowplayChance) {
        const mult = 0.5 + rng() * 0.45;
        return { action: pickRaiseAmount(mult), thinkMs: thinkMs + 180 };
      }
      return { action: { type: 'check' }, thinkMs };
    }

    // Medium hand: occasional probe bet from aggressive personas
    if (strengthRatio >= 1.12 && legal.canRaise && rng() < persona.aggression * 0.48) {
      return { action: pickRaiseAmount(0.45 + rng() * 0.25), thinkMs };
    }

    // Weak/air hand: bluff stab or goofy overbet!
    const bluffRoll = rng();
    if (
      legal.canRaise &&
      (bluffRoll < persona.bluffFrequency * 0.65 + boardBluffBoost || isGoofing)
    ) {
      const bluffMult = isGoofing ? 0.85 + rng() * 0.5 : 0.5 + rng() * 0.3;
      return {
        action: pickRaiseAmount(bluffMult),
        thinkMs: thinkMs + 250,
      };
    }

    return { action: { type: 'check' }, thinkMs };
  }

  // CASE 2: Facing a bet / raise (toCall > 0)
  const stackCommitFraction = obs.myChips > 0 ? toCall / obs.myChips : 1;

  // Monster hand: raise for value or jam
  if (perceivedEquity >= 0.74 || strengthRatio >= 1.85) {
    if (legal.canRaise && rng() < 0.35 + persona.aggression * 0.55) {
      if (stackCommitFraction > 0.35 && rng() < 0.45) {
        return { action: { type: 'allin' }, thinkMs: thinkMs + 320 };
      }
      return {
        action: pickRaiseAmount(0.65 + rng() * 0.45),
        thinkMs: thinkMs + 220,
      };
    }
    return { action: { type: 'call' }, thinkMs };
  }

  // Bluff-raise / goofy re-raise when bet is small-to-medium
  if (
    legal.canRaise &&
    stackCommitFraction < 0.28 &&
    (isGoofing || rng() < persona.bluffFrequency * 0.28 + boardBluffBoost * 0.5)
  ) {
    return {
      action: pickRaiseAmount(0.6 + rng() * 0.4),
      thinkMs: thinkMs + 300,
    };
  }

  // Standard pot-odds + tightness + curiosity evaluation for calling
  const requiredEquity =
    potOdds +
    (persona.tightness - 0.5) * 0.16 -
    persona.curiosityCall * 0.08 +
    (stackCommitFraction > 0.45 ? 0.07 : 0);

  // Cheap preflop limp/blind defense with playable speculative hands
  const isCheapBlindCall =
    obs.street === 'preflop' &&
    toCall <= obs.bigBlind * 2 &&
    perceivedEquity >= fairShare * (0.72 + persona.tightness * 0.25);

  if (
    perceivedEquity >= requiredEquity ||
    isCheapBlindCall ||
    (isGoofing && stackCommitFraction < 0.35)
  ) {
    // Aggressive bot might occasionally turn a good hand into a semi-bluff raise
    if (
      legal.canRaise &&
      strengthRatio >= 1.3 &&
      rng() < persona.aggression * 0.32
    ) {
      return { action: pickRaiseAmount(0.55), thinkMs: thinkMs + 150 };
    }
    return { action: { type: 'call' }, thinkMs };
  }

  return { action: { type: 'fold' }, thinkMs: Math.max(500, thinkMs - 150) };
}
