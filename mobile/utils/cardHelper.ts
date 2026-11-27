import { Card, CardCombo, RANK_NAMES, Rank, SUIT_SYMBOLS, Suit } from '../../shared/types';

export function cardValue(card: Card): number {
  return card.rank * 4 + card.suit;
}

export function sortByRank(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => cardValue(a) - cardValue(b));
}

/**
 * Groups cards smartly:
 * 1. Four-of-a-kind (Tứ quý)
 * 2. Pair straights (3-đôi-thông / 4-đôi-thông)
 * 3. Straights (Sảnh >= 3, preferring to use singletons first so pairs/triples aren't broken unnecessarily)
 * 4. Triples (Sám cô)
 * 5. Pairs (Đôi)
 * 6. Singles (Rác)
 */
export function sortSmart(cards: Card[]): Card[] {
  const pool = sortByRank(cards);
  const used = new Array(pool.length).fill(false);
  const result: Card[] = [];

  const getUnusedByRank = () => {
    const map = new Map<Rank, number[]>();
    pool.forEach((c, idx) => {
      if (!used[idx]) {
        const list = map.get(c.rank) || [];
        list.push(idx);
        map.set(c.rank, list);
      }
    });
    return map;
  };

  // 1. Extract 4 of a kind
  for (const [, indices] of getUnusedByRank()) {
    if (indices.length === 4) {
      indices.forEach((i) => {
        used[i] = true;
        result.push(pool[i]);
      });
    }
  }

  // 2. Extract 4-đôi-thông & 3-đôi-thông (consecutive pairs, excluding 2)
  for (const targetPairs of [4, 3]) {
    let foundPairStraight = true;
    while (foundPairStraight) {
      foundPairStraight = false;
      const byRank = getUnusedByRank();
      let runRanks: Rank[] = [];
      for (let r = Rank.Three; r <= Rank.Ace; r++) {
        const idxs = byRank.get(r as Rank);
        if (idxs && idxs.length >= 2) {
          runRanks.push(r as Rank);
        } else {
          if (runRanks.length >= targetPairs) {
            runRanks.slice(0, targetPairs).forEach((rk) => {
              const pairIdxs = byRank.get(rk)!;
              used[pairIdxs[0]] = true;
              used[pairIdxs[1]] = true;
              result.push(pool[pairIdxs[0]], pool[pairIdxs[1]]);
            });
            foundPairStraight = true;
            break;
          }
          runRanks = [];
        }
      }
      if (!foundPairStraight && runRanks.length >= targetPairs) {
        runRanks.slice(0, targetPairs).forEach((rk) => {
          const pairIdxs = byRank.get(rk)!;
          used[pairIdxs[0]] = true;
          used[pairIdxs[1]] = true;
          result.push(pool[pairIdxs[0]], pool[pairIdxs[1]]);
        });
        foundPairStraight = true;
      }
    }
  }

  // 3. Extract straights (length >= 3, excluding 2)
  // Prefer straights that break fewer pairs/triples: score each candidate straight
  let foundStraight = true;
  while (foundStraight) {
    foundStraight = false;
    const byRank = getUnusedByRank();
    let bestRun: number[] | null = null;
    let bestScore = -Infinity;

    // Find all maximal runs, and pick the one with highest score (more singles used, longer length)
    let run: { rank: Rank; idxs: number[] }[] = [];
    const evaluateAndPick = (currentRun: { rank: Rank; idxs: number[] }[]) => {
      if (currentRun.length < 3) return;
      // Score: +10 per card, -6 for each rank that had >=2 cards (avoid breaking pairs/triples if a better run exists)
      const picked = currentRun.map((item) => item.idxs[0]);
      const brokenCount = currentRun.filter((item) => item.idxs.length >= 2).length;
      const score = currentRun.length * 10 - brokenCount * 6;
      if (score > bestScore && currentRun.length - brokenCount >= 1) {
        bestScore = score;
        bestRun = picked;
      }
    };

    for (let r = Rank.Three; r <= Rank.Ace; r++) {
      const idxs = byRank.get(r as Rank);
      if (idxs && idxs.length > 0) {
        run.push({ rank: r as Rank, idxs });
      } else {
        evaluateAndPick(run);
        run = [];
      }
    }
    evaluateAndPick(run);

    if (bestRun) {
      (bestRun as number[]).forEach((i) => {
        used[i] = true;
        result.push(pool[i]);
      });
      foundStraight = true;
    }
  }

  // 4. Extract triples, pairs, singles from remaining cards
  const restByRank = getUnusedByRank();
  const triples: Card[] = [];
  const pairs: Card[] = [];
  const singles: Card[] = [];

  for (const [, indices] of restByRank) {
    if (indices.length === 3) {
      indices.forEach((i) => {
        used[i] = true;
        triples.push(pool[i]);
      });
    } else if (indices.length === 2) {
      indices.forEach((i) => {
        used[i] = true;
        pairs.push(pool[i]);
      });
    } else {
      indices.forEach((i) => {
        used[i] = true;
        singles.push(pool[i]);
      });
    }
  }

  return [...result, ...triples, ...pairs, ...singles];
}

