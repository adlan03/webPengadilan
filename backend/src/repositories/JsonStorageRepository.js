import fs from 'fs/promises';
import { existsSync } from 'fs';
import { config } from '../config/index.js';

class AsyncLock {
  constructor() {
    this.queue = Promise.resolve();
  }

  acquire(fn) {
    const result = this.queue.then(() => fn());
    this.queue = result.catch(() => {});
    return result;
  }
}

export class JsonStorageRepository {
  constructor(filePath = config.dataPath) {
    this.filePath = filePath;
    this.lock = new AsyncLock();
  }

  async readAll() {
    try {
      if (!existsSync(this.filePath)) {
        const bakPath = `${this.filePath}.bak`;
        if (existsSync(bakPath)) {
          await fs.copyFile(bakPath, this.filePath);
        } else {
          throw new Error(`Data file not found at ${this.filePath}`);
        }
      }
      const raw = await fs.readFile(this.filePath, 'utf-8');
      return JSON.parse(raw);
    } catch (error) {
      console.error('[JsonStorageRepository] Error reading JSON, attempting backup recovery:', error.message);
      const bakPath = `${this.filePath}.bak`;
      if (existsSync(bakPath)) {
        try {
          const rawBak = await fs.readFile(bakPath, 'utf-8');
          const parsed = JSON.parse(rawBak);
          await fs.copyFile(bakPath, this.filePath);
          console.log('[JsonStorageRepository] Successfully restored data.json from backup.');
          return parsed;
        } catch (bakErr) {
          console.error('[JsonStorageRepository] Backup restoration failed:', bakErr.message);
        }
      }
      throw error;
    }
  }

  async _writeUnlocked(data) {
    const tmpPath = `${this.filePath}.tmp`;
    const bakPath = `${this.filePath}.bak`;
    const jsonString = JSON.stringify(data, null, 2);
    const retryableCodes = new Set(['EPERM', 'EBUSY', 'EACCES', 'UNKNOWN']);

    const retryFs = async (op) => {
      let lastErr = null;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        try {
          return await op();
        } catch (err) {
          lastErr = err;
          if (!retryableCodes.has(err?.code) || attempt === 5) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
        }
      }
      throw lastErr;
    };

    // 1. Tulis ke file temporer terlebih dahulu
    await retryFs(() => fs.writeFile(tmpPath, jsonString, 'utf-8'));

    // 2. Buat salinan cadangan (backup) jika file asli ada
    try {
      if (existsSync(this.filePath)) {
        await retryFs(() => fs.copyFile(this.filePath, bakPath));
      }
    } catch (e) {
      console.debug('[JsonStorageRepository] Backup notice:', e.message);
    }

