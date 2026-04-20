import { z } from 'zod';

export const createRoutineSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  targetDurationMin: z.number().int().min(10).max(300).optional(),
  tags: z.array(z.string()).optional(),
});

export const updateRoutineSchema = createRoutineSchema.partial();

export const addRoutineExerciseSchema = z.object({
  exerciseId: z.string().uuid(),
  position: z.number().int().min(0),
  targetSets: z.number().int().min(1).max(20).optional(),
  targetReps: z.number().int().min(1).max(100).optional(),
  targetWeightKg: z.number().min(0).optional(),
  targetDurationSec: z.number().int().optional(),
  targetRpe: z.number().min(1).max(10).optional(),
  restSec: z.number().int().min(0).max(600).optional(),
  setConfigs: z.array(z.object({
    reps: z.number().int().min(0),
    weight: z.number().min(0)
  })).nullable().optional(),
  supersetGroup: z.number().int().optional(),
  coachNote: z.string().optional(),
});

export const updateRoutineExerciseSchema = addRoutineExerciseSchema.partial();

export const reorderExercisesSchema = z.object({
  order: z.array(z.string().uuid()),
});
