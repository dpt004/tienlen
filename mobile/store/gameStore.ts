import { create } from 'zustand';
import {
  Card,
  CardCombo,
  ClientEvent,
  GameResult,
  GameState,
  Room,
  ServerEvent,
} from '../../shared/types';
import { getSocket } from '../services/socket';
import {
  evaluateSelectedPlay,
  findAllValidMoves,
  findMoveWithCard,
  sortByRank,
  sortSmart,
} from '../utils/cardHelper';
import { useAuthStore } from './authStore';

export interface ChatMsg {
  id: string;
  userId: string;
  username: string;
  message: string;
  timestamp: number;
}

export type SortMode = 'rank' | 'smart';

function applyHandSort(
  state: GameState,
  myId: string | undefined,
  mode: SortMode
): {
  displayState: GameState;
  serverHand: Card[];
} {
  const me = state.players.find((p) => p.id === myId);
  const serverHand = me ? [...me.hand] : [];
  if (!me) return { displayState: state, serverHand };

  const sortedHand = mode === 'smart' ? sortSmart(serverHand) : sortByRank(serverHand);
  return {
    serverHand,
    displayState: {
      ...state,
      players: state.players.map((p) =>
        p.id === myId ? { ...p, hand: sortedHand } : p
      ),
    },
  };
}

function getAutoSuggestedIndices(
  state: GameState,
  myId: string | undefined
): { indices: number[]; isAuto: boolean } {
  if (!myId || state.phase !== 'playing') return { indices: [], isAuto: false };
  const currentTurnId = state.players[state.currentPlayerIndex]?.id;
  if (currentTurnId !== myId || !state.lastCombo) return { indices: [], isAuto: false };

  const me = state.players.find((p) => p.id === myId);
  if (!me || me.hand.length === 0) return { indices: [], isAuto: false };

  const moves = findAllValidMoves(me.hand, state.lastCombo, state.isFirstTurn, true);
  if (moves.length === 0) return { indices: [], isAuto: false };
  return { indices: moves[0], isAuto: true };
}

interface GameStore {
  rooms: Room[];
  currentRoom: Room | null;
  gameState: GameState | null;
  prevCombo: CardCombo | null;
  serverHand: Card[];
  sortMode: SortMode;
  selectedCardIndices: number[];
  isAutoSuggested: boolean;
  chatMessages: ChatMsg[];
  lastError: string | null;
  gameFinishedInfo: { winner: string | null; results: GameResult[]; bonusNote?: string } | null;
  turnTimeRemaining: number;
  turnTimeTotal: number;

  fetchRooms: () => void;
  createRoom: (betAmount: number, isPrivate: boolean, maxPlayers: number) => void;
  joinRoom: (code: string) => void;
  leaveRoom: () => void;
  toggleReady: () => void;
  sendChat: (message: string) => void;

  startGame: () => void;
  toggleCardSelection: (index: number) => void;
  clearSelection: () => void;
  toggleSortHand: () => void;
  playCards: () => void;
  pass: () => void;
  clearError: () => void;
  clearFinishedInfo: () => void;

  setupSocketListeners: () => void;
  cleanupSocketListeners: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  rooms: [],
  currentRoom: null,
  gameState: null,
  prevCombo: null,
  serverHand: [],
  sortMode: 'rank',
  selectedCardIndices: [],
  isAutoSuggested: false,
  chatMessages: [],
  lastError: null,
  gameFinishedInfo: null,
  turnTimeRemaining: 30,
  turnTimeTotal: 30,

  fetchRooms: () => {
    getSocket()?.emit(ClientEvent.ListRooms);
  },

  createRoom: (betAmount, isPrivate, maxPlayers) => {
    const socket = getSocket();
    if (!socket) {
      set({ lastError: 'Chưa kết nối tới máy chủ. Vui lòng thử lại.' });
      return;
    }
    socket.emit(ClientEvent.CreateRoom, { betAmount, isPrivate, maxPlayers });
  },

  joinRoom: (code) => {
    const socket = getSocket();
    if (!socket) {
      set({ lastError: 'Chưa kết nối tới máy chủ. Vui lòng thử lại.' });
      return;
    }
    socket.emit(ClientEvent.JoinRoom, { code: code.trim().toUpperCase() });
  },

  leaveRoom: () => {
    getSocket()?.emit(ClientEvent.LeaveRoom);
    set({
      currentRoom: null,
      gameState: null,
      prevCombo: null,
      serverHand: [],
      selectedCardIndices: [],
      isAutoSuggested: false,
      chatMessages: [],
      gameFinishedInfo: null,
    });
  },

