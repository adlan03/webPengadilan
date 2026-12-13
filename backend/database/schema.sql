-- ============================================================================
-- DATABASE SCHEMA: SISTEM VIDEOTRON & ANTREAN PTSP
-- Pengadilan Negeri Sungguminasa Kelas IA
-- Kompatibel dengan: MySQL 8.0+ & MariaDB 10.4+ (cPanel / phpMyAdmin / VPS)
-- ============================================================================
-- CATATAN HOSTING (cPanel / Shared Hosting):
--   Jika database sudah dibuat melalui panel hosting (misal cPanel MySQL),
--   pilih database tersebut terlebih dahulu di phpMyAdmin lalu langsung import
--   file ini. Baris CREATE DATABASE / USE di bawah dapat dilewati bila hosting
--   tidak mengizinkan perintah CREATE DATABASE.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `videotron_ptsp`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `videotron_ptsp`;

-- ----------------------------------------------------------------------------
-- 1. TABEL PENGATURAN GLOBAL VIDEOTRON (`settings`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `settings` (
  `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `main_title` VARCHAR(160) NOT NULL DEFAULT 'PELAYANAN TERPADU SATU PINTU (PTSP)',
  `sub_title` VARCHAR(160) NOT NULL DEFAULT 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA',
  `agency_badge` VARCHAR(160) NOT NULL DEFAULT 'MAHKAMAH AGUNG REPUBLIK INDONESIA',
  `running_text` TEXT NOT NULL,
  `background_image` VARCHAR(255) NOT NULL DEFAULT '/uploads/background.png',
  `logo_url` VARCHAR(255) NOT NULL DEFAULT '/uploads/logo-pn-sungguminasa.png',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. TABEL MEJA LAYANAN PTSP (`frames`)
--    Mencakup Meja 1-5 inti + Meja 6 (Posbakum) & Meja 7 (Bank BTN) opsional
--    serta meja kustom tambahan.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `frames` (
  `id` VARCHAR(64) NOT NULL,
  `slug` VARCHAR(64) NOT NULL,
  `code` VARCHAR(10) NOT NULL DEFAULT 'A',
  `pin` VARCHAR(32) NOT NULL DEFAULT '1111',
  `title` VARCHAR(60) NOT NULL,
  `sub_category` VARCHAR(80) NOT NULL,
  `service_name` VARCHAR(160) NOT NULL DEFAULT '',
  `service_info` TEXT NULL,
  `status` ENUM('MELAYANI', 'ISTIRAHAT', 'TUTUP') NOT NULL DEFAULT 'MELAYANI',
  `is_rest` TINYINT(1) NOT NULL DEFAULT 0,
  `rest_return_time` VARCHAR(60) NOT NULL DEFAULT '13.00 WITA',
  `queue_current` INT UNSIGNED NOT NULL DEFAULT 0,
  `queue_next` INT UNSIGNED NOT NULL DEFAULT 1,
  `queue_digits` TINYINT UNSIGNED NOT NULL DEFAULT 2,
  `queue_format` VARCHAR(60) NOT NULL DEFAULT '',
  `poster_url` VARCHAR(255) NOT NULL DEFAULT '',
  `poster_fit` VARCHAR(16) NOT NULL DEFAULT 'cover',
  `display_mode` VARCHAR(32) NOT NULL DEFAULT 'queue_info',
  `last_called_at` VARCHAR(40) NULL,
  `last_called_visitor_name` VARCHAR(120) NOT NULL DEFAULT '',
  `last_called_photo_url` VARCHAR(255) NOT NULL DEFAULT '',
  `active_service_json` LONGTEXT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `is_optional` TINYINT(1) NOT NULL DEFAULT 0,
  `is_preset_optional` TINYINT(1) NOT NULL DEFAULT 0,
  `is_custom` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_frames_slug` (`slug`),
  KEY `idx_frames_enabled_sort` (`enabled`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. TABEL GALERI FOTO & VIDEO PER MEJA (`frame_gallery`)
--    Menyimpan seluruh daftar gambar poster & video carousel bergaya TikTok.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `frame_gallery` (
  `id` VARCHAR(80) NOT NULL,
  `frame_slug` VARCHAR(64) NOT NULL,
  `url` VARCHAR(255) NOT NULL,
  `media_type` ENUM('image', 'video') NOT NULL DEFAULT 'image',
  `title` VARCHAR(120) NOT NULL DEFAULT 'Media Galeri',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_gallery_frame_sort` (`frame_slug`, `sort_order`),
  CONSTRAINT `fk_gallery_frame_slug`
    FOREIGN KEY (`frame_slug`) REFERENCES `frames` (`slug`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. TABEL ANTREAN & RIWAYAT LAYANAN PENGUNJUNG (`tickets`)
--    Menyimpan nama pengunjung, WhatsApp, swafoto, status, waktu panggil,
--    waktu mulai dilayani, waktu selesai, dan total durasi layanan (detik).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tickets` (
  `id` VARCHAR(80) NOT NULL,
  `frame_slug` VARCHAR(64) NOT NULL,
  `loket_title` VARCHAR(60) NOT NULL,
  `sub_category` VARCHAR(80) NOT NULL,
  `service_name` VARCHAR(160) NOT NULL DEFAULT '',
  `code` VARCHAR(10) NOT NULL DEFAULT 'A',
  `ticket_number` INT UNSIGNED NOT NULL DEFAULT 1,
  `formatted_number` VARCHAR(32) NOT NULL,
  `visitor_name` VARCHAR(120) NOT NULL,
  `whatsapp` VARCHAR(32) NOT NULL DEFAULT '',
  `photo_url` VARCHAR(255) NOT NULL DEFAULT '',
  `service_status` ENUM('MENUNGGU', 'DIPANGGIL', 'DALAM_LAYANAN', 'SELESAI') NOT NULL DEFAULT 'MENUNGGU',
  `called_at` VARCHAR(40) NULL,
  `service_started_at` VARCHAR(40) NULL,
  `service_ended_at` VARCHAR(40) NULL,
  `service_duration_seconds` INT UNSIGNED NULL,
  `date_key` VARCHAR(16) NOT NULL,
  `date_formatted` VARCHAR(64) NOT NULL DEFAULT '',
  `time_wita` VARCHAR(32) NOT NULL DEFAULT '',
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_tickets_frame_date` (`frame_slug`, `date_key`),
  KEY `idx_tickets_status` (`service_status`),
  KEY `idx_tickets_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. TABEL ARSIP RIWAYAT PELAYANAN PERMANEN (`service_logs`)
--    Tetap menyimpan catatan riwayat layanan & durasi walaupun daftar antrean
--    harian di-reset oleh admin/operator.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `service_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ticket_id` VARCHAR(80) NULL,
  `frame_slug` VARCHAR(64) NOT NULL,
  `loket_title` VARCHAR(60) NOT NULL,
  `sub_category` VARCHAR(80) NOT NULL,
  `formatted_number` VARCHAR(32) NOT NULL DEFAULT '',
  `visitor_name` VARCHAR(120) NOT NULL DEFAULT '',
  `whatsapp` VARCHAR(32) NOT NULL DEFAULT '',
  `photo_url` VARCHAR(255) NOT NULL DEFAULT '',
  `started_at` VARCHAR(40) NOT NULL,
  `ended_at` VARCHAR(40) NOT NULL,
  `duration_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `date_key` VARCHAR(16) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_service_logs_frame_date` (`frame_slug`, `date_key`),
  KEY `idx_service_logs_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. TABEL RIWAYAT UNGGAHAN GAMBAR, VIDEO & SWAFOTO (`media_uploads`)
--    Mencatat seluruh berkas gambar/video/swafoto yang pernah diunggah.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `media_uploads` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category` VARCHAR(40) NOT NULL DEFAULT 'other',
  `frame_slug` VARCHAR(64) NULL,
  `original_name` VARCHAR(255) NOT NULL DEFAULT '',
  `filename` VARCHAR(255) NOT NULL,
  `url` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(100) NOT NULL DEFAULT '',
  `size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `is_deleted` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_media_category_frame` (`category`, `frame_slug`),
  KEY `idx_media_url` (`url`),
  KEY `idx_media_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DATA AWAL (SEED DEFAULT) - AMAN DIJALANKAN ULANG (INSERT IGNORE)
-- ============================================================================

INSERT IGNORE INTO `settings` (
  `id`, `main_title`, `sub_title`, `agency_badge`, `running_text`, `background_image`, `logo_url`
) VALUES (
  1,
  'PELAYANAN TERPADU SATU PINTU (PTSP)',
  'PENGADILAN NEGERI SUNGGUMINASA KELAS IA',
  'MAHKAMAH AGUNG REPUBLIK INDONESIA',
  'MAKLUMAT PELAYANAN: DENGAN INI KAMI MENYATAKAN SANGGUP MENYELENGGARAKAN PELAYANAN SESUAI STANDAR PELAYANAN YANG TELAH DITETAPKAN SERTA MEMBERIKAN PELAYANAN YANG CEPAT, TRANSPARAN, PASTI, DAN TANPA PUNGUTAN LIAR MENUJU WBK & WBBM.',
  '/uploads/background.png',
  '/uploads/logo-pn-sungguminasa.png'
);

INSERT IGNORE INTO `frames` (
  `id`, `slug`, `code`, `pin`, `title`, `sub_category`, `service_name`, `status`,
  `is_rest`, `rest_return_time`, `queue_current`, `queue_next`, `queue_digits`,
  `poster_fit`, `display_mode`, `enabled`, `is_optional`, `is_preset_optional`, `is_custom`, `sort_order`
) VALUES
  ('1', 'ecourt',   'A', '1111', 'MEJA 1', 'E-COURT',  'Layanan Elektronik Court',    'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', 1, 0, 0, 0, 1),
  ('2', 'pidana',   'B', '2222', 'MEJA 2', 'PIDANA',   'Kepaniteraan Pidana',         'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', 1, 0, 0, 0, 2),
  ('3', 'perdata',  'C', '3333', 'MEJA 3', 'PERDATA',  'Kepaniteraan Perdata',        'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', 1, 0, 0, 0, 3),
  ('4', 'umum',     'D', '4444', 'MEJA 4', 'UMUM',     'Sub Bagian Umum & Keuangan',  'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', 1, 0, 0, 0, 4),
  ('5', 'hukum',    'E', '5555', 'MEJA 5', 'HUKUM',    'Kepaniteraan Hukum',          'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', 1, 0, 0, 0, 5),
  ('6', 'posbakum', 'F', '6666', 'MEJA 6', 'POSBAKUM', 'Pos Bantuan Hukum',           'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', 0, 1, 1, 0, 6),
  ('7', 'btn',      'G', '7777', 'MEJA 7', 'BANK BTN', 'Layanan Perbankan Bank BTN',  'MELAYANI', 0, '13.00 WITA', 0, 1, 2, 'cover', 'queue_info', 0, 1, 1, 0, 7);

-- ============================================================================
-- CONTOH QUERY REKAP / LAPORAN UNTUK KLIEN & ADMIN
-- ============================================================================
-- 1) Rekap jumlah layanan & rata-rata durasi (detik) per meja hari ini:
--    SELECT loket_title, sub_category, COUNT(*) AS total_dilayani,
--           ROUND(AVG(duration_seconds)) AS rata_rata_detik
--    FROM service_logs
--    WHERE date_key = DATE_FORMAT(NOW(), '%Y-%m-%d')
--    GROUP BY loket_title, sub_category;
--
-- 2) Riwayat lengkap antrean + swafoto terbaru:
--    SELECT formatted_number, visitor_name, whatsapp, loket_title, sub_category,
--           service_status, called_at, service_started_at, service_ended_at,
--           service_duration_seconds, photo_url
--    FROM tickets
--    ORDER BY created_at DESC LIMIT 100;
--
-- 3) Daftar seluruh gambar, video galeri, & swafoto yang tersimpan:
--    SELECT category, frame_slug, original_name, url, mime_type, size_bytes, created_at
--    FROM media_uploads
--    WHERE is_deleted = 0
--    ORDER BY created_at DESC;
