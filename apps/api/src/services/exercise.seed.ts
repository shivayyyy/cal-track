// ============================================================================
// Exercise Seed Service
// Maps free-exercise-db JSON schema → Exercise prisma model, creates on demand
// ============================================================================

import { exerciseDb } from '../config/database';
import { withRetry } from '../utils/retry';
import * as fs from 'fs';
import * as path from 'path';

// ── Types from free-exercise-db ────────────────────────────────────────────────

interface RawExercise {
  id: string;
  name: string;
  force: string | null;
  level: string;
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images?: string[];
}

// ── Load exercises.json once into memory ──────────────────────────────────────

let exerciseCatalog: RawExercise[] | null = null;

function getExerciseCatalog(): RawExercise[] {
  if (exerciseCatalog) return exerciseCatalog;
  
  // Walk up from api/ to find the root exercises.json
  const candidates = [
    path.resolve(__dirname, '../../../../../exercises.json'),
    path.resolve(__dirname, '../../../../exercises.json'),
    path.resolve(process.cwd(), 'exercises.json'),
    path.resolve(process.cwd(), '../../exercises.json'),
  ];
  
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      exerciseCatalog = JSON.parse(fs.readFileSync(candidate, 'utf-8'));
      console.log(`[exercise.seed] Loaded ${exerciseCatalog!.length} exercises from ${candidate}`);
      return exerciseCatalog!;
    }
  }
  
  console.warn('[exercise.seed] exercises.json not found — create-from-json disabled');
  exerciseCatalog = [];
  return exerciseCatalog;
}

// ── Field mapping helpers ──────────────────────────────────────────────────────

function mapLevel(level: string): string[] {
  const m: Record<string, string[]> = {
    beginner: ['beginner'],
    intermediate: ['beginner', 'intermediate'],
    expert: ['beginner', 'intermediate', 'advanced'],
  };
  return m[level] ?? ['beginner', 'intermediate'];
}

function mapMovementPattern(ex: RawExercise): string {
  const name = ex.name.toLowerCase();
  const cat = ex.category?.toLowerCase() ?? '';
  const mech = ex.mechanic?.toLowerCase() ?? '';
  const force = ex.force?.toLowerCase() ?? '';
  
  if (cat === 'stretching' || cat === 'mobility') return 'mobility';
  if (cat === 'cardio') return 'carry';
  if (name.includes('squat') || name.includes('lunge') || name.includes('leg press')) return 'squat';
  if (name.includes('deadlift') || name.includes('hinge') || name.includes('hip thrust') || name.includes('rdl') || name.includes('stiff-leg')) return 'hinge';
  if (name.includes('row') || name.includes('pull-down') || name.includes('pulldown') || name.includes('lat pull')) return 'pull_horizontal';
  if (name.includes('pull up') || name.includes('pullup') || name.includes('chin up') || name.includes('chinup')) return 'pull_vertical';
  if (name.includes('curl') || name.includes('fly') || name.includes('flye') || name.includes('raise') || name.includes('extension')) return 'isolation';
  if (name.includes('press') && (name.includes('bench') || name.includes('chest') || name.includes('incline') || name.includes('decline'))) return 'push_horizontal';
  if (name.includes('press') && (name.includes('shoulder') || name.includes('overhead') || name.includes('ohp') || name.includes('military'))) return 'push_vertical';
  if (name.includes('press')) return force === 'push' ? 'push_horizontal' : 'push_vertical';
  if (name.includes('core') || name.includes('crunch') || name.includes('plank') || name.includes('sit-up') || name.includes('sit up')) return 'core';
  if (mech === 'isolation') return 'isolation';
  return force === 'push' ? 'push_horizontal' : 'pull_horizontal';
}

function mapGoals(ex: RawExercise): string[] {
  const goals: string[] = [];
  const cat = ex.category?.toLowerCase() ?? '';
  if (cat === 'strength' || cat === 'powerlifting' || cat === 'strongman' || cat === 'olympic_weightlifting') {
    goals.push('strength', 'hypertrophy');
  }
  if (cat === 'stretching' || cat === 'mobility') {
    goals.push('general_fitness');
  }
  if (cat === 'cardio' || cat === 'plyometrics') {
    goals.push('fat_loss', 'general_fitness');
  }
  if (goals.length === 0) goals.push('general_fitness');
  return [...new Set(goals)];
}

function mapEquipment(equipment: string | null): string[] {
  if (!equipment) return ['none'];
  const map: Record<string, string> = {
    'body only': 'bodyweight',
    barbell: 'barbell',
    dumbbell: 'dumbbell',
    cable: 'cable',
    machine: 'machine',
    kettlebells: 'kettlebell',
    bands: 'resistance_band',
    'foam roll': 'foam_roller',
    'e-z curl bar': 'barbell',
    'exercise ball': 'stability_ball',
    other: 'other',
    none: 'none',
  };
  return [map[equipment.toLowerCase()] ?? 'other'];
}

