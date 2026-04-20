import { z } from 'zod';

export const createExerciseSchema = z.object({
  name: z.string().min(1).max(200),
  nameAliases: z.array(z.string()).optional(),
  musclesPrimary: z.array(z.string()).min(1, 'At least one primary muscle required'),
  musclesSecondary: z.array(z.string()).optional(),
  movementPattern: z.enum([
    'push_horizontal', 'push_vertical', 'pull_horizontal', 'pull_vertical',
    'squat', 'hinge', 'lunge', 'carry', 'core', 'isolation',
  ]),
  equipmentRequired: z.array(z.string()).min(1),
  isCompound: z.boolean().optional(),
  isBilateral: z.boolean().optional(),
  difficulty: z.number().int().min(1).max(5),
  skillRequirement: z.number().int().min(1).max(5),
  fatigueCost: z.number().int().min(1).max(5),
  suitableForGoals: z.array(z.string()).optional(),
  suitableForLevels: z.array(z.string()).optional(),
  typicalRepRange: z.string().optional(),
  typicalSetRange: z.string().optional(),
  timePerSetSec: z.number().int().min(10).max(300).optional(),
  instructions: z.array(z.string()).optional(),
  formCues: z.array(z.string()).optional(),
  commonMistakes: z.array(z.string()).optional(),
  videoUrl: z.string().url().optional(),
  thumbnailUrl: z.string().url().optional(),
});

export const updateExerciseSchema = createExerciseSchema.partial();

export const exerciseFilterSchema = z.object({
  muscle: z.string().optional(),
  pattern: z.string().optional(),
  equipment: z.string().optional(),
  level: z.string().optional(),
  goal: z.string().optional(),
  q: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});
