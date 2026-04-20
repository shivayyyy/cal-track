import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { enrollProgramSchema, updateEnrollmentSchema } from '../validators/program.validators';
import * as program from '../controllers/program.controller';

const router: Router = Router();

router.get('/', program.listPrograms);
router.get('/suggest', requireAuth, program.suggestProgram);
router.get('/enrollment', requireAuth, program.getEnrollment);
router.patch('/enrollment', requireAuth, validateBody(updateEnrollmentSchema), program.updateEnrollment);
router.delete('/enrollment', requireAuth, program.unenroll);
router.get('/:id', program.getProgram);
router.post('/:id/enroll', requireAuth, validateBody(enrollProgramSchema), program.enrollInProgram);

export default router;
