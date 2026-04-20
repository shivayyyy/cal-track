import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { scheduleWorkoutSchema, updateScheduleSchema, scheduleDayRoutineSchema } from '../validators/plan.validators';
import * as plan from '../controllers/plan.controller';

const router: Router = Router();

router.get('/week', requireAuth, plan.getWeeklyPlan);
router.get('/day', requireAuth, plan.getDayPlan);
router.post('/schedule', requireAuth, validateBody(scheduleWorkoutSchema), plan.scheduleWorkout);
router.post('/day-routine', requireAuth, validateBody(scheduleDayRoutineSchema), plan.scheduleDayRoutine);
router.patch('/schedule/:id', requireAuth, validateBody(updateScheduleSchema), plan.updateSchedule);
router.delete('/schedule/:id', requireAuth, plan.deleteSchedule);
router.post('/schedule/:id/skip', requireAuth, plan.skipWorkout);
router.get('/deload-status', requireAuth, plan.getDeloadStatus);
router.get('/next', requireAuth, plan.getNextSession);

export default router;
