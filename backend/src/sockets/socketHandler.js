import { frameService } from '../services/FrameService.js';
import { settingsService } from '../services/SettingsService.js';
import { ticketService } from '../services/TicketService.js';
import {
  isAdminToken,
  canAccessDesk,
  sanitizePublicFrame,
  sanitizePublicFrames
} from '../services/AuthService.js';

function getSocketToken(socket, payload = null) {
  return payload?.token || socket.handshake?.auth?.token || '';
}

function rejectUnauthorized(callback, message = 'Akses ditolak: Autentikasi diperlukan.') {
  if (typeof callback === 'function') {
    callback({ success: false, error: message });
  }
}

export function setupSocketHandlers(io) {
  io.on('connection', async (socket) => {
    console.log(`[Socket.io] Client terhubung: ${socket.id}`);

    try {
      const [settings, frames] = await Promise.all([
        settingsService.getSettings(),
        frameService.getAllFrames()
      ]);
      socket.emit('init:data', {
        settings,
        frames: sanitizePublicFrames(frames),
        serverNow: Date.now()
      });
    } catch (err) {
      console.error('[Socket.io] Error sending initial data:', err.message);
    }

    socket.on('time:sync', (payload, callback) => {
      if (typeof callback === 'function') {
        callback({
          serverNow: Date.now(),
          clientSentAt: payload?.clientSentAt || null
        });
      }
    });

    socket.on('frame:update', async (payload, callback) => {
      const { slug, data } = payload || {};
      const token = getSocketToken(socket, payload);
      if (!canAccessDesk(token, slug)) return rejectUnauthorized(callback, 'Akses ditolak: Anda tidak berwenang mengubah meja ini.');
      if (data?.pin !== undefined && !isAdminToken(token)) {
        return rejectUnauthorized(callback, 'Hanya Super Admin yang dapat mengubah PIN meja.');
      }

      try {
        const updated = sanitizePublicFrame(await frameService.updateFrame(slug, data));
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] frame:update error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:next', async (payload, callback) => {
      const { slug } = payload || {};
      if (!canAccessDesk(getSocketToken(socket, payload), slug)) {
        return rejectUnauthorized(callback, 'Akses ditolak: Anda tidak berwenang memanggil antrean meja ini.');
      }
      try {
        const updated = sanitizePublicFrame(await frameService.callNextQueue(slug));
        io.emit('server:time', { serverNow: Date.now() });
        io.emit('queue:called', {
          slug,
          frame: updated,
          visitorName: updated.lastCalledVisitorName || '',
          photoUrl: updated.lastCalledPhotoUrl || ''
        });
        io.emit('frame:updated', updated);
        const tickets = await ticketService.getAllTickets(updated.slug);
        io.emit('tickets:synced', { slug: updated.slug, tickets });
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:next error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:recall', async (payload, callback) => {
      const { slug } = payload || {};
      if (!canAccessDesk(getSocketToken(socket, payload), slug)) {
        return rejectUnauthorized(callback, 'Akses ditolak: Anda tidak berwenang memanggil ulang meja ini.');
      }
      try {
        const updated = sanitizePublicFrame(await frameService.recallQueue(slug));
        io.emit('server:time', { serverNow: Date.now() });
        io.emit('queue:called', {
          slug,
          frame: updated,
          visitorName: updated.lastCalledVisitorName || '',
          photoUrl: updated.lastCalledPhotoUrl || ''
        });
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:recall error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:set', async (payload, callback) => {
      const { slug, queueCurrent, queueNext, queueDigits, code, queueFormat } = payload || {};
      if (!canAccessDesk(getSocketToken(socket, payload), slug)) {
        return rejectUnauthorized(callback, 'Akses ditolak: Anda tidak berwenang mengatur antrean meja ini.');
      }
      try {
        const updated = sanitizePublicFrame(
          await frameService.setQueueManual(slug, {
            queueCurrent,
            queueNext,
            queueDigits,
            code,
            queueFormat
          })
        );
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:set error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:reset', async (payload, callback) => {
      const { slug } = payload || {};
      if (!canAccessDesk(getSocketToken(socket, payload), slug)) {
        return rejectUnauthorized(callback, 'Akses ditolak: Anda tidak berwenang mereset meja ini.');
      }
      try {
        const updated = sanitizePublicFrame(await frameService.resetQueue(slug));
        io.emit('frame:updated', updated);
        io.emit('tickets:cleared', { frameSlug: updated.slug });
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:reset error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('status:set', async (payload, callback) => {
      const { slug, status, restReturnTime } = payload || {};
      if (!canAccessDesk(getSocketToken(socket, payload), slug)) {
        return rejectUnauthorized(callback, 'Akses ditolak: Anda tidak berwenang mengubah status meja ini.');
      }
      try {
        const updated = sanitizePublicFrame(await frameService.setStatus(slug, { status, restReturnTime }));
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] status:set error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:set-status', async (payload, callback) => {
      const { status, restReturnTime } = payload || {};
      if (!isAdminToken(getSocketToken(socket, payload))) {
        return rejectUnauthorized(callback, 'Akses ditolak: Hanya Super Admin yang dapat mengubah status massal.');
      }
      try {
        const updatedFrames = sanitizePublicFrames(await frameService.bulkSetStatus(status, restReturnTime));
        updatedFrames.forEach((frame) => io.emit('frame:updated', frame));
        if (typeof callback === 'function') callback({ success: true, data: updatedFrames });
      } catch (err) {
        console.error('[Socket.io] bulk:set-status error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('rest:toggle', async (payload, callback) => {
      const { slug, isRest, restReturnTime } = payload || {};
      if (!canAccessDesk(getSocketToken(socket, payload), slug)) {
        return rejectUnauthorized(callback, 'Akses ditolak: Anda tidak berwenang mengubah istirahat meja ini.');
      }
      try {
        const updated = sanitizePublicFrame(await frameService.toggleRest(slug, { isRest, restReturnTime }));
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] rest:toggle error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('settings:update', async (newSettings, callback) => {
      if (!isAdminToken(getSocketToken(socket, newSettings))) {
        return rejectUnauthorized(callback, 'Akses ditolak: Hanya Super Admin yang dapat mengubah pengaturan global.');
      }
      try {
        const updated = await settingsService.updateSettings(newSettings);
        io.emit('settings:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] settings:update error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:rest-all', async (payload, callback) => {
      const { restReturnTime } = payload || {};
      if (!isAdminToken(getSocketToken(socket, payload))) {
        return rejectUnauthorized(callback, 'Akses ditolak: Hanya Super Admin yang dapat mengubah status massal.');
      }
      try {
        const frames = sanitizePublicFrames(await frameService.bulkRestAll(true, restReturnTime));
        io.emit('frames:synced', frames);
        if (typeof callback === 'function') callback({ success: true, data: frames });
      } catch (err) {
        console.error('[Socket.io] bulk:rest-all error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:open-all', async (payload, callback) => {
      if (!isAdminToken(getSocketToken(socket, payload))) {
        return rejectUnauthorized(callback, 'Akses ditolak: Hanya Super Admin yang dapat mengubah status massal.');
      }
      try {
        const frames = sanitizePublicFrames(await frameService.bulkRestAll(false));
        io.emit('frames:synced', frames);
        if (typeof callback === 'function') callback({ success: true, data: frames });
      } catch (err) {
        console.error('[Socket.io] bulk:open-all error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:reset-all-queues', async (payload, callback) => {
      if (!isAdminToken(getSocketToken(socket, payload))) {
        return rejectUnauthorized(callback, 'Akses ditolak: Hanya Super Admin yang dapat mereset seluruh antrean.');
      }
      try {
        const frames = sanitizePublicFrames(await frameService.bulkResetAllQueues());
        io.emit('frames:synced', frames);
        io.emit('tickets:cleared', { frameSlug: null });
        if (typeof callback === 'function') callback({ success: true, data: frames });
      } catch (err) {
        console.error('[Socket.io] bulk:reset-all-queues error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.io] Client terputus: ${socket.id}`);
    });
  });
}
