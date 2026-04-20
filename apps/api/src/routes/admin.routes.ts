import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import { rateLimit, RATE_LIMIT_TIERS } from '../middleware/rate-limit.middleware';
import * as admin from '../controllers/admin.controller';

const router: Router = Router();
router.use(requireAuth, requireAdmin, rateLimit(RATE_LIMIT_TIERS.admin));

// Exercises
router.post('/exercises', admin.createSystemExercise);
router.patch('/exercises/:id', admin.updateSystemExercise);
router.delete('/exercises/:id', admin.deleteSystemExercise);

// Programs
router.post('/programs', admin.createProgram);
router.patch('/programs/:id', admin.updateProgram);

// Achievements
router.post('/achievements', admin.createAchievement);

// Cache
router.get('/cache/stats', admin.getCacheStats);
router.delete('/cache/flush/:pattern', admin.flushCachePattern);

export default router;