  toggleReady: () => {
    getSocket()?.emit(ClientEvent.ToggleReady);
  },

  sendChat: (message) => {
    const trimmed = message.trim();
    if (!trimmed) return;
    getSocket()?.emit(ClientEvent.SendChat, { message: trimmed });
  },

  startGame: () => {
    getSocket()?.emit(ClientEvent.StartGame);
  },

  toggleCardSelection: (index) => {
    const { selectedCardIndices, isAutoSuggested, gameState } = get();
    const myId = useAuthStore.getState().user?.id;
    const me = gameState?.players.find((p) => p.id === myId);
    const isMyTurn = gameState?.players[gameState.currentPlayerIndex]?.id === myId;

    // If tapping a card right after auto-suggestion (or starting fresh when lastCombo needs multi-cards),
    // automatically pick a valid combo containing that tapped card if possible.
    if (
      gameState &&
      me &&
      gameState.lastCombo &&
      (isAutoSuggested || selectedCardIndices.length === 0) &&
      !selectedCardIndices.includes(index)
    ) {
      const smartMove = findMoveWithCard(
        me.hand,
        index,
        gameState.lastCombo,
        gameState.isFirstTurn,
        isMyTurn
      );
      if (smartMove && smartMove.length > 1) {
        set({ selectedCardIndices: smartMove, isAutoSuggested: false });
        return;
      }
      if (isAutoSuggested) {
        set({ selectedCardIndices: [index], isAutoSuggested: false });
        return;
      }
    }

    if (selectedCardIndices.includes(index)) {
      set({
        selectedCardIndices: selectedCardIndices.filter((i) => i !== index),
        isAutoSuggested: false,
      });
    } else {
      set({
        selectedCardIndices: [...selectedCardIndices, index],
        isAutoSuggested: false,
      });
    }
  },

  clearSelection: () => set({ selectedCardIndices: [], isAutoSuggested: false }),

  toggleSortHand: () => {
    const { gameState, sortMode } = get();
    const myId = useAuthStore.getState().user?.id;
    const nextMode: SortMode = sortMode === 'rank' ? 'smart' : 'rank';

    if (!gameState || !myId) {
      set({ sortMode: nextMode });
      return;
    }

    const me = gameState.players.find((p) => p.id === myId);
    if (!me) return;

    const sortedHand = nextMode === 'smart' ? sortSmart(me.hand) : sortByRank(me.hand);
    const updatedState: GameState = {
      ...gameState,
      players: gameState.players.map((p) =>
        p.id === myId ? { ...p, hand: sortedHand } : p
      ),
    };
    const auto = getAutoSuggestedIndices(updatedState, myId);
    set({
      sortMode: nextMode,
      selectedCardIndices: auto.indices,
      isAutoSuggested: auto.isAuto,
      gameState: updatedState,
    });
  },

  playCards: () => {
    const { selectedCardIndices, gameState, serverHand } = get();
    const myId = useAuthStore.getState().user?.id;
    if (selectedCardIndices.length === 0 || !gameState || !myId) return;

    const me = gameState.players.find((p) => p.id === myId);
    if (!me) return;

    const isMyTurn = gameState.players[gameState.currentPlayerIndex]?.id === myId;
    const evaluation = evaluateSelectedPlay(
      me.hand,
      selectedCardIndices,
      gameState.lastCombo,
      gameState.lastPlayerId,
      myId,
      gameState.isFirstTurn,
      isMyTurn
    );
    if (!evaluation.isValid) return;

    const mappedIndices = selectedCardIndices
      .map((dispIdx) => {
        const card = me.hand[dispIdx];
        if (!card) return -1;
        return serverHand.findIndex(
          (sc) => sc.rank === card.rank && sc.suit === card.suit
        );
      })
      .filter((idx) => idx !== -1);

    if (mappedIndices.length !== selectedCardIndices.length) return;
    getSocket()?.emit(ClientEvent.PlayCards, { cardIndices: mappedIndices });
  },

  pass: () => {
    getSocket()?.emit(ClientEvent.Pass);
    set({ selectedCardIndices: [], isAutoSuggested: false });
  },

  clearError: () => set({ lastError: null }),

  clearFinishedInfo: () =>
    set({
      gameFinishedInfo: null,
      gameState: null,
      prevCombo: null,
      serverHand: [],
      isAutoSuggested: false,
    }),

