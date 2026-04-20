import { z } from 'zod';

export const startSessionSchema = z.object({
  routineId: z.string().uuid().optional(),
  scheduledWorkoutId: z.string().uuid().optional(),
});

export const updateSessionSchema = z.object({
  sessionNote: z.string().optional(),
  moodTag: z.enum(['great', 'good', 'okay', 'tired', 'poor']).optional(),
  bodyweightKg: z.number().positive().optional(),
});

export const addSessionExerciseSchema = z.object({
  exerciseId: z.string().uuid(),
  position: z.number().int().min(0),
  plannedSets: z.number().int().optional(),
  plannedReps: z.number().int().optional(),
  plannedWeightKg: z.number().optional(),
});

export const logSetSchema = z.object({
  setNumber: z.number().int().min(1),
  weightKg: z.number().min(0).optional(),
  repsCompleted: z.number().int().min(0).optional(),
  durationSec: z.number().int().optional(),
  rpe: z.number().min(1).max(10).optional(),
  setType: z.enum(['warmup', 'working', 'dropset', 'failure', 'amrap']).optional(),
  restTakenSec: z.number().int().optional(),
  setNote: z.string().max(150).optional(),
});

export const updateSetSchema = logSetSchema.partial();

export const syncSessionSchema = z.object({
  routine_id: z.string().uuid().nullable().optional(),
  scheduled_workout_id: z.string().uuid().nullable().optional(),
  started_at: z.string().datetime(),
  completed_at: z.string().datetime(),
  duration_sec: z.number().int().min(0),
  exercises: z.array(z.object({
    exercise_id: z.string().uuid(),
    position: z.number().int(),
    sets: z.array(z.object({
      set_number: z.number().int().min(1),
      weight_kg: z.number().min(0),
      reps_completed: z.number().int().min(0),
      set_type: z.enum(['warmup', 'working', 'dropset', 'failure', 'amrap']).optional().default('working'),
    }))
  }))
});
