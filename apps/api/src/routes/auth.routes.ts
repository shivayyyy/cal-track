import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { rateLimit, RATE_LIMIT_TIERS } from '../middleware/rate-limit.middleware';
import { registerSchema, loginSchema, refreshSchema } from '../validators/auth.validators';
import * as auth from '../controllers/auth.controller';

const router: Router = Router();

router.post('/register', rateLimit(RATE_LIMIT_TIERS.authRegister), validateBody(registerSchema), auth.register);
router.post('/login', rateLimit(RATE_LIMIT_TIERS.authLogin), validateBody(loginSchema), auth.login);
router.post('/refresh', validateBody(refreshSchema), auth.refresh);
router.delete('/logout', requireAuth, auth.logout);
router.get('/me', requireAuth, auth.getMe);

export default router;
