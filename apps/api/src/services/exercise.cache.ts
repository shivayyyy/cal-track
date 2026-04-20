// ============================================================================
// L1 In-Process Cache for Exercise Library
// Hot-path optimization: ~500 exercises, rarely mutated, 6h TTL
// ============================================================================

import { LRUCache } from 'lru-cache';
import { cache } from './cache.service';
import { CacheKeys } from './cache.keys';
import { exerciseDb } from '../config/database';
import type { Exercise } from '@repo/database';

const l1ExerciseCache = new LRUCache<string, Exercise>({
  max: 1000,
  ttl: 1000 * 60 * 60 * 6, // 6 hours
  allowStale: true,         // serve stale on miss while revalidating
});

export async function getExercise(exerciseId: string): Promise<Exercise> {
  // L1 hit
  const l1 = l1ExerciseCache.get(exerciseId);
  if (l1) return l1;

  // L2 hit (Redis)
  const l2 = await cache.get<Exercise>(CacheKeys.exercise(exerciseId));
  if (l2) {
    l1ExerciseCache.set(exerciseId, l2);
    return l2;
  }

  // L3 — Database
  const ex = await exerciseDb.exercise.findUnique({ where: { id: exerciseId } });
  if (!ex) {
    throw new Error(`Exercise ${exerciseId} not found`);
  }
  
  l1ExerciseCache.set(exerciseId, ex);
  await cache.set(CacheKeys.exercise(exerciseId), ex, 21600); // 6h
  return ex;
}

// Called by admin exercise update to bust L1
export function invalidateExerciseL1(exerciseId: string): void {
  l1ExerciseCache.delete(exerciseId);
}

// Clear entire L1 (used on catalog version bump)
export function clearExerciseL1(): void {
  l1ExerciseCache.clear();
}
