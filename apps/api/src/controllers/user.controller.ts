// ============================================================================
// User Controller — profile, stats, push tokens
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';
import { domainEvents } from '../events/domain-events';
import { NotFoundError } from '../utils/errors';

export async function getUserWithProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const data = await cache.getOrSet(CacheKeys.userProfile(userId), 1800, async () => {
    return db.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, displayName: true, avatarUrl: true, role: true, createdAt: true,
        profile: true,
      },
    });
  });

  if (!data) throw new NotFoundError('User');
  res.json(data);
}

export async function updateUser(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const user = await db.user.update({
    where: { id: userId },
    data: req.body,
    select: { id: true, email: true, displayName: true, avatarUrl: true },
  });

  domainEvents.emit('profile.updated', { userId });
  res.json(user);
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const profile = await db.userProfile.upsert({
    where: { userId },
    create: { userId, ...req.body },
    update: req.body,
  });

  domainEvents.emit('profile.updated', { userId });
  res.json(profile);
}

export async function getDashboardStats(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const stats = await cache.getOrSet(CacheKeys.userStats(userId), 300, async () => {
    const [sessionsCount, totalPRs, currentStreak, profile] = await Promise.all([
      db.workoutSession.count({ where: { userId, isCompleted: true } }),
      db.personalRecord.count({ where: { userId } }),
      calculateCurrentStreak(userId),
      db.userProfile.findUnique({ where: { userId }, select: { adherenceRate: true, performanceTrend: true } }),
    ]);

    return {
      totalSessions: sessionsCount,
      totalPRs,
      currentStreak,
      adherenceRate: profile?.adherenceRate ? Number(profile.adherenceRate) : null,
      performanceTrend: profile?.performanceTrend ?? 'stable',
    };
  });

  res.json(stats);
}

export async function deleteAccount(req: Request, res: Response): Promise<void> {
  await db.user.delete({ where: { id: req.user!.userId } });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function registerPushToken(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { token, platform } = req.body;

  await db.userPushToken.upsert({
    where: { token },
    create: { userId, token, platform },
    update: { userId, platform },
  });

  res.status(StatusCodes.CREATED).json({ message: 'Push token registered' });
}

// ── Helper ──────────────────────────────────────────────────────────────────

async function calculateCurrentStreak(userId: string): Promise<number> {
  const sessions = await db.workoutSession.findMany({
    where: { userId, isCompleted: true },
    select: { startedAt: true },
    orderBy: { startedAt: 'desc' },
    take: 90,
  });

  if (!sessions.length) return 0;

  let streak = 0;
  let expectedDate = new Date();
  expectedDate.setHours(0, 0, 0, 0);

  const sessionDates = new Set(
    sessions.map((s) => s.startedAt.toISOString().slice(0, 10))
  );

  for (let i = 0; i < 90; i++) {
    const dayStr = expectedDate.toISOString().slice(0, 10);
    if (sessionDates.has(dayStr)) {
      streak++;
    } else if (streak > 0) {
      break;
    }
    expectedDate.setDate(expectedDate.getDate() - 1);
  }

  return streak;
}
