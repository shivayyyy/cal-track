// ============================================================================
// Planning Worker — generate weeks, check deloads, handle missed sessions
// ============================================================================

import { Worker, Job } from 'bullmq';
import { queueRedis } from '../config/redis';
import { db } from '../config/database';
import { addDays, getWeekStart } from '../utils/helpers';

export function startPlanningWorker(): Worker {
  const worker = new Worker(
    'planning',
    async (job: Job) => {
      switch (job.name) {
        case 'generate-next-week':
          await generateNextWeek(job.data);
          break;
        case 'check-deload-needed':
          await checkDeloadNeeded(job.data);
          break;
        case 'handle-missed-session':
          await handleMissedSession(job.data);
          break;
        case 'generate-all-next-week':
          await generateAllNextWeek();
          break;
        case 'check-all-deloads':
          await checkAllDeloads();
          break;
        default:
          console.warn(`Unknown planning job: ${job.name}`);
      }
    },
    { connection: queueRedis, concurrency: 2 }
  );

  worker.on('failed', (job, err) => console.error(`❌ Planning ${job?.name} failed:`, err.message));
  return worker;
}

async function generateNextWeek({ userId, enrollmentId }: { userId: string; enrollmentId: string }): Promise<void> {
  const enrollment = await db.userProgramEnrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      program: {
        include: {
          weeks: {
            include: { days: { include: { routine: true } } },
            orderBy: { weekNumber: 'asc' },
          },
        },
      },
    },
  });
  if (!enrollment || !enrollment.isActive) return;

  // Find current week template
  const weekTemplate = enrollment.program.weeks.find(
    (w) => w.weekNumber === ((enrollment.currentWeek - 1) % enrollment.program.weeks.length) + 1
  );
  if (!weekTemplate) return;

  // If generating the very first week right after enrollment (currentWeek = 1), 
  // start it immediately from the programmed `startedAt` date. Otherwise, schedule it for the upcoming week based on cron schedule.
  const targetWeekStart = enrollment.currentWeek === 1 
    ? getWeekStart(enrollment.startedAt) 
    : addDays(getWeekStart(new Date()), 7);

  for (const day of weekTemplate.days) {
    const scheduledDate = addDays(targetWeekStart, day.dayOfWeek - 1);

    // Skip if already scheduled
    const existing = await db.scheduledWorkout.findUnique({
      where: { userId_scheduledDate: { userId, scheduledDate } },
    });
    if (existing) continue;

    await db.scheduledWorkout.create({
      data: {
        userId,
        routineId: day.routineId,
        scheduledDate,
        isRestDay: !day.routineId,
      },
    });
  }

  // Advance enrollment week
  await db.userProgramEnrollment.update({
    where: { id: enrollmentId },
    data: { currentWeek: enrollment.currentWeek + 1 },
  });

  // Invalidate cache for the generated week
  const { cache } = require('../services/cache.service');
  const { CacheKeys } = require('../services/cache.keys');
  const { getISOWeek } = require('../utils/helpers');
  await cache.del(CacheKeys.weeklyPlan(userId, getISOWeek(targetWeekStart)));
}

async function checkDeloadNeeded({ userId }: { userId: string }): Promise<void> {
  const enrollment = await db.userProgramEnrollment.findFirst({
    where: { userId, isActive: true },
    include: { program: true },
  });
  if (!enrollment) return;

  if (enrollment.currentWeek % enrollment.program.deloadFrequencyWeeks === 0) {
    console.log(`Deload needed for user ${userId} at week ${enrollment.currentWeek}`);
    // Could trigger notification here
  }
}

async function handleMissedSession({ scheduledWorkoutId }: { scheduledWorkoutId: string }): Promise<void> {
  await db.scheduledWorkout.update({
    where: { id: scheduledWorkoutId },
    data: { status: 'skipped' },
  });
}

async function generateAllNextWeek(): Promise<void> {
  const activeEnrollments = await db.userProgramEnrollment.findMany({
    where: { isActive: true },
    select: { id: true, userId: true },
  });
  for (const e of activeEnrollments) {
    await generateNextWeek({ userId: e.userId, enrollmentId: e.id });
  }
}

async function checkAllDeloads(): Promise<void> {
  const users = await db.user.findMany({ select: { id: true } });
  for (const user of users) {
    await checkDeloadNeeded({ userId: user.id });
  }
}
