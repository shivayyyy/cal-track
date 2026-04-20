import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import * as mealController from '../controllers/meal.controller';

const router: Router = Router();

router.use(requireAuth);

router.get('/profile', mealController.getProfile);
router.patch('/profile', mealController.updateProfile);
router.get('/plan', mealController.getMealPlan);
router.get('/dashboard', mealController.getDashboard);
router.post('/log', mealController.logFood);
router.patch('/settings', mealController.updateSettings);

export default router;
