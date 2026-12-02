import { Server, Socket } from 'socket.io';
import { ClientEvent, Room, ServerEvent } from '../../../shared/types';
import {
  addGameHistory,
  getUserById,
  updateCoins,
  updateUserStats,
} from '../config/database';
import { TienLenGame } from '../game/TienLenGame';
import { AuthPayload } from '../middleware/auth';
import { getPublicRooms, getRoomByPlayerId, sanitizeRoom } from './roomHandler';

export const games = new Map<string, TienLenGame>();
const lastWinnerByRoom = new Map<string, string>();
const turnTimers = new Map<string, NodeJS.Timeout>();
const turnCountdowns = new Map<string, NodeJS.Timeout>();

const TURN_DURATION_SECONDS = 30;

function clearTurnTimer(roomId: string): void {
  const timer = turnTimers.get(roomId);
  if (timer) {
    clearTimeout(timer);
    turnTimers.delete(roomId);
  }
  const countdown = turnCountdowns.get(roomId);
  if (countdown) {
    clearInterval(countdown);
    turnCountdowns.delete(roomId);
  }
}

function startTurnTimer(io: Server, room: Room, game: TienLenGame): void {
  clearTurnTimer(room.id);

  const state = game.getState();
  if (state.phase !== 'playing') return;

  let remaining = TURN_DURATION_SECONDS;

  // Send initial timer
  io.to(room.id).emit(ServerEvent.TurnTimer, { remaining, total: TURN_DURATION_SECONDS });

  // Countdown every second
  const countdownInterval = setInterval(() => {
    remaining -= 1;
    if (remaining >= 0) {
      io.to(room.id).emit(ServerEvent.TurnTimer, { remaining, total: TURN_DURATION_SECONDS });
    }
  }, 1000);
  turnCountdowns.set(room.id, countdownInterval);

  // Auto-pass when timer expires
  const timeout = setTimeout(async () => {
    clearTurnTimer(room.id);
    const currentState = game.getState();
    if (currentState.phase !== 'playing') return;

    const currentPlayer = currentState.players[currentState.currentPlayerIndex];
    if (!currentPlayer) return;

    // If the current player has lastCombo === null (they hold the lead), they must play
    // But we can't auto-play for them, so auto-pass is only valid when there's a lastCombo
    if (currentState.lastCombo !== null && currentState.lastPlayerId !== currentPlayer.id) {
      const result = game.pass(currentPlayer.id);
      if (result.success) {
        room.gameState = result.state;
        await emitPersonalizedGameState(io, room, game, ServerEvent.GameStateUpdate);
        if (result.state.phase === 'finished') {
          await finalizeGame(io, room, game);
        } else {
          startTurnTimer(io, room, game);
        }
      }
    } else {
      // Player holds the lead but timed out - just restart timer for same player
      startTurnTimer(io, room, game);
    }
  }, TURN_DURATION_SECONDS * 1000);
  turnTimers.set(room.id, timeout);
}

async function emitPersonalizedGameState(
  io: Server,
  room: Room,
  game: TienLenGame,
  event: ServerEvent
): Promise<void> {
  const sockets = await io.in(room.id).fetchSockets();
  for (const s of sockets) {
    const u = s.data.user as AuthPayload | undefined;
    if (u) {
      s.emit(event, game.getPlayerState(u.userId));
    }
  }
}

async function finalizeGame(io: Server, room: Room, game: TienLenGame): Promise<void> {
  clearTurnTimer(room.id);
  const finalState = game.getState();

  for (const res of finalState.results) {
    const won = res.place === 1;
    await updateUserStats(res.playerId, won);

    if (res.coinsChange !== 0) {
      const desc = won
        ? `Thắng ván Tiến Lên tại phòng ${room.code}`
        : `Thua ván Tiến Lên tại phòng ${room.code} (còn ${res.cardsLeft} lá)`;
      await updateCoins(res.playerId, res.coinsChange, won ? 'game_win' : 'game_loss', desc);
    }

    const roomPlayer = room.players.find((p) => p.id === res.playerId);
    const updatedUser = await getUserById(res.playerId);
    if (roomPlayer && updatedUser) {
      roomPlayer.coins = updatedUser.coins;
    }
  }

  await addGameHistory(
    room.code,
    finalState.players.map((p) => ({ id: p.id, username: p.username })),
    finalState.results,
    room.betAmount
  );

  if (finalState.winner) {
    lastWinnerByRoom.set(room.id, finalState.winner);
  }

  io.to(room.id).emit(ServerEvent.GameFinished, {
    winner: finalState.winner,
    results: finalState.results,
    bonusNote: finalState.bonusNote,
  });

  // Reset room for next round (keep all remaining players ready so host can deal immediately)
  room.gameState = null;
  room.players.forEach((p) => {
    p.hand = [];
    p.cardCount = 0;
    p.isReady = true;
  });

  games.delete(room.id);
  io.to(room.id).emit(ServerEvent.RoomUpdated, sanitizeRoom(room));
  io.emit(ServerEvent.RoomList, getPublicRooms());
}

