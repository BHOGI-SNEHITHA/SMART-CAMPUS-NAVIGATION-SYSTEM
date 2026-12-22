import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// All routes in this router require an authenticated student session
router.use(requireAuth, requireRole('student'));

// GET /api/student/dashboard
router.get('/dashboard', (req, res) => {
  return res.status(200).json({
    user: req.user,
    modules: [
      {
        id: 'college-navigation',
        title: 'College Navigation',
        route: '/student/navigation',
        status: 'active',
        phaseLabel: 'Active',
        description:
          'Scan campus QR checkpoints or pick your starting block to view highlighted routes across AITAM Tekkali.',
      },
      {
        id: 'faculty-cabin-status',
        title: 'Find Faculty',
        route: '/student/cabin-status',
        status: 'active',
        phaseLabel: 'Active',
        description:
          'View real-time faculty cabin availability, filter by department, and navigate straight to any faculty cabin.',
      },
    ],
  });
});

export default router;
