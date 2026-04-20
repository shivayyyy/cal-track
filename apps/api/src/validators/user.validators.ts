import { z } from 'zod';

export const updateProfileSchema = z.object({
  primaryGoal: z.enum(['strength', 'hypertrophy', 'fat_loss', 'general_fitness']).optional(),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  daysPerWeek: z.number().int().min(2).max(6).optional(),
  sessionDurationTarget: z.number().int().min(15).max(180).optional(),
  equipmentAccess: z.array(z.string()).optional(),
  bodyweightKg: z.number().positive().optional(),
  heightCm: z.number().positive().optional(),
  dateOfBirth: z.string().datetime().optional(),
  biologicalSex: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
  injuries: z.array(z.string()).optional(),
  avoidMovements: z.array(z.string()).optional(),
  unitSystem: z.enum(['metric', 'imperial']).optional(),
  restTimerDefaultSec: z.number().int().min(10).max(600).optional(),
});

export const updateUserSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  avatarUrl: z.string().url().optional(),
});

export const registerPushTokenSchema = z.object({
  token: z.string().min(1, 'Push token is required'),
  platform: z.enum(['ios', 'android']),
});
