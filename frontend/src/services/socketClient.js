import { io } from 'socket.io-client';
import { API_BASE } from './apiClient.js';

function getStoredAuthToken(targetSlug = '') {
  if (typeof sessionStorage === 'undefined') return '';
  try {
    const adminToken = sessionStorage.getItem('ptsp_admin_token');
    if (adminToken) return adminToken;

    let slug = String(targetSlug || '').trim().toLowerCase();
    if (!slug && typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/operator\/([^/?#]+)/i);
      if (m && m[1]) slug = decodeURIComponent(m[1]).toLowerCase();
    }
    if (slug) {
      const perDeskToken = sessionStorage.getItem(`ptsp_operator_token_${slug}`);
      if (perDeskToken) return perDeskToken;
    }
    return sessionStorage.getItem('ptsp_operator_token') || '';
  } catch {
    return '';
  }
}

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
      auth: (cb) => cb({ token: getStoredAuthToken() }),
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
      const targetSlug = data && typeof data === 'object' ? data.slug || '' : '';
      const token = getStoredAuthToken(targetSlug);
      const payload =
        data && typeof data === 'object' && !Array.isArray(data)
          ? { ...data, token }
          : data;
      socket.emit(eventName, payload, (response) => {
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
