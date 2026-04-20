import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { rateLimit, RATE_LIMIT_TIERS } from '../middleware/rate-limit.middleware';
import * as progress from '../controllers/progress.controller';

const router: Router = Router();

router.use(requireAuth);
router.use(rateLimit(RATE_LIMIT_TIERS.analytics));

router.get('/prs', progress.getAllPRs);
router.get('/prs/:exerciseId', progress.getExercisePRs);
router.get('/volume', progress.getWeeklyVolume);
router.get('/lifts/:exerciseId', progress.getLiftProgression);
router.get('/body', progress.getBodyStats);
router.post('/body', progress.logBody);
router.get('/adherence', progress.getAdherence);
router.get('/mood', progress.getMoodTrend);
router.get('/streak', progress.getStreak);
router.get('/heatmap', progress.getHeatmap);

export default router;
