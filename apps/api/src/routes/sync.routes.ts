import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { rateLimit, RATE_LIMIT_TIERS } from '../middleware/rate-limit.middleware';
import * as sync from '../controllers/sync.controller';

const router: Router = Router();
router.use(requireAuth);
router.use(rateLimit(RATE_LIMIT_TIERS.sync));

router.post('/', sync.pushSync);
router.get('/pull', sync.pullSync);
router.get('/status/:jobId', sync.syncStatus);

export default router;
