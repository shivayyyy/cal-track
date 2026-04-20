// ============================================================================
// Analytics Worker
// ============================================================================

import { Worker, Job } from 'bullmq';
import { queueRedis } from '../config/redis';
import { db } from '../config/database';
import { addDays, getISOWeek } from '../utils/helpers';

export function startAnalyticsWorker(): Worker {
  const worker = new Worker(
    'analytics',
    async (job: Job) => {
      switch (job.name) {
        case 'update-adherence-rate':
          await updateAdherenceRate(job.data);
          break;
        case 'update-performance-trend':
          await updatePerformanceTrend(job.data);
          break;
        case 'compute-weekly-volume':
          await computeWeeklyVolume(job.data);
          break;
        case 'batch-update-adherence':
          await batchUpdateAdherence();
          break;
        default:
          console.warn(`Unknown analytics job: ${job.name}`);
      }
    },
    { connection: queueRedis, concurrency: 5 }
  );

  worker.on('failed', (job, err) => console.error(`❌ Analytics ${job?.name} failed:`, err.message));
  return worker;
}

async function updateAdherenceRate({ userId }: { userId: string }): Promise<void> {
  const fourWeeksAgo = addDays(new Date(), -28);
  const scheduled = await db.scheduledWorkout.count({
    where: { userId, scheduledDate: { gte: fourWeeksAgo }, isRestDay: false },
  });
  const completed = await db.scheduledWorkout.count({
    where: { userId, scheduledDate: { gte: fourWeeksAgo }, status: 'completed' },
  });

  const rate = scheduled > 0 ? completed / scheduled : 0;
  await db.userProfile.updateMany({
    where: { userId },
    data: { adherenceRate: Math.round(rate * 1000) / 1000 },
  });
}

async function updatePerformanceTrend({ userId }: { userId: string }): Promise<void> {
  const recent = await db.exercisePerformanceHistory.findMany({
    where: { userId, performedAt: { gte: addDays(new Date(), -28) } },
    select: { weightDeltaKg: true, volumeDeltaKg: true },
  });

  if (recent.length < 3) return;

  const avgWeightDelta = recent.reduce((sum, r) => sum + Number(r.weightDeltaKg || 0), 0) / recent.length;
  const avgVolumeDelta = recent.reduce((sum, r) => sum + Number(r.volumeDeltaKg || 0), 0) / recent.length;

  let trend: 'improving' | 'stable' | 'declining' = 'stable';
  if (avgWeightDelta > 0 && avgVolumeDelta > 0) trend = 'improving';
  else if (avgWeightDelta < -1 || avgVolumeDelta < -10) trend = 'declining';

  await db.userProfile.updateMany({ where: { userId }, data: { performanceTrend: trend } });
}

async function computeWeeklyVolume({ userId }: { userId: string }): Promise<void> {
  const weekStart = addDays(new Date(), -(new Date().getDay() || 7) + 1);
  const sessions = await db.workoutSession.findMany({
    where: { userId, isCompleted: true, startedAt: { gte: weekStart } },
    select: { totalVolumeKg: true },
  });
  const totalVolume = sessions.reduce((sum, s) => sum + Number(s.totalVolumeKg || 0), 0);
  console.log(`Weekly volume for ${userId}: ${totalVolume}kg`);
}

async function batchUpdateAdherence(): Promise<void> {
  const users = await db.user.findMany({ select: { id: true } });
  for (const user of users) {
    await updateAdherenceRate({ userId: user.id });
  }
}
