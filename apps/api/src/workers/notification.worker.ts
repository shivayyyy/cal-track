// ============================================================================
// Notification Worker — sends Expo push notifications from queue
// ============================================================================

import { Worker, Job } from 'bullmq';
import { queueRedis } from '../config/redis';
import { sendPushNotification } from '../services/notification.service';

export function startNotificationWorker(): Worker {
  const worker = new Worker(
    'notifications',
    async (job: Job) => {
      if (job.name === 'send-notification') {
        const { userId, title, body, data } = job.data;
        await sendPushNotification(userId, { title, body, data });
      }
    },
    { connection: queueRedis, concurrency: 10 }
  );

  worker.on('failed', (job, err) => console.error(`❌ Notification ${job?.name} failed:`, err.message));
  return worker;
}
