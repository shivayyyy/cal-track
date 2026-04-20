// ============================================================================
// Job Producers — Infrastructure Docs §5.3
// Called by controllers to enqueue background processing
// ============================================================================

import { sessionQueue, analyticsQueue, planningQueue, notificationQueue } from './index';

/**
 * Enqueue all post-session processing jobs — Docs §5.3
 * Called immediately after session.completed event
 */
export async function enqueueSessionPostProcessing(
  sessionId: string,
  userId: string
): Promise<void> {
  // Priority 1: Analyze session performance, build history
  await sessionQueue.add(
    'analyze-session',
    { sessionId, userId },
    { priority: 1 }
  );

  // Priority 2: Check achievement conditions (2s delay to let analysis finish)
  await sessionQueue.add(
    'check-achievements',
    { sessionId, userId },
    { delay: 2000, priority: 2 }
  );

  // Update analytics asynchronously (not latency-critical)
  await analyticsQueue.add('update-adherence-rate', { userId });
  await analyticsQueue.add('update-performance-trend', { userId });
}

/**
 * Enqueue PR detection for a specific set
 */
export async function enqueuePRDetection(
  userId: string,
  exerciseId: string,
  sessionSetId: string
): Promise<void> {
  await sessionQueue.add(
    'detect-pr',
    { userId, exerciseId, sessionSetId },
    { priority: 1 }
  );
}

/**
 * Enqueue notification delivery
 */
export async function enqueueNotification(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  await notificationQueue.add('send-notification', { userId, title, body, data });
}

/**
 * Enqueue next week plan generation
 */
export async function enqueuePlanGeneration(
  userId: string,
  enrollmentId: string
): Promise<void> {
  await planningQueue.add('generate-next-week', { userId, enrollmentId });
}
