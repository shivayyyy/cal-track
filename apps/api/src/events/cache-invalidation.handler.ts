// ============================================================================
// Cache Invalidation Handler — listens to domain events, purges correct keys
// Maps directly from Infrastructure Docs Section 4.1-4.2
// ============================================================================

import { domainEvents } from './domain-events';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';
import { invalidateExerciseL1, clearExerciseL1 } from '../services/exercise.cache';
import { bumpExerciseCatalogVersion } from '../services/cache.versioning';
import { todayUTCDateString } from '../utils/helpers';

export function registerCacheInvalidationHandlers(): void {
  // ── user.profile.updated ─────────────────────────────────────────────────
  // Docs §4.1: `user:profile:{uid}`, `user:stats:{uid}`
  domainEvents.on('profile.updated', async ({ userId }) => {
    await cache.del(
      CacheKeys.userProfile(userId),
      CacheKeys.userStats(userId),
    );
  });

  // ── session.completed ────────────────────────────────────────────────────
  // Docs §4.1: `user:stats`, `plan:week`, `user:volume`, `user:adherence`,
  //            `user:deload`, `session:{sessionId}`, `plan:next` (home screen)
  domainEvents.on('session.completed', async ({ userId, sessionId, weekISO }) => {
    await cache.del(
      CacheKeys.userStats(userId),
      CacheKeys.weeklyPlan(userId, weekISO),
      CacheKeys.weeklyVolume(userId, weekISO),
      CacheKeys.userAdherence(userId),
      CacheKeys.deloadStatus(userId),
      CacheKeys.session(sessionId),
      CacheKeys.nextSession(userId),  // home screen refresh after completing a session
    );
  });

  // ── session_set.logged ───────────────────────────────────────────────────
  // Docs §4.1: `user:history:{uid}:{exId}`, `user:recommendation:{uid}:{exId}`,
  //            `session:{sessionId}`
  domainEvents.on('set.logged', async ({ userId, exerciseId, sessionId }) => {
    await cache.del(
      CacheKeys.exerciseHistory(userId, exerciseId),
      CacheKeys.recommendation(userId, exerciseId),
      CacheKeys.session(sessionId),
    );
  });

  // ── pr.updated ───────────────────────────────────────────────────────────
  // Docs §4.1: `user:prs:{uid}`, `user:pr:{uid}:{exId}`, `user:stats:{uid}`
  domainEvents.on('pr.updated', async ({ userId, exerciseId }) => {
    await cache.del(
      CacheKeys.userPRs(userId),
      CacheKeys.exercisePR(userId, exerciseId),
      CacheKeys.userStats(userId),
    );
  });

  // ── exercise.updated (admin) ─────────────────────────────────────────────
  // Docs §4.1: `exercise:{exId}`, `exercises:catalog:v*` (version bump), L1 invalidate
  // Docs §4.3: Uses version counter for atomic cache busting
  domainEvents.on('exercise.updated', async ({ exerciseId }) => {
    // Bust L1 in-process cache
    invalidateExerciseL1(exerciseId);

    // Bump catalog version & bust old version key + exercise key
    const newVersion = await bumpExerciseCatalogVersion();
    await cache.del(
      CacheKeys.exercise(exerciseId),
      CacheKeys.exerciseCatalog(newVersion - 1), // bust previous version
    );

    // Also bust any search results that may have included this exercise
    await cache.delPattern('exercises:search:*');

    // Clear entire L1 since catalog changed
    clearExerciseL1();
  });

  // ── routine.updated ──────────────────────────────────────────────────────
  // Docs §4.1: `plan:week:{uid}:{week}` for all affected users
  domainEvents.on('routine.updated', async ({ userId, weekISO }) => {
    if (weekISO) {
      await cache.del(CacheKeys.weeklyPlan(userId, weekISO));
    }
    // Also bust current week as a safety measure
    const currentWeekISO = new Date().toISOString().slice(0, 10);
    await cache.del(CacheKeys.weeklyPlan(userId, currentWeekISO));
  });

  // ── note.mutated ─────────────────────────────────────────────────────────
  // Docs §4.1: `user:notes:search:{uid}:*` (pattern delete)
  domainEvents.on('note.mutated', async ({ userId }) => {
    await cache.delPattern(`user:notes:search:${userId}:*`);
  });

  // ── achievement.unlocked ─────────────────────────────────────────────────
  // Docs §4.1: `user:achievements:{uid}`, `user:stats:{uid}`
  domainEvents.on('achievement.unlocked', async ({ userId }) => {
    await cache.del(
      CacheKeys.userAchievements(userId),
      CacheKeys.userStats(userId),
    );
  });

  // ── enrollment.updated ───────────────────────────────────────────────────
  // Docs §4.1: `plan:week:{uid}:{week}`, `user:deload:{uid}`, `plan:next:{uid}`
  domainEvents.on('enrollment.updated', async ({ userId, weekISO }) => {
    await cache.del(
      CacheKeys.deloadStatus(userId),
      CacheKeys.nextSession(userId),  // new plan = next session changes
    );
    if (weekISO) {
      await cache.del(CacheKeys.weeklyPlan(userId, weekISO));
    }
  });

  // ── body_log.created ─────────────────────────────────────────────────────
  // Docs §4.1: `user:body:{uid}`, `user:stats:{uid}`
  // Also busts today's date-scoped keys so the home screen reads fresh intra-day totals.
  domainEvents.on('body_log.created', async ({ userId }) => {
    const todayDate = todayUTCDateString();
    await cache.del(
      CacheKeys.userBody(userId),
      CacheKeys.userBody(userId) + ':water',   // water history sub-key
      CacheKeys.userStats(userId),
      CacheKeys.todayWeightLog(userId, todayDate),
      CacheKeys.todayWaterLog(userId, todayDate),
    );
  });

  // ── goal.updated ─────────────────────────────────────────────────────────
  // Docs §4.1: `user:stats:{uid}`
  domainEvents.on('goal.updated', async ({ userId }) => {
    await cache.del(CacheKeys.userStats(userId));
  });

  console.log('✅ Cache invalidation handlers registered (11 event types)');
}
