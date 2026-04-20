import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import { createExerciseSchema, updateExerciseSchema, exerciseFilterSchema } from '../validators/exercise.validators';
import * as exercise from '../controllers/exercise.controller';

const router: Router = Router();

router.get('/', optionalAuth, validateQuery(exerciseFilterSchema), exercise.listExercises);
router.get('/search', exercise.searchExercises);
router.get('/:id', exercise.getExercise);
router.get('/:id/history', requireAuth, exercise.getExerciseHistory);
router.get('/:id/suggestion', requireAuth, exercise.getExerciseSuggestion);


export default router;
