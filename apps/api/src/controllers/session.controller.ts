// ============================================================================
// Session Controller — workout session lifecycle
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';
import { domainEvents } from '../events/domain-events';
import { NotFoundError, ConflictError } from '../utils/errors';
import { estimateOneRepMax, getISOWeek, parsePagination, paginatedResponse } from '../utils/helpers';
import { getExercise } from '../services/exercise.cache';
import { enqueueSessionPostProcessing, enqueuePRDetection } from '../queues/producers';

export async function startSession(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { routineId, scheduledWorkoutId } = req.body;

  const session = await db.workoutSession.create({
    data: {
      userId,
      routineId,
      scheduledWorkoutId,
      startedAt: new Date(),
    },
  });

  // Pre-populate session exercises from routine
  if (routineId) {
    const routineExercises = await db.routineExercise.findMany({
      where: { routineId },
      orderBy: { position: 'asc' },
    });

    for (const re of routineExercises) {
      // Get last performance for weight suggestion
      const lastPerf = await db.exercisePerformanceHistory.findFirst({
        where: { userId, exerciseId: re.exerciseId },
        orderBy: { performedAt: 'desc' },
      });

      await db.sessionExercise.create({
        data: {
          sessionId: session.id,
          exerciseId: re.exerciseId,
          position: re.position,
          plannedSets: re.targetSets,
          plannedReps: re.targetReps,
          plannedWeightKg: lastPerf?.bestWeightKg,
        },
      });
    }
  }

  const fullSession = await db.workoutSession.findUnique({
    where: { id: session.id },
    include: {
      exercises: {
        include: { sets: true },
        orderBy: { position: 'asc' },
      },
    },
  });

  if (fullSession) {
    const exercises = await Promise.all(
      fullSession.exercises.map(async (e) => {
        try {
          const exercise = await getExercise(e.exerciseId);
          return { ...e, exercise };
        } catch {
          return { ...e, exercise: null };
        }
      })
    );
    Object.assign(fullSession, { exercises });
  }

  res.status(StatusCodes.CREATED).json(fullSession);
}

export async function listSessions(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const pagination = parsePagination(req.query as Record<string, string>);

  const [sessions, total] = await Promise.all([
    db.workoutSession.findMany({
      where: { userId, isCompleted: true },
      orderBy: { startedAt: 'desc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: {
        routine: { select: { name: true, tags: true } },
      },
    }),
    db.workoutSession.count({ where: { userId, isCompleted: true } }),
  ]);

  res.json(paginatedResponse(sessions, total, pagination));
}

export async function getSession(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  const session = await cache.getOrSet(CacheKeys.session(id), 7200, async () => {
    const sessionData = await db.workoutSession.findUnique({
      where: { id },
      include: {
        routine: true,
        exercises: {
          include: { sets: { orderBy: { setNumber: 'asc' } } },
          orderBy: { position: 'asc' },
        },
      },
    });

    if (sessionData) {
      const exercises = await Promise.all(
        sessionData.exercises.map(async (e) => {
          try {
            const exercise = await getExercise(e.exerciseId);
            return { ...e, exercise };
          } catch {
            return { ...e, exercise: null };
          }
        })
      );
      Object.assign(sessionData, { exercises });
    }
    
    return sessionData;
  });

  if (!session) throw new NotFoundError('Session', id);
  res.json(session);
}

export async function updateSession(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const session = await db.workoutSession.findUnique({ where: { id } });
  if (!session) throw new NotFoundError('Session', id);
  if (session.isCompleted) throw new ConflictError('Session is already completed', 'SESSION_ALREADY_COMPLETED');

  const updated = await db.workoutSession.update({ where: { id }, data: req.body });
  res.json(updated);
}

