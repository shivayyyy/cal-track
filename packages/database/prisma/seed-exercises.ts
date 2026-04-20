/**
 * Exercise Database Seeder
 * Seeds the separate exercise database from exercises.json
 * Maps free-exercise-db format → our Prisma schema
 *
 * Run: EXERCISE_DATABASE_URL=<url> ts-node prisma/seed-exercises.ts
 */

import { PrismaClient } from '../src/generated/exercise-client';
import * as exercises from '../../../exercises.json';

const prisma = new PrismaClient();

// ── Mapping Tables ────────────────────────────────────────────────────────────

const EQUIPMENT_MAP: Record<string, string[]> = {
  'barbell':            ['barbell'],
  'dumbbell':           ['dumbbell'],
  'cable':              ['cables'],
  'machine':            ['machines'],
  'kettlebells':        ['kettlebells'],
  'bands':              ['bands'],
  'body only':          ['bodyweight'],
  'e-z curl bar':       ['barbell'],
  'ez curl bar':        ['barbell'],
  'foam roll':          ['foam_roller'],
  'other':              ['other'],
  'medicine ball':      ['medicine_ball'],
  'exercise ball':      ['exercise_ball'],
  'pull-up bar':        ['pullup_bar'],
  'pullup bar':         ['pullup_bar'],
  'smith machine':      ['smith_machine'],
  'trap bar':           ['trap_bar'],
  'hex bar':            ['trap_bar'],
  null:                 ['bodyweight'],
};

const LEVEL_MAP: Record<string, string[]> = {
  'beginner':     ['beginner', 'intermediate', 'advanced'],
  'intermediate': ['intermediate', 'advanced'],
  'advanced':     ['advanced'],
  'expert':       ['advanced'],
};

const DIFFICULTY_MAP: Record<string, number> = {
  'beginner':     1,
  'intermediate': 3,
  'advanced':     4,
  'expert':       5,
};

const SKILL_MAP: Record<string, number> = {
  'beginner':     1,
  'intermediate': 2,
  'advanced':     4,
  'expert':       5,
};

const FATIGUE_MAP: Record<string, Record<string, number>> = {
  'compound': {
    'beginner':     3,
    'intermediate': 3,
    'advanced':     4,
    'expert':       5,
  },
  'isolation': {
    'beginner':     2,
    'intermediate': 2,
    'advanced':     3,
    'expert':       3,
  },
};

// ── Movement Pattern Classification ──────────────────────────────────────────

function inferMovementPattern(ex: any): string {
  const name = ex.name?.toLowerCase() ?? '';
  const primary = (ex.primaryMuscles ?? []).map((m: string) => m.toLowerCase());
  const equipment = (ex.equipment ?? '').toLowerCase();
  const force = (ex.force ?? '').toLowerCase();
  const mechanic = (ex.mechanic ?? '').toLowerCase();
  const category = (ex.category ?? '').toLowerCase();

  if (category === 'stretching') return 'mobility';
  if (category === 'cardio') return 'cardio';

  const isCore = primary.some((m: string) => ['abdominals', 'obliques'].includes(m));
  if (isCore && mechanic === 'isolation') return 'core';

  const isUpperPush = ['chest', 'shoulders', 'triceps'].some((m: string) => primary.includes(m));
  const isUpperPull = ['middle back', 'lats', 'biceps', 'traps', 'rhomboids'].some((m: string) => primary.includes(m));
  const isLegs = ['quadriceps', 'hamstrings', 'glutes', 'adductors', 'abductors'].some((m: string) => primary.includes(m));

  const isVertical = name.includes('press') && (name.includes('overhead') || name.includes('shoulder') || name.includes('military') || name.includes('push press'));
  const isHorizontal = name.includes('bench') || name.includes('chest press') || name.includes('fly') || name.includes('flye');
  const isPullVertical = name.includes('pulldown') || name.includes('pull-up') || name.includes('pullup') || name.includes('chin-up') || name.includes('chinup');
  const isPullHorizontal = name.includes('row') || name.includes('cable row') || name.includes('back fly');

  const isHinge = primary.includes('lower back') || primary.includes('hamstrings') && (name.includes('deadlift') || name.includes('rdl') || name.includes('good morning'));
  const isSquat = primary.includes('quadriceps') && (name.includes('squat') || name.includes('lunge') || name.includes('leg press'));
  const isCarry = name.includes('carry') || name.includes('farmer') || name.includes('suitcase');

  if (isCarry) return 'carry';
  if (isSquat) return 'squat';
  if (isHinge) return 'hinge';
  if (isPullVertical) return 'pull_vertical';
  if (isPullHorizontal) return 'pull_horizontal';
  if (isVertical && isUpperPush) return 'push_vertical';
  if (isHorizontal && isUpperPush) return 'push_horizontal';
  if (isUpperPush && force === 'push') return isVertical ? 'push_vertical' : 'push_horizontal';
  if (isUpperPull && force === 'pull') return isPullVertical ? 'pull_vertical' : 'pull_horizontal';
  if (isLegs) return 'squat';
  if (isCore) return 'core';

  // Fallback based on force
  if (force === 'push' && isUpperPush) return 'push_horizontal';
  if (force === 'pull' && isUpperPull) return 'pull_horizontal';

  return 'isolation';
}

