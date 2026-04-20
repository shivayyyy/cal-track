import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { createGoalSchema, updateGoalSchema } from '../validators/goal.validators';
import * as goal from '../controllers/goal.controller';

const router: Router = Router();
router.use(requireAuth);

router.get('/', goal.listGoals);
router.post('/', validateBody(createGoalSchema), goal.createGoal);
router.get('/:id/progress', goal.getGoalProgress);
router.patch('/:id', validateBody(updateGoalSchema), goal.updateGoal);
router.delete('/:id', goal.deleteGoal);

export default router;
