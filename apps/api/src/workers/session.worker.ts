// ============================================================================
// Session Worker — post-session analysis, PR detection, achievement checks
// ============================================================================

import { Worker, Job } from 'bullmq';
import { queueRedis } from '../config/redis';
import { db } from '../config/database';
import { estimateOneRepMax } from '../utils/helpers';
import { domainEvents } from '../events/domain-events';
import { sendPushNotification } from '../services/notification.service';
import { notificationQueue } from '../queues/index';

export function startSessionWorker(): Worker {
  const worker = new Worker(
    'session-post-processing',
    async (job: Job) => {
      switch (job.name) {
        case 'analyze-session':
          await analyzeSession(job.data);
          break;
        case 'check-achievements':
          await checkAchievements(job.data);
          break;
        case 'detect-pr':
          await detectPR(job.data);
          break;
        default:
          console.warn(`Unknown session job: ${job.name}`);
      }
    },
    {
      connection: queueRedis,
      concurrency: 3,
    }
  );

  worker.on('completed', (job) => console.log(`✅ Session job ${job.name} completed`));
  worker.on('failed', (job, err) => console.error(`❌ Session job ${job?.name} failed:`, err.message));

  return worker;
}

// ── Analyze Session ─────────────────────────────────────────────────────────

async function analyzeSession({ sessionId, userId }: { sessionId: string; userId: string }): Promise<void> {
  const session = await db.workoutSession.findUnique({
    where: { id: sessionId },
    include: {
      exercises: {
        include: { sets: true },
      },
    },
  });
  if (!session) return;

  // Build performance history for each exercise
  for (const se of session.exercises) {
    const workingSets = se.sets.filter((s) => s.setType === 'working');
    if (!workingSets.length) continue;

    const bestSet = workingSets.reduce((best, s) =>
      Number(s.weightKg || 0) > Number(best.weightKg || 0) ? s : best
    );

    const totalVolumeKg = workingSets.reduce((sum, s) => sum + Number(s.volumeKg || 0), 0);
    const avgRpe = workingSets.reduce((sum, s) => sum + Number(s.rpe || 0), 0) / workingSets.length;

    const bestWeightKg = Number(bestSet.weightKg || 0);
    const bestReps = bestSet.repsCompleted || 0;
    const est1rm = estimateOneRepMax(bestWeightKg, bestReps);

    // Compare to previous
    const previousPerf = await db.exercisePerformanceHistory.findFirst({
      where: { userId, exerciseId: se.exerciseId },
      orderBy: { performedAt: 'desc' },
    });

    const weightDelta = previousPerf ? bestWeightKg - Number(previousPerf.bestWeightKg || 0) : null;
    const volumeDelta = previousPerf ? totalVolumeKg - Number(previousPerf.totalVolumeKg || 0) : null;

    // Check target met
    const targetMet = se.plannedWeightKg
      ? bestWeightKg >= Number(se.plannedWeightKg) && bestReps >= (se.plannedReps || 0)
      : undefined;

    const consecutiveFailures = previousPerf && !targetMet
      ? previousPerf.consecutiveFailures + 1
      : 0;

    // Build recommendation
    let recommendation = '{}';
    if (targetMet) {
      recommendation = JSON.stringify({ type: 'increase_weight', amount_kg: 2.5, message: 'Great job! Increase weight by 2.5kg next session.' });
    } else if (consecutiveFailures >= 3) {
      recommendation = JSON.stringify({ type: 'deload', amount_pct: 10, message: 'Three consecutive misses — reduce weight by 10%.' });
    } else if (consecutiveFailures > 0) {
      recommendation = JSON.stringify({ type: 'hold_weight', message: 'Missed target — hold weight and focus on form.' });
    }

    await db.exercisePerformanceHistory.create({
      data: {
        userId,
        exerciseId: se.exerciseId,
        sessionId,
        performedAt: session.startedAt,
        bestWeightKg,
        bestReps,
        estimated1rm: est1rm,
        totalSets: workingSets.length,
        totalVolumeKg,
        avgRpe,
        weightDeltaKg: weightDelta,
        volumeDeltaKg: volumeDelta,
        targetMet,
        consecutiveFailures,
        recommendation,
      },
    });
  }
}

