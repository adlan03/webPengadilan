import { uploadService } from '../services/UploadService.js';
import { settingsService } from '../services/SettingsService.js';
import { frameService } from '../services/FrameService.js';
import { storageRepository } from '../repositories/StorageManager.js';

export class UploadController {
  constructor(service = uploadService) {
    this.service = service;
  }

  handleUpload = async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Tidak ada file gambar yang diunggah.' });
      }

      const fileUrl = this.service.formatFileUrl(req.file.filename);
      const { type, frameSlug } = req.body;
      const io = req.app.get('io');

      if (type === 'background') {
        const updatedSettings = await settingsService.updateSettings({ backgroundImage: fileUrl });
        if (io) io.emit('settings:updated', updatedSettings);
      } else if (type === 'logo') {
        const updatedSettings = await settingsService.updateSettings({ logoUrl: fileUrl });
        if (io) io.emit('settings:updated', updatedSettings);
      } else if (type === 'poster' && frameSlug) {
        const updated = await frameService.updateFrame(frameSlug, {
          posterUrl: fileUrl,
          displayMode: 'poster'
        });
        if (io) io.emit('frame:updated', updated);
      }

      try {
        await storageRepository.recordMediaUpload({
          category: type || 'other',
          frameSlug: frameSlug || null,
          originalName: req.file.originalname || req.file.filename,
          filename: req.file.filename,
          url: fileUrl,
          mimeType: req.file.mimetype || '',
          sizeBytes: req.file.size || 0
        });
      } catch (logErr) {
        console.warn('[UploadController] Gagal mencatat media_uploads:', logErr.message);
      }

      res.json({
        success: true,
        message: 'Gambar berhasil diunggah.',
        url: fileUrl,
        filename: req.file.filename
      });
    } catch (err) {
      next(err);
    }
  };
}

export const uploadController = new UploadController();
