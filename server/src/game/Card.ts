import { Card, Rank, RANK_NAMES, Suit, SUIT_SYMBOLS } from '../../../shared/types';

export function createCard(rank: Rank, suit: Suit): Card {
  return { rank, suit };
}

/**
 * Returns numeric strength of a card (0..51).
 * 3♠ = 0 (lowest), 2♥ = 51 (highest).
 */
export function cardValue(card: Card): number {
  return card.rank * 4 + card.suit;
}

export function compareCards(a: Card, b: Card): number {
  return cardValue(a) - cardValue(b);
}

export function cardsEqual(a: Card, b: Card): boolean {
  return a.rank === b.rank && a.suit === b.suit;
}

export function cardToString(card: Card): string {
  return `${RANK_NAMES[card.rank]}${SUIT_SYMBOLS[card.suit]}`;
}

export function sortCards(cards: Card[]): Card[] {
  return [...cards].sort(compareCards);
}