function identifyComboLocal(cards: Card[]): CardCombo | null {
  if (cards.length === 0) return null;
  const sorted = sortByRank(cards);
  const len = sorted.length;
  const highCard = sorted[len - 1];

  if (len === 1) return { type: 'single', cards: sorted, highCard };
  if (len === 2 && sorted[0].rank === sorted[1].rank) {
    return { type: 'pair', cards: sorted, highCard };
  }
  if (len === 3 && sorted.every((c) => c.rank === sorted[0].rank)) {
    return { type: 'triple', cards: sorted, highCard };
  }
  if (len === 4 && sorted.every((c) => c.rank === sorted[0].rank)) {
    return { type: 'four_of_a_kind', cards: sorted, highCard };
  }
  if (len >= 3 && !sorted.some((c) => c.rank === Rank.Two)) {
    let ok = true;
    for (let i = 1; i < len; i++) {
      if (sorted[i].rank !== sorted[i - 1].rank + 1) {
        ok = false;
        break;
      }
    }
    if (ok) return { type: 'straight', cards: sorted, highCard };
  }
  if ((len === 6 || len === 8) && !sorted.some((c) => c.rank === Rank.Two)) {
    let ok = true;
    for (let i = 0; i < len; i += 2) {
      if (sorted[i].rank !== sorted[i + 1].rank) {
        ok = false;
        break;
      }
      if (i >= 2 && sorted[i].rank !== sorted[i - 2].rank + 1) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return {
        type: len === 6 ? 'three_pair_straight' : 'four_pair_straight',
        cards: sorted,
        highCard,
      };
    }
  }
  return null;
}

function canBeatLocal(newCombo: CardCombo, lastCombo: CardCombo): boolean {
  if (newCombo.type === lastCombo.type && newCombo.cards.length === lastCombo.cards.length) {
    return cardValue(newCombo.highCard) > cardValue(lastCombo.highCard);
  }
  const isSingleTwo = lastCombo.type === 'single' && lastCombo.cards[0].rank === Rank.Two;
  const isPairTwo = lastCombo.type === 'pair' && lastCombo.cards[0].rank === Rank.Two;

  if (newCombo.type === 'three_pair_straight') return isSingleTwo;
  if (newCombo.type === 'four_of_a_kind') {
    return isSingleTwo || isPairTwo || lastCombo.type === 'three_pair_straight';
  }
  if (newCombo.type === 'four_pair_straight') {
    return (
      isSingleTwo ||
      isPairTwo ||
      lastCombo.type === 'three_pair_straight' ||
      lastCombo.type === 'four_of_a_kind'
    );
  }
  return false;
}

