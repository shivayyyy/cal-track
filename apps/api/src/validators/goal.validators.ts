import { z } from 'zod';

export const createGoalSchema = z.object({
  exerciseId: z.string().uuid().optional(),
  goalType: z.enum(['lift_weight', 'body_weight', 'workout_frequency', 'streak']),
  targetValue: z.number().positive(),
  targetUnit: z.string().min(1),
  targetDate: z.string().optional(), // ISO date
});

export const updateGoalSchema = createGoalSchema.partial();
