import {
  Card,
  GameResult,
  GameState,
  Player,
} from '../../../shared/types';
import { createDeck, dealCards, shuffleDeck } from './Deck';
import {
  canBeat,
  checkInstantWin,
  findThreeOfSpades,
  getCutPenaltyCards,
  hasThreeOfSpades,
  identifyCombo,
  isCuttingCombo,
} from './rules';

export interface GamePlayerInput {
  id: string;
  username: string;
  avatarUrl?: string;
  coins: number;
}

export class TienLenGame {
  private state: GameState;
  private betPerCard: number;
  private finishedPlayers: string[] = [];
  private passedPlayers: Set<string> = new Set();
  private leftPlayers: Set<string> = new Set();
  private isVeryFirstGameOfRoom: boolean;
  private previousWinnerId?: string;
  private bonusMultiplier: number = 1;
  private bonusReason?: string;

  // Track Chặt Heo & Chặt Chồng (stacked cuts) within a round & game
  private cutChainPenalty: number = 0;
  private cutVictimId: string | null = null;
  private cutCutterId: string | null = null;
  private cutNetByPlayer: Map<string, number> = new Map();

  constructor(
    roomId: string,
    players: GamePlayerInput[],
    betPerCard: number = 50,
    requireThreeOfSpades: boolean = true,
    previousWinnerId?: string
  ) {
    this.betPerCard = betPerCard;
    this.isVeryFirstGameOfRoom = requireThreeOfSpades;
    this.previousWinnerId = previousWinnerId;

    const gamePlayers: Player[] = players.map((p) => ({
      id: p.id,
      username: p.username,
      avatarUrl: p.avatarUrl,
      coins: p.coins,
      hand: [],
      cardCount: 0,
      isReady: true,
      isConnected: true,
    }));

    this.state = {
      roomId,
      players: gamePlayers,
      currentPlayerIndex: 0,
      lastCombo: null,
      lastPlayerId: null,
      consecutivePasses: 0,
      phase: 'waiting',
      turnHistory: [],
      winner: null,
      results: [],
      isFirstTurn: requireThreeOfSpades,
    };
  }

  startGame(): GameState {
    const deck = shuffleDeck(createDeck());
    const hands = dealCards(deck, this.state.players.length);

    this.state.players.forEach((p, idx) => {
      p.hand = hands[idx];
      p.cardCount = hands[idx].length;
    });

    this.finishedPlayers = [];
    this.passedPlayers.clear();
    this.leftPlayers.clear();
    this.bonusMultiplier = 1;
    this.bonusReason = undefined;
    this.cutChainPenalty = 0;
    this.cutVictimId = null;
    this.cutCutterId = null;
    this.cutNetByPlayer.clear();

    let firstIndex = 0;
    if (this.isVeryFirstGameOfRoom) {
      firstIndex = findThreeOfSpades(hands);
    } else if (this.previousWinnerId) {
      const winnerIdx = this.state.players.findIndex((p) => p.id === this.previousWinnerId);
      firstIndex = winnerIdx >= 0 ? winnerIdx : 0;
    }

    this.state.currentPlayerIndex = firstIndex;
    this.state.lastCombo = null;
    this.state.lastPlayerId = null;
    this.state.consecutivePasses = 0;
    this.state.phase = 'playing';
    this.state.turnHistory = [];
    this.state.winner = null;
    this.state.results = [];
    this.state.bonusNote = undefined;
    this.state.isFirstTurn = this.isVeryFirstGameOfRoom;

    // Check Tới Trắng (26 lá mỗi người thua = gấp đôi 13 lá)
    const total = this.state.players.length;
    for (let offset = 0; offset < total; offset++) {
      const idx = (firstIndex + offset) % total;
      const candidate = this.state.players[idx];
      const whiteWin = checkInstantWin(candidate.hand, this.isVeryFirstGameOfRoom);
      if (whiteWin) {
        this.finishedPlayers.push(candidate.id);
        this.state.winner = candidate.id;
        this.bonusMultiplier = 2;
        this.bonusReason = whiteWin;
        this.state.bonusNote = whiteWin;
        this.state.phase = 'finished';
        this.state.results = this.calculateResults(true);
        break;
      }
    }

    return this.getState();
  }

