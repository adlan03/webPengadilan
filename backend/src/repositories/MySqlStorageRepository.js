import mysql from 'mysql2/promise';
import { config } from '../config/index.js';

class AsyncLock {
  constructor() {
    this.queue = Promise.resolve();
  }

  acquire(fn) {
    const result = this.queue.then(() => fn());
    this.queue = result.catch(() => {});
    return result;
  }
}

const DEFAULT_SETTINGS = {
  mainTitle: 'PELAYANAN TERPADU SATU PINTU (PTSP)',
  subTitle: 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA',
  agencyBadge: 'MAHKAMAH AGUNG REPUBLIK INDONESIA',
  runningText:
    'MAKLUMAT PELAYANAN: DENGAN INI KAMI MENYATAKAN SANGGUP MENYELENGGARAKAN PELAYANAN SESUAI STANDAR PELAYANAN YANG TELAH DITETAPKAN SERTA MEMBERIKAN PELAYANAN YANG CEPAT, TRANSPARAN, PASTI, DAN TANPA PUNGUTAN LIAR MENUJU WBK & WBBM.',
  backgroundImage: '/uploads/background.png',
  logoUrl: '/uploads/logo-pn-sungguminasa.png'
};

const DEFAULT_FRAMES = [
  { id: '1', slug: 'ecourt', code: 'A', pin: '1111', title: 'MEJA 1', subCategory: 'E-COURT', serviceName: 'Layanan Elektronik Court', enabled: true, isOptional: false, isPresetOptional: false, isCustom: false },
  { id: '2', slug: 'pidana', code: 'B', pin: '2222', title: 'MEJA 2', subCategory: 'PIDANA', serviceName: 'Kepaniteraan Pidana', enabled: true, isOptional: false, isPresetOptional: false, isCustom: false },
  { id: '3', slug: 'perdata', code: 'C', pin: '3333', title: 'MEJA 3', subCategory: 'PERDATA', serviceName: 'Kepaniteraan Perdata', enabled: true, isOptional: false, isPresetOptional: false, isCustom: false },
  { id: '4', slug: 'umum', code: 'D', pin: '4444', title: 'MEJA 4', subCategory: 'UMUM', serviceName: 'Sub Bagian Umum & Keuangan', enabled: true, isOptional: false, isPresetOptional: false, isCustom: false },
  { id: '5', slug: 'hukum', code: 'E', pin: '5555', title: 'MEJA 5', subCategory: 'HUKUM', serviceName: 'Kepaniteraan Hukum', enabled: true, isOptional: false, isPresetOptional: false, isCustom: false },
  { id: '6', slug: 'posbakum', code: 'F', pin: '6666', title: 'MEJA 6', subCategory: 'POSBAKUM', serviceName: 'Pos Bantuan Hukum', enabled: false, isOptional: true, isPresetOptional: true, isCustom: false },
  { id: '7', slug: 'btn', code: 'G', pin: '7777', title: 'MEJA 7', subCategory: 'BANK BTN', serviceName: 'Layanan Perbankan Bank BTN', enabled: false, isOptional: true, isPresetOptional: true, isCustom: false }
];

