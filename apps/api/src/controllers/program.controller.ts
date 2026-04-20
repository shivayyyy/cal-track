// ============================================================================
// Program Controller — browse, enroll, enrollment management
// With proper domain event emission — Infrastructure Docs §4.1
// ============================================================================

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { db } from '../config/database';
import { cache } from '../services/cache.service';
import { CacheKeys } from '../services/cache.keys';
import { NotFoundError, ConflictError } from '../utils/errors';
import { domainEvents } from '../events/domain-events';
import { enqueuePlanGeneration } from '../queues/producers';
import { getISOWeek } from '../utils/helpers';
import { getExercise } from '../services/exercise.cache';

export async function listPrograms(req: Request, res: Response): Promise<void> {
  const { goal } = req.query;
  
  const where: Record<string, unknown> = { isSystem: true };
  if (goal && typeof goal === 'string') {
    where.suitableForGoals = { has: goal };
  }

  // Bypass cache when filtering by goal to avoid stale filter results
  if (goal) {
    const programs = await db.program.findMany({ where, orderBy: { daysPerWeek: 'asc' } });
    res.json({ data: programs });
    return;
  }

  // Docs §2.1: programs:catalog TTL 12 hr — use XFetch for stampede prevention
  const programs = await cache.getOrSetXFetch(CacheKeys.programCatalog(), 43200, async () => {
    return db.program.findMany({ where: { isSystem: true }, orderBy: { name: 'asc' } });
  });
  res.json({ data: programs });
}

export async function getProgram(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  // Docs §2.1: program:{programId} TTL 12 hr
  const program = await cache.getOrSet(CacheKeys.program(id), 43200, async () => {
    const p = await db.program.findUnique({
      where: { id },
      include: {
        weeks: {
          include: { days: { include: { routine: true } } },
          orderBy: { weekNumber: 'asc' },
        },
      },
    });
    if (!p) return null;

    // Enrich each routine with its exercises (for template preview)
    const routinesWithExercises = await Promise.all(
      (p.weeks[0]?.days ?? []).map(async (day) => {
        if (!day.routine) return null;
        const exercises = await db.routineExercise.findMany({
          where: { routineId: day.routine.id },
          orderBy: { position: 'asc' },
        });
        // Try to enrich exercise names from exercise cache (best-effort)
        const enriched = await Promise.all(
          exercises.map(async (e) => {
            try {
              const ex = await getExercise(e.exerciseId);
              return { ...e, exercise: { name: ex.name, musclesPrimary: ex.musclesPrimary } };
            } catch {
              return { ...e, exercise: null };
            }
          })
        );
        return { ...day.routine, exercises: enriched };
      })
    );

    return {
      ...p,
      data: undefined, // avoid confusion
      routines: routinesWithExercises.filter(Boolean),
    };
  });
  if (!program) throw new NotFoundError('Program', id);
  res.json({ data: program });
}

export async function suggestProgram(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const profile = await db.userProfile.findUnique({ where: { userId } });
  if (!profile) {
    res.json({ suggestion: null, message: 'Complete your profile to get a program suggestion.' });
    return;
  }

  // Simple matching: find programs matching goal + level + days
  const programs = await db.program.findMany({
    where: {
      suitableForGoals: { has: profile.primaryGoal },
      suitableForLevels: { has: profile.experienceLevel },
      daysPerWeek: profile.daysPerWeek,
      isSystem: true,
    },
  });

  res.json({ suggestion: programs[0] || null, alternatives: programs.slice(1) });
}

async function cloneProgram(tx: any, programId: string, userId: string, customName?: string, overrides?: any) {
  const original = await tx.program.findUnique({
    where: { id: programId },
    include: {
      weeks: {
        include: {
          days: {
            include: {
              routine: {
                include: {
                  exercises: true
                }
              }
            }
          }
        }
      }
    }
  });

  if (!original) throw new NotFoundError('Program', programId);

  // 1. Create the Program (owned by user)
  const newProgram = await tx.program.create({
    data: {
      name: customName || `${original.name} (Custom)`,
      description: original.description,
      author: 'User',
      suitableForGoals: original.suitableForGoals,
      suitableForLevels: original.suitableForLevels,
      daysPerWeek: original.daysPerWeek,
      durationWeeks: original.durationWeeks,
      periodizationType: original.periodizationType,
      deloadFrequencyWeeks: original.deloadFrequencyWeeks,
      isSystem: false,
      userId: userId,
    }
  });

  // 2. Clone Weeks, Days, and Routines concurrently
  await Promise.all(original.weeks.map(async (week: any) => {
    const newWeek = await tx.programWeek.create({
      data: {
        programId: newProgram.id,
        weekNumber: week.weekNumber,
        isDeload: week.isDeload,
        label: week.label,
      }
    });

    await Promise.all(week.days.map(async (day: any) => {
      let newRoutineId = day.routineId;

      if (day.routine) {
        // Find if this routine has overrides (custom name or customized exercises)
        const routineOverride = overrides?.routines?.find((r: any) => r.id === day.routineId);
        
        // We clone the routine for the user
        const newRoutine = await tx.routine.create({
          data: {
            userId: userId,
            name: routineOverride?.customName || day.routine.name,
            description: day.routine.description,
            targetDurationMin: day.routine.targetDurationMin,
            tags: day.routine.tags,
            isTemplate: false,
            sourceProgramId: newProgram.id, 
            exercises: {
              create: day.routine.exercises.map((ex: any) => {
                const exOverride = routineOverride?.exercises?.find((e: any) => e.id === ex.id);
                return {
                  exerciseId: ex.exerciseId,
                  position: ex.position,
                  targetSets: exOverride?.targetSets ?? ex.targetSets,
                  targetReps: exOverride?.targetReps ?? ex.targetReps,
                  targetWeightKg: exOverride?.targetWeightKg ?? ex.targetWeightKg,
                  restSec: exOverride?.restSec ?? ex.restSec,
                  setConfigs: ex.setConfigs as any,
                  supersetGroup: ex.supersetGroup,
                  coachNote: ex.coachNote,
                };
              })
            }
          }
        });
        newRoutineId = newRoutine.id;
      }

      await tx.programDay.create({
        data: {
          programWeekId: newWeek.id,
          dayOfWeek: day.dayOfWeek,
          routineId: newRoutineId,
          label: day.label,
        }
      });
    }));
  }));

  return newProgram;
}

