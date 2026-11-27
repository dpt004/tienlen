import { Server, Socket } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import { ClientEvent, Player, Room, ServerEvent } from '../../../shared/types';
import { getUserById } from '../config/database';
import { AuthPayload } from '../middleware/auth';

export const rooms = new Map<string, Room>();
const playerRoomMap = new Map<string, string>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function getUniqueRoomCode(): string {
  let code = generateRoomCode();
  const existing = new Set(Array.from(rooms.values()).map((r) => r.code));
  while (existing.has(code)) {
    code = generateRoomCode();
  }
  return code;
}

export function sanitizeRoom(room: Room): Room {
  return {
    ...room,
    players: room.players.map((p) => ({
      ...p,
      hand: [],
      cardCount: p.hand.length,
    })),
    gameState: room.gameState
      ? {
          ...room.gameState,
          players: room.gameState.players.map((p) => ({
            ...p,
            hand: [],
            cardCount: p.hand.length,
          })),
        }
      : null,
  };
}

export function getPublicRooms(): Room[] {
  return Array.from(rooms.values())
    .filter((r) => !r.isPrivate && (!r.gameState || r.gameState.phase !== 'playing'))
    .map(sanitizeRoom);
}

export function getRoomByPlayerId(userId: string): Room | undefined {
  const roomId = playerRoomMap.get(userId);
  if (!roomId) return undefined;
  return rooms.get(roomId);
}

export function clearPlayerFromRoomMap(userId: string): void {
  playerRoomMap.delete(userId);
}

export function handleLeaveRoom(io: Server, socket: Socket, userId: string): void {
  const room = getRoomByPlayerId(userId);
  if (!room) return;

  room.players = room.players.filter((p) => p.id !== userId);
  playerRoomMap.delete(userId);
  socket.leave(room.id);
  socket.emit(ServerEvent.RoomLeft, { roomId: room.id });

  if (room.players.length === 0) {
    rooms.delete(room.id);
  } else {
    if (room.hostId === userId) {
      room.hostId = room.players[0].id;
      room.players[0].isReady = true;
    }
    io.to(room.id).emit(ServerEvent.RoomUpdated, sanitizeRoom(room));
  }

  io.emit(ServerEvent.RoomList, getPublicRooms());
}

