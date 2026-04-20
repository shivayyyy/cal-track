// ============================================================================
// Cron Job Registration — repeatable maintenance tasks
// ============================================================================

import { planningQueue, maintenanceQueue, analyticsQueue } from './index';

export async function registerCronJobs(): Promise<void> {
  // Generate next week plans every Sunday at 20:00 UTC
  await planningQueue.add('generate-all-next-week', {}, {
    repeat: { pattern: '0 20 * * 0' }, // Sunday 20:00
    jobId: 'cron:generate-all-next-week',
  });

  // Check deload status every Monday at 06:00 UTC
  await planningQueue.add('check-all-deloads', {}, {
    repeat: { pattern: '0 6 * * 1' }, // Monday 06:00
    jobId: 'cron:check-all-deloads',
  });

  // Recompute stats weekly on Monday at 02:00 UTC
  await maintenanceQueue.add('recompute-stats', {}, {
    repeat: { pattern: '0 2 * * 1' },
    jobId: 'cron:recompute-stats',
  });

  // Cleanup old abandoned sessions daily at 03:00 UTC
  await maintenanceQueue.add('cleanup-old-sessions', {}, {
    repeat: { pattern: '0 3 * * *' },
    jobId: 'cron:cleanup-old-sessions',
  });

  // Weekly summary notifications every Monday at 08:00 UTC
  await maintenanceQueue.add('send-weekly-summaries', {}, {
    repeat: { pattern: '0 8 * * 1' },
    jobId: 'cron:send-weekly-summaries',
  });

  // Update adherence rates daily at 04:00 UTC
  await analyticsQueue.add('batch-update-adherence', {}, {
    repeat: { pattern: '0 4 * * *' },
    jobId: 'cron:batch-update-adherence',
  });

  console.log('✅ Cron jobs registered');
}