// ── Check Achievements ──────────────────────────────────────────────────────

async function checkAchievements({ userId }: { userId: string }): Promise<void> {
  const definitions = await db.achievementDefinition.findMany();
  const earned = await db.userAchievement.findMany({
    where: { userId },
    select: { achievementId: true },
  });
  const earnedIds = new Set(earned.map((e) => e.achievementId));

  for (const def of definitions) {
    if (earnedIds.has(def.id)) continue;

    const condition = def.condition as Record<string, unknown>;
    let met = false;

    switch (condition.type) {
      case 'session_count': {
        const count = await db.workoutSession.count({ where: { userId, isCompleted: true } });
        met = count >= (condition.threshold as number);
        break;
      }
      case 'streak_days': {
        // Simple streak check
        const sessions = await db.workoutSession.findMany({
          where: { userId, isCompleted: true },
          select: { startedAt: true },
          orderBy: { startedAt: 'desc' },
          take: 365,
        });
        const dates = new Set(sessions.map((s) => s.startedAt.toISOString().slice(0, 10)));
        let streak = 0;
        const now = new Date();
        for (let i = 0; i < 365; i++) {
          const d = new Date(now);
          d.setDate(d.getDate() - i);
          if (dates.has(d.toISOString().slice(0, 10))) streak++;
          else if (streak > 0) break;
        }
        met = streak >= (condition.threshold as number);
        break;
      }
      case 'pr_count': {
        const prCount = await db.personalRecord.count({ where: { userId } });
        met = prCount >= (condition.threshold as number);
        break;
      }
      case 'total_volume': {
        const sessions = await db.workoutSession.findMany({
          where: { userId, isCompleted: true },
          select: { totalVolumeKg: true },
        });
        const totalVolume = sessions.reduce((sum, s) => sum + Number(s.totalVolumeKg || 0), 0);
        met = totalVolume >= (condition.threshold as number);
        break;
      }
    }

    if (met) {
      await db.userAchievement.create({
        data: { userId, achievementId: def.id },
      });
      domainEvents.emit('achievement.unlocked', { userId, achievementId: def.id });

      // Send push notification
      await notificationQueue.add('send-notification', {
        userId,
        title: '🏆 Achievement Unlocked!',
        body: `You earned: ${def.name}`,
        data: { type: 'achievement', achievementId: def.id },
      });
    }
  }
}

// ── Detect PR ───────────────────────────────────────────────────────────────

async function detectPR(data: { userId: string; exerciseId: string; sessionSetId: string }): Promise<void> {
  const { userId, exerciseId, sessionSetId } = data;
  const sessionSet = await db.sessionSet.findUnique({ where: { id: sessionSetId } });
  if (!sessionSet || !sessionSet.weightKg || !sessionSet.repsCompleted) return;

  const weight = Number(sessionSet.weightKg);
  const reps = sessionSet.repsCompleted;
  const prTypes = ['1rm', '3rm', '5rm', '10rm'] as const;

  for (const prType of prTypes) {
    const repThreshold = parseInt(prType);
    if (reps !== repThreshold) continue;

    const existing = await db.personalRecord.findUnique({
      where: { userId_exerciseId_prType: { userId, exerciseId, prType } },
    });

    if (!existing || weight > Number(existing.weightKg)) {
      await db.personalRecord.upsert({
        where: { userId_exerciseId_prType: { userId, exerciseId, prType } },
        create: {
          userId, exerciseId, prType,
          weightKg: weight,
          reps,
          estimated1rm: estimateOneRepMax(weight, reps),
          sessionSetId,
          achievedAt: new Date(),
          previousWeightKg: existing?.weightKg,
          previousAchievedAt: existing?.achievedAt,
        },
        update: {
          previousWeightKg: existing?.weightKg,
          previousAchievedAt: existing?.achievedAt,
          weightKg: weight,
          reps,
          estimated1rm: estimateOneRepMax(weight, reps),
          sessionSetId,
          achievedAt: new Date(),
        },
      });

      domainEvents.emit('pr.updated', { userId, exerciseId });
    }
  }
}
