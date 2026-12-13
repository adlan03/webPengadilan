import path from 'path';
import fs from 'fs/promises';
import { config } from '../config/index.js';
import { storageRepository } from '../repositories/StorageManager.js';

function sanitizeString(str, maxLength = 120) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, maxLength);
}

function normalizeWhatsapp(raw) {
  if (raw === undefined || raw === null) return '';
  const str = String(raw).trim();
  const hasPlus = str.startsWith('+');
  const digits = str.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

function sanitizePhotoUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') && !trimmed.includes('..')) {
    return trimmed.substring(0, 300);
  }
  return '';
}

function formatQueueNumber(code = 'A', num = 0, digits = 2, customFormat = '') {
  const d = parseInt(digits, 10) || 2;
  const n = parseInt(num, 10);
  const val = isNaN(n) ? 0 : n;
  const paddedNum = d > 1 ? String(val).padStart(d, '0') : String(val);

  if (customFormat && typeof customFormat === 'string' && customFormat.trim()) {
    return customFormat
      .replace(/{code}/g, code)
      .replace(/{num}/g, paddedNum)
      .replace(/{rawNum}/g, String(val));
  }

  if (d === 1 || d === 0) {
    return `${code}-${val}`;
  }

  return `${code}-${paddedNum}`;
}

function getWitaDateParts(now = new Date()) {
  const tz = 'Asia/Makassar';
  const ymdParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);

  const year = ymdParts.find((p) => p.type === 'year')?.value || '2026';
  const month = ymdParts.find((p) => p.type === 'month')?.value || '01';
  const day = ymdParts.find((p) => p.type === 'day')?.value || '01';
  const dateKey = `${year}-${month}-${day}`;

  const dateFormatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: tz,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(now);

  const timeFormatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(now);

  return {
    dateKey,
    dateFormatted,
    timeWita: `${timeFormatted} WITA`
  };
}

export class TicketService {
  constructor(repository = storageRepository) {
    this.repository = repository;
  }

  async getAllTickets(slug = '') {
    const tickets = await this.repository.getTickets();
    if (slug && typeof slug === 'string' && slug.trim()) {
      const target = slug.trim().toLowerCase();
      return tickets.filter((t) => (t.frameSlug || '').toLowerCase() === target);
    }
    return tickets;
  }

