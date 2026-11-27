import { Card, CardCombo, Rank, Suit } from '../../../shared/types';
import { cardsEqual, cardValue, sortCards } from './Card';

export function identifyCombo(cards: Card[]): CardCombo | null {
  if (!cards || cards.length === 0) return null;

  const sorted = sortCards(cards);
  const len = sorted.length;

  // Reject duplicate cards
  for (let i = 1; i < len; i++) {
    if (cardsEqual(sorted[i - 1], sorted[i])) return null;
  }

  const highCard = sorted[len - 1];

  if (len === 1) {
    return { type: 'single', cards: sorted, highCard };
  }

  if (len === 2) {
    if (sorted[0].rank === sorted[1].rank) {
      return { type: 'pair', cards: sorted, highCard };
    }
    return null;
  }

  if (len === 3) {
    if (sorted[0].rank === sorted[1].rank && sorted[1].rank === sorted[2].rank) {
      return { type: 'triple', cards: sorted, highCard };
    }
  }

  if (len === 4) {
    if (sorted.every((c) => c.rank === sorted[0].rank)) {
      return { type: 'four_of_a_kind', cards: sorted, highCard };
    }
  }

  // Straight (Sảnh): 3+ consecutive ranks, cannot contain 2 (Rank.Two)
  if (len >= 3) {
    const hasTwo = sorted.some((c) => c.rank === Rank.Two);
    if (!hasTwo) {
      let isStraight = true;
      for (let i = 1; i < len; i++) {
        if (sorted[i].rank !== sorted[i - 1].rank + 1) {
          isStraight = false;
          break;
        }
      }
      if (isStraight) {
        return { type: 'straight', cards: sorted, highCard };
      }
    }
  }

  // 3 đôi thông (6 cards) or 4 đôi thông (8 cards): consecutive pairs, no 2s
  if (len === 6 || len === 8) {
    const hasTwo = sorted.some((c) => c.rank === Rank.Two);
    if (!hasTwo) {
      let isPairStraight = true;
      for (let i = 0; i < len; i += 2) {
        if (sorted[i].rank !== sorted[i + 1].rank) {
          isPairStraight = false;
          break;
        }
        if (i >= 2 && sorted[i].rank !== sorted[i - 2].rank + 1) {
          isPairStraight = false;
          break;
        }
      }
      if (isPairStraight) {
        return {
          type: len === 6 ? 'three_pair_straight' : 'four_pair_straight',
          cards: sorted,
          highCard,
        };
      }
    }
  }

  return null;
}

export function canBeat(newCombo: CardCombo, lastCombo: CardCombo): boolean {
  // Same combo type and same length -> higher highCard wins
  if (newCombo.type === lastCombo.type && newCombo.cards.length === lastCombo.cards.length) {
    return cardValue(newCombo.highCard) > cardValue(lastCombo.highCard);
  }

  const isLastSingleTwo = lastCombo.type === 'single' && lastCombo.cards[0].rank === Rank.Two;
  const isLastPairTwo = lastCombo.type === 'pair' && lastCombo.cards[0].rank === Rank.Two;

  // 3 đôi thông: chỉ chặt được 2 lẻ (cướp cái)
  if (newCombo.type === 'three_pair_straight') {
    return isLastSingleTwo;
  }

  // Tứ quý: chặt được 2 lẻ, đôi 2, hoặc 3 đôi thông
  if (newCombo.type === 'four_of_a_kind') {
    return isLastSingleTwo || isLastPairTwo || lastCombo.type === 'three_pair_straight';
  }

  // 4 đôi thông: chặt được 2 lẻ, đôi 2, 3 đôi thông, tứ quý (và 4 đôi thông nhỏ hơn ở trên)
  if (newCombo.type === 'four_pair_straight') {
    return (
      isLastSingleTwo ||
      isLastPairTwo ||
      lastCombo.type === 'three_pair_straight' ||
      lastCombo.type === 'four_of_a_kind'
    );
  }

  return false;
}

/**
 * Checks instant-win conditions ("Tới trắng") on a 13-card hand.
 * Returns a Vietnamese description of the winning pattern, or null.
 */
