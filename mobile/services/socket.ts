import { io, Socket } from 'socket.io-client';
import { getServerUrl } from './api';

let socketInstance: Socket | null = null;

export function initSocket(token: string): Socket {
  if (socketInstance) {
    socketInstance.disconnect();
  }

  socketInstance = io(getServerUrl(), {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  return socketInstance;
}

export function getSocket(): Socket | null {
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
