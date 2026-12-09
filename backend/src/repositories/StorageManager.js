import { config } from '../config/index.js';
import { jsonStorageRepository } from './JsonStorageRepository.js';
import { MySqlStorageRepository } from './MySqlStorageRepository.js';

let activeRepository = jsonStorageRepository;
let activeDriver = 'json';
let storageMessage = 'Menggunakan penyimpanan lokal JSON (data.json).';

export async function initializeStorage() {
  const requested = config.storageDriver || 'auto';

  if (requested === 'json') {
    activeRepository = jsonStorageRepository;
    activeDriver = 'json';
    storageMessage = 'Mode JSON aktif (STORAGE_DRIVER=json).';
    return getStorageStatus();
  }

  const mysqlRepo = new MySqlStorageRepository(config.mysql);
  try {
    await mysqlRepo.init();
    activeRepository = mysqlRepo;
    activeDriver = 'mysql';
    storageMessage = `MySQL terhubung (${config.mysql.host}:${config.mysql.port}/${config.mysql.database})`;
    return getStorageStatus();
  } catch (err) {
    await mysqlRepo.close().catch(() => {});

    if (requested === 'mysql') {
      throw new Error(
        `[StorageManager] Gagal menghubungkan ke MySQL (${config.mysql.host}:${config.mysql.port}/${config.mysql.database}): ${err.message}. Pastikan server MySQL berjalan dan kredensial backend/.env benar.`
      );
    }

    // STORAGE_DRIVER=auto -> fallback aman ke JSON lokal jika MySQL belum terpasang
    activeRepository = jsonStorageRepository;
    activeDriver = 'json';
    storageMessage = `Fallback ke data.json lokal (MySQL ${config.mysql.host}:${config.mysql.port} belum aktif: ${err.code || err.message})`;
    console.warn(`[StorageManager] ${storageMessage}`);
    return getStorageStatus();
  }
}

export function getStorageStatus() {
  return {
    driver: activeDriver,
    requestedDriver: config.storageDriver || 'auto',
    database: activeDriver === 'mysql' ? config.mysql.database : null,
    host: activeDriver === 'mysql' ? `${config.mysql.host}:${config.mysql.port}` : null,
    message: storageMessage
  };
}

/**
 * Dynamic proxy repository so all existing services automatically route
 * every call to MySQL (when active) or JSON (when fallback is active).
 */
export const storageRepository = new Proxy(
  {},
  {
    get(_target, prop) {
      const value = activeRepository[prop];
      if (typeof value === 'function') {
        return value.bind(activeRepository);
      }
      return value;
    }
  }
);
