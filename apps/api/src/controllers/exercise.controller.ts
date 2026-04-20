// ============================================================================
// Exercise Controller — CRUD, search, history, suggestions
// With proper cache versioning — Infrastructure Docs §4.3
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db, exerciseDb } from '../config/database';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';
import { domainEvents } from '../events/domain-events';
import { NotFoundError } from '../utils/errors';
import { parsePagination, paginatedResponse, hashQuery } from '../utils/helpers';
import { getCurrentExerciseCatalogVersion } from '../services/cache.versioning';

export async function listExercises(req: Request, res: Response): Promise<void> {
  const { muscle, pattern, equipment, level, goal, q } = req.query as Record<string, string | undefined>;
  const pagination = parsePagination(req.query as Record<string, string>);

  const where: Record<string, unknown> = {};
  if (muscle) where.musclesPrimary = { has: muscle };
  if (pattern) where.movementPattern = pattern;
  if (equipment) where.equipmentRequired = { has: equipment };
  if (level) where.suitableForLevels = { has: level };
  if (goal) where.suitableForGoals = { has: goal };
  if (q) where.name = { contains: q, mode: 'insensitive' };

  // Only show system + user's custom exercises
  // Master library returns all exercises

  const [exercises, total] = await Promise.all([
    exerciseDb.exercise.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: { name: 'asc' },
    }),
    exerciseDb.exercise.count({ where }),
  ]);

  res.json(paginatedResponse(exercises, total, pagination));
}

export async function searchExercises(req: Request, res: Response): Promise<void> {
  const q = req.query.q as string;
  if (!q) {
    res.json({ data: [] });
    return;
  }

  const qHash = hashQuery(q);
  const cacheKey = CacheKeys.exerciseSearch(qHash);

  // Docs §2.1: exercise search results TTL 15 min
  const results = await cache.getOrSet(cacheKey, 900, async () => {
    return exerciseDb.exercise.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { nameAliases: { has: q.toLowerCase() } },
        ],
      },
      take: 50,
      orderBy: { name: 'asc' },
    });
  });

  res.json({ data: results });
}

export async function getExercise(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  // Docs §2.1: exercise detail TTL 6 hr
  const exercise = await cache.getOrSet(CacheKeys.exercise(id), 21600, async () => {
    return exerciseDb.exercise.findUnique({ where: { id } });
  });

  if (!exercise) throw new NotFoundError('Exercise', id);
  res.json(exercise);
}

export async function getExerciseHistory(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { id: exerciseId } = req.params;
  const limit = parseInt((req.query.limit as string) || '20', 10);

  // Docs §2.1: exercise history TTL 5 min
  const history = await cache.getOrSet(
    CacheKeys.exerciseHistory(userId, exerciseId), 300,
    async () => {
      return db.exercisePerformanceHistory.findMany({
        where: { userId, exerciseId },
        orderBy: { performedAt: 'desc' },
        take: limit,
      });
    }
  );

  res.json({ data: history });
}

export async function getExerciseSuggestion(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { id: exerciseId } = req.params;

  // Docs §2.1: overload recommendation TTL 2 hr
  const suggestion = await cache.getOrSet(
    CacheKeys.recommendation(userId, exerciseId), 7200,
    async () => {
      const history = await db.exercisePerformanceHistory.findMany({
        where: { userId, exerciseId },
        orderBy: { performedAt: 'desc' },
        take: 1,
      });

      if (!history.length) return { suggestedWeightKg: null, suggestedReps: null, basis: 'new', message: 'No prior history — enter your starting weight.' };

      const last = history[0];
      const rec = last.recommendation ? JSON.parse(last.recommendation) : {};

      return {
        suggestedWeightKg: last.bestWeightKg ? Number(last.bestWeightKg) + (rec.amount_kg || 0) : null,
        suggestedReps: last.bestReps,
        basis: rec.type || 'hold_weight',
        message: rec.message || 'Keep the same weight.',
      };
    }
  );

  res.json(suggestion);
}