export async function handlePlayerLeaveActiveGame(
  io: Server,
  room: Room,
  userId: string
): Promise<void> {
  const game = games.get(room.id);
  if (!game) return;

  if (room.players.length === 0) {
    clearTurnTimer(room.id);
    games.delete(room.id);
    room.gameState = null;
    return;
  }

  const { changed, state } = game.forfeitPlayer(userId);
  if (!changed) return;

  room.gameState = state;
  if (state.phase === 'finished') {
    await finalizeGame(io, room, game);
  } else {
    await emitPersonalizedGameState(io, room, game, ServerEvent.GameStateUpdate);
    startTurnTimer(io, room, game);
  }
}

export function registerGameHandlers(io: Server, socket: Socket): void {
  const user = socket.data.user as AuthPayload;

  socket.on(ClientEvent.StartGame, async () => {
    try {
      const room = getRoomByPlayerId(user.userId);
      if (!room) {
        socket.emit(ServerEvent.Error, { message: 'Bạn chưa ở trong phòng nào' });
        return;
      }

      if (room.hostId !== user.userId) {
        socket.emit(ServerEvent.Error, { message: 'Chỉ chủ phòng mới có thể bắt đầu' });
        return;
      }

      if (room.players.length < 2) {
        socket.emit(ServerEvent.Error, { message: 'Cần ít nhất 2 người chơi để bắt đầu' });
        return;
      }

      const notReady = room.players.filter((p) => p.id !== room.hostId && !p.isReady);
      if (notReady.length > 0) {
        socket.emit(ServerEvent.Error, { message: 'Tất cả người chơi phải sẵn sàng trước khi bắt đầu' });
        return;
      }

      // Refresh coins from DB & verify sufficient funds (at least 13x bet per card)
      const minRequiredCoins = room.betAmount * 13;
      for (const p of room.players) {
        const dbUser = await getUserById(p.id);
        if (!dbUser || dbUser.coins < minRequiredCoins) {
          socket.emit(ServerEvent.Error, {
            message: `${p.username} không đủ ${minRequiredCoins.toLocaleString()} xu để chơi mức ${room.betAmount.toLocaleString()} xu/lá`,
          });
          return;
        }
        p.coins = dbUser.coins;
      }

      const previousWinnerId = lastWinnerByRoom.get(room.id);
      const isFirstGameOfRoom = !previousWinnerId;
      const game = new TienLenGame(
        room.id,
        room.players,
        room.betAmount,
        isFirstGameOfRoom,
        previousWinnerId
      );
      const state = game.startGame();
      room.gameState = state;

      if (state.phase === 'finished') {
        await emitPersonalizedGameState(io, room, game, ServerEvent.GameStarted);
        await finalizeGame(io, room, game);
        return;
      }

      games.set(room.id, game);

      await emitPersonalizedGameState(io, room, game, ServerEvent.GameStarted);
      startTurnTimer(io, room, game);
      io.emit(ServerEvent.RoomList, getPublicRooms());
    } catch (err) {
      console.error('Start game error:', err);
      socket.emit(ServerEvent.Error, { message: 'Không thể bắt đầu ván đấu' });
    }
  });

  socket.on(ClientEvent.PlayCards, async (data: { cardIndices: number[] }) => {
    try {
      const room = getRoomByPlayerId(user.userId);
      if (!room) return;

      const game = games.get(room.id);
      if (!game) {
        socket.emit(ServerEvent.Error, { message: 'Ván đấu không tồn tại' });
        return;
      }

      const result = game.playCards(user.userId, data?.cardIndices || []);
      if (!result.success) {
        socket.emit(ServerEvent.Error, { message: result.error || 'Nước đi không hợp lệ' });
        return;
      }

      room.gameState = result.state;
      await emitPersonalizedGameState(io, room, game, ServerEvent.GameStateUpdate);

      if (result.state.phase === 'finished') {
        clearTurnTimer(room.id);
        await finalizeGame(io, room, game);
      } else {
        startTurnTimer(io, room, game);
      }
    } catch (err) {
      console.error('Play cards error:', err);
      socket.emit(ServerEvent.Error, { message: 'Lỗi khi đánh bài' });
    }
  });

  socket.on(ClientEvent.Pass, async () => {
    try {
      const room = getRoomByPlayerId(user.userId);
      if (!room) return;

      const game = games.get(room.id);
      if (!game) {
        socket.emit(ServerEvent.Error, { message: 'Ván đấu không tồn tại' });
        return;
      }

      const result = game.pass(user.userId);
      if (!result.success) {
        socket.emit(ServerEvent.Error, { message: result.error || 'Không thể bỏ lượt' });
        return;
      }

      room.gameState = result.state;
      await emitPersonalizedGameState(io, room, game, ServerEvent.GameStateUpdate);

      if (result.state.phase !== 'finished') {
        startTurnTimer(io, room, game);
      }
    } catch (err) {
      console.error('Pass error:', err);
      socket.emit(ServerEvent.Error, { message: 'Lỗi khi bỏ lượt' });
    }
  });
}