export async function enrollInProgram(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { id: originalProgramId } = req.params;
  const { startedAt, forceReplace, customProgramName, overrides } = req.body;

  // Execute the whole sequence as a transaction
  const result = await db.$transaction(async (tx) => {
    // Check active enrollment
    const active = await tx.userProgramEnrollment.findFirst({
      where: { userId, isActive: true },
      include: { program: true },
    });
    
    if (active && !forceReplace) {
      throw new ConflictError('Already enrolled in a program. Replace existing plan?', 'ENROLLMENT_CONFLICT');
    }

    // Deactivate old plan + clean up all derived data
    if (active && forceReplace) {
      const oldProgramId = active.programId;
      const oldProgramIsUserOwned =
        active.program && !active.program.isSystem && active.program.userId === userId;

      // 1. Delete all scheduled workouts for user (they'll be regenerated)
      await tx.scheduledWorkout.deleteMany({ where: { userId } });

      // 2. Delete user-owned routines cloned from the old program
      await tx.routine.deleteMany({
        where: { userId, sourceProgramId: oldProgramId, isTemplate: false },
      });

      // 3. Remove the enrollment record entirely (so FK allows program deletion)
      await tx.userProgramEnrollment.delete({ where: { id: active.id } });

      // 4. If the old program was user-owned (not system), delete it now (FK is clear)
      if (oldProgramIsUserOwned) {
        await tx.program.delete({ where: { id: oldProgramId } }).catch(() => {
          // Ignore if already gone or has other references
        });
      }
    }

    // Determine if we need to clone (has customizations) or use original directly
    const needsClone = !!(customProgramName || (overrides?.routines && overrides.routines.length > 0));
    let targetProgramId = originalProgramId;

    if (needsClone) {
      // Do clone synchronously — it's needed before we can create enrollment
      const cloned = await cloneProgram(tx, originalProgramId, userId, customProgramName, overrides);
      targetProgramId = cloned.id;
    }

    const enrollment = await tx.userProgramEnrollment.create({
      data: {
        userId,
        programId: targetProgramId,
        startedAt: startedAt ? new Date(startedAt) : new Date(),
      },
    });

    return { enrollment, targetProgramId };
  }, { timeout: 30000 }); // Increase timeout for cloning potentially large programs

  const { enrollment, targetProgramId } = result;

  // Enqueue schedule generation (non-blocking background job)
  await enqueuePlanGeneration(userId, enrollment.id);

  // Bust plan cache
  domainEvents.emit('enrollment.updated', { userId, weekISO: getISOWeek(new Date()) });

  res.status(StatusCodes.CREATED).json({ 
    id: enrollment.id, 
    programId: targetProgramId, 
    startedAt: enrollment.startedAt,
    isActive: enrollment.isActive,
    message: 'Enrolled successfully. Your schedule is being generated.',
  });
}

export async function getEnrollment(req: Request, res: Response): Promise<void> {
  const enrollment = await db.userProgramEnrollment.findFirst({
    where: { userId: req.user!.userId, isActive: true },
    include: { program: true },
  });

  if (!enrollment) {
    res.json(null);
    return;
  }

  // Real API Progress Calculation
  const completedSessions = await db.workoutSession.count({
    where: {
      userId: req.user!.userId,
      isCompleted: true,
      startedAt: { gte: enrollment.startedAt }
    }
  });

  const weeksDuration = enrollment.program.durationWeeks || 12;
  const totalExpectedSessions = (enrollment.program.daysPerWeek || 4) * weeksDuration;

  const actualProgress = totalExpectedSessions > 0 
    ? Math.min(100, Math.round((completedSessions / totalExpectedSessions) * 100))
    : 0;

  res.json({ ...enrollment, actualProgress, completedSessions, totalExpectedSessions });
}

export async function updateEnrollment(req: Request, res: Response): Promise<void> {
  const enrollment = await db.userProgramEnrollment.findFirst({
    where: { userId: req.user!.userId, isActive: true },
  });
  if (!enrollment) throw new NotFoundError('Enrollment');

  const updated = await db.userProgramEnrollment.update({
    where: { id: enrollment.id },
    data: req.body,
  });

  // Docs §4.1: enrollment.updated
  domainEvents.emit('enrollment.updated', { userId: req.user!.userId, weekISO: getISOWeek(new Date()) });

  res.json(updated);
}

export async function unenroll(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const enrollment = await db.userProgramEnrollment.findFirst({
    where: { userId, isActive: true },
  });
  if (!enrollment) throw new NotFoundError('Enrollment');

  await db.userProgramEnrollment.update({
    where: { id: enrollment.id },
    data: { isActive: false, completedAt: new Date() },
  });

  // Docs §4.1: enrollment.updated
  domainEvents.emit('enrollment.updated', { userId, weekISO: getISOWeek(new Date()) });

  res.status(StatusCodes.NO_CONTENT).send();
}
