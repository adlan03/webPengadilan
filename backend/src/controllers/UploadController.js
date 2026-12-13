import fs from 'fs/promises';
import { uploadService } from '../services/UploadService.js';
import { settingsService } from '../services/SettingsService.js';
import { frameService } from '../services/FrameService.js';
import { storageRepository } from '../repositories/StorageManager.js';
import {
  extractAuthToken,
  isAdminToken,
  isStaffToken,
  canAccessDesk,
  sanitizePublicFrame
} from '../services/AuthService.js';

async function isValidImageMagicBytes(filePath) {
  let handle = null;
  try {
    handle = await fs.open(filePath, 'r');
    const buf = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buf, 0, 12, 0);
    if (bytesRead < 4) return false;

    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytesRead >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return true;
    }
    // WEBP: RIFF....WEBP
    if (
      bytesRead >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
}

export class UploadController {
  constructor(service = uploadService) {
    this.service = service;
  }

  handleUpload = async (req, res, next) => {
    try {
      const { type, frameSlug } = req.body || {};
      const token = extractAuthToken(req);

      // Publik /antrean hanya boleh mengunggah visitor_selfie; logo/background/poster wajib login staf/admin
      if (type === 'background' || type === 'logo') {
        if (!isAdminToken(token)) {
          if (req.file?.path) fs.unlink(req.file.path).catch(() => {});
          return res.status(403).json({
            success: false,
            message: 'Akses ditolak: Mengubah logo atau latar belakang memerlukan autentikasi Super Admin.'
          });
        }
      } else if (type === 'poster' && frameSlug) {
        if (!canAccessDesk(token, frameSlug)) {
          if (req.file?.path) fs.unlink(req.file.path).catch(() => {});
          return res.status(403).json({
            success: false,
            message: 'Akses ditolak: Anda tidak berwenang mengunggah poster untuk meja ini.'
          });
        }
      } else if (type !== 'visitor_selfie') {
        if (!isStaffToken(token)) {
          if (req.file?.path) fs.unlink(req.file.path).catch(() => {});
          return res.status(401).json({
            success: false,
            message: 'Sesi tidak valid. Silakan login sebagai Operator atau Super Admin.'
          });
        }
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Tidak ada file gambar yang diunggah.' });
      }

      // Validasi magic bytes gambar agar file non-gambar yang disamarkan berekstensi .jpg/.png ditolak
      const validImage = await isValidImageMagicBytes(req.file.path);
      if (!validImage) {
        fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({
          success: false,
          message: 'Berkas rusak atau bukan gambar asli (JPG, PNG, atau WEBP).'
        });
      }

      const fileUrl = this.service.formatFileUrl(req.file.filename);
      const io = req.app.get('io');

      if (type === 'background') {
        const updatedSettings = await settingsService.updateSettings({ backgroundImage: fileUrl });
        if (io) io.emit('settings:updated', updatedSettings);
      } else if (type === 'logo') {
        const updatedSettings = await settingsService.updateSettings({ logoUrl: fileUrl });
        if (io) io.emit('settings:updated', updatedSettings);
      } else if (type === 'poster' && frameSlug) {
        const updated = sanitizePublicFrame(
          await frameService.updateFrame(frameSlug, {
            posterUrl: fileUrl,
            displayMode: 'poster'
          })
        );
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
