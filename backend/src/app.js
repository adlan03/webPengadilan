import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import os from 'os';
import crypto from 'crypto';
import { config } from './config/index.js';
import { frameController } from './controllers/FrameController.js';
import { settingsController } from './controllers/SettingsController.js';
import { uploadController } from './controllers/UploadController.js';
import { ticketController } from './controllers/TicketController.js';
import { uploadService } from './services/UploadService.js';
import { setupSocketHandlers } from './sockets/socketHandler.js';
import { initializeStorage, getStorageStatus, storageRepository } from './repositories/StorageManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
  }
});

app.set('io', io);

// Security Headers & Server Clock Sync Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Server-Time', String(Date.now()));
  next();
});

app.use(cors({ origin: '*', exposedHeaders: ['X-Server-Time'] }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/uploads', express.static(config.uploadDir));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'Videotron PTSP Pengadilan Negeri Sungguminasa',
    time: new Date().toISOString(),
    serverNow: Date.now(),
    storage: getStorageStatus()
  });
});

// Admin Authentication & Verification
const ADMIN_SECRET = 'ptsp-pn-sungguminasa-secret-key-2026';
function generateAdminToken() {
  return crypto.createHmac('sha256', ADMIN_SECRET).update(`admin-pn-sungguminasa-${new Date().toDateString()}`).digest('hex');
}

export function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'] || req.headers['authorization']?.replace(/^Bearer\s+/i, '');
  const expectedToken = generateAdminToken();
  if (token && token === expectedToken) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Akses ditolak: Operasi ini memerlukan autentikasi Super Administrator.'
  });
}

app.post('/api/admin/verify', (req, res) => {
  const { password } = req.body || {};
  if (password === '@dmin123') {
    const token = generateAdminToken();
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

// Frame Routes
app.get('/api/frames', frameController.getAllFrames);
app.post('/api/frames', frameController.createFrame);
app.get('/api/frames/:slug', frameController.getFrameBySlug);
app.delete('/api/frames/:slug', frameController.deleteFrame);
app.patch('/api/frames/:slug/visibility', frameController.setVisibility);
app.post('/api/frames/:slug/verify-pin', frameController.verifyPin);
app.put('/api/frames/:slug', frameController.updateFrame);
app.post('/api/frames/:slug/call-next', frameController.callNext);
app.post('/api/frames/:slug/recall', frameController.recall);
app.post('/api/frames/:slug/set-queue', frameController.setQueue);
app.post('/api/frames/:slug/reset-queue', frameController.resetQueue);
app.post('/api/frames/:slug/reset-image', frameController.resetImage);
app.post('/api/frames/:slug/gallery', uploadService.getGalleryMiddleware('media', 10), frameController.uploadGallery);
app.patch('/api/frames/:slug/gallery/:itemId', frameController.updateGalleryItem);
app.put('/api/frames/:slug/gallery/reorder', frameController.reorderGallery);
app.delete('/api/frames/:slug/gallery/:itemId', frameController.deleteGalleryItem);
app.post('/api/frames/:slug/toggle-rest', frameController.toggleRest);
app.post('/api/frames/:slug/status', frameController.setStatus);

app.post('/api/frames/bulk/rest', frameController.bulkRest);
app.post('/api/frames/bulk/status', frameController.bulkSetStatus);
app.post('/api/frames/bulk/reset', requireAdmin, frameController.bulkReset);
app.post('/api/frames/bulk/queue-digits', frameController.bulkSetQueueDigits);

// Settings Routes
app.get('/api/settings', settingsController.getSettings);
app.put('/api/settings', requireAdmin, settingsController.updateSettings);

// Upload Routes
app.post('/api/upload', uploadService.getMiddleware('image'), uploadController.handleUpload);

// Self-Service Queue Ticket Routes
app.get('/api/tickets', ticketController.getAll);
app.post('/api/tickets', ticketController.create);
app.delete('/api/tickets/:id', requireAdmin, ticketController.delete);
app.post('/api/tickets/reset', requireAdmin, ticketController.reset);
app.post('/api/frames/:slug/jump-call', ticketController.jumpCall);
app.post('/api/frames/:slug/service/start', ticketController.startService);
app.post('/api/frames/:slug/service/stop', ticketController.stopService);

// Permanent History Routes (MySQL / JSON Audit Logs)
app.get('/api/history/services', async (req, res, next) => {
  try {
    const { slug = '', dateKey = '', limit = 200 } = req.query;
    const logs = await storageRepository.getServiceLogs({ slug, dateKey, limit });
    res.json({ success: true, storage: getStorageStatus().driver, data: logs });
  } catch (err) {
    next(err);
  }
});

app.get('/api/history/media', async (req, res, next) => {
  try {
    const { category = '', frameSlug = '', includeDeleted = 'false', limit = 200 } = req.query;
    const uploads = await storageRepository.getMediaUploads({
      category,
      frameSlug,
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
  console.error('[Error Handler]', err.stack || err.message);
  res.status(500).json({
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