  async createTicket({ visitorName, whatsapp, frameSlug, photoUrl = '' }) {
    const cleanName = sanitizeString(visitorName || '', 100);
    if (cleanName.length < 2) {
      const err = new Error('Nama lengkap wajib diisi (minimal 2 karakter).');
      err.statusCode = 400;
      throw err;
    }

    const cleanWa = normalizeWhatsapp(whatsapp);
    const digitCount = cleanWa.replace(/\D/g, '').length;
    if (digitCount < 8 || digitCount > 16) {
      const err = new Error('Nomor WhatsApp tidak valid (masukkan 8–16 digit angka, contoh: 081234567890).');
      err.statusCode = 400;
      throw err;
    }

    const cleanSlug = sanitizeString(frameSlug || '', 40).toLowerCase();
    if (!cleanSlug) {
      const err = new Error('Silakan pilih tujuan layanan terlebih dahulu.');
      err.statusCode = 400;
      throw err;
    }

    const cleanPhotoUrl = sanitizePhotoUrl(photoUrl);
    if (!cleanPhotoUrl) {
      const err = new Error('Swafoto pengambil antrean wajib diambil sebelum mendapatkan nomor antrean.');
      err.statusCode = 400;
      throw err;
    }

    try {
      return await this.repository.createTicketAtomic((data) => {
        const frames = Array.isArray(data.frames) ? data.frames : [];
        const frame = frames.find((f) => (f.slug || '').toLowerCase() === cleanSlug);
        if (!frame) {
          const err = new Error(`Tujuan layanan '${cleanSlug}' tidak ditemukan.`);
          err.statusCode = 404;
          throw err;
        }

        if (frame.enabled === false) {
          const err = new Error(`${frame.title} (${frame.subCategory}) saat ini tidak aktif.`);
          err.statusCode = 400;
          throw err;
        }

        if (frame.status === 'TUTUP') {
          const err = new Error(`${frame.title} (${frame.subCategory}) saat ini sedang BACK OFFICE / RAPAT dan sementara belum menerima antrean.`);
          err.statusCode = 400;
          throw err;
        }

        const now = new Date();
        const { dateKey, dateFormatted, timeWita } = getWitaDateParts(now);

        const existingTickets = Array.isArray(data.tickets) ? data.tickets : [];
        const maxTodayForLoket = existingTickets
          .filter((t) => t.frameSlug === frame.slug && t.dateKey === dateKey)
          .reduce((max, t) => Math.max(max, parseInt(t.ticketNumber, 10) || 0), 0);

        // Hanya hitung queueCurrent jika aktivitas terakhir meja memang terjadi pada hari WITA yang sama
        // agar saat pergantian hari nomor antrean otomatis mulai ulang dari 01
        const frameActivityIso = frame.activeService?.startedAt || frame.lastCalledAt || '';
        const frameActivityDateKey =
          frameActivityIso && !isNaN(Date.parse(frameActivityIso))
            ? getWitaDateParts(new Date(frameActivityIso)).dateKey
            : '';
        const currentServing =
          frameActivityDateKey === dateKey ? parseInt(frame.queueCurrent, 10) || 0 : 0;

        const nextNum = Math.max(maxTodayForLoket, currentServing) + 1;
        const formattedNumber = formatQueueNumber(
          frame.code || 'A',
          nextNum,
          frame.queueDigits ?? 2,
          frame.queueFormat || ''
        );

        return {
          id: `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          frameSlug: frame.slug,
          loketTitle: frame.title,
          subCategory: frame.subCategory,
          serviceName: frame.serviceName || '',
          code: frame.code || 'A',
          ticketNumber: nextNum,
          formattedNumber,
          visitorName: cleanName,
          whatsapp: cleanWa,
          photoUrl: cleanPhotoUrl,
          serviceStatus: 'MENUNGGU',
          calledAt: null,
          serviceStartedAt: null,
          serviceEndedAt: null,
          serviceDurationSeconds: null,
          dateKey,
          dateFormatted,
          timeWita,
          createdAt: now.toISOString()
        };
      });
    } catch (err) {
      // Hapus file swafoto yatim bila pembuatan tiket ditolak (misal meja baru saja masuk mode TUTUP)
      await this._cleanupUnusedPhotoIfUnreferenced(cleanPhotoUrl);
      throw err;
    }
  }

  async _cleanupUnusedPhotoIfUnreferenced(photoUrl) {
    if (!photoUrl || !photoUrl.startsWith('/uploads/')) return;
    try {
      const data = await this.repository.readAll();
      const usedInTickets = (data.tickets || []).some((t) => t.photoUrl === photoUrl);
      const usedInFrames = (data.frames || []).some(
        (f) => f.lastCalledPhotoUrl === photoUrl || f.activeService?.photoUrl === photoUrl
      );
      let usedInLogs = false;
      if (typeof this.repository.getServiceLogs === 'function') {
        const logs = await this.repository.getServiceLogs({ limit: 1000 });
        usedInLogs = (logs || []).some((l) => l.photoUrl === photoUrl);
      }
      if (!usedInTickets && !usedInFrames && !usedInLogs) {
        const filePath = path.join(config.uploadDir, path.basename(photoUrl));
        await fs.unlink(filePath).catch(() => {});
        if (typeof this.repository.markMediaDeleted === 'function') {
          await this.repository.markMediaDeleted(photoUrl).catch(() => {});
        }
      }
    } catch {
      // Non-critical cleanup error
    }
  }

  async jumpCallTicket(slug, ticketId) {
    const cleanSlug = sanitizeString(slug || '', 40).toLowerCase();
    if (!cleanSlug || !ticketId) {
      const err = new Error('Parameter meja dan ID tiket wajib diisi.');
      err.statusCode = 400;
      throw err;
    }

    let prevServiceLogPayload = null;

    const result = await this.repository.mutateDataAtomic((data) => {
      const frameIdx = data.frames.findIndex((f) => (f.slug || '').toLowerCase() === cleanSlug);
      if (frameIdx === -1) {
        const err = new Error(`Meja '${cleanSlug}' tidak ditemukan.`);
        err.statusCode = 404;
        throw err;
      }

      const ticket = data.tickets.find((t) => t.id === ticketId && t.frameSlug === data.frames[frameIdx].slug);
      if (!ticket) {
        const err = new Error('Data antrean pendaftar tidak ditemukan pada meja ini.');
        err.statusCode = 404;
        throw err;
      }

      const nowDate = new Date();
      const now = nowDate.toISOString();
      const { dateKey } = getWitaDateParts(nowDate);
      const frame = data.frames[frameIdx];

      // Jika meja masih memiliki activeService untuk pengunjung LAIN, selesaikan otomatis & arsipkan
      // agar layar Videotron tidak pernah mencampur nomor baru dengan wajah pengunjung sebelumnya!
      let nextActiveService = frame.activeService || null;
      if (frame.activeService && frame.activeService.startedAt && frame.activeService.ticketId !== ticket.id) {
        const prevStartedMs = Date.parse(frame.activeService.startedAt);
        const prevDuration = isNaN(prevStartedMs)
          ? 1
          : Math.max(1, Math.round((nowDate.getTime() - prevStartedMs) / 1000));
        const prevTicket = frame.activeService.ticketId
          ? data.tickets.find((t) => t.id === frame.activeService.ticketId)
          : null;
        if (prevTicket) {
          prevTicket.serviceStatus = 'SELESAI';
          prevTicket.serviceEndedAt = now;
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
          endedAt: now,
          durationSeconds: prevDuration,
          dateKey
        };
        nextActiveService = null;
      }

      // Revert any previously called (but not yet in-service) ticket back to MENUNGGU
      for (const t of data.tickets) {
        if (t.frameSlug === frame.slug && t.id !== ticket.id && (t.serviceStatus || 'MENUNGGU') === 'DIPANGGIL') {
          t.serviceStatus = 'MENUNGGU';
        }
      }

      // Jangan ubah status tiket yang sudah SELESAI atau DALAM_LAYANAN
      const currStatus = ticket.serviceStatus || 'MENUNGGU';
      if (currStatus !== 'DALAM_LAYANAN' && currStatus !== 'SELESAI') {
        ticket.serviceStatus = 'DIPANGGIL';
      }
      ticket.calledAt = now;

      // Determine next waiting ticket number if available, else current + 1
      const nextWaiting = data.tickets
        .filter((t) => t.frameSlug === frame.slug && t.id !== ticket.id && (t.serviceStatus || 'MENUNGGU') === 'MENUNGGU')
        .map((t) => parseInt(t.ticketNumber, 10) || 0)
        .filter((n) => n > ticket.ticketNumber)
        .sort((a, b) => a - b)[0];

      data.frames[frameIdx] = {
        ...frame,
        queueCurrent: ticket.ticketNumber,
        queueNext: nextWaiting || ticket.ticketNumber + 1,
        status: 'MELAYANI',
        isRest: false,
        lastCalledAt: now,
        lastCalledVisitorName: ticket.visitorName || '',
        lastCalledPhotoUrl: ticket.photoUrl || '',
        activeService: nextActiveService
      };

      const loketTickets = data.tickets.filter((t) => t.frameSlug === frame.slug);
      return {
        frame: data.frames[frameIdx],
        ticket,
        tickets: loketTickets
      };
    });

    if (prevServiceLogPayload && typeof this.repository.recordServiceLog === 'function') {
      try {
        await this.repository.recordServiceLog(prevServiceLogPayload);
      } catch (logErr) {
        console.warn('[TicketService] Gagal mencatat arsip service_logs (jumpCall):', logErr.message);
      }
    }

    return result;
  }

  async startService(slug, { ticketId = null } = {}) {
    const cleanSlug = sanitizeString(slug || '', 40).toLowerCase();
    if (!cleanSlug) {
      const err = new Error('Parameter meja tidak valid.');
      err.statusCode = 400;
      throw err;
    }

    let prevServiceLogPayload = null;

    const result = await this.repository.mutateDataAtomic((data) => {
      const frameIdx = data.frames.findIndex((f) => (f.slug || '').toLowerCase() === cleanSlug);
      if (frameIdx === -1) {
        const err = new Error(`Meja '${cleanSlug}' tidak ditemukan.`);
        err.statusCode = 404;
        throw err;
      }

      const frame = data.frames[frameIdx];
      const nowDate = new Date();
      const nowIso = nowDate.toISOString();
      const { dateKey } = getWitaDateParts(nowDate);

      // Auto-complete any previous active service on this loket AND prepare permanent service_log
      if (frame.activeService && frame.activeService.startedAt) {
        const prevStartedMs = Date.parse(frame.activeService.startedAt);
        const prevDuration = isNaN(prevStartedMs)
          ? 1
          : Math.max(1, Math.round((nowDate.getTime() - prevStartedMs) / 1000));
        if (frame.activeService.ticketId !== ticketId) {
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
      }

      // Locate target ticket by ticketId or matching current queue number
      let targetTicket = null;
      if (ticketId) {
        targetTicket = data.tickets.find((t) => t.id === ticketId && t.frameSlug === frame.slug) || null;
      }
      if (!targetTicket) {
        const currentNum = parseInt(frame.queueCurrent, 10) || 0;
        if (currentNum > 0) {
          targetTicket =
            data.tickets.find(
              (t) =>
                t.frameSlug === frame.slug &&
                t.ticketNumber === currentNum &&
                (t.serviceStatus || 'MENUNGGU') !== 'SELESAI'
            ) ||
            data.tickets.find((t) => t.frameSlug === frame.slug && t.ticketNumber === currentNum) ||
            null;
        }
      }

      const targetNumber = targetTicket ? targetTicket.ticketNumber : parseInt(frame.queueCurrent, 10) || 0;
      if (targetNumber <= 0 && !targetTicket) {
        const err = new Error('Belum ada nomor antrean yang dipanggil. Silakan panggil antrean terlebih dahulu.');
        err.statusCode = 400;
        throw err;
      }

      const formattedNumber = targetTicket
        ? targetTicket.formattedNumber
        : formatQueueNumber(frame.code || 'A', targetNumber, frame.queueDigits ?? 2, frame.queueFormat || '');

      if (targetTicket) {
        // Revert any other DIPANGGIL ticket to MENUNGGU
        for (const t of data.tickets) {
          if (t.frameSlug === frame.slug && t.id !== targetTicket.id && (t.serviceStatus || 'MENUNGGU') === 'DIPANGGIL') {
            t.serviceStatus = 'MENUNGGU';
          }
        }
        targetTicket.serviceStatus = 'DALAM_LAYANAN';
        targetTicket.serviceStartedAt = nowIso;
        targetTicket.serviceEndedAt = null;
        targetTicket.serviceDurationSeconds = null;
        if (!targetTicket.calledAt) {
          targetTicket.calledAt = nowIso;
        }
      }

      const activeService = {
        ticketId: targetTicket ? targetTicket.id : null,
        ticketNumber: targetNumber,
        formattedNumber,
        visitorName: targetTicket ? targetTicket.visitorName : '',
        photoUrl: targetTicket ? targetTicket.photoUrl || '' : '',
        startedAt: nowIso
      };

      data.frames[frameIdx] = {
        ...frame,
        queueCurrent: targetNumber,
        status: 'MELAYANI',
        isRest: false,
        lastCalledVisitorName: targetTicket ? targetTicket.visitorName || '' : (frame.lastCalledVisitorName || ''),
        lastCalledPhotoUrl: targetTicket ? targetTicket.photoUrl || '' : (frame.lastCalledPhotoUrl || ''),
        activeService
      };

      return {
        frame: data.frames[frameIdx],
        ticket: targetTicket,
        tickets: data.tickets.filter((t) => t.frameSlug === frame.slug)
      };
    });

    if (prevServiceLogPayload && typeof this.repository.recordServiceLog === 'function') {
      try {
        await this.repository.recordServiceLog(prevServiceLogPayload);
      } catch (logErr) {
        console.warn('[TicketService] Gagal mencatat arsip service_logs (startService):', logErr.message);
      }
    }

    return result;
  }

  async stopService(slug) {
    const cleanSlug = sanitizeString(slug || '', 40).toLowerCase();
    if (!cleanSlug) {
      const err = new Error('Parameter meja tidak valid.');
      err.statusCode = 400;
      throw err;
    }

    let serviceLogPayload = null;

    const result = await this.repository.mutateDataAtomic((data) => {
      const frameIdx = data.frames.findIndex((f) => (f.slug || '').toLowerCase() === cleanSlug);
      if (frameIdx === -1) {
        const err = new Error(`Meja '${cleanSlug}' tidak ditemukan.`);
        err.statusCode = 404;
        throw err;
      }

      const frame = data.frames[frameIdx];
      const nowDate = new Date();
      const nowIso = nowDate.toISOString();
      let durationSeconds = 0;
      let completedTicket = null;
      const startedAtIso = frame.activeService?.startedAt || null;

      if (frame.activeService) {
        const startedMs = Date.parse(frame.activeService.startedAt || '');
        durationSeconds = isNaN(startedMs)
          ? 1
          : Math.max(1, Math.round((nowDate.getTime() - startedMs) / 1000));

        if (frame.activeService.ticketId) {
          completedTicket = data.tickets.find((t) => t.id === frame.activeService.ticketId) || null;
        }
      }

      // Fallback: find any ticket currently marked DALAM_LAYANAN for this loket
      if (!completedTicket) {
        completedTicket = data.tickets.find(
          (t) => t.frameSlug === frame.slug && t.serviceStatus === 'DALAM_LAYANAN'
        ) || null;
      }

      if (completedTicket) {
        if (durationSeconds <= 0 && completedTicket.serviceStartedAt) {
          const startedMs = Date.parse(completedTicket.serviceStartedAt);
          durationSeconds = isNaN(startedMs)
            ? 1
            : Math.max(1, Math.round((nowDate.getTime() - startedMs) / 1000));
        }
        completedTicket.serviceStatus = 'SELESAI';
        completedTicket.serviceEndedAt = nowIso;
        completedTicket.serviceDurationSeconds = Math.max(1, durationSeconds);
      }

      const { dateKey } = getWitaDateParts(nowDate);
      const nextWaiting = data.tickets
        .filter((t) => t.frameSlug === frame.slug && (t.serviceStatus || 'MENUNGGU') === 'MENUNGGU')
        .map((t) => parseInt(t.ticketNumber, 10) || 0)
        .filter((n) => n > 0)
        .sort((a, b) => a - b)[0];

      const maxTodayNum = data.tickets
        .filter((t) => t.frameSlug === frame.slug && t.dateKey === dateKey)
        .reduce((max, t) => Math.max(max, parseInt(t.ticketNumber, 10) || 0), 0);

      const completedNum = completedTicket?.ticketNumber || frame.activeService?.ticketNumber || frame.queueCurrent || 0;
      const nextQueueNumber = nextWaiting || Math.max(maxTodayNum, completedNum) + 1;

      if (frame.activeService || completedTicket) {
        serviceLogPayload = {
          ticketId: completedTicket?.id || frame.activeService?.ticketId || null,
          frameSlug: frame.slug,
          loketTitle: frame.title || '',
          subCategory: frame.subCategory || '',
          formattedNumber: completedTicket?.formattedNumber || frame.activeService?.formattedNumber || '',
          visitorName: completedTicket?.visitorName || frame.activeService?.visitorName || '',
          whatsapp: completedTicket?.whatsapp || '',
          photoUrl: completedTicket?.photoUrl || frame.activeService?.photoUrl || '',
          startedAt: startedAtIso || completedTicket?.serviceStartedAt || nowIso,
          endedAt: nowIso,
          durationSeconds: Math.max(1, durationSeconds),
          dateKey
        };
      }

      data.frames[frameIdx] = {
        ...frame,
        queueCurrent: 0,
        queueNext: nextQueueNumber,
        lastCalledVisitorName: '',
        lastCalledPhotoUrl: '',
        activeService: null
      };

      return {
        frame: data.frames[frameIdx],
        ticket: completedTicket,
        durationSeconds,
        tickets: data.tickets.filter((t) => t.frameSlug === frame.slug)
      };
    });

    if (serviceLogPayload && typeof this.repository.recordServiceLog === 'function') {
      try {
        await this.repository.recordServiceLog(serviceLogPayload);
      } catch (logErr) {
        console.warn('[TicketService] Gagal mencatat arsip service_logs:', logErr.message);
      }
    }

    return result;
  }

  async deleteTicket(id) {
    if (!id) {
      const err = new Error('ID tiket tidak valid.');
      err.statusCode = 400;
      throw err;
    }
    const existing = (await this.repository.getTickets()).find((t) => t.id === id);
    const deleted = await this.repository.deleteTicket(id);
    if (deleted && existing?.photoUrl) {
      await this._cleanupUnusedPhotoIfUnreferenced(existing.photoUrl);
    }
    return deleted;
  }

  async clearTickets(frameSlug = '') {
    const slug = typeof frameSlug === 'string' && frameSlug.trim() ? frameSlug.trim().toLowerCase() : null;
    return await this.repository.clearTickets(slug);
  }
}

export const ticketService = new TicketService();
