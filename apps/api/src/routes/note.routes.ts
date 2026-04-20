import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { createNoteSchema, updateNoteSchema } from '../validators/note.validators';
import * as note from '../controllers/note.controller';

const router: Router = Router();
router.use(requireAuth);

router.get('/', note.listNotes);
router.post('/', validateBody(createNoteSchema), note.createNote);
router.get('/search', note.searchNotes);
router.patch('/:id', validateBody(updateNoteSchema), note.updateNote);
router.delete('/:id', note.deleteNote);

export default router;
