import { z } from 'zod';

export const createNoteSchema = z.object({
  noteLevel: z.enum(['session', 'exercise', 'set']),
  sessionId: z.string().uuid().optional(),
  sessionExerciseId: z.string().uuid().optional(),
  sessionSetId: z.string().uuid().optional(),
  body: z.string().min(1).max(2000),
  moodTag: z.enum(['great', 'good', 'okay', 'tired', 'poor']).optional(),
  isPinned: z.boolean().optional(),
  isCoachingCue: z.boolean().optional(),
});

export const updateNoteSchema = z.object({
  body: z.string().min(1).max(2000).optional(),
  moodTag: z.enum(['great', 'good', 'okay', 'tired', 'poor']).optional(),
  isPinned: z.boolean().optional(),
  isCoachingCue: z.boolean().optional(),
});