// ── Goal Suitability ──────────────────────────────────────────────────────────

function inferSuitableGoals(ex: any): string[] {
  const category = (ex.category ?? '').toLowerCase();
  const mechanic = (ex.mechanic ?? '').toLowerCase();
  const name = (ex.name ?? '').toLowerCase();

  if (category === 'stretching') return ['general_fitness'];
  if (category === 'cardio') return ['fat_loss', 'general_fitness'];
  if (category === 'plyometrics') return ['general_fitness', 'fat_loss'];
  if (category === 'strongman') return ['strength', 'general_fitness'];
  if (mechanic === 'compound' || category === 'powerlifting' || category === 'olympic_weightlifting') {
    return ['strength', 'hypertrophy', 'general_fitness'];
  }
  return ['hypertrophy', 'general_fitness'];
}

// ── Rep + Set Ranges ──────────────────────────────────────────────────────────

function inferRepRange(ex: any): string {
  const category = (ex.category ?? '').toLowerCase();
  const mechanic = (ex.mechanic ?? '').toLowerCase();
  const level = (ex.level ?? 'beginner').toLowerCase();

  if (category === 'stretching') return '30-60s';
  if (category === 'cardio') return '60-120s';
  if (category === 'plyometrics') return '5-10';
  if (category === 'strongman' || category === 'powerlifting') return '1-5';
  if (category === 'olympic_weightlifting') return '2-5';
  if (mechanic === 'compound' && level !== 'beginner') return '5-8';
  if (mechanic === 'isolation') return '10-15';
  return '8-12';
}

function inferSetRange(ex: any): string {
  const category = (ex.category ?? '').toLowerCase();
  if (category === 'stretching') return '2-3';
  if (category === 'plyometrics' || category === 'cardio') return '3-4';
  if (category === 'strongman' || category === 'powerlifting') return '4-6';
  const mechanic = (ex.mechanic ?? '').toLowerCase();
  if (mechanic === 'compound') return '3-5';
  return '3-4';
}

function inferTimePerSet(ex: any): number {
  const category = (ex.category ?? '').toLowerCase();
  if (category === 'stretching') return 30;
  if (category === 'cardio') return 120;
  if (category === 'plyometrics') return 20;
  const mechanic = (ex.mechanic ?? '').toLowerCase();
  if (mechanic === 'compound') return 90;
  return 60;
}

// ── Bilateral / Compound flags ────────────────────────────────────────────────

function inferIsBilateral(ex: any): boolean {
  const name = (ex.name ?? '').toLowerCase();
  return !name.includes('single') && !name.includes('one arm') && !name.includes('one-arm') &&
    !name.includes('alternating') && !name.includes('unilateral') && !name.includes('pistol') &&
    !name.includes('bulgarian');
}

function inferIsCompound(ex: any): boolean {
  const mechanic = (ex.mechanic ?? '').toLowerCase();
  return mechanic !== 'isolation';
}

// ── Equipment Normalization ───────────────────────────────────────────────────

function normalizeEquipment(equipment: string | null): string[] {
  if (!equipment) return ['bodyweight'];
  const key = equipment.toLowerCase().trim();
  return EQUIPMENT_MAP[key] ?? ['other'];
}

// ── Form Cues (inferred from instructions) ───────────────────────────────────

function inferFormCues(ex: any): string[] {
  const cues: string[] = [];
  const primary = (ex.primaryMuscles ?? []).map((m: string) => m.toLowerCase());
  const name = (ex.name ?? '').toLowerCase();

  if (primary.includes('abdominals') || primary.includes('obliques')) {
    cues.push('Keep core tight throughout the movement', 'Breathe out on the contraction');
  }
  if (primary.includes('lower back')) {
    cues.push('Maintain neutral spine', 'Brace your core before initiating the lift');
  }
  if (primary.includes('chest')) {
    cues.push('Retract scapula before pressing', 'Control the eccentric phase');
  }
  if (primary.includes('shoulders')) {
    cues.push('Avoid shrugging traps', 'Keep elbows at correct angle');
  }
  if (primary.includes('quadriceps') || primary.includes('glutes')) {
    cues.push('Drive through the heel', 'Keep knees tracking over toes');
  }
  if (primary.includes('lats') || primary.includes('middle back')) {
    cues.push('Lead with elbows, not hands', 'Squeeze at full contraction');
  }
  if (name.includes('deadlift') || name.includes('squat') || name.includes('clean') || name.includes('snatch')) {
    cues.push('Setup with proper hip hinge', 'Full body tension before lifting');
  }
  if (cues.length === 0) {
    cues.push('Control the tempo', 'Focus on mind-muscle connection');
  }
  return cues;
}

