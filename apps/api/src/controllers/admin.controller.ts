// ============================================================================
// Admin Controller — with proper cache versioning (Infrastructure Docs §4.3)
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db, exerciseDb } from '../config/database';
import { cache } from '../services/cache.service';
import { cacheRedis } from '../config/redis';
import { domainEvents } from '../events/domain-events';
import { getCurrentExerciseCatalogVersion } from '../services/cache.versioning';

export async function createSystemExercise(req: Request, res: Response): Promise<void> {
  const exercise = await exerciseDb.exercise.create({ data: { ...req.body, isCustom: false } });
  const currentVersion = await getCurrentExerciseCatalogVersion();
  domainEvents.emit('exercise.updated', { exerciseId: exercise.id, catalogVersion: currentVersion + 1 });
  res.status(StatusCodes.CREATED).json(exercise);
}

export async function updateSystemExercise(req: Request, res: Response): Promise<void> {
  const exercise = await exerciseDb.exercise.update({ where: { id: req.params.id }, data: req.body });
  const currentVersion = await getCurrentExerciseCatalogVersion();
  domainEvents.emit('exercise.updated', { exerciseId: exercise.id, catalogVersion: currentVersion + 1 });
  res.json(exercise);
}

export async function deleteSystemExercise(req: Request, res: Response): Promise<void> {
  await exerciseDb.exercise.delete({ where: { id: req.params.id } });
  const currentVersion = await getCurrentExerciseCatalogVersion();
  domainEvents.emit('exercise.updated', { exerciseId: req.params.id, catalogVersion: currentVersion + 1 });
  res.status(StatusCodes.NO_CONTENT).send();
}

export async function createProgram(req: Request, res: Response): Promise<void> {
  const program = await db.program.create({ data: { ...req.body, isSystem: true } });
  await cache.del('programs:catalog');
  res.status(StatusCodes.CREATED).json(program);
}

export async function updateProgram(req: Request, res: Response): Promise<void> {
  const program = await db.program.update({ where: { id: req.params.id }, data: req.body });
  await cache.del('programs:catalog', `program:${program.id}`);
  res.json(program);
}

export async function createAchievement(req: Request, res: Response): Promise<void> {
  const achievement = await db.achievementDefinition.create({ data: req.body });
  await cache.del('achievements:definitions');
  res.status(StatusCodes.CREATED).json(achievement);
}

export async function getCacheStats(_req: Request, res: Response): Promise<void> {
  const info = await cacheRedis.info('memory');
  const keyspace = await cacheRedis.info('keyspace');
  res.json({ memory: info, keyspace });
}

export async function flushCachePattern(req: Request, res: Response): Promise<void> {
  const { pattern } = req.params;
  await cache.delPattern(pattern);
  res.json({ message: `Flushed keys matching: ${pattern}` });
}
