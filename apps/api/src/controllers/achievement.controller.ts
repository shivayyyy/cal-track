// ============================================================================
// Achievement Controller
// ============================================================================

import { Request, Response } from 'express';
import { db } from '../config/database';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';

export async function listAchievements(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const [definitions, earned] = await Promise.all([
    cache.getOrSet(CacheKeys.achievementDefs(), 86400, () => db.achievementDefinition.findMany()),
    cache.getOrSet(CacheKeys.userAchievements(userId), 1800, () =>
      db.userAchievement.findMany({ where: { userId }, select: { achievementId: true, achievedAt: true } })
    ),
  ]);

  const earnedMap = new Map(earned.map((e) => [e.achievementId, e.achievedAt]));

  const result = definitions.map((d) => ({
    ...d,
    earned: earnedMap.has(d.id),
    earnedAt: earnedMap.get(d.id) || null,
  }));

  res.json({ data: result });
}

export async function getEarnedAchievements(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const earned = await cache.getOrSet(CacheKeys.userAchievements(userId), 1800, () =>
    db.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
      orderBy: { achievedAt: 'desc' },
    })
  );

  res.json({ data: earned });
}
