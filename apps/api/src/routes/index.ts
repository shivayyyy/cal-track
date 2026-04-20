// ============================================================================
// Central Router — mounts all sub-routers under /v1
// ============================================================================

import { Router } from 'express';

import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import exerciseRoutes from './exercise.routes';
import routineRoutes from './routine.routes';
import programRoutes from './program.routes';
import planRoutes from './plan.routes';
import sessionRoutes from './session.routes';
import progressRoutes from './progress.routes';
import noteRoutes from './note.routes';
import goalRoutes from './goal.routes';
import achievementRoutes from './achievement.routes';
import syncRoutes from './sync.routes';
import adminRoutes from './admin.routes';
import mealRoutes from './meal.routes';

const router: Router = Router();

router.use('/auth', authRoutes);
router.use('/user', userRoutes);
router.use('/exercises', exerciseRoutes);
router.use('/routines', routineRoutes);
router.use('/programs', programRoutes);
router.use('/plan', planRoutes);
router.use('/sessions', sessionRoutes);
router.use('/progress', progressRoutes);
router.use('/notes', noteRoutes);
router.use('/goals', goalRoutes);
router.use('/achievements', achievementRoutes);
router.use('/sync', syncRoutes);
router.use('/admin', adminRoutes);
router.use('/meal', mealRoutes);

export default router;