    // 3. Rename secara atomik (dengan retry & fallback aman untuk NTFS Windows)
    try {
      await retryFs(() => fs.rename(tmpPath, this.filePath));
    } catch (renameErr) {
      if (retryableCodes.has(renameErr?.code)) {
        await retryFs(() => fs.writeFile(this.filePath, jsonString, 'utf-8'));
        await fs.unlink(tmpPath).catch(() => {});
      } else {
        throw renameErr;
      }
    }
    return data;
  }

  async writeAll(data) {
    return this.lock.acquire(async () => {
      return await this._writeUnlocked(data);
    });
  }

  async getSettings() {
    const data = await this.readAll();
    return data.settings || {};
  }

  async updateSettings(partialSettings) {
    return await this.mutateDataAtomic((data) => {
      data.settings = { ...data.settings, ...partialSettings };
      return data.settings;
    });
  }

  async getFrames() {
    const data = await this.readAll();
    return data.frames || [];
  }

  async getFrameBySlug(slug) {
    const frames = await this.getFrames();
    return frames.find((f) => f.slug === slug || f.id === slug) || null;
  }

  async updateFrame(slug, updates) {
    return await this.mutateDataAtomic((data) => {
      const index = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (index === -1) {
        throw new Error(`Frame with slug/id '${slug}' not found.`);
      }

      const existing = data.frames[index];
      const updatedOfficer = updates.officer
        ? { ...existing.officer, ...updates.officer }
        : existing.officer;

      data.frames[index] = {
        ...existing,
        ...updates,
        officer: updatedOfficer
      };

      return data.frames[index];
    });
  }

  async updateAllFrames(updaterFn) {
    return await this.mutateDataAtomic((data) => {
      data.frames = data.frames.map((frame, index) => updaterFn(frame, index));
      return data.frames;
    });
  }

  async getTickets() {
    const data = await this.readAll();
    return Array.isArray(data.tickets) ? data.tickets : [];
  }

  async createTicketAtomic(builderFn) {
    return this.lock.acquire(async () => {
      const data = await this.readAll();
      if (!Array.isArray(data.tickets)) {
        data.tickets = [];
      }

      const ticket = builderFn(data);
      data.tickets.unshift(ticket);
      if (data.tickets.length > 1000) {
        data.tickets = data.tickets.slice(0, 1000);
      }

      await this._writeUnlocked(data);
      return ticket;
    });
  }

  async deleteTicket(id) {
    return this.lock.acquire(async () => {
      const data = await this.readAll();
      if (!Array.isArray(data.tickets)) return false;
      const before = data.tickets.length;
      data.tickets = data.tickets.filter((t) => t.id !== id);
      if (data.tickets.length === before) return false;
      await this._writeUnlocked(data);
      return true;
    });
  }

  async clearTickets(frameSlug = null) {
    return this.lock.acquire(async () => {
      const data = await this.readAll();
      if (!Array.isArray(data.tickets)) {
        data.tickets = [];
      } else if (frameSlug) {
        data.tickets = data.tickets.filter((t) => t.frameSlug !== frameSlug);
      } else {
        data.tickets = [];
      }
      await this._writeUnlocked(data);
      return true;
    });
  }

  async mutateDataAtomic(mutatorFn) {
    return this.lock.acquire(async () => {
      const data = await this.readAll();
      if (!Array.isArray(data.frames)) data.frames = [];
      if (!Array.isArray(data.tickets)) data.tickets = [];

      const result = mutatorFn(data);
      await this._writeUnlocked(data);
      return result;
    });
  }

  async recordServiceLog(entry) {
    return await this.mutateDataAtomic((data) => {
      if (!Array.isArray(data.serviceLogs)) data.serviceLogs = [];
      const record = {
        id: Date.now(),
        ...entry,
        createdAt: new Date().toISOString()
      };
      data.serviceLogs.unshift(record);
      if (data.serviceLogs.length > 2000) {
        data.serviceLogs = data.serviceLogs.slice(0, 2000);
      }
      return record;
    });
  }

  async getServiceLogs({ slug = '', dateKey = '', dateFrom = '', dateTo = '', limit = 500 } = {}) {
    const data = await this.readAll();
    let logs = Array.isArray(data.serviceLogs) ? data.serviceLogs : [];
    if (slug) logs = logs.filter((l) => l.frameSlug === slug);
    if (dateKey) logs = logs.filter((l) => l.dateKey === dateKey);
    if (dateFrom) logs = logs.filter((l) => (l.dateKey || '') >= dateFrom);
    if (dateTo) logs = logs.filter((l) => (l.dateKey || '') <= dateTo);
    return logs.slice(0, Math.min(Math.max(1, Number(limit) || 500), 5000));
  }

  async recordMediaUpload(entry) {
    return await this.mutateDataAtomic((data) => {
      if (!Array.isArray(data.mediaUploads)) data.mediaUploads = [];
      const record = {
        id: Date.now(),
        category: entry.category || 'other',
        frameSlug: entry.frameSlug || null,
        originalName: entry.originalName || '',
        filename: entry.filename || '',
        url: entry.url || '',
        mimeType: entry.mimeType || '',
        sizeBytes: Math.max(0, Number(entry.sizeBytes) || 0),
        isDeleted: false,
        createdAt: new Date().toISOString()
      };
      data.mediaUploads.unshift(record);
      if (data.mediaUploads.length > 2000) {
        data.mediaUploads = data.mediaUploads.slice(0, 2000);
      }
      return record;
    });
  }

  async markMediaDeleted(url) {
    if (!url) return false;
    return await this.mutateDataAtomic((data) => {
      if (!Array.isArray(data.mediaUploads)) return false;
      let changed = false;
      data.mediaUploads = data.mediaUploads.map((m) => {
        if (m.url === url) {
          changed = true;
          return { ...m, isDeleted: true };
        }
        return m;
      });
      return changed;
    });
  }

  async getMediaUploads({ category = '', frameSlug = '', includeDeleted = false, limit = 200 } = {}) {
    const data = await this.readAll();
    let uploads = Array.isArray(data.mediaUploads) ? data.mediaUploads : [];
    if (!includeDeleted) uploads = uploads.filter((m) => !m.isDeleted);
    if (category) uploads = uploads.filter((m) => m.category === category);
    if (frameSlug) uploads = uploads.filter((m) => m.frameSlug === frameSlug);
    return uploads.slice(0, Math.min(Math.max(1, Number(limit) || 200), 1000));
  }
}

export const jsonStorageRepository = new JsonStorageRepository();
