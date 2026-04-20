// ============================================================================
// Cache Versioning for Global Resources — Infrastructure Docs §4.3
// Exercise catalog and program catalog use a version counter in Redis
// so all instances bust their in-process L1 atomically via a single key
// ============================================================================

import { cacheRedis } from '../config/redis';

export async function bumpExerciseCatalogVersion(): Promise<number> {
  return cacheRedis.incr('meta:exercise_catalog_version');
}

export async function getCurrentExerciseCatalogVersion(): Promise<number> {
  const v = await cacheRedis.get('meta:exercise_catalog_version');
  return v ? parseInt(v, 10) : 1;
}