  playCards(
    playerId: string,
    cardIndices: number[]
  ): { success: boolean; error?: string; state: GameState } {
    if (this.state.phase !== 'playing') {
      return { success: false, error: 'Ván bài chưa bắt đầu hoặc đã kết thúc', state: this.getState() };
    }

    const playerIdx = this.state.players.findIndex((p) => p.id === playerId);
    const actingPlayer = this.state.players[playerIdx];
    if (!actingPlayer || actingPlayer.hand.length === 0) {
      return { success: false, error: 'Người chơi không hợp lệ', state: this.getState() };
    }

    if (!Array.isArray(cardIndices) || cardIndices.length === 0) {
      return { success: false, error: 'Vui lòng chọn lá bài để đánh', state: this.getState() };
    }

    const uniqueIndices = [...new Set(cardIndices)];
    if (uniqueIndices.length !== cardIndices.length) {
      return { success: false, error: 'Lá bài chọn bị trùng lặp', state: this.getState() };
    }

    for (const idx of uniqueIndices) {
      if (idx < 0 || idx >= actingPlayer.hand.length) {
        return { success: false, error: 'Lá bài không hợp lệ', state: this.getState() };
      }
    }

    const selectedCards: Card[] = uniqueIndices.map((idx) => actingPlayer.hand[idx]);
    const combo = identifyCombo(selectedCards);
    if (!combo) {
      return { success: false, error: 'Bộ bài đánh không hợp lệ', state: this.getState() };
    }

    const currentPlayer = this.state.players[this.state.currentPlayerIndex];
    const isMyTurn = currentPlayer?.id === playerId;
    const isOutOfTurnFourPairCut =
      combo.type === 'four_pair_straight' &&
      this.state.lastCombo !== null &&
      this.state.lastPlayerId !== playerId &&
      canBeat(combo, this.state.lastCombo);

    if (!isMyTurn && !isOutOfTurnFourPairCut) {
      return { success: false, error: 'Chưa đến lượt của bạn', state: this.getState() };
    }

    if (isMyTurn && this.passedPlayers.has(playerId) && !isOutOfTurnFourPairCut) {
      return { success: false, error: 'Bạn đã bỏ lượt ở vòng này', state: this.getState() };
    }

    if (this.state.isFirstTurn && !hasThreeOfSpades(combo)) {
      const holderIdx = findThreeOfSpades(this.state.players.map((p) => p.hand));
      const has3SInHand = this.state.players[holderIdx]?.hand.some(
        (c) => c.rank === 0 && c.suit === 0
      );
      if (has3SInHand) {
        return { success: false, error: 'Lượt đầu tiên phải đánh có lá 3♠', state: this.getState() };
      }
    }

    if (this.state.lastCombo !== null && !canBeat(combo, this.state.lastCombo)) {
      return { success: false, error: 'Bài đánh không lớn hơn bài trên bàn', state: this.getState() };
    }

    // Track Chặt heo & Chặt chồng (bị đè tứ quý / 3 đôi thông / 4 đôi thông thì nhân đôi lên)
    if (this.state.lastCombo && this.state.lastPlayerId && isCuttingCombo(combo, this.state.lastCombo)) {
      if (this.cutChainPenalty > 0) {
        // Đè lên một cú chặt trước đó (bị đè tứ quý / 3 đôi thông / 4 đôi thông) -> nhân đôi!
        this.cutChainPenalty *= 2;
      } else {
        const baseCards = getCutPenaltyCards(this.state.lastCombo);
        const isLastComboHàng =
          this.state.lastCombo.type === 'three_pair_straight' ||
          this.state.lastCombo.type === 'four_of_a_kind' ||
          this.state.lastCombo.type === 'four_pair_straight';
        // Nếu người trước đánh hàng trực tiếp rồi bị đè -> cũng nhân đôi
        this.cutChainPenalty = (isLastComboHàng ? baseCards * 2 : baseCards) * this.betPerCard;
      }
      this.cutVictimId = this.state.lastPlayerId;
      this.cutCutterId = playerId;
    } else if (this.cutChainPenalty > 0) {
      // Previous cut wasn't stacked by a cut, settle it now
      this.settlePendingCut();
    }

    if (isOutOfTurnFourPairCut) {
      this.passedPlayers.delete(playerId);
      this.state.currentPlayerIndex = playerIdx;
    }

    const indexSet = new Set(uniqueIndices);
    actingPlayer.hand = actingPlayer.hand.filter((_, idx) => !indexSet.has(idx));
    actingPlayer.cardCount = actingPlayer.hand.length;

    const wasFirstTurn = this.state.isFirstTurn;
    this.state.lastCombo = combo;
    this.state.lastPlayerId = playerId;
    this.state.consecutivePasses = 0;
    this.state.isFirstTurn = false;
    this.state.turnHistory.push({
      playerId,
      action: 'play',
      combo,
      timestamp: Date.now(),
    });

    if (actingPlayer.hand.length === 0) {
      this.finishedPlayers.push(playerId);
      if (!this.state.winner) {
        this.state.winner = playerId;
      }
      if (!wasFirstTurn && hasThreeOfSpades(combo)) {
        this.bonusMultiplier = 2;
        this.bonusReason = 'Về chốt 3♠ (x2 thưởng)';
        this.state.bonusNote = this.bonusReason;
      }
      this.checkGameEnd();
    }

    if (this.state.phase === 'playing') {
      this.advanceTurn();
    }

    return { success: true, state: this.getState() };
  }

