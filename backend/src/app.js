import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import os from 'os';
import { config } from './config/index.js';
import { frameController } from './controllers/FrameController.js';
import { settingsController } from './controllers/SettingsController.js';
import { uploadController } from './controllers/UploadController.js';
import { ticketController } from './controllers/TicketController.js';
import { uploadService } from './services/UploadService.js';
import { setupSocketHandlers } from './sockets/socketHandler.js';
import { initializeStorage, getStorageStatus, storageRepository } from './repositories/StorageManager.js';
import {
  verifyAdminPassword,
  issueAdminToken,
  requireAdmin,
  requireStaff,
  requireDeskStaff,
  extractAuthToken,
  isStaffToken,
  createRateLimiter
} from './services/AuthService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = http.createServer(app);

// Dynamic CORS allowlist from config.corsOrigins ('*' or comma-separated domains)
const corsOriginOption =
  !config.corsOrigins || config.corsOrigins.trim() === '*'
    ? '*'
    : config.corsOrigins.split(',').map((o) => o.trim()).filter(Boolean);

const io = new Server(httpServer, {
  cors: {
    origin: corsOriginOption,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  }
});

app.set('io', io);
app.disable('x-powered-by');

// Security Headers & Server Clock Sync Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Server-Time', String(Date.now()));
  next();
});

app.use(
  cors({
    origin: corsOriginOption,
    exposedHeaders: ['X-Server-Time']
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/uploads', express.static(config.uploadDir));

// Rate limiters (dipisahkan per fungsi agar kios /antrean & suara TV tidak saling memblokir)
const authRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
  message: 'Terlalu banyak percobaan login/PIN. Silakan tunggu beberapa menit lalu coba lagi.'
});

const publicQueueRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 300,
  message: 'Terlalu banyak permintaan pendaftaran antrean dari perangkat ini. Silakan coba sesaat lagi.'
});

const publicUploadRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 300,
  skip: (req) => isStaffToken(extractAuthToken(req)),
  message: 'Terlalu banyak unggahan foto dari perangkat ini. Silakan coba sesaat lagi.'
});

const ttsRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 600,
  message: 'Terlalu banyak permintaan audio TTS dalam waktu singkat.'
});

// Cache memori untuk audio TTS agar panggilan berulang instan & hemat kuota
const ttsAudioCache = new Map();
const TTS_CACHE_MAX = 150;
const TTS_CACHE_TTL_MS = 60 * 60 * 1000;

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'Videotron PTSP Pengadilan Negeri Sungguminasa',
    time: new Date().toISOString(),
    serverNow: Date.now(),
    storage: getStorageStatus()
  });
});

