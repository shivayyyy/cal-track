// ============================================================================
// Progress Controller — PRs, volume, lifts, body stats, adherence, mood, streak
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';
import { domainEvents } from '../events/domain-events';
import { addDays, getISOWeek, secondsUntilMidnightUTC, todayUTCDateString } from '../utils/helpers';
import { getExercise } from '../services/exercise.cache';

export async function getAllPRs(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const prs = await cache.getOrSet(CacheKeys.userPRs(userId), 600, async () => {
    const records = await db.personalRecord.findMany({
      where: { userId },
      orderBy: { achievedAt: 'desc' },
    });
    return Promise.all(records.map(async (pr) => {
      try {
        const ex = await getExercise(pr.exerciseId);
        return { ...pr, exercise: { name: ex.name, musclesPrimary: ex.musclesPrimary } };
      } catch {
        return { ...pr, exercise: null };
      }
    }));
  });
  res.json({ data: prs });
}

export async function getExercisePRs(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { exerciseId } = req.params;
  const prs = await cache.getOrSet(CacheKeys.exercisePR(userId, exerciseId), 600, async () => {
    return db.personalRecord.findMany({
      where: { userId, exerciseId },
      orderBy: { achievedAt: 'desc' },
    });
  });
  res.json({ data: prs });
}

export async function getWeeklyVolume(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const weekISO = getISOWeek(new Date());
  const data = await cache.getOrSet(CacheKeys.weeklyVolume(userId, weekISO), 900, async () => {
    const sessions = await db.workoutSession.findMany({
      where: { userId, isCompleted: true, startedAt: { gte: addDays(new Date(), -84) } },
      include: {
        exercises: {
          include: {
            sets: { where: { setType: 'working' } },
          },
        },
      },
    });

    const weeklyData: Record<string, Record<string, { sets: number; volume: number; reps: number }>> = {};

    for (const s of sessions) {
      const wk = getISOWeek(s.startedAt);
      if (!weeklyData[wk]) weeklyData[wk] = {};
      for (const ex of s.exercises) {
        let muscle = 'other';
        try {
          const exerciseData = await getExercise(ex.exerciseId);
          muscle = exerciseData.musclesPrimary[0] || 'other';
        } catch {}
        if (!weeklyData[wk][muscle]) weeklyData[wk][muscle] = { sets: 0, volume: 0, reps: 0 };
        weeklyData[wk][muscle].sets += ex.sets.length;
        weeklyData[wk][muscle].volume += ex.sets.reduce((sum, s) => sum + Number(s.volumeKg || 0), 0);
        weeklyData[wk][muscle].reps += ex.sets.reduce((sum, s) => sum + (s.repsCompleted || 0), 0);
      }
    }

    return weeklyData;
  });
  res.json(data);
}

export async function getLiftProgression(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { exerciseId } = req.params;

  const data = await cache.getOrSet(CacheKeys.progression(userId, exerciseId), 1800, async () => {
    return db.exercisePerformanceHistory.findMany({
      where: { userId, exerciseId },
      select: { performedAt: true, bestWeightKg: true, bestReps: true, estimated1rm: true, totalVolumeKg: true },
      orderBy: { performedAt: 'asc' },
    });
  });
  res.json({ data });
}

export async function getBodyStats(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const todayDate = todayUTCDateString();
  const midnightTtl = secondsUntilMidnightUTC();

  // 90-day weight history + all measurements — long TTL, busted on any body log write
  const data = await cache.getOrSet(CacheKeys.userBody(userId), 1800, async () => {
    const [weights, measurements] = await Promise.all([
      db.bodyWeightLog.findMany({ where: { userId }, orderBy: { loggedAt: 'desc' }, take: 90 }),
      db.bodyMeasurement.findMany({ where: { userId }, orderBy: { measuredAt: 'desc' }, take: 12 }),
    ]);
    return { weights, measurements };
  });

  // Today's weight — date-scoped key, expires automatically at midnight
  const todayWeight = await cache.getOrSet(
    CacheKeys.todayWeightLog(userId, todayDate),
    midnightTtl,
    () => db.bodyWeightLog.findUnique({
      where: { userId_loggedAt: { userId, loggedAt: new Date(todayDate) } },
    }),
  );

  // Last 7 water logs + today's water — date-scoped key, expires automatically at midnight
  const [waterLogs, todayWater] = await Promise.all([
    cache.getOrSet(CacheKeys.userBody(userId) + ':water', 1800, () =>
      db.waterLog.findMany({ where: { userId }, orderBy: { loggedAt: 'desc' }, take: 7 })
    ),
    cache.getOrSet(
      CacheKeys.todayWaterLog(userId, todayDate),
      midnightTtl,
      () => db.waterLog.findUnique({
        where: { userId_logDate: { userId, logDate: new Date(todayDate) } },
      }),
    ),
  ]);

  res.json({ ...data, waterLogs, todayWeight, todayWater });
}

