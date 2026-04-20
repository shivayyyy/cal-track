import { PrismaClient } from '@prisma/client';
import { PrismaClient as ExercisePrismaClient } from './generated/exercise-client';

// ── Main DB (users, sessions, etc.) ─────────────────────────────────────────
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  exercisePrisma: ExercisePrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['query', 'error', 'warn']
        : ['error'],
  });

// ── Exercise DB (read-heavy, separate Neon instance) ─────────────────────────
export const exerciseDb =
  globalForPrisma.exercisePrisma ??
  new ExercisePrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.exercisePrisma = exerciseDb;
}

export * from '@prisma/client';
export type { Exercise } from './generated/exercise-client';
export default prisma;
