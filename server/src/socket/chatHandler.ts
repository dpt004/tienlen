import { Server, Socket } from 'socket.io';
import { ClientEvent, ServerEvent } from '../../../shared/types';
import { getRoomByPlayerId } from './roomHandler';

export function registerChatHandlers(io: Server, socket: Socket): void {
  socket.on(ClientEvent.SendChat, (data: { message: string }) => {
    const user = socket.data.user as { userId: string; username: string };
    if (!user) return;

    const text = (data?.message || '').trim();
    if (!text) return;

    const room = getRoomByPlayerId(user.userId);
    if (!room) return;

    io.to(room.id).emit(ServerEvent.ChatMessage, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: user.userId,
      username: user.username,
      message: text.slice(0, 200),
      timestamp: Date.now(),
    });
  });
}
