// ============================================================================
// Maintenance Worker — cleanup, recompute, weekly summaries
// ============================================================================

import { Worker, Job } from 'bullmq';
import { queueRedis } from '../config/redis';
import { db } from '../config/database';
import { addDays } from '../utils/helpers';
import { sendBulkPushNotification } from '../services/notification.service';

export function startMaintenanceWorker(): Worker {
  const worker = new Worker(
    'maintenance',
    async (job: Job) => {
      switch (job.name) {
        case 'cleanup-old-sessions':
          await cleanupOldSessions();
          break;
        case 'recompute-stats':
          await recomputeStats();
          break;
        case 'send-weekly-summaries':
          await sendWeeklySummaries();
          break;
        default:
          console.warn(`Unknown maintenance job: ${job.name}`);
      }
    },
    { connection: queueRedis, concurrency: 1 }
  );

  worker.on('failed', (job, err) => console.error(`❌ Maintenance ${job?.name} failed:`, err.message));
  return worker;
}

async function cleanupOldSessions(): Promise<void> {
  // Delete abandoned sessions older than 7 days
  const sevenDaysAgo = addDays(new Date(), -7);
  const result = await db.workoutSession.deleteMany({
    where: {
      isCompleted: false,
      completedAt: null,
      startedAt: { lt: sevenDaysAgo },
    },
  });
  console.log(`🧹 Cleaned up ${result.count} abandoned sessions`);
}

async function recomputeStats(): Promise<void> {
  const users = await db.user.findMany({ select: { id: true } });

  for (const { id: userId } of users) {
    // Recompute avg session duration
    const sessions = await db.workoutSession.findMany({
      where: { userId, isCompleted: true },
      select: { durationSec: true },
      orderBy: { startedAt: 'desc' },
      take: 20,
    });

    if (sessions.length > 0) {
      const avgDuration = sessions.reduce((sum, s) => sum + (s.durationSec || 0), 0) / sessions.length / 60;
      await db.userProfile.updateMany({
        where: { userId },
        data: { avgSessionDurationMin: Math.round(avgDuration * 10) / 10 },
      });
    }
  }
  console.log(`📊 Recomputed stats for ${users.length} users`);
}

async function sendWeeklySummaries(): Promise<void> {
  const oneWeekAgo = addDays(new Date(), -7);
  const users = await db.user.findMany({
    select: { id: true },
    where: { pushTokens: { some: {} } }, // Only users with push tokens
  });

  for (const { id: userId } of users) {
    const sessions = await db.workoutSession.count({
      where: { userId, isCompleted: true, startedAt: { gte: oneWeekAgo } },
    });

    const prs = await db.personalRecord.count({
      where: { userId, achievedAt: { gte: oneWeekAgo } },
    });

    if (sessions > 0) {
      await sendBulkPushNotification([userId], {
        title: '📊 Weekly Summary',
        body: `This week: ${sessions} workout${sessions > 1 ? 's' : ''}${prs > 0 ? `, ${prs} new PR${prs > 1 ? 's' : ''}! 🎉` : '.'}`,
        data: { type: 'weekly_summary' },
      });
    }
  }
}
