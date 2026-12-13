import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env first, then fallback to workspace root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '0.0.0.0',
  uploadDir: process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.resolve(__dirname, '../../uploads'),
  dataPath: process.env.DATA_PATH ? path.resolve(process.env.DATA_PATH) : path.resolve(__dirname, '../../data.json'),
  schemaPath: path.resolve(__dirname, '../../database/schema.sql'),
  corsOrigins: process.env.CORS_ORIGIN || '*',
  adminPassword: process.env.ADMIN_PASSWORD || '@dmin123',
  authSecret: process.env.AUTH_SECRET || 'ptsp-pn-sungguminasa-secret-key-2026',
  storageDriver: (process.env.STORAGE_DRIVER || 'auto').toLowerCase(),
  mysql: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'videotron_ptsp',
    connectionLimit: Number(process.env.DB_POOL_LIMIT) || 10
  }
};
