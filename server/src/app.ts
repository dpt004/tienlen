import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Server } from 'socket.io';
import { ServerEvent } from '../../shared/types';
import { initDatabase } from './config/database';
import { AuthPayload, socketAuthMiddleware } from './middleware/auth';
import authRoutes from './routes/auth';
import coinsRoutes from './routes/coins';
import gameRoutes from './routes/game';
import { registerChatHandlers } from './socket/chatHandler';
import { games, registerGameHandlers } from './socket/gameHandler';
import {
  getRoomByPlayerId,
  handleLeaveRoom,
  registerRoomHandlers,
  sanitizeRoom,
} from './socket/roomHandler';

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;

initDatabase()
  .then(() => {
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🃏 Tiến Lên Server đang chạy tại http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ Database init failed:', err);
    process.exit(1);
  });

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', game: 'Tiến Lên Miền Nam' });
});

app.use('/api/auth', authRoutes);
app.use('/api/coins', coinsRoutes);
app.use('/api/game', gameRoutes);

// Serve PWA / Expo Web build if present (for iOS Safari Add to Home Screen & Android Chrome)
const webDistPath = path.resolve(process.cwd(), '../mobile/dist');
if (fs.existsSync(webDistPath)) {
  app.use(express.static(webDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(webDistPath, 'index.html'));
  });
  console.log('🌐 Serving mobile web/PWA build from', webDistPath);
}

io.use(socketAuthMiddleware);

io.on('connection', (socket) => {
  const user = socket.data.user as AuthPayload;
  console.log(`🔌 Connected: ${user.username} (${user.userId})`);

  // Re-attach to active room if reconnecting
  const existingRoom = getRoomByPlayerId(user.userId);
  if (existingRoom) {
    socket.join(existingRoom.id);
    const p = existingRoom.players.find((pl) => pl.id === user.userId);
    if (p) p.isConnected = true;
    io.to(existingRoom.id).emit(ServerEvent.RoomUpdated, sanitizeRoom(existingRoom));
    const activeGame = games.get(existingRoom.id);
    if (activeGame) {
      socket.emit(ServerEvent.GameStateUpdate, activeGame.getPlayerState(user.userId));
    }
  }

  registerRoomHandlers(io, socket);
  registerGameHandlers(io, socket);
  registerChatHandlers(io, socket);

  socket.on('disconnect', () => {
    console.log(`❌ Disconnected: ${user.username}`);
    const room = getRoomByPlayerId(user.userId);
    if (!room) return;

    const activeGame = games.get(room.id);
    if (activeGame) {
      // Keep player in active game so they can reconnect
      const p = room.players.find((pl) => pl.id === user.userId);
      if (p) p.isConnected = false;
      io.to(room.id).emit(ServerEvent.RoomUpdated, sanitizeRoom(room));
    } else {
      handleLeaveRoom(io, socket, user.userId);
    }
  });
});

// Server started after initDatabase()
