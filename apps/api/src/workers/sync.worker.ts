// ============================================================================
// Sync Worker — process offline sync batches
// ============================================================================

import { Worker, Job } from 'bullmq';
import { queueRedis } from '../config/redis';
import { db } from '../config/database';

interface SyncRecord {
  table: string;
  operation: 'insert' | 'update' | 'delete';
  id: string;
  data: Record<string, unknown>;
  clientTimestamp: string;
}

interface SyncResult {
  id: string;
  status: 'applied' | 'conflict' | 'error';
  reason?: string;
}

export function startSyncWorker(): Worker {
  const worker = new Worker(
    'sync',
    async (job: Job) => {
      if (job.name === 'flush-sync-batch') {
        return await processSyncBatch(job.data);
      }
    },
    { connection: queueRedis, concurrency: 3 }
  );

  worker.on('failed', (job, err) => console.error(`❌ Sync ${job?.name} failed:`, err.message));
  return worker;
}

async function processSyncBatch({ userId, records }: { userId: string; records: SyncRecord[] }): Promise<SyncResult[]> {
  const results: SyncResult[] = [];

  // Process in order (topological: sessions → exercises → sets)
  const tableOrder = ['workoutSession', 'sessionExercise', 'sessionSet', 'note'];
  const sorted = [...records].sort(
    (a, b) => tableOrder.indexOf(a.table) - tableOrder.indexOf(b.table)
  );

  for (const record of sorted) {
    try {
      const model = (db as any)[record.table];
      if (!model) {
        results.push({ id: record.id, status: 'error', reason: `Unknown table: ${record.table}` });
        continue;
      }

      switch (record.operation) {
        case 'insert': {
          const existing = await model.findUnique({ where: { id: record.id } });
          if (existing) {
            // Conflict — server wins
            results.push({ id: record.id, status: 'conflict', reason: 'Record already exists on server.' });
          } else {
            await model.create({ data: { id: record.id, userId, ...record.data } });
            results.push({ id: record.id, status: 'applied' });
          }
          break;
        }
        case 'update': {
          const existing = await model.findUnique({ where: { id: record.id } });
          if (!existing) {
            results.push({ id: record.id, status: 'error', reason: 'Record not found.' });
          } else {
            // Last-write-wins based on timestamp
            const serverTime = existing.updatedAt || existing.createdAt;
            const clientTime = new Date(record.clientTimestamp);
            if (clientTime > serverTime) {
              await model.update({ where: { id: record.id }, data: record.data });
              results.push({ id: record.id, status: 'applied' });
            } else {
              results.push({ id: record.id, status: 'conflict', reason: 'Server version is newer.' });
            }
          }
          break;
        }
        case 'delete': {
          await model.delete({ where: { id: record.id } }).catch(() => {});
          results.push({ id: record.id, status: 'applied' });
          break;
        }
      }
    } catch (error) {
      results.push({ id: record.id, status: 'error', reason: (error as Error).message });
    }
  }

  return results;
}
