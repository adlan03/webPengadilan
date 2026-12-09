import path from 'path';
import multer from 'multer';
import { config } from '../config/index.js';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const ALLOWED_VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

const ALLOWED_GALLERY_EXTENSIONS = new Set([...ALLOWED_IMAGE_EXTENSIONS, ...ALLOWED_VIDEO_EXTENSIONS]);
const ALLOWED_GALLERY_MIMES = new Set([...ALLOWED_IMAGE_MIMES, ...ALLOWED_VIDEO_MIMES]);

export class UploadService {
  constructor() {
    this.storage = multer.diskStorage({
      destination: (req, file, cb) => {
        cb(null, config.uploadDir);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        let ext = path.extname(file.originalname || '').toLowerCase();
        if (!ALLOWED_GALLERY_EXTENSIONS.has(ext)) {
          if (file.mimetype === 'image/png') ext = '.png';
          else if (file.mimetype === 'image/webp') ext = '.webp';
          else if (file.mimetype === 'video/mp4') ext = '.mp4';
          else if (file.mimetype === 'video/webm') ext = '.webm';
          else if (file.mimetype === 'video/quicktime') ext = '.mov';
          else ext = '.jpg';
        }
        const rawBase = path.basename(file.originalname || 'upload', path.extname(file.originalname || ''));
        const safeBase = rawBase.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 40) || 'berkas';
        cb(null, `${safeBase}-${uniqueSuffix}${ext}`);
      }
    });

    this.imageFilter = (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_IMAGE_MIMES.has(file.mimetype) || !ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
        return cb(new Error('Format berkas tidak diizinkan. Hanya berkas gambar JPG, JPEG, PNG, dan WEBP yang diperbolehkan.'));
      }
      cb(null, true);
    };

    this.galleryFilter = (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_GALLERY_MIMES.has(file.mimetype) || !ALLOWED_GALLERY_EXTENSIONS.has(ext)) {
        return cb(new Error('Format berkas tidak diizinkan. Gunakan foto (JPG, PNG, WEBP) atau video (MP4, WEBM, MOV).'));
      }
      cb(null, true);
    };

    this.upload = multer({
      storage: this.storage,
      fileFilter: this.imageFilter,
      limits: {
        fileSize: 15 * 1024 * 1024 // 15MB limit for images
      }
    });

    this.galleryUpload = multer({
      storage: this.storage,
      fileFilter: this.galleryFilter,
      limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit per file for videos & high-res posters
      }
    });
  }

  getMiddleware(fieldName = 'image') {
    return this.upload.single(fieldName);
  }

  getGalleryMiddleware(fieldName = 'media', maxCount = 10) {
    return this.galleryUpload.array(fieldName, maxCount);
  }

  detectMediaType(mimetype = '', filename = '') {
    const ext = path.extname(filename || '').toLowerCase();
    if (ALLOWED_VIDEO_MIMES.has(mimetype) || ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
      return 'video';
    }
    return 'image';
  }

  formatFileUrl(filename) {
    return `/uploads/${filename}`;
  }
}

export const uploadService = new UploadService();
