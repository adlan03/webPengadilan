import { io } from 'socket.io-client';
import { API_BASE } from './apiClient.js';

class SocketClientService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect() {
    if (this.socket && this.socket.connected) {
      return this.socket;
    }

    const socketUrl = API_BASE || window.location.origin;

    this.socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000
    });

    this.socket.on('connect', () => {
      console.log(`[SocketClient] Connected to server: ${this.socket.id}`);
    });

    this.socket.on('disconnect', (reason) => {
      console.log(`[SocketClient] Disconnected from server: ${reason}`);
    });

    this.socket.on('connect_error', (error) => {
      console.warn(`[SocketClient] Connection error:`, error.message);
    });

    return this.socket;
  }

  getSocket() {
    if (!this.socket) {
      return this.connect();
    }
    return this.socket;
  }

  emit(eventName, data) {
    return new Promise((resolve, reject) => {
      const socket = this.getSocket();
      socket.emit(eventName, data, (response) => {
        if (response && response.error) {
          reject(new Error(response.error));
        } else {
          resolve(response ? response.data : null);
        }
      });
    });
  }

  on(eventName, callback) {
    const socket = this.getSocket();
    socket.on(eventName, callback);
    return () => {
      this.off(eventName, callback);
    };
  }

  off(eventName, callback) {
    if (this.socket && typeof this.socket.off === 'function') {
      this.socket.off(eventName, callback);
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const socketClient = new SocketClientService();
