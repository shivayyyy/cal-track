import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { createRoutineSchema, updateRoutineSchema, addRoutineExerciseSchema, updateRoutineExerciseSchema, reorderExercisesSchema } from '../validators/routine.validators';
import * as routine from '../controllers/routine.controller';

const router: Router = Router();

router.post('/', requireAuth, validateBody(createRoutineSchema), routine.createRoutine);
router.get('/:id', requireAuth, routine.getRoutine);
router.patch('/:id', requireAuth, validateBody(updateRoutineSchema), routine.updateRoutine);
router.delete('/:id', requireAuth, routine.deleteRoutine);
router.post('/:id/exercises', requireAuth, validateBody(addRoutineExerciseSchema), routine.addExerciseToRoutine);
router.patch('/:id/exercises/:exId', requireAuth, validateBody(updateRoutineExerciseSchema), routine.updateRoutineExercise);
router.delete('/:id/exercises/:exId', requireAuth, routine.removeRoutineExercise);
router.post('/:id/exercises/reorder', requireAuth, validateBody(reorderExercisesSchema), routine.reorderExercises);
router.post('/:id/duplicate', requireAuth, routine.duplicateRoutine);

export default router;
