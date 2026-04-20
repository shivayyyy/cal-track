// ============================================================================
// Routine Controller — with domain event emission for cache invalidation
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { NotFoundError } from '../utils/errors';
import { domainEvents } from '../events/domain-events';
import { getISOWeek } from '../utils/helpers';
import { getExercise } from '../services/exercise.cache';

export async function listRoutines(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const includeSystem = req.query.include_system === 'true';

  const where: Record<string, unknown> = includeSystem
    ? { OR: [{ userId }, { isTemplate: true }] }
    : { userId };

  const routines = await db.routine.findMany({ where, orderBy: { updatedAt: 'desc' } });
  res.json({ data: routines });
}

export async function createRoutine(req: Request, res: Response): Promise<void> {
  const routine = await db.routine.create({ data: { userId: req.user!.userId, ...req.body } });
  res.status(StatusCodes.CREATED).json(routine);
}

export async function getRoutine(req: Request, res: Response): Promise<void> {
  const routine = await db.routine.findUnique({
    where: { id: req.params.id },
    include: { exercises: { orderBy: { position: 'asc' } } },
  });
  if (!routine) throw new NotFoundError('Routine', req.params.id);

  const routineExercises = await Promise.all(
    routine.exercises.map(async (re) => {
      try {
        const exercise = await getExercise(re.exerciseId);
        return { ...re, exercise };
      } catch {
        return { ...re, exercise: null };
      }
    })
  );

  res.json({ ...routine, exercises: routineExercises });
}

export async function updateRoutine(req: Request, res: Response): Promise<void> {
  const routine = await db.routine.update({ where: { id: req.params.id }, data: req.body });
  // Docs §4.1: routine.updated → bust plan:week for affected users
  domainEvents.emit('routine.updated', { userId: req.user!.userId, weekISO: getISOWeek(new Date()) });
  res.json(routine);
}

export async function deleteRoutine(req: Request, res: Response): Promise<void> {
  await db.routine.delete({ where: { id: req.params.id } });
  domainEvents.emit('routine.updated', { userId: req.user!.userId, weekISO: getISOWeek(new Date()) });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function addExerciseToRoutine(req: Request, res: Response): Promise<void> {
  const re = await db.routineExercise.create({
    data: { routineId: req.params.id, ...req.body },
  });
  
  let exercise = null;
  try {
    exercise = await getExercise(re.exerciseId);
  } catch {}

  domainEvents.emit('routine.updated', { userId: req.user!.userId, weekISO: getISOWeek(new Date()) });
  res.status(StatusCodes.CREATED).json({ ...re, exercise });
}

export async function updateRoutineExercise(req: Request, res: Response): Promise<void> {
  const updated = await db.routineExercise.update({ where: { id: req.params.exId }, data: req.body });
  domainEvents.emit('routine.updated', { userId: req.user!.userId, weekISO: getISOWeek(new Date()) });
  res.json(updated);
}

export async function removeRoutineExercise(req: Request, res: Response): Promise<void> {
  await db.routineExercise.delete({ where: { id: req.params.exId } });
  domainEvents.emit('routine.updated', { userId: req.user!.userId, weekISO: getISOWeek(new Date()) });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function reorderExercises(req: Request, res: Response): Promise<void> {
  const { order } = req.body;
  await Promise.all(
    (order as string[]).map((id, index) =>
      db.routineExercise.update({ where: { id }, data: { position: index } })
    )
  );
  domainEvents.emit('routine.updated', { userId: req.user!.userId, weekISO: getISOWeek(new Date()) });
  res.json({ message: 'Reordered' });
}

export async function duplicateRoutine(req: Request, res: Response): Promise<void> {
  const { customName, customExercises } = req.body;
  const original = await db.routine.findUnique({
    where: { id: req.params.id },
    include: { exercises: { orderBy: { position: 'asc' } } },
  });
  if (!original) throw new NotFoundError('Routine', req.params.id);

  const { id: _id, createdAt: _ca, updatedAt: _ua, ...routineData } = original;
  const clone = await db.routine.create({
    data: {
      ...routineData,
      userId: req.user!.userId,
      name: customName || `${original.name} (Copy)`,
      isTemplate: false,
      exercises: {
        create: original.exercises.map((ex) => {
          // Check for exercise override
          const exOverride = customExercises?.find((ce: any) => ce.id === ex.id);
          
          const { id: _eid, routineId: _rid, createdAt: _c, setConfigs, ...exData } = ex;
          return {
            ...exData,
            targetSets: exOverride?.sets ? parseInt(exOverride.sets, 10) : ex.targetSets,
            targetReps: exOverride?.reps ? parseInt(exOverride.reps, 10) : ex.targetReps,
            targetWeightKg: exOverride?.weightKg ? parseFloat(exOverride.weightKg) : ex.targetWeightKg,
            restSec: exOverride?.restSec ? parseInt(exOverride.restSec, 10) : ex.restSec,
            setConfigs: (setConfigs ?? undefined) as any,
          };
        }),
      },
    },
    include: { exercises: true },
  });

  res.status(StatusCodes.CREATED).json(clone);
}
