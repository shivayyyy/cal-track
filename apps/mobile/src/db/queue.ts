import { getDatabase } from './schema';

export interface SyncQueueRecordInput {
  table_name: string;
  record_id: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  payload: string; // JSON string
}

/**
 * Adds an operation to the local SQLite sync queue to be pushed to the server in the background.
 */
export async function addToSyncQueue(input: SyncQueueRecordInput): Promise<number> {
  const db = await getDatabase();
  const createdAt = Date.now();

  const result = await db.runAsync(
    'INSERT INTO sync_queue (table_name, record_id, operation, payload, created_at) VALUES (?, ?, ?, ?, ?)',
    input.table_name,
    input.record_id,
    input.operation,
    input.payload,
    createdAt
  );

  return result.lastInsertRowId;
}

/**
 * Retrieves all unsynced records from the local SQLite queue, sorted by creation time.
 */
export async function getUnsyncedRecords() {
  const db = await getDatabase();
  return await db.getAllAsync(
    'SELECT * FROM sync_queue WHERE synced_at IS NULL ORDER BY created_at ASC'
  );
}

/**
 * Marks a list of sync queue record IDs as successfully synced to the server.
 */
export async function markRecordsSynced(recordIds: number[]): Promise<void> {
  if (!recordIds.length) return;
  const db = await getDatabase();
  const syncedAt = Date.now();

  // Create placeholders e.g., "?, ?, ?"
  const placeholders = recordIds.map(() => '?').join(', ');
  
  await db.runAsync(
    `UPDATE sync_queue SET synced_at = ? WHERE id IN (${placeholders})`,
    [syncedAt, ...recordIds]
  );
}

/**
 * Clean up old synced records from the local queue (e.g., older than 7 days)
 */
export async function cleanupSyncQueue(): Promise<void> {
  const db = await getDatabase();
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  await db.runAsync(
    'DELETE FROM sync_queue WHERE synced_at IS NOT NULL AND synced_at < ?',
    sevenDaysAgo
  );
}
