import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { config } from './config.js';
import { getDatabase, closeDatabase } from './db/connection.js';
import { initializeSchema } from './db/schema.js';
import { runMigrations } from './db/migrations.js';
import { runPhase56Migrations } from './db/migrationsPhase56.js';
import { seedDatabase } from './db/seed.js';
import { seedNavigationData } from './db/seedNavigation.js';
import { seedPhase34Config } from './db/seedPhase34.js';
import { seedPhase56Data } from './db/seedPhase56.js';
import { runVisitorMigrations } from './db/migrationsVisitor.js';
import { runLeafletMigrations } from './db/migrationsLeaflet.js';
import { pruneExpiredSessions } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import studentRoutes from './routes/student.js';
import facultyRoutes from './routes/faculty.js';
import navigationRoutes from './routes/navigation.js';
import adminRoutes from './routes/admin.js';
import adminFullRoutes from './routes/adminFull.js';
import databaseRoutes from './routes/database.js';
import facultyStatusRoutes from './routes/facultyStatus.js';
import healthRoutes from './routes/health.js';

// Initialize SQLite schema, run idempotent upgrades, and seed dev/campus data
const db = getDatabase();
initializeSchema(db);
runMigrations(db);
runPhase56Migrations(db);
if (!config.isProduction) {
  const seeded = seedDatabase(db);
  if (seeded > 0) {
    console.log(`[db] Seeded ${seeded} new development account(s).`);
  }
}
const navStats = seedNavigationData(db);
if (navStats.locationsInserted > 0) {
  console.log(
    `[db] Seeded ${navStats.locationsInserted} campus locations and ${navStats.edgesInserted} pathways.`
  );
}
const p34Stats = seedPhase34Config(db);
if (p34Stats.coursesAdded > 0) {
  console.log(`[db] Seeded ${p34Stats.coursesAdded} authorized faculty course assignments.`);
}
seedPhase56Data(db);
runVisitorMigrations(db);
runLeafletMigrations(db);
pruneExpiredSessions(db);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '512kb' }));

// CORS headers for split-origin local dev (Vite :5173 -> Express :3001)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && origin === config.clientOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  return next();
});

// Mount API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/navigation', navigationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin-panel', adminFullRoutes);
app.use('/api/admin-panel/database', databaseRoutes);
app.use('/api/faculty-status', facultyStatusRoutes);

// Catch unknown API routes cleanly before SPA fallback
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve built React frontend in production / preview mode
const distDir = path.join(config.rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[server error]', err?.message || err);
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request payload.' });
  }
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
});

const server = app.listen(config.port, () => {
  console.log(
    `[api] AITAM Smart Campus System server listening on http://localhost:${config.port} (${config.nodeEnv})`
  );
});

function shutdown() {
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
