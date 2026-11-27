import { randomInt } from 'crypto';
import { Card, Rank, Suit } from '../../../shared/types';
import { createCard, sortCards } from './Card';

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (let rank = Rank.Three; rank <= Rank.Two; rank++) {
    for (let suit = Suit.Spades; suit <= Suit.Hearts; suit++) {
      deck.push(createCard(rank as Rank, suit as Suit));
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Deals 13 cards per player in Tiến Lên Miền Nam (up to 4 players).
 */
export function dealCards(deck: Card[], numPlayers: number): Card[][] {
  if (numPlayers < 2 || numPlayers > 4) {
    throw new Error('Số người chơi phải từ 2 đến 4');
  }
  const hands: Card[][] = Array.from({ length: numPlayers }, () => []);
  const cardsPerPlayer = 13;
  for (let i = 0; i < cardsPerPlayer * numPlayers; i++) {
    hands[i % numPlayers].push(deck[i]);
  }
  return hands.map(sortCards);
}
