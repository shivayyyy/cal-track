// ============================================================================
// BullMQ Queue Definitions — Infrastructure Docs §5.2
// ============================================================================

import { Queue } from 'bullmq';
import { queueRedis } from '../config/redis';

const connection = queueRedis;

// Default job options from Docs §5.2
const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: { age: 60 * 60 * 24 * 7, count: 1000 }, // keep 7 days
  removeOnFail: { age: 60 * 60 * 24 * 30 },                  // keep failures 30 days
};

export const sessionQueue = new Queue('session-post-processing', {
  connection,
  defaultJobOptions,
});

export const notificationQueue = new Queue('notifications', {
  connection,
  defaultJobOptions: { ...defaultJobOptions, attempts: 5 },
});

export const analyticsQueue = new Queue('analytics', {
  connection,
  defaultJobOptions: { ...defaultJobOptions, attempts: 2 },
});

export const planningQueue = new Queue('planning', {
  connection,
  defaultJobOptions,
});

export const syncQueue = new Queue('sync', {
  connection,
  defaultJobOptions: { attempts: 5, backoff: { type: 'fixed' as const, delay: 1000 } },
});

export const maintenanceQueue = new Queue('maintenance', {
  connection,
  defaultJobOptions: { attempts: 1 },
});
