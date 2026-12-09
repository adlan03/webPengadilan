import { updateServerTimeOffset } from '../utils/serverTimeSync.js';

const getBaseUrl = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    return window.location.port === '5173' ? `http://${host}:3000` : '';
  }
  return 'http://localhost:3000';
};

export const API_BASE = getBaseUrl();

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  try {
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers = { ...(options.headers || {}) };
    if (!isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (typeof sessionStorage !== 'undefined') {
      const token = sessionStorage.getItem('ptsp_admin_token');
      if (token) {
        headers['X-Admin-Token'] = token;
      }
    }

    const reqStartedAt = Date.now();
    const res = await fetch(url, {
      ...options,
      headers
    });

    const serverTimeHeader = res.headers.get('X-Server-Time');
    if (serverTimeHeader) {
      updateServerTimeOffset(Number(serverTimeHeader), Date.now() - reqStartedAt);
    }

    const data = await res.json();
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `HTTP Error ${res.status}`);
    }
    return data.data !== undefined ? data.data : data;
  } catch (err) {
    console.error(`[API Client Error] ${endpoint}:`, err);
    throw err;
  }
}

export const apiClient = {
  async getSettings() {
    return request('/api/settings');
  },

  async updateSettings(settings) {
    return request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });
  },

  async getFrames() {
    return request('/api/frames');
  },

  async getFrame(slug) {
    return request(`/api/frames/${slug}`);
  },

  async verifyLoketPin(slug, pin) {
    return request(`/api/frames/${slug}/verify-pin`, {
      method: 'POST',
      body: JSON.stringify({ pin })
    });
  },

  async updateFrame(slug, frameData) {
    return request(`/api/frames/${slug}`, {
      method: 'PUT',
      body: JSON.stringify(frameData)
    });
  },

  async callNextQueue(slug) {
    return request(`/api/frames/${slug}/call-next`, {
      method: 'POST'
    });
  },

  async recallQueue(slug) {
    return request(`/api/frames/${slug}/recall`, {
      method: 'POST'
    });
  },

  async setQueue(slug, data = {}) {
    return request(`/api/frames/${slug}/set-queue`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async bulkSetQueueDigits(queueDigits) {
    return request('/api/frames/bulk/queue-digits', {
      method: 'POST',
      body: JSON.stringify({ queueDigits })
    });
  },

  async resetQueue(slug) {
    return request(`/api/frames/${slug}/reset-queue`, {
      method: 'POST'
    });
  },

  async toggleRest(slug, { isRest, restReturnTime }) {
    return request(`/api/frames/${slug}/toggle-rest`, {
      method: 'POST',
      body: JSON.stringify({ isRest, restReturnTime })
    });
  },

  async setLoketStatus(slug, { status, restReturnTime }) {
    return request(`/api/frames/${slug}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, restReturnTime })
    });
  },

  async bulkSetStatus(status, restReturnTime) {
    return request('/api/frames/bulk/status', {
      method: 'POST',
      body: JSON.stringify({ status, restReturnTime })
    });
  },

  async bulkRest(isRest, restReturnTime) {
    return request('/api/frames/bulk/rest', {
      method: 'POST',
      body: JSON.stringify({ isRest, restReturnTime })
    });
  },

  async bulkResetQueues() {
    return request('/api/frames/bulk/reset', {
      method: 'POST'
    });
  },

  async uploadImage(file, { type = 'general', frameSlug = '' } = {}) {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('type', type);
    if (frameSlug) {
      formData.append('frameSlug', frameSlug);
    }

    const url = `${API_BASE}/api/upload`;
    const res = await fetch(url, {
      method: 'POST',
      body: formData
    });

    const data = await res.json();
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `Upload failed with status ${res.status}`);
    }
    return data;
  },

  async resetFrameImage(slug, type) {
    return request(`/api/frames/${slug}/reset-image`, {
      method: 'POST',
      body: JSON.stringify({ type })
    });
  },

  async uploadGalleryMedia(slug, files) {
    const formData = new FormData();
    Array.from(files || []).forEach((file) => {
      formData.append('media', file);
    });

    const url = `${API_BASE}/api/frames/${encodeURIComponent(slug)}/gallery`;
    const res = await fetch(url, {
      method: 'POST',
      body: formData
    });

    const data = await res.json();
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `Upload galeri gagal (HTTP ${res.status})`);
    }
    return data.data !== undefined ? data.data : data;
  },

  async toggleGalleryItem(slug, itemId, updates) {
    return request(`/api/frames/${encodeURIComponent(slug)}/gallery/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  },

  async reorderGallery(slug, orderedIds) {
    return request(`/api/frames/${encodeURIComponent(slug)}/gallery/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedIds })
    });
  },

  async deleteGalleryItem(slug, itemId) {
    return request(`/api/frames/${encodeURIComponent(slug)}/gallery/${encodeURIComponent(itemId)}`, {
      method: 'DELETE'
    });
  },

  async verifyAdminPassword(password) {
    const res = await request('/api/admin/verify', {
      method: 'POST',
      body: JSON.stringify({ password })
    });
    if (res && res.token && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('ptsp_admin_token', res.token);
    }
    return res;
  },

  async getTickets(slug = '') {
    const query = slug ? `?slug=${encodeURIComponent(slug)}` : '';
    return request(`/api/tickets${query}`);
  },

  async createTicket({ visitorName, whatsapp, frameSlug, photoUrl = '' }) {
    return request('/api/tickets', {
      method: 'POST',
      body: JSON.stringify({ visitorName, whatsapp, frameSlug, photoUrl })
    });
  },

  async deleteTicket(id) {
    return request(`/api/tickets/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  async clearTickets(frameSlug = '') {
    return request('/api/tickets/reset', {
      method: 'POST',
      body: JSON.stringify({ frameSlug })
    });
  },

  async jumpCallTicket(slug, ticketId) {
    return request(`/api/frames/${encodeURIComponent(slug)}/jump-call`, {
      method: 'POST',
      body: JSON.stringify({ ticketId })
    });
  },

  async startLoketService(slug, ticketId = null) {
    return request(`/api/frames/${encodeURIComponent(slug)}/service/start`, {
      method: 'POST',
      body: JSON.stringify({ ticketId })
    });
  },

  async stopLoketService(slug) {
    return request(`/api/frames/${encodeURIComponent(slug)}/service/stop`, {
      method: 'POST'
    });
  },

  async setFrameVisibility(slug, enabled) {
    return request(`/api/frames/${encodeURIComponent(slug)}/visibility`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled: Boolean(enabled) })
    });
  },

  async createCustomFrame({ title = '', subCategory = '', serviceName = '', code = '', pin = '' }) {
    return request('/api/frames', {
      method: 'POST',
      body: JSON.stringify({ title, subCategory, serviceName, code, pin })
    });
  },

  async deleteCustomFrame(slug) {
    return request(`/api/frames/${encodeURIComponent(slug)}`, {
      method: 'DELETE'
    });
  },

  resolveAssetUrl(path) {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
      return path;
    }
    return `${API_BASE}${path}`;
  }
};
