import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import * as achievement from '../controllers/achievement.controller';

const router: Router = Router();
router.use(requireAuth);

router.get('/', achievement.listAchievements);
router.get('/earned', achievement.getEarnedAchievements);

export default router;