const TABLE_DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS \`settings\` (
    \`id\` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    \`main_title\` VARCHAR(160) NOT NULL DEFAULT 'PELAYANAN TERPADU SATU PINTU (PTSP)',
    \`sub_title\` VARCHAR(160) NOT NULL DEFAULT 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA',
    \`agency_badge\` VARCHAR(160) NOT NULL DEFAULT 'MAHKAMAH AGUNG REPUBLIK INDONESIA',
    \`running_text\` TEXT NOT NULL,
    \`background_image\` VARCHAR(255) NOT NULL DEFAULT '/uploads/background.png',
    \`logo_url\` VARCHAR(255) NOT NULL DEFAULT '/uploads/logo-pn-sungguminasa.png',
    \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`frames\` (
    \`id\` VARCHAR(64) NOT NULL,
    \`slug\` VARCHAR(64) NOT NULL,
    \`code\` VARCHAR(10) NOT NULL DEFAULT 'A',
    \`pin\` VARCHAR(32) NOT NULL DEFAULT '1111',
    \`title\` VARCHAR(60) NOT NULL,
    \`sub_category\` VARCHAR(80) NOT NULL,
    \`service_name\` VARCHAR(160) NOT NULL DEFAULT '',
    \`service_info\` TEXT NULL,
    \`status\` ENUM('MELAYANI', 'ISTIRAHAT', 'TUTUP') NOT NULL DEFAULT 'MELAYANI',
    \`is_rest\` TINYINT(1) NOT NULL DEFAULT 0,
    \`rest_return_time\` VARCHAR(60) NOT NULL DEFAULT '13.00 WITA',
    \`queue_current\` INT UNSIGNED NOT NULL DEFAULT 0,
    \`queue_next\` INT UNSIGNED NOT NULL DEFAULT 1,
    \`queue_digits\` TINYINT UNSIGNED NOT NULL DEFAULT 2,
    \`queue_format\` VARCHAR(60) NOT NULL DEFAULT '',
    \`poster_url\` VARCHAR(255) NOT NULL DEFAULT '',
    \`poster_fit\` VARCHAR(16) NOT NULL DEFAULT 'cover',
    \`display_mode\` VARCHAR(32) NOT NULL DEFAULT 'queue_info',
    \`last_called_at\` VARCHAR(40) NULL,
    \`last_called_visitor_name\` VARCHAR(120) NOT NULL DEFAULT '',
    \`last_called_photo_url\` VARCHAR(255) NOT NULL DEFAULT '',
    \`active_service_json\` LONGTEXT NULL,
    \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
    \`is_optional\` TINYINT(1) NOT NULL DEFAULT 0,
    \`is_preset_optional\` TINYINT(1) NOT NULL DEFAULT 0,
    \`is_custom\` TINYINT(1) NOT NULL DEFAULT 0,
    \`sort_order\` INT NOT NULL DEFAULT 0,
    \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_frames_slug\` (\`slug\`),
    KEY \`idx_frames_enabled_sort\` (\`enabled\`, \`sort_order\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`frame_gallery\` (
    \`id\` VARCHAR(80) NOT NULL,
    \`frame_slug\` VARCHAR(64) NOT NULL,
    \`url\` VARCHAR(255) NOT NULL,
    \`media_type\` ENUM('image', 'video') NOT NULL DEFAULT 'image',
    \`title\` VARCHAR(120) NOT NULL DEFAULT 'Media Galeri',
    \`enabled\` TINYINT(1) NOT NULL DEFAULT 1,
    \`sort_order\` INT NOT NULL DEFAULT 0,
    \`created_at\` VARCHAR(40) NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_gallery_frame_sort\` (\`frame_slug\`, \`sort_order\`),
    CONSTRAINT \`fk_gallery_frame_slug\`
      FOREIGN KEY (\`frame_slug\`) REFERENCES \`frames\` (\`slug\`)
      ON DELETE CASCADE
      ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`tickets\` (
    \`id\` VARCHAR(80) NOT NULL,
    \`frame_slug\` VARCHAR(64) NOT NULL,
    \`loket_title\` VARCHAR(60) NOT NULL,
    \`sub_category\` VARCHAR(80) NOT NULL,
    \`service_name\` VARCHAR(160) NOT NULL DEFAULT '',
    \`code\` VARCHAR(10) NOT NULL DEFAULT 'A',
    \`ticket_number\` INT UNSIGNED NOT NULL DEFAULT 1,
    \`formatted_number\` VARCHAR(32) NOT NULL,
    \`visitor_name\` VARCHAR(120) NOT NULL,
    \`whatsapp\` VARCHAR(32) NOT NULL DEFAULT '',
    \`photo_url\` VARCHAR(255) NOT NULL DEFAULT '',
    \`service_status\` ENUM('MENUNGGU', 'DIPANGGIL', 'DALAM_LAYANAN', 'SELESAI') NOT NULL DEFAULT 'MENUNGGU',
    \`called_at\` VARCHAR(40) NULL,
    \`service_started_at\` VARCHAR(40) NULL,
    \`service_ended_at\` VARCHAR(40) NULL,
    \`service_duration_seconds\` INT UNSIGNED NULL,
    \`date_key\` VARCHAR(16) NOT NULL,
    \`date_formatted\` VARCHAR(64) NOT NULL DEFAULT '',
    \`time_wita\` VARCHAR(32) NOT NULL DEFAULT '',
    \`created_at\` VARCHAR(40) NOT NULL,
    PRIMARY KEY (\`id\`),
    KEY \`idx_tickets_frame_date\` (\`frame_slug\`, \`date_key\`),
    KEY \`idx_tickets_status\` (\`service_status\`),
    KEY \`idx_tickets_created\` (\`created_at\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`service_logs\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`ticket_id\` VARCHAR(80) NULL,
    \`frame_slug\` VARCHAR(64) NOT NULL,
    \`loket_title\` VARCHAR(60) NOT NULL,
    \`sub_category\` VARCHAR(80) NOT NULL,
    \`formatted_number\` VARCHAR(32) NOT NULL DEFAULT '',
    \`visitor_name\` VARCHAR(120) NOT NULL DEFAULT '',
    \`whatsapp\` VARCHAR(32) NOT NULL DEFAULT '',
    \`photo_url\` VARCHAR(255) NOT NULL DEFAULT '',
    \`started_at\` VARCHAR(40) NOT NULL,
    \`ended_at\` VARCHAR(40) NOT NULL,
    \`duration_seconds\` INT UNSIGNED NOT NULL DEFAULT 0,
    \`date_key\` VARCHAR(16) NOT NULL,
    \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    KEY \`idx_service_logs_frame_date\` (\`frame_slug\`, \`date_key\`),
    KEY \`idx_service_logs_created\` (\`created_at\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`media_uploads\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`category\` VARCHAR(40) NOT NULL DEFAULT 'other',
    \`frame_slug\` VARCHAR(64) NULL,
    \`original_name\` VARCHAR(255) NOT NULL DEFAULT '',
    \`filename\` VARCHAR(255) NOT NULL,
    \`url\` VARCHAR(255) NOT NULL,
    \`mime_type\` VARCHAR(100) NOT NULL DEFAULT '',
    \`size_bytes\` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    \`is_deleted\` TINYINT(1) NOT NULL DEFAULT 0,
    \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    KEY \`idx_media_category_frame\` (\`category\`, \`frame_slug\`),
    KEY \`idx_media_url\` (\`url\`),
    KEY \`idx_media_created\` (\`created_at\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
];

function safeJsonParse(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export class MySqlStorageRepository {
  constructor(dbConfig = config.mysql, customPool = null) {
    this.dbConfig = dbConfig;
    this.pool = customPool;
    this.lock = new AsyncLock();
    this.driver = 'mysql';
  }

  async init() {
    if (!this.pool) {
      // Attempt to ensure database exists (safe to ignore if shared hosting restricts CREATE DATABASE)
      let bootstrapConn = null;
      try {
        bootstrapConn = await mysql.createConnection({
          host: this.dbConfig.host,
          port: this.dbConfig.port,
          user: this.dbConfig.user,
          password: this.dbConfig.password,
          allowPublicKeyRetrieval: true,
          connectTimeout: 5000
        });
        const safeDb = String(this.dbConfig.database || 'videotron_ptsp').replace(/[^a-zA-Z0-9_]/g, '');
        await bootstrapConn.query(
          `CREATE DATABASE IF NOT EXISTS \`${safeDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );
      } catch (err) {
        // If error is purely lack of CREATE DATABASE privilege on shared hosting, continue to direct pool connect
        if (err?.code !== 'ER_DBACCESS_DENIED_ERROR' && err?.code !== 'ER_ACCESS_DENIED_ERROR') {
          throw err;
        }
      } finally {
        if (bootstrapConn) {
          await bootstrapConn.end().catch(() => {});
        }
      }

      this.pool = mysql.createPool({
        host: this.dbConfig.host,
        port: this.dbConfig.port,
        user: this.dbConfig.user,
        password: this.dbConfig.password,
        database: this.dbConfig.database,
        allowPublicKeyRetrieval: true,
        waitForConnections: true,
        connectionLimit: this.dbConfig.connectionLimit || 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        connectTimeout: 5000
      });
    }

    const conn = await this.pool.getConnection();
    try {
      await conn.ping();
      for (const ddl of TABLE_DDL_STATEMENTS) {
        await conn.query(ddl);
      }

      // Safe schema migration for existing frames table missing last_called_photo_url
      const [photoColRows] = await conn.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'frames' AND COLUMN_NAME = 'last_called_photo_url'`
      );
      if (!photoColRows || photoColRows.length === 0) {
        await conn.query(
          `ALTER TABLE \`frames\` ADD COLUMN \`last_called_photo_url\` VARCHAR(255) NOT NULL DEFAULT '' AFTER \`last_called_visitor_name\``
        );
      }

      // Seed default settings if absent
      await conn.query(
        `INSERT IGNORE INTO \`settings\`
          (\`id\`, \`main_title\`, \`sub_title\`, \`agency_badge\`, \`running_text\`, \`background_image\`, \`logo_url\`)
         VALUES (1, ?, ?, ?, ?, ?, ?)`,
        [
          DEFAULT_SETTINGS.mainTitle,
          DEFAULT_SETTINGS.subTitle,
          DEFAULT_SETTINGS.agencyBadge,
          DEFAULT_SETTINGS.runningText,
          DEFAULT_SETTINGS.backgroundImage,
          DEFAULT_SETTINGS.logoUrl
        ]
      );

      // Safe migration: rename legacy 'bni' preset to 'btn' (Bank BTN)
      const [btnCheck] = await conn.query("SELECT `id` FROM `frames` WHERE `slug` = 'btn' LIMIT 1");
      if (!btnCheck || btnCheck.length === 0) {
        await conn.query(
          "UPDATE `frames` SET `slug` = 'btn', `sub_category` = 'BANK BTN', `service_name` = 'Layanan Perbankan Bank BTN' WHERE `slug` = 'bni'"
        );
        await conn.query(
          "UPDATE `tickets` SET `frame_slug` = 'btn', `sub_category` = 'BANK BTN', `service_name` = 'Layanan Perbankan Bank BTN' WHERE `frame_slug` = 'bni'"
        );
      }

      // Seed default frames (5 core + 2 optional Posbakum & Bank BTN) if absent
      for (let i = 0; i < DEFAULT_FRAMES.length; i += 1) {
        const f = DEFAULT_FRAMES[i];
        await conn.query(
          `INSERT IGNORE INTO \`frames\`
            (\`id\`, \`slug\`, \`code\`, \`pin\`, \`title\`, \`sub_category\`, \`service_name\`,
             \`status\`, \`is_rest\`, \`rest_return_time\`, \`queue_current\`, \`queue_next\`,
             \`queue_digits\`, \`poster_fit\`, \`display_mode\`, \`enabled\`,
             \`is_optional\`, \`is_preset_optional\`, \`is_custom\`, \`sort_order\`)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', ?, ?, ?, ?, ?)`,
          [
            f.id,
            f.slug,
            f.code,
            f.pin,
            f.title,
            f.subCategory,
            f.serviceName,
            f.enabled ? 1 : 0,
            f.isOptional ? 1 : 0,
            f.isPresetOptional ? 1 : 0,
            f.isCustom ? 1 : 0,
            i + 1
          ]
        );
      }
    } finally {
      conn.release();
    }

    return true;
  }

  async close() {
    if (this.pool) {
      await this.pool.end().catch(() => {});
      this.pool = null;
    }
  }

  _mapSettingsRow(row) {
    if (!row) return { ...DEFAULT_SETTINGS };
    return {
      mainTitle: row.main_title,
      subTitle: row.sub_title,
      agencyBadge: row.agency_badge,
      runningText: row.running_text,
      backgroundImage: row.background_image,
      logoUrl: row.logo_url
    };
  }

  _mapFrameRow(row, galleryList = []) {
    return {
      id: row.id,
      slug: row.slug,
      code: row.code,
      pin: row.pin,
      title: row.title,
      subCategory: row.sub_category,
      serviceName: row.service_name || '',
      serviceInfo: row.service_info || '',
      status: row.status || 'MELAYANI',
      isRest: Boolean(row.is_rest),
      restReturnTime: row.rest_return_time || '13.00 WITA',
      queueCurrent: Number(row.queue_current) || 0,
      queueNext: Number(row.queue_next) || 1,
      queueDigits: Number(row.queue_digits) || 2,
      queueFormat: row.queue_format || '',
      posterUrl: row.poster_url || '',
      posterFit: row.poster_fit || 'cover',
      displayMode: row.display_mode || 'queue_info',
      lastCalledAt: row.last_called_at || null,
      lastCalledVisitorName: row.last_called_visitor_name || '',
      lastCalledPhotoUrl: row.last_called_photo_url || '',
      activeService: safeJsonParse(row.active_service_json, null),
      enabled: Boolean(row.enabled),
      isOptional: Boolean(row.is_optional),
      isPresetOptional: Boolean(row.is_preset_optional),
      isCustom: Boolean(row.is_custom),
      gallery: galleryList
    };
  }

  _mapTicketRow(row) {
    return {
      id: row.id,
      frameSlug: row.frame_slug,
      loketTitle: row.loket_title,
      subCategory: row.sub_category,
      serviceName: row.service_name || '',
      code: row.code,
      ticketNumber: Number(row.ticket_number) || 1,
      formattedNumber: row.formatted_number,
      visitorName: row.visitor_name,
      whatsapp: row.whatsapp || '',
      photoUrl: row.photo_url || '',
      serviceStatus: row.service_status || 'MENUNGGU',
      calledAt: row.called_at || null,
      serviceStartedAt: row.service_started_at || null,
      serviceEndedAt: row.service_ended_at || null,
      serviceDurationSeconds:
        row.service_duration_seconds === null || row.service_duration_seconds === undefined
          ? null
          : Number(row.service_duration_seconds),
      dateKey: row.date_key,
      dateFormatted: row.date_formatted || '',
      timeWita: row.time_wita || '',
      createdAt: row.created_at
    };
  }

  async _readAllOnConn(conn) {
    const [settingsRows] = await conn.query('SELECT * FROM `settings` WHERE `id` = 1 LIMIT 1');
    const [frameRows] = await conn.query('SELECT * FROM `frames` ORDER BY `sort_order` ASC, `id` ASC');
    const [galleryRows] = await conn.query('SELECT * FROM `frame_gallery` ORDER BY `sort_order` ASC, `created_at` ASC');
    const [ticketRows] = await conn.query('SELECT * FROM `tickets` ORDER BY `created_at` DESC LIMIT 1000');

    const galleryBySlug = new Map();
    for (const g of galleryRows) {
      if (!galleryBySlug.has(g.frame_slug)) {
        galleryBySlug.set(g.frame_slug, []);
      }
      galleryBySlug.get(g.frame_slug).push({
        id: g.id,
        url: g.url,
        mediaType: g.media_type === 'video' ? 'video' : 'image',
        title: g.title || 'Media Galeri',
        enabled: Boolean(g.enabled),
        createdAt: g.created_at
      });
    }

    return {
      settings: this._mapSettingsRow(settingsRows[0]),
      frames: frameRows.map((row) => this._mapFrameRow(row, galleryBySlug.get(row.slug) || [])),
      tickets: ticketRows.map((row) => this._mapTicketRow(row))
    };
  }

  async _syncAllOnConn(conn, data) {
    // 1. Sync Settings
    if (data.settings) {
      const s = { ...DEFAULT_SETTINGS, ...data.settings };
      await conn.query(
        `INSERT INTO \`settings\`
          (\`id\`, \`main_title\`, \`sub_title\`, \`agency_badge\`, \`running_text\`, \`background_image\`, \`logo_url\`)
         VALUES (1, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
          \`main_title\` = VALUES(\`main_title\`),
          \`sub_title\` = VALUES(\`sub_title\`),
          \`agency_badge\` = VALUES(\`agency_badge\`),
          \`running_text\` = VALUES(\`running_text\`),
          \`background_image\` = VALUES(\`background_image\`),
          \`logo_url\` = VALUES(\`logo_url\`)`,
        [s.mainTitle, s.subTitle, s.agencyBadge, s.runningText, s.backgroundImage, s.logoUrl]
      );
    }

    // 2. Sync Frames & Frame Galleries
    if (Array.isArray(data.frames)) {
      const keepSlugs = data.frames.map((f) => f.slug).filter(Boolean);
      if (keepSlugs.length > 0) {
        const placeholders = keepSlugs.map(() => '?').join(', ');
        await conn.query(`DELETE FROM \`frames\` WHERE \`slug\` NOT IN (${placeholders})`, keepSlugs);
      }

      for (let i = 0; i < data.frames.length; i += 1) {
        const f = data.frames[i];
        await conn.query(
          `INSERT INTO \`frames\`
            (\`id\`, \`slug\`, \`code\`, \`pin\`, \`title\`, \`sub_category\`, \`service_name\`, \`service_info\`,
             \`status\`, \`is_rest\`, \`rest_return_time\`, \`queue_current\`, \`queue_next\`, \`queue_digits\`,
             \`queue_format\`, \`poster_url\`, \`poster_fit\`, \`display_mode\`, \`last_called_at\`,
             \`last_called_visitor_name\`, \`last_called_photo_url\`, \`active_service_json\`, \`enabled\`, \`is_optional\`,
             \`is_preset_optional\`, \`is_custom\`, \`sort_order\`)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
            \`code\` = VALUES(\`code\`),
            \`pin\` = VALUES(\`pin\`),
            \`title\` = VALUES(\`title\`),
            \`sub_category\` = VALUES(\`sub_category\`),
            \`service_name\` = VALUES(\`service_name\`),
            \`service_info\` = VALUES(\`service_info\`),
            \`status\` = VALUES(\`status\`),
            \`is_rest\` = VALUES(\`is_rest\`),
            \`rest_return_time\` = VALUES(\`rest_return_time\`),
            \`queue_current\` = VALUES(\`queue_current\`),
            \`queue_next\` = VALUES(\`queue_next\`),
            \`queue_digits\` = VALUES(\`queue_digits\`),
            \`queue_format\` = VALUES(\`queue_format\`),
            \`poster_url\` = VALUES(\`poster_url\`),
            \`poster_fit\` = VALUES(\`poster_fit\`),
            \`display_mode\` = VALUES(\`display_mode\`),
            \`last_called_at\` = VALUES(\`last_called_at\`),
            \`last_called_visitor_name\` = VALUES(\`last_called_visitor_name\`),
            \`last_called_photo_url\` = VALUES(\`last_called_photo_url\`),
            \`active_service_json\` = VALUES(\`active_service_json\`),
            \`enabled\` = VALUES(\`enabled\`),
            \`is_optional\` = VALUES(\`is_optional\`),
            \`is_preset_optional\` = VALUES(\`is_preset_optional\`),
            \`is_custom\` = VALUES(\`is_custom\`),
            \`sort_order\` = VALUES(\`sort_order\`)`,
          [
            String(f.id || f.slug),
            f.slug,
            f.code || 'A',
            String(f.pin || '1111'),
            f.title || 'MEJA',
            f.subCategory || '',
            f.serviceName || '',
            f.serviceInfo || '',
            ['MELAYANI', 'ISTIRAHAT', 'TUTUP'].includes(f.status) ? f.status : 'MELAYANI',
            f.isRest ? 1 : 0,
            f.restReturnTime || '13.00 WITA',
            Math.max(0, Number(f.queueCurrent) || 0),
            Math.max(1, Number(f.queueNext) || 1),
            [1, 2, 3].includes(Number(f.queueDigits)) ? Number(f.queueDigits) : 2,
            f.queueFormat || '',
            f.posterUrl || '',
            f.posterFit || 'cover',
            f.displayMode || 'queue_info',
            f.lastCalledAt || null,
            f.lastCalledVisitorName || '',
            f.lastCalledPhotoUrl || '',
            f.activeService ? JSON.stringify(f.activeService) : null,
            f.enabled === false ? 0 : 1,
            f.isOptional ? 1 : 0,
            f.isPresetOptional ? 1 : 0,
            f.isCustom ? 1 : 0,
            i + 1
          ]
        );

        // Sync gallery rows for this frame
        const gallery = Array.isArray(f.gallery) ? f.gallery : [];
        if (gallery.length === 0) {
          await conn.query('DELETE FROM `frame_gallery` WHERE `frame_slug` = ?', [f.slug]);
        } else {
          const keepGalleryIds = gallery.map((g) => g.id).filter(Boolean);
          if (keepGalleryIds.length > 0) {
            const gPlaceholders = keepGalleryIds.map(() => '?').join(', ');
            await conn.query(
              `DELETE FROM \`frame_gallery\` WHERE \`frame_slug\` = ? AND \`id\` NOT IN (${gPlaceholders})`,
              [f.slug, ...keepGalleryIds]
            );
          }

          for (let gIdx = 0; gIdx < gallery.length; gIdx += 1) {
            const g = gallery[gIdx];
            await conn.query(
              `INSERT INTO \`frame_gallery\`
                (\`id\`, \`frame_slug\`, \`url\`, \`media_type\`, \`title\`, \`enabled\`, \`sort_order\`, \`created_at\`)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON DUPLICATE KEY UPDATE
                \`url\` = VALUES(\`url\`),
                \`media_type\` = VALUES(\`media_type\`),
                \`title\` = VALUES(\`title\`),
                \`enabled\` = VALUES(\`enabled\`),
                \`sort_order\` = VALUES(\`sort_order\`)`,
              [
                g.id,
                f.slug,
                g.url,
                g.mediaType === 'video' ? 'video' : 'image',
                g.title || 'Media Galeri',
                g.enabled === false ? 0 : 1,
                gIdx + 1,
                g.createdAt || new Date().toISOString()
              ]
            );
          }
        }
      }
    }

    // 3. Sync Tickets
    if (Array.isArray(data.tickets)) {
      const keepTicketIds = data.tickets.map((t) => t.id).filter(Boolean);
      if (keepTicketIds.length === 0) {
        await conn.query('DELETE FROM `tickets`');
      } else {
        const tPlaceholders = keepTicketIds.map(() => '?').join(', ');
        await conn.query(`DELETE FROM \`tickets\` WHERE \`id\` NOT IN (${tPlaceholders})`, keepTicketIds);

        for (const t of data.tickets) {
          await conn.query(
            `INSERT INTO \`tickets\`
              (\`id\`, \`frame_slug\`, \`loket_title\`, \`sub_category\`, \`service_name\`, \`code\`,
               \`ticket_number\`, \`formatted_number\`, \`visitor_name\`, \`whatsapp\`, \`photo_url\`,
               \`service_status\`, \`called_at\`, \`service_started_at\`, \`service_ended_at\`,
               \`service_duration_seconds\`, \`date_key\`, \`date_formatted\`, \`time_wita\`, \`created_at\`)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
              \`service_status\` = VALUES(\`service_status\`),
              \`called_at\` = VALUES(\`called_at\`),
              \`service_started_at\` = VALUES(\`service_started_at\`),
              \`service_ended_at\` = VALUES(\`service_ended_at\`),
              \`service_duration_seconds\` = VALUES(\`service_duration_seconds\`),
              \`photo_url\` = VALUES(\`photo_url\`)`,
            [
              t.id,
              t.frameSlug,
              t.loketTitle || '',
              t.subCategory || '',
              t.serviceName || '',
              t.code || 'A',
              Number(t.ticketNumber) || 1,
              t.formattedNumber || '',
              t.visitorName || '',
              t.whatsapp || '',
              t.photoUrl || '',
              ['MENUNGGU', 'DIPANGGIL', 'DALAM_LAYANAN', 'SELESAI'].includes(t.serviceStatus)
                ? t.serviceStatus
                : 'MENUNGGU',
              t.calledAt || null,
              t.serviceStartedAt || null,
              t.serviceEndedAt || null,
              t.serviceDurationSeconds === null || t.serviceDurationSeconds === undefined
                ? null
                : Math.max(0, Number(t.serviceDurationSeconds) || 0),
              t.dateKey || new Date().toISOString().slice(0, 10),
              t.dateFormatted || '',
              t.timeWita || '',
              t.createdAt || new Date().toISOString()
            ]
          );
        }
      }
    }
  }

  async readAll() {
    const conn = await this.pool.getConnection();
    try {
      return await this._readAllOnConn(conn);
    } finally {
      conn.release();
    }
  }

  async writeAll(data) {
    return this.lock.acquire(async () => {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        await this._syncAllOnConn(conn, data);
        await conn.commit();
        return data;
      } catch (err) {
        await conn.rollback().catch(() => {});
        throw err;
      } finally {
        conn.release();
      }
    });
  }

  async getSettings() {
    const data = await this.readAll();
    return data.settings || {};
  }

  async updateSettings(partialSettings) {
    return await this.mutateDataAtomic((data) => {
      data.settings = { ...data.settings, ...partialSettings };
      return data.settings;
    });
  }

  async getFrames() {
    const data = await this.readAll();
    return data.frames || [];
  }

  async getFrameBySlug(slug) {
    const frames = await this.getFrames();
    return frames.find((f) => f.slug === slug || f.id === slug) || null;
  }

  async updateFrame(slug, updates) {
    return await this.mutateDataAtomic((data) => {
      const index = data.frames.findIndex((f) => f.slug === slug || f.id === slug);
      if (index === -1) {
        throw new Error(`Frame with slug/id '${slug}' not found.`);
      }
      data.frames[index] = {
        ...data.frames[index],
        ...updates
      };
      return data.frames[index];
    });
  }

  async updateAllFrames(updaterFn) {
    return await this.mutateDataAtomic((data) => {
      data.frames = data.frames.map((frame, index) => updaterFn(frame, index));
      return data.frames;
    });
  }

  async getTickets() {
    const data = await this.readAll();
    return Array.isArray(data.tickets) ? data.tickets : [];
  }

  async createTicketAtomic(builderFn) {
    return await this.mutateDataAtomic((data) => {
      if (!Array.isArray(data.tickets)) data.tickets = [];
      const ticket = builderFn(data);
      data.tickets.unshift(ticket);
      if (data.tickets.length > 1000) {
        data.tickets = data.tickets.slice(0, 1000);
      }
      return ticket;
    });
  }

  async deleteTicket(id) {
    return this.lock.acquire(async () => {
      const [res] = await this.pool.query('DELETE FROM `tickets` WHERE `id` = ?', [id]);
      return res.affectedRows > 0;
    });
  }

  async clearTickets(frameSlug = null) {
    return this.lock.acquire(async () => {
      if (frameSlug) {
        await this.pool.query('DELETE FROM `tickets` WHERE `frame_slug` = ?', [frameSlug]);
      } else {
        await this.pool.query('DELETE FROM `tickets`');
      }
      return true;
    });
  }

  async mutateDataAtomic(mutatorFn) {
    return this.lock.acquire(async () => {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const data = await this._readAllOnConn(conn);
        const result = mutatorFn(data);
        await this._syncAllOnConn(conn, data);
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback().catch(() => {});
        throw err;
      } finally {
        conn.release();
      }
    });
  }

  // --- Permanent Audit History Methods (Service Logs & Media Uploads) ---

  async recordServiceLog(entry) {
    const [res] = await this.pool.query(
      `INSERT INTO \`service_logs\`
        (\`ticket_id\`, \`frame_slug\`, \`loket_title\`, \`sub_category\`, \`formatted_number\`,
         \`visitor_name\`, \`whatsapp\`, \`photo_url\`, \`started_at\`, \`ended_at\`,
         \`duration_seconds\`, \`date_key\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.ticketId || null,
        entry.frameSlug || '',
        entry.loketTitle || '',
        entry.subCategory || '',
        entry.formattedNumber || '',
        entry.visitorName || '',
        entry.whatsapp || '',
        entry.photoUrl || '',
        entry.startedAt || new Date().toISOString(),
        entry.endedAt || new Date().toISOString(),
        Math.max(0, Number(entry.durationSeconds) || 0),
        entry.dateKey || new Date().toISOString().slice(0, 10)
      ]
    );
    return { id: res.insertId, ...entry };
  }

  async getServiceLogs({ slug = '', dateKey = '', dateFrom = '', dateTo = '', limit = 500 } = {}) {
    const where = [];
    const params = [];
    if (slug) {
      where.push('`frame_slug` = ?');
      params.push(slug);
    }
    if (dateKey) {
      where.push('`date_key` = ?');
      params.push(dateKey);
    }
    if (dateFrom) {
      where.push('`date_key` >= ?');
      params.push(dateFrom);
    }
    if (dateTo) {
      where.push('`date_key` <= ?');
      params.push(dateTo);
    }
    const safeLimit = Math.min(Math.max(1, Number(limit) || 500), 5000);
    const sql = `SELECT * FROM \`service_logs\` ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY \`id\` DESC LIMIT ?`;
    params.push(safeLimit);
    const [rows] = await this.pool.query(sql, params);
    return rows.map((r) => ({
      id: r.id,
      ticketId: r.ticket_id,
      frameSlug: r.frame_slug,
      loketTitle: r.loket_title,
      subCategory: r.sub_category,
      formattedNumber: r.formatted_number,
      visitorName: r.visitor_name,
      whatsapp: r.whatsapp,
      photoUrl: r.photo_url,
      startedAt: r.started_at,
      endedAt: r.ended_at,
      durationSeconds: Number(r.duration_seconds) || 0,
      dateKey: r.date_key,
      createdAt: r.created_at
    }));
  }

  async recordMediaUpload(entry) {
    const [res] = await this.pool.query(
      `INSERT INTO \`media_uploads\`
        (\`category\`, \`frame_slug\`, \`original_name\`, \`filename\`, \`url\`, \`mime_type\`, \`size_bytes\`, \`is_deleted\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        entry.category || 'other',
        entry.frameSlug || null,
        entry.originalName || '',
        entry.filename || '',
        entry.url || '',
        entry.mimeType || '',
        Math.max(0, Number(entry.sizeBytes) || 0)
      ]
    );
    return { id: res.insertId, ...entry, isDeleted: false };
  }

  async markMediaDeleted(url) {
    if (!url) return false;
    const [res] = await this.pool.query('UPDATE `media_uploads` SET `is_deleted` = 1 WHERE `url` = ?', [url]);
    return res.affectedRows > 0;
  }

  async getMediaUploads({ category = '', frameSlug = '', includeDeleted = false, limit = 200 } = {}) {
    const where = [];
    const params = [];
    if (!includeDeleted) {
      where.push('`is_deleted` = 0');
    }
    if (category) {
      where.push('`category` = ?');
      params.push(category);
    }
    if (frameSlug) {
      where.push('`frame_slug` = ?');
      params.push(frameSlug);
    }
    const safeLimit = Math.min(Math.max(1, Number(limit) || 200), 1000);
    const sql = `SELECT * FROM \`media_uploads\` ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY \`id\` DESC LIMIT ?`;
    params.push(safeLimit);
    const [rows] = await this.pool.query(sql, params);
    return rows.map((r) => ({
      id: r.id,
      category: r.category,
      frameSlug: r.frame_slug,
      originalName: r.original_name,
      filename: r.filename,
      url: r.url,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes) || 0,
      isDeleted: Boolean(r.is_deleted),
      createdAt: r.created_at
    }));
  }
}