export function registerRoomHandlers(io: Server, socket: Socket): void {
  const user = socket.data.user as AuthPayload;

  socket.on(ClientEvent.ListRooms, () => {
    socket.emit(ServerEvent.RoomList, getPublicRooms());
  });

  socket.on(
    ClientEvent.CreateRoom,
    async (data: { betAmount?: number; isPrivate?: boolean; maxPlayers?: number }) => {
      try {
        // Leave existing room if any
        if (playerRoomMap.has(user.userId)) {
          handleLeaveRoom(io, socket, user.userId);
        }

        const dbUser = await getUserById(user.userId);
        if (!dbUser) {
          socket.emit(ServerEvent.Error, { message: 'Không tìm thấy tài khoản' });
          return;
        }

        const rawBet = data?.betAmount !== undefined ? Number(data.betAmount) : 50;
        if (!Number.isFinite(rawBet) || rawBet < 50 || rawBet > 50000 || rawBet % 50 !== 0) {
          socket.emit(ServerEvent.Error, {
            message: 'Mức cược mỗi lá phải là bội số của 50 (từ 50 đến 50,000 xu)',
          });
          return;
        }
        const betAmount = rawBet;
        const maxPlayers = Math.max(2, Math.min(4, Number(data?.maxPlayers) || 4));
        const isPrivate = Boolean(data?.isPrivate);

        const minRequiredCoins = betAmount * 13;
        if (dbUser.coins < minRequiredCoins) {
          socket.emit(ServerEvent.Error, {
            message: `Cược ${betAmount.toLocaleString()} xu/lá cần ít nhất ${minRequiredCoins.toLocaleString()} xu để tạo phòng`,
          });
          return;
        }

        const hostPlayer: Player = {
          id: user.userId,
          username: dbUser.username,
          avatarUrl: dbUser.avatar_url || undefined,
          coins: dbUser.coins,
          hand: [],
          cardCount: 0,
          isReady: true,
          isConnected: true,
        };

        const room: Room = {
          id: uuidv4(),
          code: getUniqueRoomCode(),
          hostId: user.userId,
          players: [hostPlayer],
          maxPlayers,
          betAmount,
          isPrivate,
          gameState: null,
          createdAt: Date.now(),
        };

        rooms.set(room.id, room);
        playerRoomMap.set(user.userId, room.id);
        socket.join(room.id);

        socket.emit(ServerEvent.RoomCreated, sanitizeRoom(room));
        io.emit(ServerEvent.RoomList, getPublicRooms());
      } catch (err) {
        console.error('Create room error:', err);
        socket.emit(ServerEvent.Error, { message: 'Không thể tạo phòng' });
      }
    }
  );

  socket.on(ClientEvent.JoinRoom, async (data: { code?: string; roomId?: string }) => {
    try {
      const code = String(data?.code || '').trim().toUpperCase();
      const targetRoom =
        (data?.roomId ? rooms.get(data.roomId) : undefined) ||
        Array.from(rooms.values()).find((r) => r.code === code);

      if (!targetRoom) {
        socket.emit(ServerEvent.Error, { message: 'Không tìm thấy phòng chơi' });
        return;
      }

      const existingPlayer = targetRoom.players.find((p) => p.id === user.userId);
      if (existingPlayer) {
        existingPlayer.isConnected = true;
        playerRoomMap.set(user.userId, targetRoom.id);
        socket.join(targetRoom.id);
        socket.emit(ServerEvent.RoomJoined, sanitizeRoom(targetRoom));
        io.to(targetRoom.id).emit(ServerEvent.RoomUpdated, sanitizeRoom(targetRoom));
        return;
      }

      if (playerRoomMap.has(user.userId)) {
        handleLeaveRoom(io, socket, user.userId);
      }

      if (targetRoom.gameState && targetRoom.gameState.phase === 'playing') {
        socket.emit(ServerEvent.Error, { message: 'Phòng đang trong ván đấu' });
        return;
      }

      if (targetRoom.players.length >= targetRoom.maxPlayers) {
        socket.emit(ServerEvent.Error, { message: 'Phòng đã đầy' });
        return;
      }

      const dbUser = await getUserById(user.userId);
      if (!dbUser) {
        socket.emit(ServerEvent.Error, { message: 'Không tìm thấy tài khoản' });
        return;
      }

      const minRequiredCoins = targetRoom.betAmount * 13;
      if (dbUser.coins < minRequiredCoins) {
        socket.emit(ServerEvent.Error, {
          message: `Cược ${targetRoom.betAmount.toLocaleString()} xu/lá cần ít nhất ${minRequiredCoins.toLocaleString()} xu để vào phòng`,
        });
        return;
      }

      const newPlayer: Player = {
        id: user.userId,
        username: dbUser.username,
        avatarUrl: dbUser.avatar_url || undefined,
        coins: dbUser.coins,
        hand: [],
        cardCount: 0,
        isReady: false,
        isConnected: true,
      };

      targetRoom.players.push(newPlayer);
      playerRoomMap.set(user.userId, targetRoom.id);
      socket.join(targetRoom.id);

      socket.emit(ServerEvent.RoomJoined, sanitizeRoom(targetRoom));
      io.to(targetRoom.id).emit(ServerEvent.RoomUpdated, sanitizeRoom(targetRoom));
      io.emit(ServerEvent.RoomList, getPublicRooms());
    } catch (err) {
      console.error('Join room error:', err);
      socket.emit(ServerEvent.Error, { message: 'Không thể vào phòng' });
    }
  });

  socket.on(ClientEvent.LeaveRoom, () => {
    handleLeaveRoom(io, socket, user.userId);
  });

  socket.on(ClientEvent.ToggleReady, () => {
    const room = getRoomByPlayerId(user.userId);
    if (!room) return;

    const player = room.players.find((p) => p.id === user.userId);
    if (!player) return;

    if (room.hostId === user.userId) {
      player.isReady = true;
    } else {
      player.isReady = !player.isReady;
    }

    io.to(room.id).emit(ServerEvent.RoomUpdated, sanitizeRoom(room));
  });
}