  pass(playerId: string): { success: boolean; error?: string; state: GameState } {
    if (this.state.phase !== 'playing') {
      return { success: false, error: 'Ván bài chưa bắt đầu hoặc đã kết thúc', state: this.getState() };
    }

    const currentPlayer = this.state.players[this.state.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.id !== playerId) {
      return { success: false, error: 'Chưa đến lượt của bạn', state: this.getState() };
    }

    if (this.state.lastCombo === null || this.state.lastPlayerId === playerId) {
      return { success: false, error: 'Bạn đang cầm cái, không thể bỏ lượt', state: this.getState() };
    }

    this.passedPlayers.add(playerId);
    this.state.consecutivePasses += 1;
    this.state.turnHistory.push({
      playerId,
      action: 'pass',
      timestamp: Date.now(),
    });

    this.advanceTurn();

    return { success: true, state: this.getState() };
  }

  private settlePendingCut(): void {
    if (this.cutChainPenalty > 0 && this.cutVictimId && this.cutCutterId) {
      this.cutNetByPlayer.set(
        this.cutVictimId,
        (this.cutNetByPlayer.get(this.cutVictimId) || 0) - this.cutChainPenalty
      );
      this.cutNetByPlayer.set(
        this.cutCutterId,
        (this.cutNetByPlayer.get(this.cutCutterId) || 0) + this.cutChainPenalty
      );
    }
    this.cutChainPenalty = 0;
    this.cutVictimId = null;
    this.cutCutterId = null;
  }

  private advanceTurn(): void {
    const activePlayers = this.state.players.filter(
      (p) => p.hand.length > 0 && !this.leftPlayers.has(p.id)
    );
    if (activePlayers.length <= 1) {
      this.checkGameEnd();
      return;
    }

    const eligibleInRound = activePlayers.filter((p) => !this.passedPlayers.has(p.id));

    if (
      eligibleInRound.length === 0 ||
      (eligibleInRound.length === 1 && eligibleInRound[0].id === this.state.lastPlayerId)
    ) {
      this.settlePendingCut();
      this.state.lastCombo = null;
      this.state.consecutivePasses = 0;
      this.passedPlayers.clear();

      if (eligibleInRound.length === 1) {
        const winnerIdx = this.state.players.findIndex((p) => p.id === eligibleInRound[0].id);
        this.state.currentPlayerIndex = winnerIdx;
        return;
      }
    }

    const total = this.state.players.length;
    for (let step = 1; step <= total; step++) {
      const nextIdx = (this.state.currentPlayerIndex + step) % total;
      const candidate = this.state.players[nextIdx];
      if (
        candidate.hand.length > 0 &&
        !this.leftPlayers.has(candidate.id) &&
        !this.passedPlayers.has(candidate.id)
      ) {
        if (candidate.id === this.state.lastPlayerId) {
          this.settlePendingCut();
          this.state.lastCombo = null;
          this.state.consecutivePasses = 0;
          this.passedPlayers.clear();
        }
        this.state.currentPlayerIndex = nextIdx;
        return;
      }
    }

    this.settlePendingCut();
    this.state.lastCombo = null;
    this.state.consecutivePasses = 0;
    this.passedPlayers.clear();
    for (let step = 1; step <= total; step++) {
      const nextIdx = (this.state.currentPlayerIndex + step) % total;
      const candidate = this.state.players[nextIdx];
      if (candidate.hand.length > 0 && !this.leftPlayers.has(candidate.id)) {
        this.state.currentPlayerIndex = nextIdx;
        return;
      }
    }
  }

