import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { updateProfileSchema, updateUserSchema, registerPushTokenSchema } from '../validators/user.validators';
import * as user from '../controllers/user.controller';

const router: Router = Router();

router.get('/me', requireAuth, user.getUserWithProfile);
router.patch('/me', requireAuth, validateBody(updateUserSchema), user.updateUser);
router.patch('/me/profile', requireAuth, validateBody(updateProfileSchema), user.updateProfile);
router.get('/me/stats', requireAuth, user.getDashboardStats);
router.delete('/me', requireAuth, user.deleteAccount);
router.post('/me/push-token', requireAuth, validateBody(registerPushTokenSchema), user.registerPushToken);

export default router;