// ── Common Mistakes ───────────────────────────────────────────────────────────

function inferCommonMistakes(ex: any): string[] {
  const mistakes: string[] = [];
  const primary = (ex.primaryMuscles ?? []).map((m: string) => m.toLowerCase());
  const name = (ex.name ?? '').toLowerCase();

  if (primary.includes('lower back') || name.includes('deadlift')) {
    mistakes.push('Rounding the lower back', 'Jerking the weight off the floor');
  }
  if (primary.includes('chest') || name.includes('bench')) {
    mistakes.push('Flaring elbows too wide', 'Bouncing bar off chest');
  }
  if (primary.includes('shoulders') || name.includes('press')) {
    mistakes.push('Using momentum / body swing', 'Locking elbows at top');
  }
  if (primary.includes('biceps') || name.includes('curl')) {
    mistakes.push('Swinging torso to help lift', 'Not achieving full range of motion');
  }
  if (primary.includes('quadriceps') || name.includes('squat')) {
    mistakes.push('Knees caving inward', 'Rising hips faster than chest');
  }
  if (mistakes.length === 0) {
    mistakes.push('Using too much weight too quickly', 'Neglecting full range of motion');
  }
  return mistakes;
}

// ── Main Transform ────────────────────────────────────────────────────────────

function transformExercise(ex: any) {
  const level = ex.level ?? 'beginner';
  const mechanic = ex.mechanic ?? 'compound';

  const fatigueLookup = FATIGUE_MAP[mechanic] ?? FATIGUE_MAP['compound'];
  const fatigueCost = fatigueLookup[level] ?? 3;

  return {
    slug: ex.id,
    name: ex.name,
    nameAliases: [],
    musclesPrimary: ex.primaryMuscles ?? [],
    musclesSecondary: ex.secondaryMuscles ?? [],
    category: ex.category ?? 'strength',
    movementPattern: inferMovementPattern(ex),
    force: ex.force ?? null,
    mechanic: ex.mechanic ?? null,
    equipmentRequired: normalizeEquipment(ex.equipment),
    isCompound: inferIsCompound(ex),
    isBilateral: inferIsBilateral(ex),
    difficulty: DIFFICULTY_MAP[level] ?? 2,
    skillRequirement: SKILL_MAP[level] ?? 2,
    fatigueCost,
    suitableForGoals: inferSuitableGoals(ex),
    suitableForLevels: LEVEL_MAP[level] ?? ['beginner', 'intermediate', 'advanced'],
    typicalRepRange: inferRepRange(ex),
    typicalSetRange: inferSetRange(ex),
    timePerSetSec: inferTimePerSet(ex),
    instructions: ex.instructions ?? [],
    formCues: inferFormCues(ex),
    commonMistakes: inferCommonMistakes(ex),
    videoUrl: null,
    thumbnailUrl: null,
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const exerciseArray = Array.isArray(exercises) ? exercises : (exercises as any).default;
  console.log(`📦 Loading ${exerciseArray.length} exercises from exercises.json...`);

  let inserted = 0;
  let skipped = 0;
  const BATCH = 50;

  for (let i = 0; i < exerciseArray.length; i += BATCH) {
    const batch = exerciseArray.slice(i, i + BATCH);
    
    await Promise.all(batch.map(async (ex: any) => {
      try {
        const data = transformExercise(ex);
        await prisma.exercise.upsert({
          where: { slug: data.slug },
          create: data,
          update: data,
        });
        inserted++;
      } catch (e: any) {
        console.warn(`  ⚠️  Skipped "${ex.name}": ${e.message}`);
        skipped++;
      }
    }));

    const progress = Math.min(i + BATCH, exerciseArray.length);
    process.stdout.write(`\r  Progress: ${progress}/${exerciseArray.length} (${Math.round((progress / exerciseArray.length) * 100)}%)`);
  }

  console.log(`\n\n✅ Done! Inserted/updated: ${inserted}, Skipped: ${skipped}`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
