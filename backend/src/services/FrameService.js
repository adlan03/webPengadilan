import { storageRepository } from '../repositories/StorageManager.js';
import { verifyAdminPassword, issueOperatorToken } from './AuthService.js';

function sanitizeString(str, maxLength = 300) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<[^>]*>/g, '') // Strip HTML tags
    .trim()
    .substring(0, maxLength);
}

const CORE_FRAME_SLUGS = new Set(['ecourt', 'pidana', 'perdata', 'umum', 'hukum']);
const MAX_ACTIVE_FRAMES = 8;

const OPTIONAL_PRESET_FRAMES = [
  {
    id: '6',
    slug: 'posbakum',
    code: 'F',
    pin: '6666',
    title: 'MEJA 6',
    subCategory: 'POSBAKUM',
    serviceName: 'Pos Bantuan Hukum',
    status: 'MELAYANI',
    isRest: false,
    restReturnTime: '13.00 WITA',
    queueCurrent: 0,
    queueNext: 1,
    queueDigits: 2,
    queueFormat: '',
    posterUrl: '',
    posterFit: 'cover',
    displayMode: 'queue_info',
    activeService: null,
    gallery: [],
    enabled: false,
    isOptional: true,
    isPresetOptional: true,
    isCustom: false
  },
  {
    id: '7',
    slug: 'btn',
    code: 'G',
    pin: '7777',
    title: 'MEJA 7',
    subCategory: 'BANK BTN',
    serviceName: 'Layanan Perbankan Bank BTN',
    status: 'MELAYANI',
    isRest: false,
    restReturnTime: '13.00 WITA',
    queueCurrent: 0,
    queueNext: 1,
    queueDigits: 2,
    queueFormat: '',
    posterUrl: '',
    posterFit: 'cover',
    displayMode: 'queue_info',
    activeService: null,
    gallery: [],
    enabled: false,
    isOptional: true,
    isPresetOptional: true,
    isCustom: false
  }
];