  forfeitPlayer(playerId: string): { changed: boolean; state: GameState } {
    if (this.state.phase !== 'playing') {
      return { changed: false, state: this.getState() };
    }

    const player = this.state.players.find((p) => p.id === playerId);
    if (!player || player.hand.length === 0 || this.leftPlayers.has(playerId)) {
      return { changed: false, state: this.getState() };
    }

    this.leftPlayers.add(playerId);
    this.passedPlayers.add(playerId);

    const remainingActive = this.state.players.filter(
      (p) => p.hand.length > 0 && !this.leftPlayers.has(p.id)
    );

    if (remainingActive.length <= 1) {
      if (remainingActive.length === 1) {
        const winner = remainingActive[0];
        if (!this.finishedPlayers.includes(winner.id)) {
          this.finishedPlayers.push(winner.id);
        }
        this.state.winner = this.finishedPlayers[0] || winner.id;
        this.bonusReason = `${player.username} đã thoát bàn`;
        this.state.bonusNote = this.bonusReason;
      }
      this.settlePendingCut();
      this.state.phase = 'finished';
      this.state.results = this.calculateResults(false);
      return { changed: true, state: this.getState() };
    }

    const currentPlayer = this.state.players[this.state.currentPlayerIndex];
    if (currentPlayer?.id === playerId) {
      this.advanceTurn();
    }

    return { changed: true, state: this.getState() };
  }

  private checkGameEnd(): void {
    const remaining = this.state.players.filter((p) => p.hand.length > 0);
    if (this.finishedPlayers.length >= 1 && remaining.length <= this.state.players.length - 1) {
      this.settlePendingCut();
      this.state.phase = 'finished';
      this.state.results = this.calculateResults(false);
    }
  }

  private calculateResults(isInstantWhiteWin: boolean): GameResult[] {
    const winnerId = this.finishedPlayers[0] || this.state.winner;
    let totalCardWinnings = 0;

    const losers = this.state.players
      .filter((p) => p.id !== winnerId)
      .sort((a, b) => a.hand.length - b.hand.length);

    const results: GameResult[] = [];

    losers.forEach((p, idx) => {
      const cardsLeft = p.hand.length;
      // Tới trắng: 26 lá; Cóng (còn đủ 13 lá): x2; Bình thường: số lá * cược/lá
      const effectiveCards = isInstantWhiteWin
        ? 26
        : cardsLeft === 13
        ? 26
        : cardsLeft;
      const cardLoss = effectiveCards * this.betPerCard * this.bonusMultiplier;
      totalCardWinnings += cardLoss;

      const cutDelta = this.cutNetByPlayer.get(p.id) || 0;
      results.push({
        playerId: p.id,
        username: p.username,
        cardsLeft,
        coinsChange: -cardLoss + cutDelta,
        place: idx + 2,
      });
    });

    const winnerPlayer = this.state.players.find((p) => p.id === winnerId);
    if (winnerPlayer) {
      const winnerCutDelta = this.cutNetByPlayer.get(winnerPlayer.id) || 0;
      results.unshift({
        playerId: winnerPlayer.id,
        username: winnerPlayer.username,
        cardsLeft: 0,
        coinsChange: totalCardWinnings + winnerCutDelta,
        place: 1,
        bonusNote: this.bonusReason,
      });
    }

    return results;
  }

  getState(): GameState {
    return {
      ...this.state,
      players: this.state.players.map((p) => ({
        ...p,
        hand: [...p.hand],
        cardCount: p.hand.length,
      })),
      turnHistory: [...this.state.turnHistory],
      results: [...this.state.results],
    };
  }

  getPlayerState(playerId: string): GameState {
    return {
      ...this.state,
      players: this.state.players.map((p) => ({
        ...p,
        hand: p.id === playerId ? [...p.hand] : [],
        // Hide exact remaining card count of opponents while playing (only 1 = still has cards, 0 = finished)
        cardCount:
          p.id === playerId || this.state.phase === 'finished'
            ? p.hand.length
            : p.hand.length > 0
            ? 1
            : 0,
      })),
      turnHistory: [...this.state.turnHistory],
      results: [...this.state.results],
    };
  }
}
