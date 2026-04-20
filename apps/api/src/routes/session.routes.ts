import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { startSessionSchema, updateSessionSchema, addSessionExerciseSchema, logSetSchema, updateSetSchema, syncSessionSchema } from '../validators/session.validators';
import * as session from '../controllers/session.controller';

const router: Router = Router();

router.post('/sync', requireAuth, validateBody(syncSessionSchema), session.syncOfflineSession);
router.post('/', requireAuth, validateBody(startSessionSchema), session.startSession);
router.get('/', requireAuth, session.listSessions);
router.get('/:id', requireAuth, session.getSession);
router.patch('/:id', requireAuth, validateBody(updateSessionSchema), session.updateSession);
router.post('/:id/complete', requireAuth, session.completeSession);
router.post('/:id/abandon', requireAuth, session.abandonSession);
router.post('/:id/exercises', requireAuth, validateBody(addSessionExerciseSchema), session.addSessionExercise);
router.delete('/:id/exercises/:seId', requireAuth, session.removeSessionExercise);
router.post('/:id/exercises/:seId/sets', requireAuth, validateBody(logSetSchema), session.logSet);
router.patch('/:id/exercises/:seId/sets/:setId', requireAuth, validateBody(updateSetSchema), session.updateSet);
router.delete('/:id/exercises/:seId/sets/:setId', requireAuth, session.deleteSet);

export default router;
