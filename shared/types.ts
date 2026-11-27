// ========================================
// Shared Types for Tiến Lên Miền Nam
// ========================================

export enum Suit {
  Spades = 0,    // ♠ Bích
  Clubs = 1,     // ♣ Chuồn/Tép
  Diamonds = 2,  // ♦ Rô
  Hearts = 3,    // ♥ Cơ
}

export enum Rank {
  Three = 0,
  Four = 1,
  Five = 2,
  Six = 3,
  Seven = 4,
  Eight = 5,
  Nine = 6,
  Ten = 7,
  Jack = 8,
  Queen = 9,
  King = 10,
  Ace = 11,
  Two = 12,
}

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type ComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'four_of_a_kind'
  | 'three_pair_straight'
  | 'four_pair_straight';

export interface CardCombo {
  type: ComboType;
  cards: Card[];
  highCard: Card;
}

export interface Player {
  id: string;
  username: string;
  avatarUrl?: string;
  coins: number;
  hand: Card[];
  cardCount?: number;
  isReady: boolean;
  isConnected: boolean;
}

export type GamePhase = 'waiting' | 'playing' | 'finished';

export interface GameState {
  roomId: string;
  players: Player[];
  currentPlayerIndex: number;
  lastCombo: CardCombo | null;
  lastPlayerId: string | null;
  consecutivePasses: number;
  phase: GamePhase;
  turnHistory: TurnAction[];
  winner: string | null;
  results: GameResult[];
  isFirstTurn: boolean;
  bonusNote?: string;
}

export interface TurnAction {
  playerId: string;
  action: 'play' | 'pass';
  combo?: CardCombo;
  timestamp: number;
}

export interface GameResult {
  playerId: string;
  username: string;
  cardsLeft: number;
  coinsChange: number;
  place: number;
  bonusNote?: string;
}

export interface Room {
  id: string;
  code: string;
  hostId: string;
  players: Player[];
  maxPlayers: number;
  betAmount: number;
  isPrivate: boolean;
  gameState: GameState | null;
  createdAt: number;
}

// Socket Events
export enum ServerEvent {
  RoomCreated = 'room:created',
  RoomJoined = 'room:joined',
  RoomLeft = 'room:left',
  RoomUpdated = 'room:updated',
  RoomList = 'room:list',
  GameStarted = 'game:started',
  GameStateUpdate = 'game:state',
  GameTurnPlayed = 'game:turn_played',
  GameFinished = 'game:finished',
  TurnTimer = 'game:turn_timer',
  ChatMessage = 'chat:message',
  Error = 'error',
}

export enum ClientEvent {
  CreateRoom = 'room:create',
  JoinRoom = 'room:join',
  LeaveRoom = 'room:leave',
  ListRooms = 'room:list',
  ToggleReady = 'room:ready',
  StartGame = 'game:start',
  PlayCards = 'game:play',
  Pass = 'game:pass',
  SendChat = 'chat:send',
}

export const RANK_NAMES: Record<Rank, string> = {
  [Rank.Three]: '3',
  [Rank.Four]: '4',
  [Rank.Five]: '5',
  [Rank.Six]: '6',
  [Rank.Seven]: '7',
  [Rank.Eight]: '8',
  [Rank.Nine]: '9',
  [Rank.Ten]: '10',
  [Rank.Jack]: 'J',
  [Rank.Queen]: 'Q',
  [Rank.King]: 'K',
  [Rank.Ace]: 'A',
  [Rank.Two]: '2',
};

export const SUIT_SYMBOLS: Record<Suit, string> = {
  [Suit.Spades]: '♠',
  [Suit.Clubs]: '♣',
  [Suit.Diamonds]: '♦',
  [Suit.Hearts]: '♥',
};

export const SUIT_COLORS: Record<Suit, string> = {
  [Suit.Spades]: '#1a1a2e',
  [Suit.Clubs]: '#16213e',
  [Suit.Diamonds]: '#e94560',
  [Suit.Hearts]: '#e94560',
};

export const INITIAL_COINS = 10000;
export const DAILY_BONUS = 10000;
export const BAILOUT_AMOUNT = 5000;
export const BAILOUT_THRESHOLD = 650; // < 50 xu/lá * 13 lá
