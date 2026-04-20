import { z } from 'zod';

export const enrollProgramSchema = z.object({
  startedAt: z.string().optional(), // ISO date, defaults to today
  forceReplace: z.boolean().optional(),
  customProgramName: z.string().optional(),
  overrides: z.object({
    routines: z.array(z.object({
      id: z.string().uuid(),
      customName: z.string().optional(),
      exercises: z.array(z.object({
        id: z.string().uuid(),
        targetSets: z.number().int().optional(),
        targetReps: z.number().int().optional(),
        targetWeightKg: z.number().optional(),
        restSec: z.number().int().optional(),
      })).optional()
    })).optional()
  }).optional()
});

export const updateEnrollmentSchema = z.object({
  currentWeek: z.number().int().min(1).optional(),
  notes: z.string().optional(),
});
