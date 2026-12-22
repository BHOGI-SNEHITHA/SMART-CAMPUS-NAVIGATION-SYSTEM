import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// All routes in this router require an authenticated faculty session
router.use(requireAuth, requireRole('faculty'));

// GET /api/faculty/dashboard
router.get('/dashboard', (req, res) => {
  return res.status(200).json({
    user: req.user,
    modules: [
      {
        id: 'college-navigation',
        title: 'College Navigation',
        route: '/faculty/navigation',
        status: 'active',
        phaseLabel: 'Active',
        description:
          'Scan campus QR checkpoints or search academic blocks, seminar halls, laboratories, and facilities.',
      },
      {
        id: 'update-cabin-availability',
        title: 'Faculty Cabin Activation',
        route: '/faculty/cabin-availability',
        status: 'active',
        phaseLabel: 'Active',
        description:
          'Update your live cabin availability (Available, Not Available, In Class, Temporarily Away) in one click.',
      },
    ],
  });
});

export default router;
