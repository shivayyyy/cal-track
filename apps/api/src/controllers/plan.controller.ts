// ============================================================================
// Plan Controller — weekly plan, schedule, deload status
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { findOrCreateExercise } from '../services/exercise.seed';
import { withRetry } from '../utils/retry';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';
import { NotFoundError, ConflictError } from '../utils/errors';
import { getWeekStart, getISOWeek, addDays, secondsUntilMidnightUTC } from '../utils/helpers';
import { getExercise } from '../services/exercise.cache';

export async function getWeeklyPlan(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const dateStr = req.query.date as string;
  const weekStart = dateStr ? getWeekStart(new Date(dateStr)) : getWeekStart(new Date());
  const weekISO = weekStart.toISOString().slice(0, 10);

  const plan = await cache.getOrSet(CacheKeys.weeklyPlan(userId, weekISO), 3600, async () => {
    const workouts = await db.scheduledWorkout.findMany({
      where: {
        userId,
        scheduledDate: { gte: weekStart, lt: addDays(weekStart, 7) },
      },
      include: {
        routine: { include: { exercises: { orderBy: { position: 'asc' } } } },
      },
      orderBy: { scheduledDate: 'asc' },
    });
    
    return Promise.all(
      workouts.map(async (workout) => {
        if (!workout.routine) return workout;
        const routineExercises = await Promise.all(
          workout.routine.exercises.map(async (re) => {
            try {
              const exercise = await getExercise(re.exerciseId);
              return { ...re, exercise };
            } catch {
              return { ...re, exercise: null };
            }
          })
        );
        return { ...workout, routine: { ...workout.routine, exercises: routineExercises } };
      })
    );
  });

  res.json({ weekStart: weekISO, data: plan });
}

export async function getDayPlan(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const date = req.query.date as string;

  const workout = await db.scheduledWorkout.findUnique({
    where: { userId_scheduledDate: { userId, scheduledDate: new Date(date) } },
    include: {
      routine: { include: { exercises: { orderBy: { position: 'asc' } } } },
    },
  });

  if (!workout) {
    res.json(null);
    return;
  }

  if (workout.routine) {
    const routineExercises = await Promise.all(
      workout.routine.exercises.map(async (re) => {
        try {
          const exercise = await getExercise(re.exerciseId);
          return { ...re, exercise };
        } catch {
          return { ...re, exercise: null };
        }
      })
    );
    Object.assign(workout.routine, { exercises: routineExercises });
  }

  res.json(workout);
}

export async function scheduleWorkout(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { routineId, scheduledDate, isRestDay } = req.body;

  // Check for conflict
  const existing = await db.scheduledWorkout.findUnique({
    where: { userId_scheduledDate: { userId, scheduledDate: new Date(scheduledDate) } },
  });
  if (existing) throw new ConflictError('Workout already scheduled on this date', 'SCHEDULE_CONFLICT');

  const workout = await db.scheduledWorkout.create({
    data: { userId, routineId, scheduledDate: new Date(scheduledDate), isRestDay: isRestDay || false },
    include: { routine: true },
  });

  const weekISO = getISOWeek(new Date(scheduledDate));
  await cache.del(
    CacheKeys.weeklyPlan(userId, weekISO),
    CacheKeys.nextSession(userId),
  );

  res.status(StatusCodes.CREATED).json(workout);
}

export async function scheduleDayRoutine(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { date, templateName, templateId, exercises, overwrite } = req.body;
  const scheduledDate = new Date(date);

  // Check existing
  const existing = await db.scheduledWorkout.findUnique({
    where: { userId_scheduledDate: { userId, scheduledDate } },
  });

  if (existing) {
    if (!overwrite) {
      throw new ConflictError('Workout already scheduled on this date', 'SCHEDULE_CONFLICT');
    } else {
      await db.scheduledWorkout.delete({ where: { id: existing.id } });
    }
  }

  // Create routine
  const routine = await withRetry(() => db.routine.create({
    data: {
      userId,
      name: templateName,
      description: `Custom routine based on ${templateName}`,
      isTemplate: false,
    },
  }));

  // Attach exercises — find each in DB or create from exercises.json catalog
  let position = 1;
  const FALLBACK_NIL_UUID = '00000000-0000-0000-0000-000000000000';

  for (const ex of exercises) {
    // findOrCreateExercise: looks up exact → partial → alias → JSON catalog → creates
    const resolvedId = await findOrCreateExercise(ex.name);
    const exerciseId = resolvedId ?? FALLBACK_NIL_UUID;

    if (exerciseId === FALLBACK_NIL_UUID) {
      console.warn(`[scheduleDayRoutine] No match anywhere for: "${ex.name}" — storing nil UUID`);
    }

    // Parse reps and rest loosely
    let targetReps = 10;
    if (ex.reps) {
      const match = ex.reps.match(/\d+/);
      if (match) targetReps = parseInt(match[0], 10);
    }
    let restSec = 90;
    if (ex.rest) {
      if (ex.rest.includes('min') || ex.rest.includes('m')) restSec = parseInt(ex.rest) * 60;
      else if (ex.rest.includes('s')) restSec = parseInt(ex.rest);
      if (isNaN(restSec)) restSec = 90;
    }

    const formNote = ex.type === 'isolation' ? 'Focus on mind-muscle connection' : 'Focus on progression and form';
    await withRetry(() => db.routineExercise.create({
      data: {
        routineId: routine.id,
        exerciseId,
        position: position++,
        targetSets: ex.sets || 3,
        targetReps,
        restSec,
        coachNote: `name::${ex.name}|${formNote}`,
      },
    }));
  }

  // Schedule it
  const workout = await withRetry(() => db.scheduledWorkout.create({
    data: { userId, routineId: routine.id, scheduledDate, isRestDay: false },
    include: { routine: true },
  }));

  const weekISO = getISOWeek(scheduledDate);
  await cache.del(
    CacheKeys.weeklyPlan(userId, weekISO),
    CacheKeys.nextSession(userId),
  );

  res.status(StatusCodes.CREATED).json(workout);
}