function slugifyLabel(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 28);
}

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export class FrameService {
  constructor(repository = storageRepository) {
    this.repository = repository;
  }

  _normalizeFrameFlags(frame) {
    const isCore = CORE_FRAME_SLUGS.has((frame.slug || '').toLowerCase());
    const isPresetOptional = !isCore && OPTIONAL_PRESET_FRAMES.some((p) => p.slug === frame.slug);
    return {
      ...frame,
      enabled: isCore ? true : frame.enabled === true,
      isOptional: !isCore,
      isPresetOptional,
      isCustom: !isCore && !isPresetOptional && frame.isCustom !== false
    };
  }

  async _ensureOptionalPresets() {
    const existingFrames = await this.repository.getFrames();
    const hasLegacyBni = existingFrames.some((f) => (f.slug || '').toLowerCase() === 'bni');
    const existingSlugs = new Set(existingFrames.map((f) => (f.slug || '').toLowerCase()));
    const missingPresets = OPTIONAL_PRESET_FRAMES.filter(
      (p) => !existingSlugs.has(p.slug) && !(p.slug === 'btn' && hasLegacyBni)
    );

    if (!hasLegacyBni && missingPresets.length === 0) {
      return existingFrames.map((f) => this._normalizeFrameFlags(f));
    }

    return await this.repository.mutateDataAtomic((data) => {
      // Migrasi aman preset lama 'bni' (Bank BNI) -> 'btn' (Bank BTN) tanpa duplikasi
      data.frames = (data.frames || []).map((f) => {
        if ((f.slug || '').toLowerCase() === 'bni') {
          return {
            ...f,
            slug: 'btn',
            subCategory: 'BANK BTN',
            serviceName: 'Layanan Perbankan Bank BTN'
          };
        }
        return f;
      });
      if (Array.isArray(data.tickets)) {
        data.tickets = data.tickets.map((t) =>
          (t.frameSlug || '').toLowerCase() === 'bni'
            ? { ...t, frameSlug: 'btn', subCategory: 'BANK BTN', serviceName: 'Layanan Perbankan Bank BTN' }
            : t
        );
      }

      const slugsInData = new Set(data.frames.map((f) => (f.slug || '').toLowerCase()));
      for (const preset of OPTIONAL_PRESET_FRAMES) {
        if (!slugsInData.has(preset.slug)) {
          data.frames.push({ ...preset, gallery: [] });
          slugsInData.add(preset.slug);
        }
      }
      data.frames = data.frames.map((f) => this._normalizeFrameFlags(f));
      return data.frames;
    });
  }

  async getAllFrames() {
    return await this._ensureOptionalPresets();
  }

  async getFrame(slug) {
    await this._ensureOptionalPresets();
    const frame = await this.repository.getFrameBySlug(slug);
    if (!frame) {
      throw createHttpError(`Meja dengan identifier '${slug}' tidak ditemukan.`, 404);
    }
    return this._normalizeFrameFlags(frame);
  }

  async verifyLoketPin(slug, pin) {
    const frame = await this.getFrame(slug);
    const inputPin = String(pin || '').trim();
    const correctPin = String(frame.pin || '1111').trim();
    // Mendukung PIN meja maupun Master Key Super Admin dari konfigurasi server
    if (inputPin === correctPin || verifyAdminPassword(inputPin)) {
      return {
        success: true,
        token: issueOperatorToken(frame.slug),
        message: 'Autentikasi meja berhasil.'
      };
    }
    return { success: false, message: 'PIN meja salah. Hubungi Super Admin jika memerlukan bantuan.' };
  }

  async updateFrame(slug, updateData) {
    const cleanUpdates = { ...updateData };
    if (cleanUpdates.title !== undefined) cleanUpdates.title = sanitizeString(cleanUpdates.title, 50);
    if (cleanUpdates.subCategory !== undefined) cleanUpdates.subCategory = sanitizeString(cleanUpdates.subCategory, 60);
    if (cleanUpdates.serviceName !== undefined) cleanUpdates.serviceName = sanitizeString(cleanUpdates.serviceName, 120);
    delete cleanUpdates.serviceInfo;
    if (cleanUpdates.restReturnTime !== undefined) cleanUpdates.restReturnTime = sanitizeString(cleanUpdates.restReturnTime, 40);
    if (cleanUpdates.pin !== undefined) cleanUpdates.pin = sanitizeString(String(cleanUpdates.pin), 20);

    if (cleanUpdates.officer) {
      cleanUpdates.officer = {
        ...cleanUpdates.officer,
        name: sanitizeString(cleanUpdates.officer.name || '', 80),
        role: sanitizeString(cleanUpdates.officer.role || '', 80)
      };
    }

    if (cleanUpdates.queueCurrent !== undefined) {
      const q = parseInt(cleanUpdates.queueCurrent, 10);
      cleanUpdates.queueCurrent = isNaN(q) ? 0 : Math.max(0, q);
    }
    if (cleanUpdates.queueNext !== undefined) {
      const q = parseInt(cleanUpdates.queueNext, 10);
      cleanUpdates.queueNext = isNaN(q) ? 1 : Math.max(0, q);
    }
    if (cleanUpdates.queueDigits !== undefined) {
      const d = parseInt(cleanUpdates.queueDigits, 10);
      cleanUpdates.queueDigits = [1, 2, 3].includes(d) ? d : 2;
    }

    return await this.repository.updateFrame(slug, cleanUpdates);
  }

  async callNextQueue(slug) {
    let prevServiceLogPayload = null;

    const updatedFrame = await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw createHttpError(`Meja dengan identifier '${slug}' tidak ditemukan.`, 404);
      }

      const frame = data.frames[idx];
      const newCurrent = Math.max(0, parseInt(frame.queueCurrent, 10) || 0) + 1;
      const newNext = newCurrent + 1;
      const nowDate = new Date();
      const nowIso = nowDate.toISOString();
      const dateKey = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Makassar',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(nowDate);

      // Selesaikan otomatis activeService sebelumnya jika berbeda nomor agar wajah & nomor tidak pernah tertukar
      if (frame.activeService && frame.activeService.startedAt) {
        const prevStartedMs = Date.parse(frame.activeService.startedAt);
        const prevDuration = isNaN(prevStartedMs)
          ? 1
          : Math.max(1, Math.round((nowDate.getTime() - prevStartedMs) / 1000));
        const prevTicket = frame.activeService.ticketId
          ? data.tickets.find((t) => t.id === frame.activeService.ticketId)
          : null;
        if (prevTicket) {
          prevTicket.serviceStatus = 'SELESAI';
          prevTicket.serviceEndedAt = nowIso;
          prevTicket.serviceDurationSeconds = prevDuration;
        }
        prevServiceLogPayload = {
          ticketId: prevTicket?.id || frame.activeService.ticketId || null,
          frameSlug: frame.slug,
          loketTitle: frame.title || '',
          subCategory: frame.subCategory || '',
          formattedNumber: prevTicket?.formattedNumber || frame.activeService.formattedNumber || '',
          visitorName: prevTicket?.visitorName || frame.activeService.visitorName || '',
          whatsapp: prevTicket?.whatsapp || '',
          photoUrl: prevTicket?.photoUrl || frame.activeService.photoUrl || '',
          startedAt: frame.activeService.startedAt,
          endedAt: nowIso,
          durationSeconds: prevDuration,
          dateKey
        };
      }

      // Synchronize ticket status if a matching registered ticket exists
      let matchedVisitorName = '';
      let matchedPhotoUrl = '';
      for (const t of data.tickets) {
        if (t.frameSlug !== frame.slug) continue;
        if ((t.serviceStatus || 'MENUNGGU') === 'DIPANGGIL' && t.ticketNumber !== newCurrent) {
          t.serviceStatus = 'MENUNGGU';
        }
        if (t.ticketNumber === newCurrent && (t.serviceStatus || 'MENUNGGU') === 'MENUNGGU') {
          t.serviceStatus = 'DIPANGGIL';
          t.calledAt = nowIso;
          matchedVisitorName = t.visitorName || '';
          matchedPhotoUrl = t.photoUrl || '';
        }
      }

      data.frames[idx] = {
        ...frame,
        queueCurrent: newCurrent,
        queueNext: newNext,
        status: 'MELAYANI',
        isRest: false,
        lastCalledAt: nowIso,
        lastCalledVisitorName: matchedVisitorName,
        lastCalledPhotoUrl: matchedPhotoUrl,
        activeService: null
      };

      return data.frames[idx];
    });

    if (prevServiceLogPayload && typeof this.repository.recordServiceLog === 'function') {
      try {
        await this.repository.recordServiceLog(prevServiceLogPayload);
      } catch (logErr) {
        console.warn('[FrameService] Gagal mencatat arsip service_logs (callNext):', logErr.message);
      }
    }

    return updatedFrame;
  }

  async recallQueue(slug) {
    return await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw createHttpError(`Meja dengan identifier '${slug}' tidak ditemukan.`, 404);
      }

      const frame = data.frames[idx];
      const currentNum = parseInt(frame.queueCurrent, 10) || 0;
      let visitorName = frame.lastCalledVisitorName || frame.activeService?.visitorName || '';
      let photoUrl = frame.lastCalledPhotoUrl || frame.activeService?.photoUrl || '';

      if ((!photoUrl || !visitorName) && currentNum > 0) {
        const matchedTicket =
          data.tickets.find(
            (t) =>
              t.frameSlug === frame.slug &&
              (t.serviceStatus || 'MENUNGGU') === 'DIPANGGIL'
          ) ||
          data.tickets.find(
            (t) => t.frameSlug === frame.slug && t.ticketNumber === currentNum
          );
        if (matchedTicket) {
          if (!visitorName) visitorName = matchedTicket.visitorName || '';
          if (!photoUrl) photoUrl = matchedTicket.photoUrl || '';
        }
      }

      data.frames[idx] = {
        ...frame,
        status: 'MELAYANI',
        isRest: false,
        lastCalledAt: new Date().toISOString(),
        lastCalledVisitorName: visitorName,
        lastCalledPhotoUrl: photoUrl
      };

      return data.frames[idx];
    });
  }

  async setQueueManual(slug, { queueCurrent, queueNext, queueDigits, code, queueFormat }) {
    const currentNum = parseInt(queueCurrent, 10);
    const validCurrent = isNaN(currentNum) ? 0 : Math.max(0, currentNum);
    const nextNum = queueNext !== undefined ? parseInt(queueNext, 10) : validCurrent + 1;
    const validNext = isNaN(nextNum) ? validCurrent + 1 : Math.max(0, nextNum);

    return await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw createHttpError(`Meja dengan identifier '${slug}' tidak ditemukan.`, 404);
      }

      const frame = data.frames[idx];
      const updates = {
        queueCurrent: validCurrent,
        queueNext: validNext,
        lastCalledAt: validCurrent > 0 ? new Date().toISOString() : null
      };

      if (validCurrent <= 0) {
        updates.lastCalledVisitorName = '';
        updates.lastCalledPhotoUrl = '';
      } else if (validCurrent !== (parseInt(frame.queueCurrent, 10) || 0)) {
        const matchedTicket =
          data.tickets.find(
            (t) =>
              t.frameSlug === frame.slug &&
              t.ticketNumber === validCurrent &&
              (t.serviceStatus || 'MENUNGGU') !== 'SELESAI'
          ) ||
          data.tickets.find(
            (t) => t.frameSlug === frame.slug && t.ticketNumber === validCurrent
          );
        updates.lastCalledVisitorName = matchedTicket?.visitorName || '';
        updates.lastCalledPhotoUrl = matchedTicket?.photoUrl || '';
      }

      if (queueDigits !== undefined && queueDigits !== null) {
        const d = parseInt(queueDigits, 10);
        updates.queueDigits = [1, 2, 3].includes(d) ? d : 2;
      }
      if (code !== undefined && code !== null && String(code).trim()) {
        updates.code = sanitizeString(String(code).toUpperCase(), 5);
      }
      if (queueFormat !== undefined) {
        updates.queueFormat = sanitizeString(String(queueFormat), 40);
      }

      data.frames[idx] = {
        ...frame,
        ...updates
      };
      return data.frames[idx];
    });
  }

  async bulkSetQueueDigits(queueDigits = 2) {
    const d = parseInt(queueDigits, 10);
    const validDigits = [1, 2, 3].includes(d) ? d : 2;
    return await this.repository.updateAllFrames((frame) => ({
      ...frame,
      queueDigits: validDigits
    }));
  }

  async resetQueue(slug) {
    return await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw createHttpError(`Meja dengan identifier '${slug}' tidak ditemukan.`, 404);
      }
      const targetSlug = data.frames[idx].slug;
      data.frames[idx] = {
        ...data.frames[idx],
        queueCurrent: 0,
        queueNext: 1,
        lastCalledAt: null,
        lastCalledVisitorName: '',
        lastCalledPhotoUrl: '',
        activeService: null
      };
      // Bersihkan daftar tiket aktif meja ini agar nomor pendaftaran mandiri kembali mulai dari 01
      // (riwayat layanan yang sudah selesai tetap tersimpan permanen di service_logs)
      data.tickets = (data.tickets || []).filter((t) => t.frameSlug !== targetSlug);
      return data.frames[idx];
    });
  }

  async setStatus(slug, { status = 'MELAYANI', restReturnTime }) {
    const valid = ['MELAYANI', 'ISTIRAHAT', 'TUTUP'];
    const s = valid.includes(status) ? status : 'MELAYANI';
    const isRest = s !== 'MELAYANI';
    const cleanTime = restReturnTime ? sanitizeString(restReturnTime, 40) : null;

    const updates = {
      status: s,
      isRest
    };
    if (cleanTime) {
      updates.restReturnTime = cleanTime;
    } else if (s === 'TUTUP') {
      updates.restReturnTime = '14.30 WITA';
    } else if (s === 'ISTIRAHAT') {
      updates.restReturnTime = '13.00 WITA';
    }
    return await this.repository.updateFrame(slug, updates);
  }

  async bulkSetStatus(status = 'MELAYANI', restReturnTime = '') {
    const valid = ['MELAYANI', 'ISTIRAHAT', 'TUTUP'];
    const s = valid.includes(status) ? status : 'MELAYANI';
    const isRest = s !== 'MELAYANI';
    const cleanTime = restReturnTime ? sanitizeString(restReturnTime, 40) : '';

    return await this.repository.updateAllFrames((frame) => ({
      ...frame,
      status: s,
      isRest,
      restReturnTime: cleanTime || (s === 'TUTUP' ? '14.30 WITA' : s === 'ISTIRAHAT' ? '13.00 WITA' : frame.restReturnTime)
    }));
  }

  async toggleRest(slug, { isRest, restReturnTime }) {
    const updates = {
      isRest: Boolean(isRest),
      status: isRest ? 'ISTIRAHAT' : 'MELAYANI'
    };
    if (restReturnTime) {
      updates.restReturnTime = sanitizeString(restReturnTime, 40);
    }
    return await this.repository.updateFrame(slug, updates);
  }

  async bulkRestAll(isRest, restReturnTime = '13.00 WITA') {
    const cleanTime = sanitizeString(restReturnTime, 40);
    return await this.repository.updateAllFrames((frame) => ({
      ...frame,
      isRest: Boolean(isRest),
      status: isRest ? 'ISTIRAHAT' : 'MELAYANI',
      restReturnTime: cleanTime || frame.restReturnTime
    }));
  }

  async bulkResetAllQueues() {
    return await this.repository.mutateDataAtomic((data) => {
      data.frames = (data.frames || []).map((frame) => ({
        ...frame,
        queueCurrent: 0,
        queueNext: 1,
        lastCalledAt: null,
        lastCalledVisitorName: '',
        lastCalledPhotoUrl: '',
        activeService: null
      }));
      // Reset daftar tiket harian agar seluruh meja kembali mulai dari 01 secara konsisten
      // (riwayat permanen pelayanan tetap tersimpan di tabel/arsip service_logs)
      data.tickets = [];
      return data.frames;
    });
  }

  _normalizeGallery(frame) {
    if (Array.isArray(frame.gallery)) {
      return frame.gallery;
    }
    if (frame.posterUrl && typeof frame.posterUrl === 'string' && frame.posterUrl.trim()) {
      return [
        {
          id: `med-legacy-${frame.slug || frame.id}`,
          url: frame.posterUrl.trim(),
          mediaType: 'image',
          title: 'Poster Meja',
          enabled: frame.displayMode === 'poster',
          createdAt: new Date().toISOString()
        }
      ];
    }
    return [];
  }

  async addGalleryItems(slug, items = []) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Tidak ada berkas media yang diunggah.');
    }

    return await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw new Error(`Meja dengan identifier '${slug}' tidak ditemukan.`);
      }

      const frame = data.frames[idx];
      const existing = this._normalizeGallery(frame);
      const nowIso = new Date().toISOString();

      const additions = items.map((item, i) => ({
        id: `med-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        url: String(item.url || '').trim(),
        mediaType: item.mediaType === 'video' ? 'video' : 'image',
        title: sanitizeString(item.title || (item.mediaType === 'video' ? 'Video Meja' : 'Poster Meja'), 80),
        enabled: item.enabled !== false,
        createdAt: nowIso
      })).filter((it) => it.url.startsWith('/uploads/'));

      const nextGallery = [...existing, ...additions].slice(0, 50);

      data.frames[idx] = {
        ...frame,
        gallery: nextGallery
      };

      return data.frames[idx];
    });
  }

  async updateGalleryItem(slug, itemId, updates = {}) {
    return await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw new Error(`Meja dengan identifier '${slug}' tidak ditemukan.`);
      }

      const frame = data.frames[idx];
      const existing = this._normalizeGallery(frame);
      const itemIdx = existing.findIndex((it) => it.id === itemId);
      if (itemIdx === -1) {
        throw new Error('Item galeri tidak ditemukan.');
      }

      const current = existing[itemIdx];
      const updatedItem = {
        ...current,
        ...(updates.enabled !== undefined ? { enabled: Boolean(updates.enabled) } : {}),
        ...(updates.title !== undefined ? { title: sanitizeString(updates.title, 80) || current.title } : {})
      };

      const nextGallery = existing.map((it, i) => (i === itemIdx ? updatedItem : it));

      data.frames[idx] = {
        ...frame,
        gallery: nextGallery
      };

      return data.frames[idx];
    });
  }

  async reorderGalleryItems(slug, orderedIds = []) {
    if (!Array.isArray(orderedIds)) {
      throw new Error('Format urutan galeri tidak valid.');
    }

    return await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw new Error(`Meja dengan identifier '${slug}' tidak ditemukan.`);
      }

      const frame = data.frames[idx];
      const existing = this._normalizeGallery(frame);
      const byId = new Map(existing.map((it) => [it.id, it]));
      const reordered = [];

      for (const id of orderedIds) {
        if (byId.has(id)) {
          reordered.push(byId.get(id));
          byId.delete(id);
        }
      }
      for (const remaining of byId.values()) {
        reordered.push(remaining);
      }

      data.frames[idx] = {
        ...frame,
        gallery: reordered
      };

      return data.frames[idx];
    });
  }

  async deleteGalleryItem(slug, itemId) {
    return await this.repository.mutateDataAtomic((data) => {
      const idx = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (idx === -1) {
        throw new Error(`Meja dengan identifier '${slug}' tidak ditemukan.`);
      }

      const frame = data.frames[idx];
      const existing = this._normalizeGallery(frame);
      const removedItem = existing.find((it) => it.id === itemId) || null;
      const nextGallery = existing.filter((it) => it.id !== itemId);

      const nextPosterUrl = removedItem && frame.posterUrl === removedItem.url ? '' : frame.posterUrl;

      data.frames[idx] = {
        ...frame,
        posterUrl: nextPosterUrl,
        gallery: nextGallery
      };

      const stillReferenced = removedItem
        ? data.frames.some((f) => {
            if (f.posterUrl === removedItem.url) return true;
            return Array.isArray(f.gallery) && f.gallery.some((g) => g.url === removedItem.url);
          })
        : true;

      return {
        frame: data.frames[idx],
        removedItem,
        stillReferenced
      };
    });
  }

  async setFrameVisibility(slug, enabled) {
    await this._ensureOptionalPresets();
    const cleanSlug = sanitizeString(slug || '', 40).toLowerCase();
    const nextEnabled = Boolean(enabled);

    if (CORE_FRAME_SLUGS.has(cleanSlug) && !nextEnabled) {
      throw createHttpError('Meja inti (MEJA 1 – MEJA 5) tidak dapat disembunyikan.', 400);
    }

    return await this.repository.mutateDataAtomic((data) => {
      data.frames = data.frames.map((f) => this._normalizeFrameFlags(f));
      const idx = data.frames.findIndex((f) => (f.slug || '').toLowerCase() === cleanSlug || f.id === slug);
      if (idx === -1) {
        throw createHttpError(`Meja dengan identifier '${slug}' tidak ditemukan.`, 404);
      }

      const target = data.frames[idx];
      if (nextEnabled && !target.enabled) {
        const activeTotal = data.frames.filter((f) => f.enabled !== false).length;
        if (activeTotal >= MAX_ACTIVE_FRAMES) {
          throw createHttpError(
            `Maksimal ${MAX_ACTIVE_FRAMES} meja aktif bersamaan agar tampilan 1 baris Videotron tetap rapi. Nonaktifkan salah satu meja opsional terlebih dahulu.`,
            400
          );
        }
      }

      data.frames[idx] = {
        ...target,
        enabled: nextEnabled
      };

      return {
        frame: data.frames[idx],
        frames: data.frames
      };
    });
  }

  async createCustomFrame({ title = '', subCategory = '', serviceName = '', code = '', pin = '' } = {}) {
    await this._ensureOptionalPresets();
    const cleanSub = sanitizeString(subCategory, 40).toUpperCase();
    if (cleanSub.length < 2) {
      throw createHttpError('Nama meja / layanan wajib diisi minimal 2 karakter.', 400);
    }

    return await this.repository.mutateDataAtomic((data) => {
      data.frames = data.frames.map((f) => this._normalizeFrameFlags(f));
      const activeTotal = data.frames.filter((f) => f.enabled !== false).length;
      if (activeTotal >= MAX_ACTIVE_FRAMES) {
        throw createHttpError(
          `Maksimal ${MAX_ACTIVE_FRAMES} meja aktif bersamaan agar tampilan 1 baris Videotron tetap rapi. Nonaktifkan salah satu meja opsional terlebih dahulu.`,
          400
        );
      }

      const nextNumber = data.frames.length + 1;
      const cleanTitle = sanitizeString(title, 30).toUpperCase() || `MEJA ${nextNumber}`;
      const cleanService = sanitizeString(serviceName, 120) || cleanSub;

      // Generate unique slug
      const baseSlug = slugifyLabel(cleanSub) || `meja-${nextNumber}`;
      const existingSlugs = new Set(data.frames.map((f) => (f.slug || '').toLowerCase()));
      let uniqueSlug = baseSlug;
      let suffix = 2;
      while (existingSlugs.has(uniqueSlug)) {
        uniqueSlug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }

      // Generate or sanitize queue letter code
      const existingCodes = new Set(data.frames.map((f) => (f.code || '').toUpperCase()));
      let cleanCode = sanitizeString(code, 3).toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanCode && existingCodes.has(cleanCode)) {
        throw createHttpError(
          `Kode antrean '${cleanCode}' sudah digunakan oleh meja lain. Gunakan huruf/kode yang berbeda.`,
          400
        );
      }
      if (!cleanCode) {
        const alphabet = 'FGHIJKLMNOPQRSTUVWXYZ';
        cleanCode = alphabet.split('').find((ch) => !existingCodes.has(ch)) || `M${nextNumber}`;
      }

      const cleanPin = sanitizeString(String(pin || ''), 20) || String(nextNumber).repeat(4).slice(0, 4);

      const newFrame = {
        id: `custom-${Date.now()}`,
        slug: uniqueSlug,
        code: cleanCode,
        pin: cleanPin,
        title: cleanTitle,
        subCategory: cleanSub,
        serviceName: cleanService,
        status: 'MELAYANI',
        isRest: false,
        restReturnTime: '13.00 WITA',
        queueCurrent: 0,
        queueNext: 1,
        queueDigits: 2,
        queueFormat: '',
        posterUrl: '',
        posterFit: 'cover',
        displayMode: 'queue_info',
        activeService: null,
        gallery: [],
        enabled: true,
        isOptional: true,
        isPresetOptional: false,
        isCustom: true
      };

      data.frames.push(newFrame);
      return {
        frame: newFrame,
        frames: data.frames
      };
    });
  }

  async deleteCustomFrame(slug) {
    await this._ensureOptionalPresets();
    const cleanSlug = sanitizeString(slug || '', 40).toLowerCase();

    return await this.repository.mutateDataAtomic((data) => {
      data.frames = data.frames.map((f) => this._normalizeFrameFlags(f));
      const idx = data.frames.findIndex((f) => (f.slug || '').toLowerCase() === cleanSlug || f.id === slug);
      if (idx === -1) {
        throw createHttpError(`Meja dengan identifier '${slug}' tidak ditemukan.`, 404);
      }

      const target = data.frames[idx];
      if (!target.isCustom) {
        throw createHttpError('Meja inti dan meja preset (Posbakum / Bank BTN) tidak dapat dihapus; cukup nonaktifkan saja.', 400);
      }

      data.frames.splice(idx, 1);
      return {
        removedFrame: target,
        frames: data.frames
      };
    });
  }
}

export const frameService = new FrameService();
