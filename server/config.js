import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const config = {
  rootDir: ROOT_DIR,
  port: Number.parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  dbPath: path.resolve(ROOT_DIR, process.env.DB_PATH || './data/aitam_campus.db'),
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'aitam_session',
  sessionTtlHours: Math.max(1, Number.parseInt(process.env.SESSION_TTL_HOURS || '24', 10)),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  scryptKeyLen: 64,
};
