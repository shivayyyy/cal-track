// ============================================================================
// Sync Controller — mobile offline sync
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { syncQueue } from '../queues';

export async function pushSync(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { records } = req.body;

  const job = await syncQueue.add('flush-sync-batch', { userId, records });

  res.status(StatusCodes.ACCEPTED).json({
    job_id: job.id,
    accepted: records.length,
    poll_url: `/v1/sync/status/${job.id}`,
  });
}

export async function pullSync(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const since = new Date(req.query.since as string);

  const [sessions, sets, notes] = await Promise.all([
    db.workoutSession.findMany({ where: { userId, updatedAt: { gte: since } } }),
    db.sessionSet.findMany({
      where: { sessionExercise: { session: { userId } }, loggedAt: { gte: since } },
    }),
    db.note.findMany({ where: { userId, updatedAt: { gte: since } } }),
  ]);

  res.json({ sessions, sets, notes, syncedAt: new Date().toISOString() });
}

export async function syncStatus(req: Request, res: Response): Promise<void> {
  const { jobId } = req.params;
  const job = await syncQueue.getJob(jobId);

  if (!job) {
    res.status(404).json({ error: { code: 'JOB_NOT_FOUND', message: 'Sync job not found' } });
    return;
  }

  const state = await job.getState();
  const result = job.returnvalue;

  res.json({
    status: state,
    applied: result ? (result as unknown[]).filter((r: any) => r.status === 'applied').length : 0,
    conflicts: result ? (result as unknown[]).filter((r: any) => r.status === 'conflict') : [],
  });
}