/**
 * Generates candidate valid moves (as arrays of indices into `hand`)
 * sorted from weakest/most economical to strongest.
 */
export function findAllValidMoves(
  hand: Card[],
  lastCombo: CardCombo | null,
  isFirstTurn: boolean,
  isMyTurn: boolean
): number[][] {
  if (hand.length === 0) return [];

  const byRank = new Map<Rank, number[]>();
  hand.forEach((c, idx) => {
    const list = byRank.get(c.rank) || [];
    list.push(idx);
    byRank.set(c.rank, list);
  });

  // Sort indices inside each rank by cardValue ascending
  for (const [, idxs] of byRank) {
    idxs.sort((a, b) => cardValue(hand[a]) - cardValue(hand[b]));
  }

  const candidates: number[][] = [];

  const pushIfValid = (indices: number[]) => {
    const combo = identifyComboLocal(indices.map((i) => hand[i]));
    if (!combo) return;

    if (isFirstTurn) {
      const has3SInHand = hand.some((c) => c.rank === Rank.Three && c.suit === Suit.Spades);
      const comboHas3S = combo.cards.some((c) => c.rank === Rank.Three && c.suit === Suit.Spades);
      if (has3SInHand && !comboHas3S) return;
    }

    if (!isMyTurn) {
      // Out-of-turn only allowed for 4 đôi thông cutting a valid target
      if (combo.type !== 'four_pair_straight' || !lastCombo) return;
    }

    if (!lastCombo || canBeatLocal(combo, lastCombo)) {
      candidates.push(indices);
    }
  };

  // Singles
  hand
    .map((c, idx) => ({ idx, val: cardValue(c) }))
    .sort((a, b) => a.val - b.val)
    .forEach(({ idx }) => pushIfValid([idx]));

  // Pairs, Triples, Four of a kind
  for (let r = Rank.Three; r <= Rank.Two; r++) {
    const idxs = byRank.get(r as Rank) || [];
    if (idxs.length >= 2) {
      for (let i = 0; i < idxs.length; i++) {
        for (let j = i + 1; j < idxs.length; j++) {
          pushIfValid([idxs[i], idxs[j]]);
        }
      }
    }
    if (idxs.length >= 3) {
      pushIfValid(idxs.slice(0, 3));
    }
    if (idxs.length === 4) {
      pushIfValid(idxs);
    }
  }

  // Straights (3..12)
  const targetLen = lastCombo?.type === 'straight' ? lastCombo.cards.length : null;
  const minLen = targetLen ?? 3;
  const maxLen = targetLen ?? 12;

  for (let len = minLen; len <= maxLen; len++) {
    for (let start = Rank.Three; start <= Rank.Ace - len + 1; start++) {
      const seq: number[] = [];
      let ok = true;
      for (let offset = 0; offset < len; offset++) {
        const idxs = byRank.get((start + offset) as Rank);
        if (!idxs || idxs.length === 0) {
          ok = false;
          break;
        }
        seq.push(idxs[0]);
      }
      if (ok) {
        // Also allow highest suit variant on last card if straight needs to beat suit
        const lastIdxs = byRank.get((start + len - 1) as Rank)!;
        lastIdxs.forEach((lastChoice) => {
          pushIfValid([...seq.slice(0, -1), lastChoice]);
        });
      }
    }
  }

  // 3 đôi thông & 4 đôi thông
  for (const pairCount of [3, 4]) {
    for (let start = Rank.Three; start <= Rank.Ace - pairCount + 1; start++) {
      const seq: number[] = [];
      let ok = true;
      for (let offset = 0; offset < pairCount; offset++) {
        const idxs = byRank.get((start + offset) as Rank);
        if (!idxs || idxs.length < 2) {
          ok = false;
          break;
        }
        seq.push(idxs[0], idxs[1]);
      }
      if (ok) pushIfValid(seq);
    }
  }

  // Deduplicate identical index sets
  const seen = new Set<string>();
  return candidates.filter((arr) => {
    const key = [...arr].sort((a, b) => a - b).join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Finds the smallest valid move containing `tappedIndex` (for automatic suggestion when tapping a card).
 */
export function findMoveWithCard(
  hand: Card[],
  tappedIndex: number,
  lastCombo: CardCombo | null,
  isFirstTurn: boolean,
  isMyTurn: boolean
): number[] | null {
  const all = findAllValidMoves(hand, lastCombo, isFirstTurn, isMyTurn);
  const matching = all.filter((m) => m.includes(tappedIndex));
  if (matching.length === 0) return null;

  // Prefer matching the exact combo length of lastCombo if beating
  if (lastCombo) {
    const sameLen = matching.find((m) => m.length === lastCombo.cards.length);
    if (sameLen) return sameLen;
  }
  return matching[0];
}

export function getComboLabel(combo: CardCombo): string {
  switch (combo.type) {
    case 'single':
      return combo.highCard.rank === Rank.Two
        ? `Heo ${SUIT_SYMBOLS[combo.highCard.suit]}`
        : `${RANK_NAMES[combo.highCard.rank]}${SUIT_SYMBOLS[combo.highCard.suit]}`;
    case 'pair':
      return `Đôi ${RANK_NAMES[combo.highCard.rank]}`;
    case 'triple':
      return `Sám ${RANK_NAMES[combo.highCard.rank]}`;
    case 'four_of_a_kind':
      return `Tứ quý ${RANK_NAMES[combo.highCard.rank]}`;
    case 'straight':
      return `Sảnh ${combo.cards.length} lá`;
    case 'three_pair_straight':
      return '3 đôi thông';
    case 'four_pair_straight':
      return '4 đôi thông';
  }
}

export interface PlayEvaluation {
  isValid: boolean;
  isFourPairCut: boolean;
  combo: CardCombo | null;
  label: string | null;
}

/**
 * Validates whether the currently selected cards form a legal play
 * according to Tiến Lên Miền Nam rules, matching server validation.
 */
export function evaluateSelectedPlay(
  hand: Card[],
  selectedIndices: number[],
  lastCombo: CardCombo | null,
  lastPlayerId: string | null,
  myPlayerId: string | undefined,
  isFirstTurn: boolean,
  isMyTurn: boolean
): PlayEvaluation {
  const invalid: PlayEvaluation = {
    isValid: false,
    isFourPairCut: false,
    combo: null,
    label: null,
  };

  if (!myPlayerId || hand.length === 0 || selectedIndices.length === 0) {
    return invalid;
  }

  const uniqueIndices = [...new Set(selectedIndices)];
  if (uniqueIndices.some((idx) => idx < 0 || idx >= hand.length)) {
    return invalid;
  }

  const selectedCards = uniqueIndices.map((idx) => hand[idx]);
  const combo = identifyComboLocal(selectedCards);
  if (!combo) {
    return invalid;
  }

  const isFourPairCut =
    !isMyTurn &&
    combo.type === 'four_pair_straight' &&
    lastCombo !== null &&
    lastPlayerId !== myPlayerId &&
    canBeatLocal(combo, lastCombo);

  if (!isMyTurn && !isFourPairCut) {
    return invalid;
  }

  if (isFirstTurn) {
    const has3SInHand = hand.some((c) => c.rank === Rank.Three && c.suit === Suit.Spades);
    const comboHas3S = combo.cards.some((c) => c.rank === Rank.Three && c.suit === Suit.Spades);
    if (has3SInHand && !comboHas3S) {
      return invalid;
    }
  }

  if (lastCombo !== null && !canBeatLocal(combo, lastCombo)) {
    return invalid;
  }

  return {
    isValid: true,
    isFourPairCut,
    combo,
    label: getComboLabel(combo),
  };
}