export async function logBody(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { weightKg, note, measurements, waterMl } = req.body;
  const todayDate = todayUTCDateString();

  if (weightKg) {
    await db.bodyWeightLog.upsert({
      where: { userId_loggedAt: { userId, loggedAt: new Date() } },
      create: { userId, weightKg, note },
      update: { weightKg, note },
    });
    // Bust today's weight key immediately — 90-day history busted via domain event below
    await cache.del(CacheKeys.todayWeightLog(userId, todayDate));
  }

  if (measurements) {
    await db.bodyMeasurement.upsert({
      where: { userId_measuredAt: { userId, measuredAt: new Date() } },
      create: { userId, ...measurements },
      update: measurements,
    });
  }

  if (waterMl) {
    await db.waterLog.upsert({
      where: { userId_logDate: { userId, logDate: new Date(todayDate) } },
      create: { userId, amountMl: waterMl, logDate: new Date(todayDate) },
      update: { amountMl: { increment: waterMl } },
    });
    // Bust today's water key immediately — accumulative intra-day
    await cache.del(CacheKeys.todayWaterLog(userId, todayDate));
  }

  // Bust the 90-day history cache (and user stats) via domain event
  domainEvents.emit('body_log.created', { userId });
  res.status(StatusCodes.CREATED).json({ message: 'Body stats logged' });
}

export async function getAdherence(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const data = await cache.getOrSet(CacheKeys.userAdherence(userId), 3600, async () => {
    const workouts = await db.scheduledWorkout.findMany({
      where: {
        userId,
        scheduledDate: { gte: addDays(new Date(), -28) },
        isRestDay: false,
      },
    });
    const completed = workouts.filter((w) => w.status === 'completed').length;
    const total = workouts.length;
    return {
      completed,
      planned: total,
      adherenceRate: total > 0 ? Math.round((completed / total) * 1000) / 1000 : null,
    };
  });
  res.json(data);
}

export async function getMoodTrend(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const sessions = await db.workoutSession.findMany({
    where: { userId, startedAt: { gte: addDays(new Date(), -28) }, moodTag: { not: null } },
    select: { moodTag: true },
  });

  const counts: Record<string, number> = {};
  sessions.forEach((s) => {
    const tag = s.moodTag!;
    counts[tag] = (counts[tag] || 0) + 1;
  });

  const total = sessions.length;
  const distribution = Object.entries(counts).map(([mood, count]) => ({
    mood, count, proportion: total > 0 ? Math.round((count / total) * 1000) / 1000 : 0,
  }));

  res.json({ data: distribution.sort((a, b) => b.count - a.count) });
}

export async function getStreak(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  // Current streak
  const sessions = await db.workoutSession.findMany({
    where: { userId, isCompleted: true },
    select: { startedAt: true },
    orderBy: { startedAt: 'desc' },
    take: 365,
  });

  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;
  const dates = new Set(sessions.map((s) => s.startedAt.toISOString().slice(0, 10)));

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Current streak
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (dates.has(d.toISOString().slice(0, 10))) {
      currentStreak++;
    } else if (currentStreak > 0) break;
  }

  // Longest streak
  const sortedDates = [...dates].sort();
  for (let i = 0; i < sortedDates.length; i++) {
    if (i === 0) { tempStreak = 1; continue; }
    const prev = new Date(sortedDates[i - 1]);
    const curr = new Date(sortedDates[i]);
    const diff = (curr.getTime() - prev.getTime()) / 86400000;
    tempStreak = diff === 1 ? tempStreak + 1 : 1;
    longestStreak = Math.max(longestStreak, tempStreak);
  }
  res.json({ currentStreak, longestStreak });
}

export async function getHeatmap(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const sessions = await db.workoutSession.findMany({
    where: { 
      userId, 
      startedAt: { gte: addDays(new Date(), -365) }, 
      isCompleted: true 
    },
    select: { startedAt: true, totalVolumeKg: true, durationSec: true },
  });

  const heatmap: Record<string, number> = {};
  sessions.forEach(s => {
    const dateStr = s.startedAt.toISOString().slice(0, 10);
    // Intensity is purely volume based + a base value for completion
    heatmap[dateStr] = (heatmap[dateStr] || 0) + (Number(s.totalVolumeKg) || 1000);
  });
  
  const values = Object.values(heatmap);
  const maxVolume = values.length > 0 ? Math.max(...values) : 1;

  const normalized = Object.entries(heatmap).map(([date, vol]) => {
     let level = Math.ceil((vol / maxVolume) * 4);
     if (level > 4) level = 4;
     if (level < 1) level = 1;
     return { date, level };
  });

  res.json({ data: normalized });
}
