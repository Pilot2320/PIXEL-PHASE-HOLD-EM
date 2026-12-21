import { evaluateBestHand } from './evaluator';
import { PotAward, SeatPlayer, SidePot, Card } from './types';

export interface PotResolutionResult {
  sidePots: SidePot[];
  uncalledRefund?: { seatIndex: number; amount: number };
  awards: PotAward[];
}

export function buildSidePots(
  seats: SeatPlayer[]
): { sidePots: SidePot[]; uncalledRefund?: { seatIndex: number; amount: number } } {
  const contributions = seats.map((s) => s.totalCommitted);
  const sortedDesc = [...seats].sort((a, b) => b.totalCommitted - a.totalCommitted);

  let uncalledRefund: { seatIndex: number; amount: number } | undefined;

  if (sortedDesc.length >= 2) {
    const top = sortedDesc[0];
    const second = sortedDesc[1];
    if (!top.folded && top.totalCommitted > second.totalCommitted) {
      const diff = top.totalCommitted - second.totalCommitted;
      contributions[top.seatIndex] -= diff;
      uncalledRefund = { seatIndex: top.seatIndex, amount: diff };
    }
  }

  const uniqueLevels = Array.from(
    new Set(contributions.filter((amount) => amount > 0))
  ).sort((a, b) => a - b);

  const rawPots: SidePot[] = [];
  let prevLevel = 0;

  for (const level of uniqueLevels) {
    let sliceAmount = 0;
    const eligible: number[] = [];

    for (const seat of seats) {
      const committed = contributions[seat.seatIndex];
      if (committed > prevLevel) {
        sliceAmount += Math.min(committed, level) - prevLevel;
      }
      if (!seat.folded && committed >= level) {
        eligible.push(seat.seatIndex);
      }
    }

    if (sliceAmount > 0) {
      // Fallback if everyone at this high level somehow folded: award to remaining non-folded players
      if (eligible.length === 0) {
        for (const seat of seats) {
          if (!seat.folded) {
            eligible.push(seat.seatIndex);
          }
        }
      }

      const prevPot = rawPots[rawPots.length - 1];
      const sameEligible =
        prevPot &&
        prevPot.eligibleSeatIndices.length === eligible.length &&
        prevPot.eligibleSeatIndices.every((idx, i) => idx === eligible[i]);

      if (sameEligible) {
        prevPot.amount += sliceAmount;
      } else {
        rawPots.push({
          amount: sliceAmount,
          eligibleSeatIndices: eligible,
        });
      }
    }

    prevLevel = level;
  }

  return { sidePots: rawPots, uncalledRefund };
}

export function resolveShowdownPots(
  seats: SeatPlayer[],
  communityCards: Card[],
  dealerSeat: number
): PotResolutionResult {
  const { sidePots, uncalledRefund } = buildSidePots(seats);
  const nonFolded = seats.filter((s) => !s.folded);

  // Single survivor (everyone else folded): no hand reveal required
  if (nonFolded.length === 1) {
    const winner = nonFolded[0];
    const totalWon = sidePots.reduce((acc, p) => acc + p.amount, 0);
    return {
      sidePots,
      uncalledRefund,
      awards:
        totalWon > 0
          ? [
              {
                seatIndex: winner.seatIndex,
                playerName: winner.name,
                amount: totalWon,
              },
            ]
          : [],
    };
  }

  const evaluations = new Map<
    number,
    ReturnType<typeof evaluateBestHand>
  >();
  for (const seat of nonFolded) {
    const holeSet = new Set(seat.holeCards.map((c) => c.id));
    evaluations.set(
      seat.seatIndex,
      evaluateBestHand([...seat.holeCards, ...communityCards], holeSet)
    );
  }

  const awardBySeat = new Map<number, PotAward>();
  const seatCount = seats.length;

  for (const pot of sidePots) {
    let bestScore = -1;
    let winners: number[] = [];

    for (const seatIdx of pot.eligibleSeatIndices) {
      const ev = evaluations.get(seatIdx);
      if (!ev) continue;
      if (ev.score > bestScore) {
        bestScore = ev.score;
        winners = [seatIdx];
      } else if (ev.score === bestScore) {
        winners.push(seatIdx);
      }
    }

    if (winners.length === 0) continue;

    // Order winners clockwise starting left of the dealer button for odd-chip distribution
    winners.sort((a, b) => {
      const distA = (a - dealerSeat - 1 + seatCount) % seatCount;
      const distB = (b - dealerSeat - 1 + seatCount) % seatCount;
      return distA - distB;
    });

    const baseShare = Math.floor(pot.amount / winners.length);
    let remainder = pot.amount % winners.length;

    for (const winnerIdx of winners) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder--;
      const share = baseShare + extra;
      if (share <= 0) continue;

      const seat = seats[winnerIdx];
      const ev = evaluations.get(winnerIdx)!;
      const existing = awardBySeat.get(winnerIdx);

      if (existing) {
        existing.amount += share;
      } else {
        awardBySeat.set(winnerIdx, {
          seatIndex: winnerIdx,
          playerName: seat.name,
          amount: share,
          handNameRu: ev.categoryNameRu,
          winningCardIds: ev.coreCardIds.length > 0 ? ev.coreCardIds : ev.bestFiveIds.slice(0, 1),
        });
      }
    }
  }

  return {
    sidePots,
    uncalledRefund,
    awards: Array.from(awardBySeat.values()),
  };
}