export function checkInstantWin(hand: Card[], isFirstGameOfRoom: boolean): string | null {
  if (hand.length !== 13) return null;

  const rankCounts = new Map<Rank, number>();
  for (const c of hand) {
    rankCounts.set(c.rank, (rankCounts.get(c.rank) || 0) + 1);
  }

  // 1. Tứ quý 2
  if (rankCounts.get(Rank.Two) === 4) {
    return 'Tới trắng: Tứ quý 2';
  }

  // 2. Sảnh rồng (3 -> A, 12 lá liên tiếp)
  let hasDragon = true;
  for (let r = Rank.Three; r <= Rank.Ace; r++) {
    if (!rankCounts.has(r as Rank)) {
      hasDragon = false;
      break;
    }
  }
  if (hasDragon) {
    return 'Tới trắng: Sảnh rồng';
  }

  // 3. 5 đôi thông
  let consecPairs = 0;
  let maxConsecPairs = 0;
  for (let r = Rank.Three; r <= Rank.Ace; r++) {
    if ((rankCounts.get(r as Rank) || 0) >= 2) {
      consecPairs += 1;
      maxConsecPairs = Math.max(maxConsecPairs, consecPairs);
    } else {
      consecPairs = 0;
    }
  }
  if (maxConsecPairs >= 5) {
    return 'Tới trắng: 5 đôi thông';
  }

  // 4. 6 đôi bất kỳ (tính 4 lá cùng rank là 2 đôi)
  let pairCount = 0;
  let tripleCount = 0;
  for (const count of rankCounts.values()) {
    pairCount += Math.floor(count / 2);
    if (count >= 3) tripleCount += 1;
  }
  if (pairCount >= 6) {
    return 'Tới trắng: 6 đôi';
  }

  // 5. 4 bộ ba
  if (tripleCount >= 4) {
    return 'Tới trắng: 4 sám cô';
  }

  // 6. Ván đầu: Tứ quý 3 hoặc 3 đôi thông có 3♠
  if (isFirstGameOfRoom) {
    const has3Spades = hand.some((c) => c.rank === Rank.Three && c.suit === Suit.Spades);
    if (rankCounts.get(Rank.Three) === 4) {
      return 'Tới trắng: Tứ quý 3';
    }
    if (
      has3Spades &&
      (rankCounts.get(Rank.Three) || 0) >= 2 &&
      (rankCounts.get(Rank.Four) || 0) >= 2 &&
      (rankCounts.get(Rank.Five) || 0) >= 2
    ) {
      return 'Tới trắng: 3 đôi thông có 3♠';
    }
  }

  return null;
}

export function findThreeOfSpades(hands: Card[][]): number {
  for (let i = 0; i < hands.length; i++) {
    if (hands[i].some((c) => c.rank === Rank.Three && c.suit === Suit.Spades)) {
      return i;
    }
  }
  return 0;
}

export function hasThreeOfSpades(combo: CardCombo): boolean {
  return combo.cards.some((c) => c.rank === Rank.Three && c.suit === Suit.Spades);
}

/**
 * Returns the base penalty (in number of cards) for cutting a 2 or combo:
 * - Heo đen (2♠, 2♣): 2 lá
 * - Heo đỏ (2♦, 2♥): 4 lá
 * - Đôi heo đen: 6 lá
 * - Đôi heo có 1 lá đỏ: 8 lá
 * - Đôi heo đỏ (2 lá đỏ): 10 lá
 * - Hàng standalone (3 đôi thông / Tứ quý / 4 đôi thông): 4 / 6 / 8 lá
 */
export function getCutPenaltyCards(combo: CardCombo): number {
  if (combo.type === 'single' && combo.cards[0].rank === Rank.Two) {
    const suit = combo.cards[0].suit;
    return suit === Suit.Diamonds || suit === Suit.Hearts ? 4 : 2;
  }
  if (combo.type === 'pair' && combo.cards[0].rank === Rank.Two) {
    const redCount = combo.cards.filter(
      (c) => c.suit === Suit.Diamonds || c.suit === Suit.Hearts
    ).length;
    if (redCount === 0) return 6;
    if (redCount === 1) return 8;
    return 10;
  }
  if (combo.type === 'three_pair_straight') return 4;
  if (combo.type === 'four_of_a_kind') return 6;
  if (combo.type === 'four_pair_straight') return 8;
  return 0;
}

export function isCuttingCombo(newCombo: CardCombo, lastCombo: CardCombo | null): boolean {
  if (!lastCombo) return false;
  if (
    newCombo.type === 'three_pair_straight' ||
    newCombo.type === 'four_of_a_kind' ||
    newCombo.type === 'four_pair_straight'
  ) {
    return getCutPenaltyCards(lastCombo) > 0;
  }
  return false;
}