export async function updateSchedule(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const userId = req.user!.userId;

  const updated = await db.scheduledWorkout.update({
    where: { id },
    data: {
      ...req.body,
      scheduledDate: req.body.scheduledDate ? new Date(req.body.scheduledDate) : undefined,
    },
  });

  // Invalidate caches
  const weekISO = getISOWeek(updated.scheduledDate);
  await cache.del(
    CacheKeys.weeklyPlan(userId, weekISO),
    CacheKeys.userStats(userId),
    CacheKeys.userAdherence(userId),
    CacheKeys.nextSession(userId),
  );

  res.json(updated);
}

export async function deleteSchedule(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const userId = req.user!.userId;
  const sw = await db.scheduledWorkout.findUnique({ where: { id } });
  if (!sw) throw new NotFoundError('Scheduled Workout', id);

  await db.scheduledWorkout.delete({ where: { id } });
  const weekISO = getISOWeek(sw.scheduledDate);
  await cache.del(
    CacheKeys.weeklyPlan(userId, weekISO),
    CacheKeys.nextSession(userId),
  );

  res.status(StatusCodes.NO_CONTENT).send();
}

export async function skipWorkout(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const userId = req.user!.userId;

  await db.scheduledWorkout.update({ where: { id }, data: { status: 'skipped' } });
  await cache.del(
    CacheKeys.userAdherence(userId),
    CacheKeys.nextSession(userId),
  );

  res.json({ message: 'Workout skipped' });
}

export async function getDeloadStatus(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const status = await cache.getOrSet(CacheKeys.deloadStatus(userId), 3600, async () => {
    const enrollment = await db.userProgramEnrollment.findFirst({
      where: { userId, isActive: true },
      include: { program: true },
    });

    if (!enrollment) return { needed: false, reason: 'no_enrollment' };

    // Check scheduled deload
    if (enrollment.currentWeek % enrollment.program.deloadFrequencyWeeks === 0) {
      return { needed: true, reason: 'scheduled', week: enrollment.currentWeek };
    }

    // Check performance decline
    const recentPerf = await db.exercisePerformanceHistory.findMany({
      where: { userId, performedAt: { gte: addDays(new Date(), -21) } },
    });
    const failureRate = recentPerf.length > 0
      ? recentPerf.filter((p) => !p.targetMet).length / recentPerf.length
      : 0;

    if (failureRate >= 0.5) return { needed: true, reason: 'performance_decline', failureRate };

    // Check mood
    const recentSessions = await db.workoutSession.findMany({
      where: { userId, startedAt: { gte: addDays(new Date(), -14) }, isCompleted: true },
      select: { moodTag: true },
      take: 7,
    });
    const negativeMoods = recentSessions.filter((s) => ['tired', 'poor'].includes(s.moodTag || '')).length;
    if (negativeMoods >= 4) return { needed: true, reason: 'fatigue_signals', negativeMoods };

    return { needed: false };
  });

  res.json(status);
}

export async function getNextSession(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  // TTL = seconds until midnight UTC so the cache auto-clears when the day rolls over.
  // Any schedule mutation also explicitly busts this key.
  const ttl = secondsUntilMidnightUTC();

  const workout = await cache.getOrSet(CacheKeys.nextSession(userId), ttl, async () => {
    // scheduledDate is stored as a PostgreSQL Date (UTC).
    // Using UTC midnight of today as lower bound correctly excludes past sessions
    // and includes future ones regardless of client timezone.
    const lowerBound = new Date();
    lowerBound.setUTCHours(0, 0, 0, 0);

    return db.scheduledWorkout.findFirst({
      where: { 
        userId, 
        scheduledDate: { gte: lowerBound },
        status: 'planned',
        isRestDay: false
      },
      orderBy: { scheduledDate: 'asc' },
      include: {
        routine: { select: { id: true, name: true, description: true, exercises: { select: { position: true, exerciseId: true } } } },
      },
    });
  });

  res.json(workout);
}
