import { Card, CardPhase, EvaluatedHand, HandCategory, Rank } from './types';

export const HAND_CATEGORY_NAMES_RU: Record<HandCategory, string> = {
  0: 'Старшая карта',
  1: 'Пара',
  2: 'Две пары',
  3: 'Сет',
  4: 'Стрит',
  5: 'Флеш',
  6: 'Фулл-хаус',
  7: 'Каре',
  8: 'Стрит-флеш',
  9: 'Роял-флеш',
};

function packScore(category: HandCategory, tiebreakers: number[]): number {
  let score = category;
  for (let i = 0; i < 5; i++) {
    score = score * 16 + (tiebreakers[i] ?? 0);
  }
  return score;
}

export function evaluateFiveCards(five: Card[]): EvaluatedHand {
  const sorted = [...five].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);

  const uniqueRanks = new Set(ranks);
  let isStraight = false;
  let straightHigh = 0;

  if (uniqueRanks.size === 5) {
    if (ranks[0] - ranks[4] === 4) {
      isStraight = true;
      straightHigh = ranks[0];
    } else if (
      ranks[0] === 14 &&
      ranks[1] === 5 &&
      ranks[2] === 4 &&
      ranks[3] === 3 &&
      ranks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  const bestFiveIds = sorted.map((c) => c.id);

  if (isFlush && isStraight) {
    const category: HandCategory = straightHigh === 14 ? 9 : 8;
    return {
      category,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[category],
      score: packScore(category, [straightHigh]),
      bestFiveIds,
      coreCardIds: bestFiveIds,
    };
  }

  const byRank = new Map<Rank, Card[]>();
  for (const card of sorted) {
    const group = byRank.get(card.rank);
    if (group) {
      group.push(card);
    } else {
      byRank.set(card.rank, [card]);
    }
  }

  const groups = Array.from(byRank.entries())
    .map(([rank, groupCards]) => ({ rank, cards: groupCards }))
    .sort((a, b) => b.cards.length - a.cards.length || b.rank - a.rank);

  if (groups[0].cards.length === 4) {
    return {
      category: 7,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[7],
      score: packScore(7, [groups[0].rank, groups[1].rank]),
      bestFiveIds,
      coreCardIds: groups[0].cards.map((c) => c.id),
    };
  }

  if (groups[0].cards.length === 3 && groups[1].cards.length === 2) {
    return {
      category: 6,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[6],
      score: packScore(6, [groups[0].rank, groups[1].rank]),
      bestFiveIds,
      coreCardIds: bestFiveIds,
    };
  }

  if (isFlush) {
    return {
      category: 5,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[5],
      score: packScore(5, ranks),
      bestFiveIds,
      coreCardIds: bestFiveIds,
    };
  }

  if (isStraight) {
    return {
      category: 4,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[4],
      score: packScore(4, [straightHigh]),
      bestFiveIds,
      coreCardIds: bestFiveIds,
    };
  }

  if (groups[0].cards.length === 3) {
    return {
      category: 3,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[3],
      score: packScore(3, [groups[0].rank, groups[1].rank, groups[2].rank]),
      bestFiveIds,
      coreCardIds: groups[0].cards.map((c) => c.id),
    };
  }

  if (groups[0].cards.length === 2 && groups[1].cards.length === 2) {
    return {
      category: 2,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[2],
      score: packScore(2, [groups[0].rank, groups[1].rank, groups[2].rank]),
      bestFiveIds,
      coreCardIds: [...groups[0].cards, ...groups[1].cards].map((c) => c.id),
    };
  }

  if (groups[0].cards.length === 2) {
    return {
      category: 1,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[1],
      score: packScore(1, [
        groups[0].rank,
        groups[1].rank,
        groups[2].rank,
        groups[3].rank,
      ]),
      bestFiveIds,
      coreCardIds: groups[0].cards.map((c) => c.id),
    };
  }

  return {
    category: 0,
    categoryNameRu: HAND_CATEGORY_NAMES_RU[0],
    score: packScore(0, ranks),
    bestFiveIds,
    coreCardIds: [],
  };
}

/**
 * Evaluates the best 5-card Hold'em hand from 5..7 cards.
 * If preferredCardIds (e.g. player's hole cards) are supplied, ties between
 * identical-score 5-card subsets are broken in favor of including more preferred cards.
 */
export function evaluateBestHand(
  cards: Card[],
  preferredCardIds?: Set<string>
): EvaluatedHand {
  if (cards.length < 5) {
    // Pre-flop / partial helper (e.g. 2 hole cards)
    const sorted = [...cards].sort((a, b) => b.rank - a.rank);
    if (sorted.length >= 2 && sorted[0].rank === sorted[1].rank) {
      return {
        category: 1,
        categoryNameRu: HAND_CATEGORY_NAMES_RU[1],
        score: packScore(1, [sorted[0].rank]),
        bestFiveIds: sorted.map((c) => c.id),
        coreCardIds: [sorted[0].id, sorted[1].id],
      };
    }
    return {
      category: 0,
      categoryNameRu: HAND_CATEGORY_NAMES_RU[0],
      score: packScore(0, sorted.map((c) => c.rank)),
      bestFiveIds: sorted.map((c) => c.id),
      coreCardIds: [],
    };
  }

  let best: EvaluatedHand | null = null;
  let bestPreferredHits = -1;
  const n = cards.length;

  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCards([
              cards[a],
              cards[b],
              cards[c],
              cards[d],
              cards[e],
            ]);
            const prefHits = preferredCardIds
              ? candidate.coreCardIds.filter((id) => preferredCardIds.has(id)).length
              : 0;

            if (
              best === null ||
              candidate.score > best.score ||
              (candidate.score === best.score && prefHits > bestPreferredHits)
            ) {
              best = candidate;
              bestPreferredHits = prefHits;
            }
          }
        }
      }
    }
  }

  return best!;
}

/**
 * Computes visual card combat phases (1, 2, or 3) ONLY for the human player's UI.
 * Bots never receive or read this map.
 * - Phase 1: Base calm encounter (High card / non-participating kicker)
 * - Phase 2: Intensified Phase-2 boss form (Card directly forms One Pair or Two Pair)
 * - Phase 3: Enraged Boss Berserk form (Card directly forms Trips, Straight, Flush, Full House, Quads, Straight/Royal Flush)
 */
export function computePlayerCardPhases(
  playerHoleCards: Card[],
  communityCards: Card[]
): Record<string, CardPhase> {
  const phaseMap: Record<string, CardPhase> = {};
  const allVisible = [...playerHoleCards, ...communityCards];

  for (const card of allVisible) {
    phaseMap[card.id] = 1;
  }

  if (playerHoleCards.length === 0) {
    return phaseMap;
  }

  const holeIds = new Set(playerHoleCards.map((c) => c.id));
  const evaluated = evaluateBestHand(allVisible, holeIds);

  if (evaluated.category === 0 || evaluated.coreCardIds.length === 0) {
    return phaseMap;
  }

  const targetPhase: CardPhase = evaluated.category <= 2 ? 2 : 3;
  for (const coreId of evaluated.coreCardIds) {
    phaseMap[coreId] = targetPhase;
  }

  return phaseMap;
}
