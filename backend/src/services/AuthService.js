import crypto from 'crypto';
import { config } from '../config/index.js';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam

function signPayload(payloadB64) {
  return crypto
    .createHmac('sha256', config.authSecret)
    .update(payloadB64)
    .digest('base64url');
}

export function issueToken({ role, slug = null }, ttlMs = TOKEN_TTL_MS) {
  const payload = {
    role,
    slug,
    iat: Date.now(),
    exp: Date.now() + ttlMs
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function issueAdminToken() {
  return issueToken({ role: 'admin' });
}

export function issueOperatorToken(slug = '') {
  return issueToken({ role: 'operator', slug: String(slug || '').toLowerCase() });
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, receivedSig] = parts;
  if (!payloadB64 || !receivedSig) return null;

  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(receivedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (!decoded || typeof decoded !== 'object') return null;
    if (!decoded.exp || Date.now() > Number(decoded.exp)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function verifyAdminPassword(password) {
  const input = String(password || '');
  const expected = String(config.adminPassword || '');
  const a = Buffer.from(input, 'utf-8');
  const b = Buffer.from(expected, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function extractAuthToken(req) {
  const adminHeader = req.headers?.['x-admin-token'];
  const operatorHeader = req.headers?.['x-operator-token'];
  const bearerHeader = req.headers?.authorization?.replace(/^Bearer\s+/i, '');
  return adminHeader || operatorHeader || bearerHeader || '';
}

export function isAdminToken(token) {
  const payload = verifyToken(token);
  return Boolean(payload && payload.role === 'admin');
}

export function isStaffToken(token) {
  const payload = verifyToken(token);
  return Boolean(payload && (payload.role === 'admin' || payload.role === 'operator'));
}

export function canAccessDesk(token, targetSlug = '') {
  const payload = verifyToken(token);
  if (!payload) return false;
  if (payload.role === 'admin') return true;
  if (payload.role === 'operator') {
    const cleanTarget = String(targetSlug || '').trim().toLowerCase();
    const cleanTokenSlug = String(payload.slug || '').trim().toLowerCase();
    return Boolean(cleanTarget && cleanTokenSlug && cleanTarget === cleanTokenSlug);
  }
  return false;
}

export function requireAdmin(req, res, next) {
  const token = extractAuthToken(req);
  if (isAdminToken(token)) {
    req.auth = verifyToken(token);
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Akses ditolak: Operasi ini memerlukan autentikasi Super Administrator.'
  });
}

export function requireStaff(req, res, next) {
  const token = extractAuthToken(req);
  const payload = verifyToken(token);
  if (payload && (payload.role === 'admin' || payload.role === 'operator')) {
    req.auth = payload;
    return next();
  }
  return res.status(401).json({
    success: false,
    message: 'Sesi tidak valid atau sudah berakhir. Silakan login kembali sebagai Operator atau Super Admin.'
  });
}

export function requireDeskStaff(req, res, next) {
  const token = extractAuthToken(req);
  const payload = verifyToken(token);
  if (!payload || (payload.role !== 'admin' && payload.role !== 'operator')) {
    return res.status(401).json({
      success: false,
      message: 'Sesi tidak valid atau sudah berakhir. Silakan login kembali sebagai Operator atau Super Admin.'
    });
  }

  if (payload.role === 'admin') {
    req.auth = payload;
    return next();
  }

  const targetSlug = String(req.params?.slug || '').trim().toLowerCase();
  const tokenSlug = String(payload.slug || '').trim().toLowerCase();
  if (!targetSlug || !tokenSlug || targetSlug !== tokenSlug) {
    return res.status(403).json({
      success: false,
      message: `Akses ditolak: Sesi operator Anda hanya berwenang untuk meja '${tokenSlug.toUpperCase()}'.`
    });
  }

  req.auth = payload;
  return next();
}

/**
 * Strip sensitive PIN from frame objects before sending to public clients or sockets.
 */
export function sanitizePublicFrame(frame) {
  if (!frame || typeof frame !== 'object') return frame;
  const { pin: _pin, ...safeFrame } = frame;
  return safeFrame;
}

export function sanitizePublicFrames(frames) {
  if (!Array.isArray(frames)) return [];
  return frames.map((f) => sanitizePublicFrame(f));
}

/**
 * Lightweight zero-dependency sliding-window rate limiter middleware.
 */
export function createRateLimiter({
  windowMs = 5 * 60 * 1000,
  max = 20,
  message = 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.',
  skip = null
} = {}) {
  const buckets = new Map();

  // Periodic cleanup to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (now > entry.resetAt) {
        buckets.delete(key);
      }
    }
  }, Math.max(windowMs, 60000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    if (typeof skip === 'function' && skip(req)) {
      return next();
    }
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let bucket = buckets.get(ip);

    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(ip, bucket);
    }

    bucket.count += 1;
    if (bucket.count > max) {
      return res.status(429).json({
        success: false,
        message
      });
    }

    return next();
  };
}
