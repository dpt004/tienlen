import assert from 'assert';
import { Card, Rank, Suit } from '../../../shared/types';
import { createCard } from './Card';
import { createDeck, dealCards, shuffleDeck } from './Deck';
import { canBeat, checkInstantWin, getCutPenaltyCards, identifyCombo } from './rules';
import { TienLenGame } from './TienLenGame';

function runTests() {
  // 1. Deck & Deal
  const deck = shuffleDeck(createDeck());
  assert.strictEqual(deck.length, 52, 'Deck must have 52 cards');
  const hands4 = dealCards(deck, 4);
  assert.strictEqual(hands4.length, 4);
  hands4.forEach((h) => assert.strictEqual(h.length, 13));

  // 2. Combo identification & cutting rules
  const threePairs = [
    createCard(Rank.Three, Suit.Spades),
    createCard(Rank.Three, Suit.Clubs),
    createCard(Rank.Four, Suit.Spades),
    createCard(Rank.Four, Suit.Clubs),
    createCard(Rank.Five, Suit.Spades),
    createCard(Rank.Five, Suit.Clubs),
  ];
  const fourPairs = [
    ...threePairs,
    createCard(Rank.Six, Suit.Spades),
    createCard(Rank.Six, Suit.Clubs),
  ];
  const singleBlack2 = identifyCombo([createCard(Rank.Two, Suit.Spades)])!;
  const singleRed2 = identifyCombo([createCard(Rank.Two, Suit.Hearts)])!;
  const pairBlack2 = identifyCombo([
    createCard(Rank.Two, Suit.Spades),
    createCard(Rank.Two, Suit.Clubs),
  ])!;
  const pairMixed2 = identifyCombo([
    createCard(Rank.Two, Suit.Spades),
    createCard(Rank.Two, Suit.Hearts),
  ])!;
  const pairRed2 = identifyCombo([
    createCard(Rank.Two, Suit.Diamonds),
    createCard(Rank.Two, Suit.Hearts),
  ])!;
  const fourOfAKind = identifyCombo([
    createCard(Rank.Seven, Suit.Spades),
    createCard(Rank.Seven, Suit.Clubs),
    createCard(Rank.Seven, Suit.Diamonds),
    createCard(Rank.Seven, Suit.Hearts),
  ])!;
  const threePairCombo = identifyCombo(threePairs)!;
  const fourPairCombo = identifyCombo(fourPairs)!;

  assert.strictEqual(getCutPenaltyCards(singleBlack2), 2);
  assert.strictEqual(getCutPenaltyCards(singleRed2), 4);
  assert.strictEqual(getCutPenaltyCards(pairBlack2), 6);
  assert.strictEqual(getCutPenaltyCards(pairMixed2), 8);
  assert.strictEqual(getCutPenaltyCards(pairRed2), 10);

  assert.strictEqual(canBeat(threePairCombo, singleRed2), true, '3 đôi thông beats single 2');
  assert.strictEqual(canBeat(threePairCombo, pairMixed2), false, '3 đôi thông cannot beat pair of 2s');
  assert.strictEqual(canBeat(fourPairCombo, pairMixed2), true, '4 đôi thông beats pair of 2s');
  assert.strictEqual(canBeat(fourPairCombo, fourOfAKind), true, '4 đôi thông beats tứ quý');

  // 3. Tới trắng (Instant win = 26 * betPerCard per opponent)
  const dragonHand: Card[] = [];
  for (let r = Rank.Three; r <= Rank.Ace; r++) {
    dragonHand.push(createCard(r as Rank, Suit.Spades));
  }
  dragonHand.push(createCard(Rank.Three, Suit.Hearts));
  assert.ok(checkInstantWin(dragonHand, false)?.includes('Sảnh rồng'));

  // 4. Stacked cuts ("Chặt chồng" x2) with 50 xu/lá
  const game = new TienLenGame(
    'room-1',
    [
      { id: 'p1', username: 'P1', coins: 10000 },
      { id: 'p2', username: 'P2', coins: 10000 },
      { id: 'p3', username: 'P3', coins: 10000 },
    ],
    50,
    false
  );
  game.startGame();
  const st = (game as any).state;
  st.phase = 'playing';
  st.currentPlayerIndex = 0;
  const p3FourPairs = [
    createCard(Rank.Four, Suit.Diamonds),
    createCard(Rank.Four, Suit.Hearts),
    createCard(Rank.Five, Suit.Diamonds),
    createCard(Rank.Five, Suit.Hearts),
    createCard(Rank.Six, Suit.Diamonds),
    createCard(Rank.Six, Suit.Hearts),
    createCard(Rank.Seven, Suit.Diamonds),
    createCard(Rank.Seven, Suit.Hearts),
  ];
  st.players[0].hand = [createCard(Rank.Two, Suit.Hearts), createCard(Rank.Nine, Suit.Spades)];
  st.players[1].hand = [...threePairs, createCard(Rank.Ten, Suit.Spades)];
  st.players[2].hand = p3FourPairs; // 8 cards without 3♠, winning move!

  // P1 plays 2♥ (4 lá = 200 xu)
  assert.strictEqual(game.playCards('p1', [0]).success, true);
  // P2 cuts with 3 đôi thông (chặt 2♥ -> 200 xu)
  assert.strictEqual(game.playCards('p2', [0, 1, 2, 3, 4, 5]).success, true);
  // P3 cuts P2's 3 đôi thông with 4 đôi thông (bị đè nhân đôi -> 200 * 2 = 400 xu, and P3 goes out!)
  const r3 = game.playCards('p3', [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.strictEqual(r3.success, true);
  assert.strictEqual(r3.state.phase, 'finished');
  // Card losses: P1 has 1 card (50 xu), P2 has 1 card (50 xu). Plus P2 pays 400 xu cut chain to P3!
  const p1Res = r3.state.results.find((r) => r.playerId === 'p1')!;
  const p2Res = r3.state.results.find((r) => r.playerId === 'p2')!;
  const p3Res = r3.state.results.find((r) => r.playerId === 'p3')!;
  assert.strictEqual(p1Res.coinsChange, -50);
  assert.strictEqual(p2Res.coinsChange, -450);
  assert.strictEqual(p3Res.coinsChange, 500);

  // 5. Double cut chain: Heo đen (2 lá = 100) -> 3 đôi thông (100) -> Tứ quý (200) -> 4 đôi thông (400)
  const gameChain = new TienLenGame(
    'room-chain',
    [
      { id: 'p1', username: 'P1', coins: 10000 },
      { id: 'p2', username: 'P2', coins: 10000 },
      { id: 'p3', username: 'P3', coins: 10000 },
      { id: 'p4', username: 'P4', coins: 10000 },
    ],
    50,
    false
  );
  gameChain.startGame();
  const stC = (gameChain as any).state;
  stC.phase = 'playing';
  stC.currentPlayerIndex = 0;
  stC.players[0].hand = [createCard(Rank.Two, Suit.Spades), createCard(Rank.Eight, Suit.Spades)];
  stC.players[1].hand = [...threePairs, createCard(Rank.Nine, Suit.Spades)];
  stC.players[2].hand = [
    createCard(Rank.King, Suit.Spades),
    createCard(Rank.King, Suit.Clubs),
    createCard(Rank.King, Suit.Diamonds),
    createCard(Rank.King, Suit.Hearts),
    createCard(Rank.Ten, Suit.Spades),
  ];
  stC.players[3].hand = p3FourPairs; // 8 cards, winning move!

  assert.strictEqual(gameChain.playCards('p1', [0]).success, true); // 2♠ -> 100
  assert.strictEqual(gameChain.playCards('p2', [0, 1, 2, 3, 4, 5]).success, true); // 3 đôi thông -> 100
  assert.strictEqual(gameChain.playCards('p3', [0, 1, 2, 3]).success, true); // Tứ quý đè -> 200
  const rc = gameChain.playCards('p4', [0, 1, 2, 3, 4, 5, 6, 7]); // 4 đôi thông đè -> 400
  assert.strictEqual(rc.success, true);
  assert.strictEqual(rc.state.phase, 'finished');
  // Each loser has 1 card left (-50), plus P3 pays 400 to P4 -> P3 = -450, P4 = +150 + 400 = +550
  assert.strictEqual(rc.state.results.find((r) => r.playerId === 'p3')!.coinsChange, -450);
  assert.strictEqual(rc.state.results.find((r) => r.playerId === 'p4')!.coinsChange, 550);

  // 6. Về chốt 3♠ (x2) with 50 xu/lá and 5 cards left on loser -> 5 * 50 * 2 = 500
  const game2 = new TienLenGame(
    'room-2',
    [
      { id: 'p1', username: 'P1', coins: 10000 },
      { id: 'p2', username: 'P2', coins: 10000 },
    ],
    50,
    false
  );
  game2.startGame();
  const st2 = (game2 as any).state;
  st2.phase = 'playing';
  st2.isFirstTurn = false;
  st2.currentPlayerIndex = 0;
  st2.players[0].hand = [createCard(Rank.Three, Suit.Spades)];
  st2.players[1].hand = [
    createCard(Rank.Four, Suit.Hearts),
    createCard(Rank.Five, Suit.Hearts),
    createCard(Rank.Six, Suit.Hearts),
    createCard(Rank.Seven, Suit.Hearts),
    createCard(Rank.Eight, Suit.Hearts),
  ];
  const winRes = game2.playCards('p1', [0]);
  assert.strictEqual(winRes.success, true);
  assert.strictEqual(winRes.state.phase, 'finished');
  assert.ok(winRes.state.bonusNote?.includes('3♠'));
  assert.strictEqual(winRes.state.results[0].coinsChange, 500);

  console.log('✅ All Tiến Lên Miền Nam engine tests passed!');
}

runTests();