function mapDifficulty(level: string): number {
  return level === 'beginner' ? 2 : level === 'intermediate' ? 3 : 4;
}

function mapSkill(ex: RawExercise): number {
  const cat = ex.category?.toLowerCase() ?? '';
  if (cat === 'olympic_weightlifting' || cat === 'strongman') return 5;
  if (cat === 'powerlifting') return 4;
  if (ex.mechanic === 'compound') return 3;
  return 2;
}

function mapFatigue(ex: RawExercise): number {
  if (ex.mechanic === 'compound') return 4;
  if (ex.category?.toLowerCase() === 'stretching') return 1;
  return 2;
}

function mapRepRange(ex: RawExercise): string {
  const cat = ex.category?.toLowerCase() ?? '';
  if (cat === 'stretching' || cat === 'cardio') return '30-60s';
  if (ex.mechanic === 'compound') return '3-5';
  return '6-12';
}

function mapTypicalSetRange(ex: RawExercise): string {
  if (ex.category?.toLowerCase() === 'stretching') return '1-2';
  if (ex.mechanic === 'compound') return '3-5';
  return '3-4';
}

function toSlug(name: string): string {
  return name.replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

// ── Core: find OR create ───────────────────────────────────────────────────────

/**
 * Given an exercise name (from a template), look up in exerciseDb.
 * If not found, search exercises.json, map fields, and create the exercise.
 * Returns the exerciseId (UUID) or null if still not found.
 */
export async function findOrCreateExercise(exerciseName: string): Promise<string | null> {
  const normalizedName = exerciseName.trim();
  
  // 1. Exact name match
  const exact = await withRetry(() => exerciseDb.exercise.findFirst({
    where: { name: { equals: normalizedName, mode: 'insensitive' } },
    select: { id: true },
  }));
  if (exact) return exact.id;
  
  // 2. Partial name contains match
  const partial = await withRetry(() => exerciseDb.exercise.findFirst({
    where: { name: { contains: normalizedName, mode: 'insensitive' } },
    select: { id: true },
  }));
  if (partial) return partial.id;
  
  // 3. Alias match
  const alias = await withRetry(() => exerciseDb.exercise.findFirst({
    where: { nameAliases: { has: normalizedName.toLowerCase() } },
    select: { id: true },
  }));
  if (alias) return alias.id;
  
  // 4. Look up in exercises.json and create
  const catalog = getExerciseCatalog();
  const rawMatch = catalog.find(e => 
    e.name.toLowerCase() === normalizedName.toLowerCase()
  ) ?? catalog.find(e =>
    e.name.toLowerCase().includes(normalizedName.toLowerCase()) ||
    normalizedName.toLowerCase().includes(e.name.toLowerCase().split(' ').slice(0, 3).join(' '))
  );
  
  if (!rawMatch) {
    console.warn(`[exercise.seed] No JSON match for: "${exerciseName}"`);
    return null;
  }
  
  // Check if we already created it via slug
  const slug = rawMatch.id ?? toSlug(rawMatch.name);
  const bySlug = await withRetry(() => exerciseDb.exercise.findUnique({
    where: { slug },
    select: { id: true },
  }));
  if (bySlug) return bySlug.id;
  
  // Map and create
  try {
    const created = await withRetry(() => exerciseDb.exercise.create({
      data: {
        slug,
        name: rawMatch.name,
        nameAliases: [rawMatch.name.toLowerCase()],
        musclesPrimary: rawMatch.primaryMuscles,
        musclesSecondary: rawMatch.secondaryMuscles,
        category: rawMatch.category ?? 'strength',
        movementPattern: mapMovementPattern(rawMatch),
        force: rawMatch.force ?? undefined,
        mechanic: rawMatch.mechanic ?? undefined,
        equipmentRequired: mapEquipment(rawMatch.equipment),
        isCompound: rawMatch.mechanic === 'compound',
        isBilateral: true,
        difficulty: mapDifficulty(rawMatch.level),
        skillRequirement: mapSkill(rawMatch),
        fatigueCost: mapFatigue(rawMatch),
        suitableForGoals: mapGoals(rawMatch),
        suitableForLevels: mapLevel(rawMatch.level),
        typicalRepRange: mapRepRange(rawMatch),
        typicalSetRange: mapTypicalSetRange(rawMatch),
        timePerSetSec: rawMatch.category === 'stretching' ? 30 : 60,
        instructions: rawMatch.instructions,
        formCues: [],
        commonMistakes: [],
      },
      select: { id: true },
    }));
    
    console.log(`[exercise.seed] Created exercise: "${rawMatch.name}" (${created.id})`);
    return created.id;
  } catch (err: any) {
    // Race condition — another request already created it
    if (err?.code === 'P2002') {
      const existing = await withRetry(() => exerciseDb.exercise.findUnique({
        where: { slug },
        select: { id: true },
      }));
      return existing?.id ?? null;
    }
    console.error(`[exercise.seed] Failed to create exercise "${rawMatch.name}":`, err);
    return null;
  }
}
