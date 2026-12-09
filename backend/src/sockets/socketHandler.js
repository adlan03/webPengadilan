import { frameService } from '../services/FrameService.js';
import { settingsService } from '../services/SettingsService.js';
import { ticketService } from '../services/TicketService.js';

export function setupSocketHandlers(io) {
  io.on('connection', async (socket) => {
    console.log(`[Socket.io] Client terhubung: ${socket.id}`);

    try {
      const [settings, frames] = await Promise.all([
        settingsService.getSettings(),
        frameService.getAllFrames()
      ]);
      socket.emit('init:data', { settings, frames, serverNow: Date.now() });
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

    socket.on('frame:update', async ({ slug, data }, callback) => {
      try {
        const updated = await frameService.updateFrame(slug, data);
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] frame:update error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:next', async ({ slug }, callback) => {
      try {
        const updated = await frameService.callNextQueue(slug);
        io.emit('queue:called', { slug, frame: updated });
        io.emit('frame:updated', updated);
        const tickets = await ticketService.getAllTickets(updated.slug);
        io.emit('tickets:synced', { slug: updated.slug, tickets });
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:next error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:recall', async ({ slug }, callback) => {
      try {
        const updated = await frameService.recallQueue(slug);
        io.emit('queue:called', { slug, frame: updated });
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:recall error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:set', async ({ slug, queueCurrent, queueNext, queueDigits, code, queueFormat }, callback) => {
      try {
        const updated = await frameService.setQueueManual(slug, {
          queueCurrent,
          queueNext,
          queueDigits,
          code,
          queueFormat
        });
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:set error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('queue:reset', async ({ slug }, callback) => {
      try {
        const updated = await frameService.resetQueue(slug);
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] queue:reset error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('status:set', async ({ slug, status, restReturnTime }, callback) => {
      try {
        const updated = await frameService.setStatus(slug, { status, restReturnTime });
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] status:set error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:set-status', async ({ status, restReturnTime }, callback) => {
      try {
        const updatedFrames = await frameService.bulkSetStatus(status, restReturnTime);
        updatedFrames.forEach((frame) => io.emit('frame:updated', frame));
        if (typeof callback === 'function') callback({ success: true, data: updatedFrames });
      } catch (err) {
        console.error('[Socket.io] bulk:set-status error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('rest:toggle', async ({ slug, isRest, restReturnTime }, callback) => {
      try {
        const updated = await frameService.toggleRest(slug, { isRest, restReturnTime });
        io.emit('frame:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] rest:toggle error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('settings:update', async (newSettings, callback) => {
      try {
        const updated = await settingsService.updateSettings(newSettings);
        io.emit('settings:updated', updated);
        if (typeof callback === 'function') callback({ success: true, data: updated });
      } catch (err) {
        console.error('[Socket.io] settings:update error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:rest-all', async ({ restReturnTime }, callback) => {
      try {
        const frames = await frameService.bulkRestAll(true, restReturnTime);
        io.emit('frames:synced', frames);
        if (typeof callback === 'function') callback({ success: true, data: frames });
      } catch (err) {
        console.error('[Socket.io] bulk:rest-all error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:open-all', async (_, callback) => {
      try {
        const frames = await frameService.bulkRestAll(false);
        io.emit('frames:synced', frames);
        if (typeof callback === 'function') callback({ success: true, data: frames });
      } catch (err) {
        console.error('[Socket.io] bulk:open-all error:', err.message);
        if (typeof callback === 'function') callback({ success: false, error: err.message });
      }
    });

    socket.on('bulk:reset-all-queues', async (_, callback) => {
      try {
        const frames = await frameService.bulkResetAllQueues();
        io.emit('frames:synced', frames);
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