// Fallback TTS Audio Proxy (dipakai untuk konsistensi suara Bahasa Indonesia di seluruh TV/perangkat LAN)
app.get('/api/tts', ttsRateLimiter, async (req, res) => {
  const rawText = String(req.query?.text || '').trim().slice(0, 240);
  if (!rawText) {
    return res.status(400).json({ success: false, message: 'Parameter text wajib diisi.' });
  }

  const cached = ttsAudioCache.get(rawText);
  if (cached && cached.expiresAt > Date.now()) {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(cached.buffer);
  }

  try {
    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=${encodeURIComponent(rawText)}`;
    const upstream = await fetch(ttsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!upstream.ok) {
      return res.status(502).json({ success: false, message: 'Layanan TTS cadangan tidak tersedia.' });
    }
    const audioBuf = Buffer.from(await upstream.arrayBuffer());
    if (ttsAudioCache.size >= TTS_CACHE_MAX) {
      const oldestKey = ttsAudioCache.keys().next().value;
      if (oldestKey !== undefined) ttsAudioCache.delete(oldestKey);
    }
    ttsAudioCache.set(rawText, { buffer: audioBuf, expiresAt: Date.now() + TTS_CACHE_TTL_MS });

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(audioBuf);
  } catch {
    return res.status(503).json({ success: false, message: 'TTS cadangan tidak dapat dijangkau (offline).' });
  }
});

// Admin Authentication & Verification
app.post('/api/admin/verify', authRateLimiter, (req, res) => {
  const { password } = req.body || {};
  if (verifyAdminPassword(password)) {
    const token = issueAdminToken();
    return res.json({
      success: true,
      token,
      message: 'Autentikasi Super Administrator berhasil.'
    });
  }
  return res.status(401).json({
    success: false,
    message: 'Kata sandi Super Administrator salah. Akses ditolak.'
  });
});

// Public Read Routes (PIN stripped) & Auth Check
app.get('/api/frames', frameController.getAllFrames);
app.get('/api/frames/:slug', frameController.getFrameBySlug);
app.post('/api/frames/:slug/verify-pin', authRateLimiter, frameController.verifyPin);

// Admin-Only Bulk Routes (WAJIB sebelum route berparameter /api/frames/:slug/* agar tidak tertimpa)
app.post('/api/frames/bulk/rest', requireAdmin, frameController.bulkRest);
app.post('/api/frames/bulk/status', requireAdmin, frameController.bulkSetStatus);
app.post('/api/frames/bulk/reset', requireAdmin, frameController.bulkReset);
app.post('/api/frames/bulk/queue-digits', requireAdmin, frameController.bulkSetQueueDigits);

// Optional / Custom Meja Management Routes (Operator atau Super Admin)
app.post('/api/frames', requireStaff, frameController.createFrame);
app.delete('/api/frames/:slug', requireStaff, frameController.deleteFrame);
app.patch('/api/frames/:slug/visibility', requireStaff, frameController.setVisibility);

// Desk-Scoped Staff-Protected Routes (Operator hanya untuk mejanya sendiri; Super Admin semua meja)
app.put('/api/frames/:slug', requireDeskStaff, frameController.updateFrame);
app.post('/api/frames/:slug/call-next', requireDeskStaff, frameController.callNext);
app.post('/api/frames/:slug/recall', requireDeskStaff, frameController.recall);
app.post('/api/frames/:slug/set-queue', requireDeskStaff, frameController.setQueue);
app.post('/api/frames/:slug/reset-queue', requireDeskStaff, frameController.resetQueue);
app.post('/api/frames/:slug/reset-image', requireDeskStaff, frameController.resetImage);
app.post('/api/frames/:slug/gallery', requireDeskStaff, uploadService.getGalleryMiddleware('media', 10), frameController.uploadGallery);
app.patch('/api/frames/:slug/gallery/:itemId', requireDeskStaff, frameController.updateGalleryItem);
app.put('/api/frames/:slug/gallery/reorder', requireDeskStaff, frameController.reorderGallery);
app.delete('/api/frames/:slug/gallery/:itemId', requireDeskStaff, frameController.deleteGalleryItem);
app.post('/api/frames/:slug/toggle-rest', requireDeskStaff, frameController.toggleRest);
app.post('/api/frames/:slug/status', requireDeskStaff, frameController.setStatus);

// Settings Routes
app.get('/api/settings', settingsController.getSettings);
app.put('/api/settings', requireAdmin, settingsController.updateSettings);

// Upload Routes (selfie publik dibatasi rate-limit khusus upload; staf/admin bebas limit)
app.post('/api/upload', publicUploadRateLimiter, uploadService.getMiddleware('image'), uploadController.handleUpload);

// Self-Service Queue Ticket Routes
app.post('/api/tickets', publicQueueRateLimiter, ticketController.create); // Publik untuk kios /antrean
app.get('/api/tickets', requireStaff, ticketController.getAll); // Data PII dilindungi & diisolasi per meja untuk operator
app.delete('/api/tickets/:id', requireAdmin, ticketController.delete);
app.post('/api/tickets/reset', requireAdmin, ticketController.reset);
app.post('/api/frames/:slug/jump-call', requireDeskStaff, ticketController.jumpCall);
app.post('/api/frames/:slug/service/start', requireDeskStaff, ticketController.startService);
app.post('/api/frames/:slug/service/stop', requireDeskStaff, ticketController.stopService);

// Permanent History Routes (Data PII & audit log dilindungi; operator hanya bisa membaca mejanya sendiri)
app.get('/api/history/services', requireStaff, async (req, res, next) => {
  try {
    const { slug = '', dateKey = '', dateFrom = '', dateTo = '', limit = 500 } = req.query;
    const effectiveSlug = req.auth?.role === 'operator' ? req.auth.slug : slug;
    const logs = await storageRepository.getServiceLogs({
      slug: effectiveSlug,
      dateKey,
      dateFrom,
      dateTo,
      limit
    });
    res.json({ success: true, storage: getStorageStatus().driver, data: logs });
  } catch (err) {
    next(err);
  }
});

app.get('/api/history/media', requireStaff, async (req, res, next) => {
  try {
    const { category = '', frameSlug = '', includeDeleted = 'false', limit = 200 } = req.query;
    const effectiveFrameSlug = req.auth?.role === 'operator' ? req.auth.slug : frameSlug;
    const uploads = await storageRepository.getMediaUploads({
      category,
      frameSlug: effectiveFrameSlug,
      includeDeleted: includeDeleted === 'true',
      limit
    });
    res.json({ success: true, storage: getStorageStatus().driver, data: uploads });
  } catch (err) {
    next(err);
  }
});

// Frontend Integration
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
if (existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res, next) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
      return res.sendFile(path.join(frontendDistPath, 'index.html'));
    }
    next();
  });
}

// Global Error Handler
app.use((err, req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'Ukuran berkas terlalu besar melebihi batas maksimal yang diizinkan.'
    });
  }
  if (err?.name === 'MulterError' || (err?.message && err.message.startsWith('Format '))) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  const statusCode = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
  if (statusCode >= 500) {
    console.error('[Error Handler]', err.stack || err.message);
  }
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Terjadi kesalahan internal pada server backend.'
  });
});

setupSocketHandlers(io);

async function startServer() {
  const storageInfo = await initializeStorage();

  httpServer.listen(config.port, config.host, () => {
    const nets = os.networkInterfaces();
    const lanIps = [];
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          lanIps.push({ iface: name, ip: net.address });
        }
      }
    }

    console.log(`================================================================`);
    console.log(` SERVER VIDEOTRON PTSP PN SUNGGUMINASA AKTIF`);
    console.log(` Local URL : http://localhost:${config.port}`);
    lanIps.forEach(({ iface, ip }) => {
      console.log(` LAN Access (${iface}) : http://${ip}:${config.port}`);
    });
    console.log(` Storage   : ${storageInfo.driver.toUpperCase()} — ${storageInfo.message}`);
    console.log(` Uploads   : ${config.uploadDir}`);
    if (existsSync(frontendDistPath)) {
      console.log(` Frontend  : Integrated (Serving build from ${frontendDistPath})`);
    }
    console.log(`================================================================`);
  });
}

startServer().catch((err) => {
  console.error('[Startup Fatal Error]', err.message);
  process.exit(1);
});
