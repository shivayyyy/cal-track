import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('4000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  EXERCISE_DATABASE_URL: z.string().min(1, 'EXERCISE_DATABASE_URL is required'),

  // Redis
  REDIS_CACHE_URL: z.string().min(1, 'REDIS_CACHE_URL is required'),
  REDIS_QUEUE_URL: z.string().min(1, 'REDIS_QUEUE_URL is required'),
  REDIS_SESSION_URL: z.string().min(1, 'REDIS_SESSION_URL is required'),

  // JWT
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),

  // Expo
  EXPO_ACCESS_TOKEN: z.string().optional(),

  // CORS
  CORS_ORIGIN: z.string().default('*'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof envSchema>;
