import { Router } from 'express';
import { getDatabase } from '../db/connection.js';

const router = Router();

router.get('/', (_req, res) => {
  try {
    const db = getDatabase();
    const row = db.prepare('SELECT COUNT(*) AS userCount FROM users').get();
    return res.status(200).json({
      status: 'ok',
      service: 'AITAM Smart Campus System API',
      phase: 1,
      database: 'connected',
      registeredUsers: row.userCount,
    });
  } catch {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
    });
  }
});

export default router;
