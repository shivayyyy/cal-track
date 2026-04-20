// ============================================================================
// Goal Controller — CRUD + progress
// With domain event emission — Infrastructure Docs §4.1
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { NotFoundError } from '../utils/errors';
import { domainEvents } from '../events/domain-events';
import { getExercise } from '../services/exercise.cache';

export async function listGoals(req: Request, res: Response): Promise<void> {
  const goals = await db.userGoal.findMany({
    where: { userId: req.user!.userId },
    orderBy: { createdAt: 'desc' },
  });
  
  const data = await Promise.all(
    goals.map(async (g) => {
      if (g.exerciseId) {
        try {
          const ex = await getExercise(g.exerciseId);
          return { ...g, exercise: { name: ex.name } };
        } catch {
          return { ...g, exercise: null };
        }
      }
      return g;
    })
  );

  res.json({ data });
}

export async function createGoal(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const goal = await db.userGoal.create({
    data: {
      userId,
      ...req.body,
      targetDate: req.body.targetDate ? new Date(req.body.targetDate) : undefined,
    },
  });
  // Docs §4.1: goal.updated → bust user:stats
  domainEvents.emit('goal.updated', { userId });
  res.status(StatusCodes.CREATED).json(goal);
}

export async function updateGoal(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const goal = await db.userGoal.findUnique({ where: { id: req.params.id } });
  if (!goal || goal.userId !== userId) throw new NotFoundError('Goal', req.params.id);

  const updated = await db.userGoal.update({ where: { id: req.params.id }, data: req.body });
  // Docs §4.1: goal.updated → bust user:stats
  domainEvents.emit('goal.updated', { userId });
  res.json(updated);
}

export async function deleteGoal(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const goal = await db.userGoal.findUnique({ where: { id: req.params.id } });
  if (!goal || goal.userId !== userId) throw new NotFoundError('Goal', req.params.id);

  await db.userGoal.delete({ where: { id: req.params.id } });
  // Docs §4.1: goal.updated → bust user:stats
  domainEvents.emit('goal.updated', { userId });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function getGoalProgress(req: Request, res: Response): Promise<void> {
  const goal = await db.userGoal.findUnique({
    where: { id: req.params.id },
  });
  if (!goal || goal.userId !== req.user!.userId) throw new NotFoundError('Goal', req.params.id);
  
  let exercise = null;
  if (goal.exerciseId) {
    try {
      const ex = await getExercise(goal.exerciseId);
      exercise = { name: ex.name };
    } catch {}
  }
  
  res.json({ ...goal, exercise });
}
