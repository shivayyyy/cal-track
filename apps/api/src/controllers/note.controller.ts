// ============================================================================
// Note Controller — CRUD, search, pin/unpin
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { domainEvents } from '../events/domain-events';
import { NotFoundError } from '../utils/errors';

export async function listNotes(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { level, session_id, exercise_id, pinned } = req.query;

  const where: Record<string, unknown> = { userId };
  if (level) where.noteLevel = level;
  if (session_id) where.sessionId = session_id;
  if (exercise_id) where.sessionExerciseId = exercise_id;
  if (pinned === 'true') where.isPinned = true;

  const notes = await db.note.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ data: notes });
}

export async function createNote(req: Request, res: Response): Promise<void> {
  const note = await db.note.create({ data: { userId: req.user!.userId, ...req.body } });
  domainEvents.emit('note.mutated', { userId: req.user!.userId });
  res.status(StatusCodes.CREATED).json(note);
}

export async function updateNote(req: Request, res: Response): Promise<void> {
  const note = await db.note.findUnique({ where: { id: req.params.id } });
  if (!note || note.userId !== req.user!.userId) throw new NotFoundError('Note', req.params.id);

  const updated = await db.note.update({ where: { id: req.params.id }, data: req.body });
  domainEvents.emit('note.mutated', { userId: req.user!.userId });
  res.json(updated);
}

export async function deleteNote(req: Request, res: Response): Promise<void> {
  const note = await db.note.findUnique({ where: { id: req.params.id } });
  if (!note || note.userId !== req.user!.userId) throw new NotFoundError('Note', req.params.id);

  await db.note.delete({ where: { id: req.params.id } });
  domainEvents.emit('note.mutated', { userId: req.user!.userId });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function searchNotes(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const q = (req.query.q as string) || '';

  const notes = await db.note.findMany({
    where: {
      userId,
      body: { contains: q, mode: 'insensitive' },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  res.json({ data: notes });
}