export async function completeSession(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const userId = req.user!.userId;

  const session = await db.workoutSession.findUnique({
    where: { id },
    include: { exercises: { include: { sets: true } } },
  });
  if (!session) throw new NotFoundError('Session', id);
  if (session.isCompleted) throw new ConflictError('Session is already completed', 'SESSION_ALREADY_COMPLETED');

  // Compute summary
  const allSets = session.exercises.flatMap((e) => e.sets);
  const workingSets = allSets.filter((s) => s.setType === 'working');
  const totalVolumeKg = workingSets.reduce((sum, s) => sum + Number(s.volumeKg || 0), 0);
  const prCount = allSets.filter((s) => s.isPr).length;
  const durationSec = Math.floor((Date.now() - session.startedAt.getTime()) / 1000);

  const completed = await db.workoutSession.update({
    where: { id },
    data: {
      isCompleted: true,
      completedAt: new Date(),
      durationSec,
      totalVolumeKg,
      totalSets: workingSets.length,
      prCount,
    },
  });

  // Update session exercises aggregate actuals
  for (const se of session.exercises) {
    const exSets = se.sets.filter((s) => s.setType === 'working');
    await db.sessionExercise.update({
      where: { id: se.id },
      data: {
        actualSets: exSets.length,
        totalVolumeKg: exSets.reduce((sum, s) => sum + Number(s.volumeKg || 0), 0),
      },
    });
  }

  // Mark scheduled workout as completed
  if (session.scheduledWorkoutId) {
    await db.scheduledWorkout.update({
      where: { id: session.scheduledWorkoutId },
      data: { status: 'completed', sessionId: id },
    });
  }

  // Enqueue background jobs — Docs §5.3
  await enqueueSessionPostProcessing(id, userId);

  // Emit domain event for cache invalidation — Docs §4.1
  domainEvents.emit('session.completed', { userId, sessionId: id, weekISO: getISOWeek(new Date()) });

  res.json({
    session_id: completed.id,
    duration_sec: durationSec,
    total_volume_kg: totalVolumeKg,
    total_sets: workingSets.length,
    pr_count: prCount,
  });
}

