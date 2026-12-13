import path from 'path';
import fs from 'fs/promises';
import { config } from '../config/index.js';
import { frameService } from '../services/FrameService.js';
import { ticketService } from '../services/TicketService.js';
import { uploadService } from '../services/UploadService.js';
import { storageRepository } from '../repositories/StorageManager.js';
import { sanitizePublicFrame, sanitizePublicFrames } from '../services/AuthService.js';

export class FrameController {
  constructor(service = frameService) {
    this.service = service;
  }

  getAllFrames = async (req, res, next) => {
    try {
      const frames = await this.service.getAllFrames();
      res.json({ success: true, data: sanitizePublicFrames(frames) });
    } catch (err) {
      next(err);
    }
  };

  getFrameBySlug = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const frame = await this.service.getFrame(slug);
      res.json({ success: true, data: sanitizePublicFrame(frame) });
    } catch (err) {
      next(err);
    }
  };

  verifyPin = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { pin } = req.body || {};
      const result = await this.service.verifyLoketPin(slug, pin);
      if (result.success) {
        return res.json(result);
      }
      return res.status(401).json(result);
    } catch (err) {
      next(err);
    }
  };

  updateFrame = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const payload = { ...(req.body || {}) };

      // Mengubah PIN meja hanya diperbolehkan untuk Super Admin
      if (payload.pin !== undefined && req.auth?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Akses ditolak: Hanya Super Administrator yang dapat mengubah PIN meja.'
        });
      }

      const updated = sanitizePublicFrame(await this.service.updateFrame(slug, payload));

      const io = req.app.get('io');
      if (io) {
        io.emit('frame:updated', updated);
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  callNext = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const updated = sanitizePublicFrame(await this.service.callNextQueue(slug));

      const io = req.app.get('io');
      if (io) {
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
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  recall = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const updated = sanitizePublicFrame(await this.service.recallQueue(slug));

      const io = req.app.get('io');
      if (io) {
        io.emit('server:time', { serverNow: Date.now() });
        io.emit('queue:called', {
          slug,
          frame: updated,
          visitorName: updated.lastCalledVisitorName || '',
          photoUrl: updated.lastCalledPhotoUrl || ''
        });
        io.emit('frame:updated', updated);
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  setQueue = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { queueCurrent, queueNext, queueDigits, code, queueFormat } = req.body;
      const updated = sanitizePublicFrame(
        await this.service.setQueueManual(slug, {
          queueCurrent,
          queueNext,
          queueDigits,
          code,
          queueFormat
        })
      );

      const io = req.app.get('io');
      if (io) {
        io.emit('frame:updated', updated);
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  bulkSetQueueDigits = async (req, res, next) => {
    try {
      const { queueDigits = 2 } = req.body;
      const updatedFrames = sanitizePublicFrames(await this.service.bulkSetQueueDigits(queueDigits));

      const io = req.app.get('io');
      if (io) {
        updatedFrames.forEach((frame) => io.emit('frame:updated', frame));
      }

      res.json({ success: true, data: updatedFrames });
    } catch (err) {
      next(err);
    }
  };

  resetQueue = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const updated = sanitizePublicFrame(await this.service.resetQueue(slug));

      const io = req.app.get('io');
      if (io) {
        io.emit('frame:updated', updated);
        io.emit('tickets:cleared', { frameSlug: updated.slug });
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  setStatus = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { status, restReturnTime } = req.body;
      const updated = sanitizePublicFrame(await this.service.setStatus(slug, { status, restReturnTime }));

      const io = req.app.get('io');
      if (io) {
        io.emit('frame:updated', updated);
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  bulkSetStatus = async (req, res, next) => {
    try {
      const { status, restReturnTime } = req.body;
      const updatedFrames = sanitizePublicFrames(await this.service.bulkSetStatus(status, restReturnTime));

      const io = req.app.get('io');
      if (io) {
        updatedFrames.forEach((frame) => io.emit('frame:updated', frame));
      }

      res.json({ success: true, data: updatedFrames });
    } catch (err) {
      next(err);
    }
  };

  toggleRest = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { isRest, restReturnTime } = req.body;
      const updated = sanitizePublicFrame(await this.service.toggleRest(slug, { isRest, restReturnTime }));

      const io = req.app.get('io');
      if (io) {
        io.emit('frame:updated', updated);
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  bulkRest = async (req, res, next) => {
    try {
      const { isRest, restReturnTime } = req.body;
      const frames = sanitizePublicFrames(await this.service.bulkRestAll(isRest, restReturnTime));

      const io = req.app.get('io');
      if (io) {
        io.emit('frames:synced', frames);
      }

      res.json({ success: true, data: frames });
    } catch (err) {
      next(err);
    }
  };

  bulkReset = async (req, res, next) => {
    try {
      const frames = sanitizePublicFrames(await this.service.bulkResetAllQueues());

      const io = req.app.get('io');
      if (io) {
        io.emit('frames:synced', frames);
        io.emit('tickets:cleared', { frameSlug: null });
      }

      res.json({ success: true, data: frames });
    } catch (err) {
      next(err);
    }
  };

  resetImage = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { type } = req.body; // 'poster'
      await this.service.getFrame(slug);
      let updates = {};
      if (type === 'poster') {
        updates = { posterUrl: '', displayMode: 'queue_info' };
      }
      const updated = sanitizePublicFrame(await this.service.updateFrame(slug, updates));
      const io = req.app.get('io');
      if (io) io.emit('frame:updated', updated);
      res.json({ success: true, message: `Gambar ${type} berhasil direset.`, data: updated });
    } catch (err) {
      next(err);
    }
  };

  uploadGallery = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length === 0) {
        return res.status(400).json({ success: false, message: 'Tidak ada berkas foto atau video yang diunggah.' });
      }

      const items = files.map((file) => {
        const mediaType = uploadService.detectMediaType(file.mimetype, file.filename);
        const cleanTitle = path.basename(file.originalname || file.filename, path.extname(file.originalname || file.filename));
        return {
          url: uploadService.formatFileUrl(file.filename),
          mediaType,
          title: cleanTitle || (mediaType === 'video' ? 'Video Meja' : 'Poster Meja'),
          enabled: true
        };
      });

      const updated = sanitizePublicFrame(await this.service.addGalleryItems(slug, items));

      // Catat seluruh foto & video yang diunggah ke riwayat media_uploads di database
      for (const file of files) {
        const mediaType = uploadService.detectMediaType(file.mimetype, file.filename);
        try {
          await storageRepository.recordMediaUpload({
            category: mediaType === 'video' ? 'gallery_video' : 'gallery_image',
            frameSlug: updated.slug || slug,
            originalName: file.originalname || file.filename,
            filename: file.filename,
            url: uploadService.formatFileUrl(file.filename),
            mimeType: file.mimetype || '',
            sizeBytes: file.size || 0
          });
        } catch (logErr) {
          console.warn('[FrameController] Gagal mencatat media_uploads galeri:', logErr.message);
        }
      }

      const io = req.app.get('io');
      if (io) io.emit('frame:updated', updated);

      res.status(201).json({
        success: true,
        message: `${items.length} media berhasil ditambahkan ke galeri.`,
        data: updated
      });
    } catch (err) {
      next(err);
    }
  };

  updateGalleryItem = async (req, res, next) => {
    try {
      const { slug, itemId } = req.params;
      const { enabled, title } = req.body || {};
      const updated = sanitizePublicFrame(await this.service.updateGalleryItem(slug, itemId, { enabled, title }));

      const io = req.app.get('io');
      if (io) io.emit('frame:updated', updated);

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  reorderGallery = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { orderedIds } = req.body || {};
      const updated = sanitizePublicFrame(await this.service.reorderGalleryItems(slug, orderedIds));

      const io = req.app.get('io');
      if (io) io.emit('frame:updated', updated);

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };

  deleteGalleryItem = async (req, res, next) => {
    try {
      const { slug, itemId } = req.params;
      const { frame: updatedRaw, removedItem, stillReferenced } = await this.service.deleteGalleryItem(slug, itemId);
      const updated = sanitizePublicFrame(updatedRaw);

      if (removedItem && !stillReferenced && removedItem.url?.startsWith('/uploads/')) {
        const filename = path.basename(removedItem.url);
        const filePath = path.join(config.uploadDir, filename);
        fs.unlink(filePath).catch(() => {});
        storageRepository.markMediaDeleted(removedItem.url).catch(() => {});
      }

      const io = req.app.get('io');
      if (io) io.emit('frame:updated', updated);

      res.json({ success: true, message: 'Media berhasil dihapus dari galeri.', data: updated });
    } catch (err) {
      next(err);
    }
  };

  setVisibility = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { enabled } = req.body || {};
      const result = await this.service.setFrameVisibility(slug, enabled);
      const safeFrame = sanitizePublicFrame(result.frame);
      const safeFrames = sanitizePublicFrames(result.frames);

      const io = req.app.get('io');
      if (io) {
        io.emit('frames:synced', safeFrames);
      }

      res.json({
        success: true,
        message: safeFrame.enabled
          ? `${safeFrame.title} (${safeFrame.subCategory}) diaktifkan di Layar Videotron.`
          : `${safeFrame.title} (${safeFrame.subCategory}) disembunyikan dari Layar Videotron.`,
        data: { frame: safeFrame, frames: safeFrames }
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ success: false, message: err.message });
      }
      next(err);
    }
  };

  createFrame = async (req, res, next) => {
    try {
      const { title, subCategory, serviceName, code, pin } = req.body || {};
      const result = await this.service.createCustomFrame({
        title,
        subCategory,
        serviceName,
        code,
        pin
      });
      const safeFrame = sanitizePublicFrame(result.frame);
      const safeFrames = sanitizePublicFrames(result.frames);

      const io = req.app.get('io');
      if (io) {
        io.emit('frames:synced', safeFrames);
      }

      res.status(201).json({
        success: true,
        message: `${safeFrame.title} (${safeFrame.subCategory}) berhasil ditambahkan.`,
        data: { frame: safeFrame, frames: safeFrames }
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ success: false, message: err.message });
      }
      next(err);
    }
  };

  deleteFrame = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const result = await this.service.deleteCustomFrame(slug);
      const safeRemoved = sanitizePublicFrame(result.removedFrame);
      const safeFrames = sanitizePublicFrames(result.frames);

      const io = req.app.get('io');
      if (io) {
        io.emit('frames:synced', safeFrames);
      }

      res.json({
        success: true,
        message: `${safeRemoved.title} (${safeRemoved.subCategory}) berhasil dihapus.`,
        data: { removedFrame: safeRemoved, frames: safeFrames }
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ success: false, message: err.message });
      }
      next(err);
    }
  };
}

export const frameController = new FrameController();
