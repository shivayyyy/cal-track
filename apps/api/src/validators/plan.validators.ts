import { z } from 'zod';

export const scheduleWorkoutSchema = z.object({
  routineId: z.string().uuid(),
  scheduledDate: z.string(), // YYYY-MM-DD
  isRestDay: z.boolean().optional(),
});

export const scheduleDayRoutineSchema = z.object({
  date: z.string(),
  templateName: z.string(),
  templateId: z.string(),
  overwrite: z.boolean().optional(),
  exercises: z.array(
    z.object({
      name: z.string(),
      muscle: z.string().optional(),
      sets: z.number().int().positive(),
      reps: z.string().optional(),
      rest: z.string().optional(),
      type: z.string().optional(),
    })
  ),
});

export const updateScheduleSchema = z.object({
  scheduledDate: z.string().optional(),
  routineId: z.string().uuid().optional(),
  status: z.enum(['planned', 'completed', 'skipped', 'rescheduled']).optional(),
});