  setupSocketListeners: () => {
    const socket = getSocket();
    if (!socket) return;

    get().cleanupSocketListeners();

    socket.on(ServerEvent.RoomList, (rooms: Room[]) => {
      set({ rooms });
    });

    socket.on(ServerEvent.RoomCreated, (room: Room) => {
      set({ currentRoom: room, chatMessages: [], gameFinishedInfo: null });
    });

    socket.on(ServerEvent.RoomJoined, (room: Room) => {
      set({ currentRoom: room, chatMessages: [], gameFinishedInfo: null });
    });

    socket.on(ServerEvent.RoomUpdated, (room: Room) => {
      const current = get().currentRoom;
      if (current && current.id === room.id) {
        set({ currentRoom: room });
        const myId = useAuthStore.getState().user?.id;
        const meInRoom = room.players.find((p) => p.id === myId);
        if (meInRoom) {
          useAuthStore.getState().updateCoins(meInRoom.coins);
        }
      }
    });

    socket.on(ServerEvent.RoomLeft, () => {
      set({
        currentRoom: null,
        gameState: null,
        prevCombo: null,
        serverHand: [],
        selectedCardIndices: [],
        isAutoSuggested: false,
        chatMessages: [],
        gameFinishedInfo: null,
      });
    });

    socket.on(ServerEvent.GameStarted, (rawState: GameState) => {
      const myId = useAuthStore.getState().user?.id;
      const { displayState, serverHand } = applyHandSort(rawState, myId, get().sortMode);
      const auto = getAutoSuggestedIndices(displayState, myId);
      set({
        gameState: displayState,
        prevCombo: null,
        serverHand,
        selectedCardIndices: auto.indices,
        isAutoSuggested: auto.isAuto,
        gameFinishedInfo: null,
      });
    });

    socket.on(ServerEvent.GameStateUpdate, (rawState: GameState) => {
      const myId = useAuthStore.getState().user?.id;
      const prevLast = get().gameState?.lastCombo || null;
      const comboChanged =
        rawState.lastCombo !== null &&
        JSON.stringify(rawState.lastCombo) !== JSON.stringify(prevLast);

      const { displayState, serverHand } = applyHandSort(rawState, myId, get().sortMode);
      const auto = getAutoSuggestedIndices(displayState, myId);
      set({
        gameState: displayState,
        prevCombo: rawState.lastCombo === null ? null : comboChanged ? prevLast : get().prevCombo,
        serverHand,
        selectedCardIndices: auto.indices,
        isAutoSuggested: auto.isAuto,
      });
    });

    socket.on(
      ServerEvent.GameFinished,
      (payload: { winner: string | null; results: GameResult[]; bonusNote?: string }) => {
        set({ gameFinishedInfo: payload, turnTimeRemaining: 30 });
        useAuthStore.getState().refreshUser();
      }
    );

    socket.on(ServerEvent.TurnTimer, (payload: { remaining: number; total: number }) => {
      set({
        turnTimeRemaining: payload.remaining,
        turnTimeTotal: payload.total || 30,
      });
    });

    socket.on(ServerEvent.ChatMessage, (msg: ChatMsg) => {
      set((state) => ({
        chatMessages: [...state.chatMessages.slice(-49), msg],
      }));
    });

    socket.on(ServerEvent.Error, (err: { message?: string }) => {
      if (err?.message) {
        const silentPlayErrors = [
          'Bộ bài đánh không hợp lệ',
          'Bài đánh không lớn hơn bài trên bàn',
          'Lượt đầu tiên phải đánh có lá 3♠',
          'Chưa đến lượt của bạn',
          'Bạn đã bỏ lượt ở vòng này',
          'Vui lòng chọn lá bài để đánh',
        ];
        if (silentPlayErrors.includes(err.message)) return;
        set({ lastError: err.message });
      }
    });
  },

  cleanupSocketListeners: () => {
    const socket = getSocket();
    if (!socket) return;
    socket.off(ServerEvent.RoomList);
    socket.off(ServerEvent.RoomCreated);
    socket.off(ServerEvent.RoomJoined);
    socket.off(ServerEvent.RoomUpdated);
    socket.off(ServerEvent.RoomLeft);
    socket.off(ServerEvent.GameStarted);
    socket.off(ServerEvent.GameStateUpdate);
    socket.off(ServerEvent.GameFinished);
    socket.off(ServerEvent.TurnTimer);
    socket.off(ServerEvent.ChatMessage);
    socket.off(ServerEvent.Error);
  },
}));