export async function abandonSession(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  await db.workoutSession.update({
    where: { id },
    data: { completedAt: new Date(), isCompleted: false },
  });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function addSessionExercise(req: Request, res: Response): Promise<void> {
  const { id: sessionId } = req.params;
  const se = await db.sessionExercise.create({
    data: { sessionId, ...req.body },
  });
  
  let exercise = null;
  try {
    exercise = await getExercise(se.exerciseId);
  } catch {}
  
  res.status(StatusCodes.CREATED).json({ ...se, exercise });
}

export async function removeSessionExercise(req: Request, res: Response): Promise<void> {
  const { seId } = req.params;
  await db.sessionExercise.delete({ where: { id: seId } });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function logSet(req: Request, res: Response): Promise<void> {
  const { seId } = req.params;
  const userId = req.user!.userId;

  const sessionExercise = await db.sessionExercise.findUnique({
    where: { id: seId },
    include: { session: true },
  });
  if (!sessionExercise) throw new NotFoundError('Session Exercise', seId);

  const { setNumber, weightKg, repsCompleted, durationSec, rpe, setType, restTakenSec, setNote } = req.body;

  const volumeKg = (weightKg || 0) * (repsCompleted || 0);

  // Check for PR
  let isPr = false;
  let prType: string | null = null;
  let prDeltaKg: number | null = null;

  if (weightKg && repsCompleted && setType !== 'warmup') {
    const prTypeMap: Record<number, string> = { 1: '1rm', 3: '3rm', 5: '5rm', 10: '10rm' };
    const detectedPrType = prTypeMap[repsCompleted];

    if (detectedPrType) {
      const existingPR = await db.personalRecord.findUnique({
        where: {
          userId_exerciseId_prType: {
            userId, exerciseId: sessionExercise.exerciseId, prType: detectedPrType,
          },
        },
      });

      if (!existingPR || Number(existingPR.weightKg) < weightKg) {
        isPr = true;
        prType = detectedPrType;
        prDeltaKg = existingPR ? weightKg - Number(existingPR.weightKg) : null;
      }
    }
  }

  const sessionSet = await db.sessionSet.create({
    data: {
      sessionExerciseId: seId,
      setNumber,
      weightKg,
      repsCompleted,
      durationSec,
      rpe,
      setType: setType || 'working',
      restTakenSec,
      setNote,
      volumeKg,
      isPr,
      prType,
    },
  });

  // Upsert PR if detected
  if (isPr && prType && weightKg && repsCompleted) {
    const estimated1rm = estimateOneRepMax(weightKg, repsCompleted);
    const existingPR = await db.personalRecord.findUnique({
      where: {
        userId_exerciseId_prType: {
          userId, exerciseId: sessionExercise.exerciseId, prType,
        },
      },
    });

    await db.personalRecord.upsert({
      where: {
        userId_exerciseId_prType: {
          userId, exerciseId: sessionExercise.exerciseId, prType,
        },
      },
      create: {
        userId,
        exerciseId: sessionExercise.exerciseId,
        prType,
        weightKg,
        reps: repsCompleted,
        estimated1rm,
        sessionSetId: sessionSet.id,
        achievedAt: new Date(),
        previousWeightKg: existingPR?.weightKg,
        previousAchievedAt: existingPR?.achievedAt,
      },
      update: {
        previousWeightKg: existingPR?.weightKg,
        previousAchievedAt: existingPR?.achievedAt,
        weightKg,
        reps: repsCompleted,
        estimated1rm,
        sessionSetId: sessionSet.id,
        achievedAt: new Date(),
      },
    });

    domainEvents.emit('pr.updated', { userId, exerciseId: sessionExercise.exerciseId });
  }

  domainEvents.emit('set.logged', {
    userId, exerciseId: sessionExercise.exerciseId, sessionId: sessionExercise.sessionId,
  });

  res.status(StatusCodes.CREATED).json({
    id: sessionSet.id,
    set_number: setNumber,
    weight_kg: weightKg,
    reps_completed: repsCompleted,
    volume_kg: volumeKg,
    is_pr: isPr,
    pr_type: prType,
    pr_delta_kg: prDeltaKg,
    estimated_1rm: weightKg && repsCompleted ? estimateOneRepMax(weightKg, repsCompleted) : null,
    rest_timer_sec: restTakenSec,
  });
}

export async function updateSet(req: Request, res: Response): Promise<void> {
  const { setId } = req.params;
  const data = { ...req.body };
  if (data.weightKg !== undefined && data.repsCompleted !== undefined) {
    data.volumeKg = (data.weightKg || 0) * (data.repsCompleted || 0);
  }
  const updated = await db.sessionSet.update({ where: { id: setId }, data });
  res.json(updated);
}

export async function deleteSet(req: Request, res: Response): Promise<void> {
  const { setId } = req.params;
  await db.sessionSet.delete({ where: { id: setId } });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function syncOfflineSession(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { routine_id, scheduled_workout_id, started_at, completed_at, duration_sec, exercises } = req.body;

  // 1. Calculate overall session aggregates based on payload
  let totalVolumeKg = 0;
  let totalSets = 0;

  exercises.forEach((ex: any) => {
    ex.sets.forEach((set: any) => {
      if (set.set_type === 'working' || !set.set_type) {
        totalVolumeKg += (set.weight_kg || 0) * (set.reps_completed || 0);
        totalSets += 1;
      }
    });
  });

  // 2. Wrap creation in a transaction
  const createdSets: { exerciseId: string; setId: string }[] = [];

  const session = await db.$transaction(async (tx) => {
    // Check if scheduled workout is already handled (idempotency)
    if (scheduled_workout_id) {
      const existing = await tx.scheduledWorkout.findUnique({ where: { id: scheduled_workout_id } });
      if (existing && existing.status === 'completed') {
        const existingSession = await tx.workoutSession.findFirst({ where: { scheduledWorkoutId: scheduled_workout_id } });
        if (existingSession) return existingSession;
      }
    }

    const sess = await tx.workoutSession.create({
      data: {
        userId,
        routineId: routine_id || null,
        scheduledWorkoutId: scheduled_workout_id || null,
        startedAt: new Date(started_at),
        completedAt: new Date(completed_at),
        durationSec: duration_sec,
        totalVolumeKg,
        totalSets,
        isCompleted: true,
      }
    });

    for (const ex of exercises) {
      const sEx = await tx.sessionExercise.create({
        data: {
          sessionId: sess.id,
          exerciseId: ex.exercise_id,
          position: ex.position,
          actualSets: ex.sets.length,
          totalVolumeKg: ex.sets.reduce((sum: number, s: any) => sum + ((s.weight_kg || 0) * (s.reps_completed || 0)), 0),
        }
      });

      for (const set of ex.sets) {
        const vol = (set.weight_kg || 0) * (set.reps_completed || 0);
        const insertedSet = await tx.sessionSet.create({
          data: {
            sessionExerciseId: sEx.id,
            setNumber: set.set_number,
            weightKg: set.weight_kg,
            repsCompleted: set.reps_completed,
            setType: set.set_type || 'working',
            volumeKg: vol,
            isPr: false,
          }
        });
        createdSets.push({ exerciseId: ex.exercise_id, setId: insertedSet.id });
      }
    }

    if (scheduled_workout_id) {
      await tx.scheduledWorkout.update({
        where: { id: scheduled_workout_id },
        data: { status: 'completed', sessionId: sess.id },
      });
    }

    return sess;
  }, {
    maxWait: 10000,  // 10s to acquire a connection slot from pool
    timeout:  25000, // 25s for the whole transaction — covers large workout payloads
  });

  // 3. Post processing and analytics
  await enqueueSessionPostProcessing(session.id, userId);
  domainEvents.emit('session.completed', { userId, sessionId: session.id, weekISO: getISOWeek(new Date(started_at)) });

  // 4. Queue PR worker and bust exercise caches
  for (const s of createdSets) {
    await enqueuePRDetection(userId, s.exerciseId, s.setId);
    domainEvents.emit('set.logged', { userId, exerciseId: s.exerciseId, sessionId: session.id });
  }

  res.status(StatusCodes.CREATED).json({
    session_id: session.id,
    duration_sec: duration_sec,
    total_volume_kg: totalVolumeKg,
    total_sets: totalSets,
    status: 'synced'
  });
}
