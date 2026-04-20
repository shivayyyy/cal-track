/**
 * Iron Log — Workout Templates Seed
 *
 * Seeds 15 prebuilt workout programs into the DB as system templates.
 * Based on: Iron Log Workout Template System documentation.
 *
 * Run: cd packages/database && bunx ts-node prisma/seed-templates.ts
 */

import { PrismaClient } from '@prisma/client';
import { PrismaClient as ExercisePrismaClient } from '../src/generated/exercise-client';
import { createHash, randomBytes } from 'crypto';

const db = new PrismaClient();
const exerciseDb = new ExercisePrismaClient();

// ── Exercise Name → DB UUID resolution ───────────────────────────────────────

const EXERCISE_SLUGS: Record<string, string> = {
  'Barbell Squat':                             'Barbell_Squat',
  'Barbell Bench Press':                       'Barbell_Bench_Press_-_Medium_Grip',
  'Bent Over Barbell Row':                     'Bent_Over_Barbell_Row',
  'Barbell Deadlift':                          'Barbell_Deadlift',
  'Hanging Leg Raise':                         'Hanging_Leg_Raise',
  'Barbell Shoulder Press':                    'Barbell_Shoulder_Press',
  'Pullups':                                   'Pullups',
  'Romanian Deadlift':                         'Romanian_Deadlift',
  'Cable Crunch':                              'Cable_Crunch',
  'Close-Grip Barbell Bench Press':            'Close-Grip_Barbell_Bench_Press',
  'Face Pull':                                 'Face_Pull',
  'Barbell Lunge':                             'Barbell_Lunge',
  'Seated Calf Raise':                         'Seated_Calf_Raise',
  'Barbell Incline Bench Press':               'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'One-Arm Dumbbell Row':                      'One-Arm_Dumbbell_Row',
  'Seated Dumbbell Press':                     'Seated_Dumbbell_Press',
  'Preacher Curl':                             'Preacher_Curl',
  'Front Squat':                               'Front_Squat_Clean_Grip',
  'Barbell Hip Thrust':                        'Barbell_Hip_Thrust',
  'Lying Leg Curls':                           'Lying_Leg_Curls',
  'Standing Calf Raises':                      'Standing_Calf_Raises',
  'Rack Pulls':                                'Rack_Pulls',
  'Good Morning':                              'Good_Morning',
  'Barbell Walking Lunge':                     'Barbell_Walking_Lunge',
  'Seated Side Lateral Raise':                 'Seated_Side_Lateral_Raise',
  'Front Dumbbell Raise':                      'Front_Dumbbell_Raise',
  'Cable Crossover':                           'Cable_Crossover',
  'Dips - Triceps Version':                    'Dips_-_Triceps_Version',
  'Triceps Pushdown - Rope':                   'Triceps_Pushdown_-_Rope_Attachment',
  'Arnold Dumbbell Press':                     'Arnold_Dumbbell_Press',
  'Dumbbell Shoulder Press':                   'Dumbbell_Shoulder_Press',
  'Close-Grip Lat Pulldown':                   'Close-Grip_Front_Lat_Pulldown',
  'Elevated Cable Rows':                       'Elevated_Cable_Rows',
  'Barbell Curl':                              'Barbell_Curl',
  'EZ-Bar Skullcrusher':                       'EZ-Bar_Skullcrusher',
  'Hammer Curls':                              'Hammer_Curls',
  'Plank': 'Plank',
  'Dumbbell Lunges': 'Dumbbell_Lunges',
  'Chin-Up': 'Chin-Up',
  'Dumbbell Bench Press': 'Dumbbell_Bench_Press',
  'Leg Extensions': 'Leg_Extensions',
  'Dumbbell Flyes': 'Dumbbell_Flyes',
  'Seated Cable Rows': 'Seated_Cable_Rows',
  'Goblet Squat': 'Goblet_Squat',
  'Alternate Hammer Curl': 'Alternate_Hammer_Curl',
  'Triceps Pushdown': 'Triceps_Pushdown',
  'Dead Bug': 'Dead_Bug',
  'Dumbbell Incline Press': 'Incline_Dumbbell_Press',
  'Leg Press': 'Leg_Press',
  'Wide-Grip Lat Pulldown': 'Wide-Grip_Lat_Pulldown',
  'Russian Twist': 'Russian_Twist',
  'Incline Dumbbell Press': 'Incline_Dumbbell_Press',
  'Dumbbell Lateral Raise': 'Side_Lateral_Raise',
  'Wide-Grip Pullups (or Pulldowns)': 'Pullups',
  'Cable Rear Delt Fly': 'Cable_Rear_Delt_Fly',
  'Hack Squat': 'Hack_Squat',
  'Leg Press Calf Raise': 'Calf_Press_On_The_Leg_Press_Machine',

  'EZ-Bar Curl': 'EZ-Bar_Curl',
  'Concentration Curls': 'Concentration_Curls',
  'Close-Grip Bench Press': 'Close-Grip_Barbell_Bench_Press',
  'Lying Triceps Press': 'Lying_Triceps_Press',
  'Cable Hammer Curls': 'Cable_Hammer_Curls_-_Rope_Attachment',
  'External Rotation with Band': 'Band_Pull_Apart',
  'Arm Circles': 'Arm_Circles',
  'Overhead Stretch': 'Overhead_Stretch',
  'Side Bridge': 'Side_Bridge',

  'Pushups': 'Pushups',
  'Band Assisted Pull-Up (or Inverted Row)': 'Inverted_Row',
  'Bench Dips': 'Bench_Dips',
  'Dumbbell Bicep Curl': 'Dumbbell_Bicep_Curl',
  'Band Pull Apart': 'Band_Pull_Apart',
  'Bodyweight Squat': 'Bodyweight_Squat',
  'Bodyweight Walking Lunge': 'Bodyweight_Walking_Lunge',
  'Glute Kickback': 'Glute_Kickback',
  'Butt Lift (Bridge)': 'Butt_Lift_Bridge',
  'Crunches': 'Crunches',
  'Ankle Circles': 'Ankle_Circles',
  'Reverse Crunch': 'Reverse_Crunch',
  'Mountain Climbers': 'Mountain_Climbers',
};


type ExerciseId = string;
let EXERCISE_IDS: Record<string, ExerciseId> = {};

async function resolveExerciseIds() {
  console.log('🔍 Resolving exercise IDs from exercise database...');
  const slugValues = Object.values(EXERCISE_SLUGS);
  const exercises = await exerciseDb.exercise.findMany({
    where: { slug: { in: slugValues } },
    select: { id: true, slug: true },
  });

  const slugToId: Record<string, string> = {};
  exercises.forEach(e => { slugToId[e.slug] = e.id; });

  for (const [name, slug] of Object.entries(EXERCISE_SLUGS)) {
    if (slugToId[slug]) {
      EXERCISE_IDS[name] = slugToId[slug];
    } else {
      console.warn(`  ⚠️  Exercise not found in DB: "${name}" (slug: ${slug})`);
    }
  }
  console.log(`  ✅ Resolved ${Object.keys(EXERCISE_IDS).length}/${Object.keys(EXERCISE_SLUGS).length} exercises\n`);
}

function ex(name: string): string {
  const id = EXERCISE_IDS[name];
  if (!id) throw new Error(`Exercise "${name}" does not have a resolved ID. Run exercise seed first.`);
  return id;
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface TemplateExercise {
  name: string;
  sets: number;
  reps?: number;
  restSec: number;
}

interface TemplateDay {
  dayLabel: string;
  dayOfWeek: number; // 1=Mon
  routineName: string;
  exercises: TemplateExercise[];
}

interface TemplateProgram {
  id: string;   // stable slug for idempotency
  name: string;
  description: string;
  goal: string; // strength | hypertrophy | fat_loss | general_fitness
  levels: string[];
  daysPerWeek: number;
  splitType: string;
  basedOn: string;
  days: TemplateDay[];
}

// ── Program Definitions ───────────────────────────────────────────────────────

const PROGRAMS: TemplateProgram[] = [

  // ────────────────────────────────────────────────────────────────────────────
  // STRENGTH PROGRAMS
  // ────────────────────────────────────────────────────────────────────────────

  {
    id: 'S1',
    name: 'Full Body Strength — 2 Days',
    description: 'Full body A/B split for beginners to intermediate with limited time. Add 2.5kg per session on upper body, 2.5–5kg on lower body.',
    goal: 'strength',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 2,
    splitType: 'Full Body A/B',
    basedOn: 'Starting Strength / StrongLifts',
    days: [
      {
        dayLabel: 'Full Body A',
        dayOfWeek: 1,
        routineName: 'Full Body A',
        exercises: [
          { name: 'Barbell Squat',          sets: 5, reps: 5,  restSec: 300 },
          { name: 'Barbell Bench Press',     sets: 5, reps: 5,  restSec: 300 },
          { name: 'Bent Over Barbell Row',   sets: 4, reps: 5,  restSec: 240 },
          { name: 'Barbell Deadlift',        sets: 1, reps: 5,  restSec: 360 },
          { name: 'Hanging Leg Raise',       sets: 3, reps: 10, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Full Body B',
        dayOfWeek: 4,
        routineName: 'Full Body B',
        exercises: [
          { name: 'Barbell Squat',           sets: 5, reps: 5,  restSec: 300 },
          { name: 'Barbell Shoulder Press',  sets: 5, reps: 5,  restSec: 300 },
          { name: 'Pullups',                 sets: 4, reps: 6,  restSec: 240 },
          { name: 'Romanian Deadlift',       sets: 3, reps: 8,  restSec: 180 },
          { name: 'Cable Crunch',            sets: 3, reps: 12, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'S2',
    name: '3-Day Strength — 5×5 System',
    description: 'Full body alternating A/B. Based on StrongLifts 5×5 / Greyskull LP. +2.5kg upper lifts per session, +5kg deadlift per B session.',
    goal: 'strength',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 3,
    splitType: 'Full Body A/B Alternating',
    basedOn: 'StrongLifts 5×5 / Greyskull LP',
    days: [
      {
        dayLabel: 'Full Body A',
        dayOfWeek: 1,
        routineName: 'Full Body A',
        exercises: [
          { name: 'Barbell Squat',          sets: 5, reps: 5, restSec: 300 },
          { name: 'Barbell Bench Press',    sets: 5, reps: 5, restSec: 240 },
          { name: 'Bent Over Barbell Row',  sets: 5, reps: 5, restSec: 240 },
        ],
      },
      {
        dayLabel: 'Full Body B',
        dayOfWeek: 3,
        routineName: 'Full Body B',
        exercises: [
          { name: 'Barbell Squat',          sets: 5, reps: 5, restSec: 300 },
          { name: 'Barbell Shoulder Press', sets: 5, reps: 5, restSec: 240 },
          { name: 'Barbell Deadlift',       sets: 1, reps: 5, restSec: 360 },
        ],
      },
    ],
  },

  {
    id: 'S3',
    name: '4-Day Upper/Lower Strength',
    description: 'Upper/Lower twice weekly based on Juggernaut Method / GZCLP. Add weight when top set exceeds prescribed reps.',
    goal: 'strength',
    levels: ['intermediate'],
    daysPerWeek: 4,
    splitType: 'Upper/Lower × 2',
    basedOn: 'Juggernaut Method / GZCLP',
    days: [
      {
        dayLabel: 'Upper A — Push Dominant',
        dayOfWeek: 1,
        routineName: 'Upper A (Push)',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 4, reps: 5,  restSec: 300 },
          { name: 'Barbell Shoulder Press',      sets: 3, reps: 8,  restSec: 180 },
          { name: 'Bent Over Barbell Row',       sets: 3, reps: 8,  restSec: 180 },
          { name: 'Close-Grip Barbell Bench Press', sets: 3, reps: 10, restSec: 120 },
          { name: 'Face Pull',                   sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Lower A — Squat Dominant',
        dayOfWeek: 2,
        routineName: 'Lower A (Squat)',
        exercises: [
          { name: 'Barbell Squat',        sets: 4, reps: 5,  restSec: 300 },
          { name: 'Romanian Deadlift',    sets: 3, reps: 8,  restSec: 180 },
          { name: 'Barbell Lunge',        sets: 3, reps: 10, restSec: 120 },
          { name: 'Seated Calf Raise',    sets: 4, reps: 12, restSec: 90  },
          { name: 'Cable Crunch',         sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Upper B — Pull Dominant',
        dayOfWeek: 4,
        routineName: 'Upper B (Pull)',
        exercises: [
          { name: 'Pullups',                     sets: 4, reps: 6,  restSec: 240 },
          { name: 'Barbell Incline Bench Press',  sets: 3, reps: 8,  restSec: 180 },
          { name: 'One-Arm Dumbbell Row',        sets: 3, reps: 8,  restSec: 150 },
          { name: 'Seated Dumbbell Press',       sets: 3, reps: 10, restSec: 120 },
          { name: 'Preacher Curl',               sets: 3, reps: 10, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Lower B — Hinge Dominant',
        dayOfWeek: 5,
        routineName: 'Lower B (Hinge)',
        exercises: [
          { name: 'Barbell Deadlift',     sets: 4, reps: 4,  restSec: 360 },
          { name: 'Front Squat',          sets: 3, reps: 6,  restSec: 240 },
          { name: 'Barbell Hip Thrust',   sets: 3, reps: 10, restSec: 120 },
          { name: 'Lying Leg Curls',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Standing Calf Raises', sets: 4, reps: 10, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'S4',
    name: '5-Day Powerlifting — SBD Focus',
    description: 'Dedicated Squat/Bench/Deadlift sessions. Based on Sheiko / nSuns 531. Wave loading: 80% / 85% / 90% / deload.',
    goal: 'strength',
    levels: ['intermediate', 'advanced'],
    daysPerWeek: 5,
    splitType: 'SBD Powerlifting',
    basedOn: 'Sheiko / nSuns 531',
    days: [
      {
        dayLabel: 'Squat + Bench',
        dayOfWeek: 1,
        routineName: 'Squat + Bench',
        exercises: [
          { name: 'Barbell Squat',              sets: 5, reps: 5,  restSec: 300 },
          { name: 'Barbell Bench Press',         sets: 4, reps: 6,  restSec: 240 },
          { name: 'Barbell Lunge',               sets: 3, reps: 8,  restSec: 180 },
          { name: 'Triceps Pushdown - Rope',     sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Deadlift + OHP',
        dayOfWeek: 2,
        routineName: 'Deadlift + OHP',
        exercises: [
          { name: 'Barbell Deadlift',       sets: 4, reps: 4,  restSec: 300 },
          { name: 'Barbell Shoulder Press', sets: 4, reps: 6,  restSec: 240 },
          { name: 'Romanian Deadlift',      sets: 3, reps: 8,  restSec: 180 },
          { name: 'Face Pull',              sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Bench + Back',
        dayOfWeek: 4,
        routineName: 'Bench + Back',
        exercises: [
          { name: 'Barbell Bench Press',        sets: 5, reps: 3,  restSec: 300 },
          { name: 'Bent Over Barbell Row',      sets: 5, reps: 5,  restSec: 240 },
          { name: 'Barbell Incline Bench Press', sets: 3, reps: 8,  restSec: 180 },
          { name: 'Close-Grip Barbell Bench Press', sets: 3, reps: 8, restSec: 180 },
          { name: 'Pullups',                    sets: 3, reps: 8,  restSec: 180 },
        ],
      },
      {
        dayLabel: 'Squat + Accessory',
        dayOfWeek: 5,
        routineName: 'Squat + Accessory',
        exercises: [
          { name: 'Barbell Squat',       sets: 4, reps: 3,  restSec: 360 },
          { name: 'Barbell Hip Thrust',  sets: 3, reps: 10, restSec: 180 },
          { name: 'Lying Leg Curls',     sets: 3, reps: 12, restSec: 90  },
          { name: 'Seated Calf Raise',   sets: 3, reps: 15, restSec: 90  },
          { name: 'Cable Crunch',        sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Deadlift + Accessory',
        dayOfWeek: 6,
        routineName: 'Deadlift + Accessory',
        exercises: [
          { name: 'Barbell Deadlift',   sets: 3, reps: 3,  restSec: 360 },
          { name: 'Rack Pulls',         sets: 3, reps: 5,  restSec: 240 },
          { name: 'Pullups',            sets: 3, reps: 8,  restSec: 180 },
          { name: 'Good Morning',       sets: 3, reps: 10, restSec: 180 },
          { name: 'Hanging Leg Raise',  sets: 3, reps: 12, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'S5',
    name: '6-Day PPL Strength',
    description: 'Push/Pull/Legs × 2. A days heavy (5–6 reps), B days moderate (6–10 reps). Based on PHUL-PPL hybrid.',
    goal: 'strength',
    levels: ['intermediate', 'advanced'],
    daysPerWeek: 6,
    splitType: 'PPL × 2',
    basedOn: 'PHUL-PPL Hybrid',
    days: [
      {
        dayLabel: 'Push A — Heavy',
        dayOfWeek: 1,
        routineName: 'Push A (Heavy)',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 5, reps: 5,  restSec: 300 },
          { name: 'Barbell Shoulder Press',      sets: 4, reps: 5,  restSec: 240 },
          { name: 'Barbell Incline Bench Press',  sets: 3, reps: 6,  restSec: 210 },
          { name: 'Close-Grip Barbell Bench Press', sets: 3, reps: 8, restSec: 180 },
          { name: 'Seated Side Lateral Raise',   sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Pull A — Heavy',
        dayOfWeek: 2,
        routineName: 'Pull A (Heavy)',
        exercises: [
          { name: 'Barbell Deadlift',       sets: 4, reps: 4,  restSec: 360 },
          { name: 'Bent Over Barbell Row',  sets: 4, reps: 5,  restSec: 240 },
          { name: 'Pullups',                sets: 4, reps: 6,  restSec: 240 },
          { name: 'Face Pull',              sets: 3, reps: 15, restSec: 90  },
          { name: 'Barbell Curl',           sets: 3, reps: 8,  restSec: 120 },
        ],
      },
      {
        dayLabel: 'Legs A — Squat Dominant',
        dayOfWeek: 3,
        routineName: 'Legs A (Squat)',
        exercises: [
          { name: 'Barbell Squat',        sets: 5, reps: 5,  restSec: 300 },
          { name: 'Romanian Deadlift',    sets: 3, reps: 8,  restSec: 180 },
          { name: 'Barbell Lunge',        sets: 3, reps: 8,  restSec: 180 },
          { name: 'Seated Calf Raise',    sets: 4, reps: 12, restSec: 90  },
          { name: 'Cable Crunch',         sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Push B — Moderate',
        dayOfWeek: 4,
        routineName: 'Push B (Moderate)',
        exercises: [
          { name: 'Barbell Incline Bench Press',  sets: 4, reps: 6,  restSec: 240 },
          { name: 'Seated Dumbbell Press',        sets: 4, reps: 8,  restSec: 180 },
          { name: 'Cable Crossover',              sets: 3, reps: 12, restSec: 90  },
          { name: 'Dips - Triceps Version',       sets: 3, reps: 10, restSec: 120 },
          { name: 'Front Dumbbell Raise',         sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Pull B — Moderate',
        dayOfWeek: 5,
        routineName: 'Pull B (Moderate)',
        exercises: [
          { name: 'Close-Grip Lat Pulldown', sets: 4, reps: 8,  restSec: 180 },
          { name: 'One-Arm Dumbbell Row',    sets: 4, reps: 8,  restSec: 150 },
          { name: 'Elevated Cable Rows',     sets: 3, reps: 12, restSec: 120 },
          { name: 'Preacher Curl',           sets: 3, reps: 10, restSec: 90  },
          { name: 'Hammer Curls',            sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Legs B — Hinge Dominant',
        dayOfWeek: 6,
        routineName: 'Legs B (Hinge)',
        exercises: [
          { name: 'Barbell Deadlift',     sets: 3, reps: 5,  restSec: 300 },
          { name: 'Front Squat',          sets: 3, reps: 6,  restSec: 240 },
          { name: 'Barbell Hip Thrust',   sets: 4, reps: 10, restSec: 120 },
          { name: 'Lying Leg Curls',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Standing Calf Raises', sets: 4, reps: 12, restSec: 90  },
        ],
      },
    ],
  },

  // ────────────────────────────────────────────────────────────────────────────
  // HYPERTROPHY PROGRAMS
  // ────────────────────────────────────────────────────────────────────────────

  {
    id: 'H1',
    name: 'Full Body Hypertrophy — 2 Days',
    description: 'Full body A/B split. Based on Mike Israetel MEV/MRV framework. Rest 60–120s for metabolic stress.',
    goal: 'hypertrophy',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 2,
    splitType: 'Full Body A/B',
    basedOn: 'RP Science MEV/MRV Framework',
    days: [
      {
        dayLabel: 'Full Body A',
        dayOfWeek: 1,
        routineName: 'Full Body A',
        exercises: [
          { name: 'Barbell Bench Press',    sets: 4, reps: 9,  restSec: 120 },
          { name: 'Bent Over Barbell Row',  sets: 4, reps: 10, restSec: 120 },
          { name: 'Barbell Squat',          sets: 4, reps: 11, restSec: 120 },
          { name: 'Romanian Deadlift',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Barbell Curl',           sets: 3, reps: 12, restSec: 90  },
          { name: 'EZ-Bar Skullcrusher',    sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Full Body B',
        dayOfWeek: 4,
        routineName: 'Full Body B',
        exercises: [
          { name: 'Dumbbell Shoulder Press', sets: 4, reps: 10, restSec: 120 },
          { name: 'Pullups',                 sets: 4, reps: 9,  restSec: 120 },
          { name: 'Barbell Incline Bench Press', sets: 3, reps: 10, restSec: 120 },
          { name: 'Barbell Hip Thrust',      sets: 4, reps: 12, restSec: 90  },
          { name: 'Lying Leg Curls',         sets: 3, reps: 12, restSec: 90  },
          { name: 'Hanging Leg Raise',       sets: 3, reps: 15, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'H2',
    name: '3-Day PPL Hypertrophy',
    description: 'Classic Push/Pull/Legs. RP Science volume targets: 12–20 weekly sets per muscle group.',
    goal: 'hypertrophy',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 3,
    splitType: 'Push / Pull / Legs',
    basedOn: 'RP Science PPL',
    days: [
      {
        dayLabel: 'Push — Chest / Shoulders / Triceps',
        dayOfWeek: 1,
        routineName: 'Push',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 4, reps: 8,  restSec: 120 },
          { name: 'Barbell Incline Bench Press',  sets: 3, reps: 10, restSec: 90  },
          { name: 'Dumbbell Shoulder Press',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Cable Crossover',              sets: 3, reps: 15, restSec: 60  },
          { name: 'Seated Side Lateral Raise',    sets: 4, reps: 17, restSec: 60  },
          { name: 'Dips - Triceps Version',       sets: 3, reps: 13, restSec: 90  },
          { name: 'Triceps Pushdown - Rope',      sets: 3, reps: 15, restSec: 60  },
        ],
      },
      {
        dayLabel: 'Pull — Back / Biceps',
        dayOfWeek: 3,
        routineName: 'Pull',
        exercises: [
          { name: 'Pullups',             sets: 4, reps: 9,  restSec: 120 },
          { name: 'Bent Over Barbell Row', sets: 4, reps: 10, restSec: 120 },
          { name: 'One-Arm Dumbbell Row', sets: 3, reps: 12, restSec: 90  },
          { name: 'Elevated Cable Rows', sets: 3, reps: 15, restSec: 60  },
          { name: 'Face Pull',           sets: 3, reps: 20, restSec: 60  },
          { name: 'Barbell Curl',        sets: 3, reps: 10, restSec: 90  },
          { name: 'Hammer Curls',        sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Legs — Quads / Hamstrings / Glutes / Calves',
        dayOfWeek: 5,
        routineName: 'Legs',
        exercises: [
          { name: 'Barbell Squat',        sets: 4, reps: 10, restSec: 120 },
          { name: 'Romanian Deadlift',    sets: 4, reps: 12, restSec: 90  },
          { name: 'Barbell Lunge',        sets: 3, reps: 12, restSec: 90  },
          { name: 'Barbell Hip Thrust',   sets: 3, reps: 15, restSec: 90  },
          { name: 'Lying Leg Curls',      sets: 3, reps: 15, restSec: 60  },
          { name: 'Standing Calf Raises', sets: 4, reps: 17, restSec: 60  },
        ],
      },
    ],
  },

  {
    id: 'H3',
    name: 'PHUL — 4-Day Upper/Lower Hypertrophy',
    description: 'Power Hypertrophy Upper Lower (PHUL) — Upper/Lower ×2 per week. Add 1 rep per week; increase weight when top of rep range reached.',
    goal: 'hypertrophy',
    levels: ['intermediate'],
    daysPerWeek: 4,
    splitType: 'Upper/Lower × 2',
    basedOn: 'PHUL Program',
    days: [
      {
        dayLabel: 'Upper A — Horizontal Push / Vertical Pull',
        dayOfWeek: 1,
        routineName: 'Upper A',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 4, reps: 9,  restSec: 120 },
          { name: 'Barbell Incline Bench Press',  sets: 3, reps: 11, restSec: 90  },
          { name: 'Bent Over Barbell Row',        sets: 4, reps: 10, restSec: 120 },
          { name: 'Close-Grip Lat Pulldown',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Barbell Curl',                 sets: 3, reps: 12, restSec: 90  },
          { name: 'EZ-Bar Skullcrusher',          sets: 3, reps: 12, restSec: 90  },
          { name: 'Face Pull',                    sets: 3, reps: 20, restSec: 60  },
        ],
      },
      {
        dayLabel: 'Lower A — Quad Dominant',
        dayOfWeek: 2,
        routineName: 'Lower A',
        exercises: [
          { name: 'Barbell Squat',        sets: 4, reps: 10, restSec: 120 },
          { name: 'Romanian Deadlift',    sets: 4, reps: 12, restSec: 90  },
          { name: 'Barbell Lunge',        sets: 3, reps: 12, restSec: 90  },
          { name: 'Barbell Hip Thrust',   sets: 3, reps: 15, restSec: 90  },
          { name: 'Lying Leg Curls',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Seated Calf Raise',    sets: 4, reps: 15, restSec: 60  },
          { name: 'Cable Crunch',         sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Upper B — Vertical Push / Horizontal Pull',
        dayOfWeek: 4,
        routineName: 'Upper B',
        exercises: [
          { name: 'Arnold Dumbbell Press',    sets: 4, reps: 10, restSec: 120 },
          { name: 'Seated Side Lateral Raise', sets: 4, reps: 17, restSec: 60  },
          { name: 'One-Arm Dumbbell Row',     sets: 4, reps: 12, restSec: 90  },
          { name: 'Elevated Cable Rows',      sets: 3, reps: 15, restSec: 60  },
          { name: 'Cable Crossover',          sets: 3, reps: 15, restSec: 60  },
          { name: 'Hammer Curls',             sets: 3, reps: 15, restSec: 90  },
          { name: 'Triceps Pushdown - Rope',  sets: 3, reps: 15, restSec: 60  },
        ],
      },
      {
        dayLabel: 'Lower B — Hinge Dominant',
        dayOfWeek: 5,
        routineName: 'Lower B',
        exercises: [
          { name: 'Barbell Deadlift',     sets: 3, reps: 8,  restSec: 180 },
          { name: 'Barbell Hip Thrust',   sets: 4, reps: 12, restSec: 90  },
          { name: 'Front Squat',          sets: 3, reps: 10, restSec: 120 },
          { name: 'Lying Leg Curls',      sets: 4, reps: 13, restSec: 60  },
          { name: 'Standing Calf Raises', sets: 4, reps: 20, restSec: 60  },
          { name: 'Hanging Leg Raise',    sets: 3, reps: 15, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'H4',
    name: '5-Day PPL×2 + Arms Hypertrophy',
    description: 'Push/Pull/Legs + Pull/Legs variation. Based on Jeff Nippard evidence-based PPL + RP Science. 18–20 weekly sets per muscle group.',
    goal: 'hypertrophy',
    levels: ['intermediate', 'advanced'],
    daysPerWeek: 5,
    splitType: 'PPL × 2 + Arms',
    basedOn: 'Jeff Nippard PPL + RP Science',
    days: [
      {
        dayLabel: 'Push A — Chest Dominant',
        dayOfWeek: 1,
        routineName: 'Push A (Chest)',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 4, reps: 8,  restSec: 120 },
          { name: 'Barbell Incline Bench Press',  sets: 3, reps: 10, restSec: 90  },
          { name: 'Arnold Dumbbell Press',        sets: 3, reps: 12, restSec: 90  },
          { name: 'Cable Crossover',              sets: 3, reps: 15, restSec: 60  },
          { name: 'Seated Side Lateral Raise',    sets: 3, reps: 15, restSec: 60  },
          { name: 'Triceps Pushdown - Rope',      sets: 3, reps: 15, restSec: 60  },
        ],
      },
      {
        dayLabel: 'Pull A — Back Dominant',
        dayOfWeek: 2,
        routineName: 'Pull A (Back)',
        exercises: [
          { name: 'Pullups',            sets: 4, reps: 9,  restSec: 120 },
          { name: 'Bent Over Barbell Row', sets: 4, reps: 10, restSec: 120 },
          { name: 'One-Arm Dumbbell Row', sets: 3, reps: 12, restSec: 90  },
          { name: 'Face Pull',          sets: 3, reps: 20, restSec: 60  },
          { name: 'Barbell Curl',       sets: 3, reps: 10, restSec: 90  },
          { name: 'Hammer Curls',       sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Legs A — Squat Focus',
        dayOfWeek: 3,
        routineName: 'Legs A (Squat)',
        exercises: [
          { name: 'Barbell Squat',        sets: 4, reps: 10, restSec: 120 },
          { name: 'Romanian Deadlift',    sets: 4, reps: 12, restSec: 90  },
          { name: 'Barbell Lunge',        sets: 3, reps: 12, restSec: 90  },
          { name: 'Barbell Hip Thrust',   sets: 3, reps: 15, restSec: 90  },
          { name: 'Seated Calf Raise',    sets: 4, reps: 15, restSec: 60  },
          { name: 'Cable Crunch',         sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Push B — Shoulder Dominant',
        dayOfWeek: 4,
        routineName: 'Push B (Shoulders)',
        exercises: [
          { name: 'Barbell Shoulder Press',     sets: 4, reps: 8,  restSec: 120 },
          { name: 'Seated Side Lateral Raise',  sets: 4, reps: 17, restSec: 60  },
          { name: 'Barbell Incline Bench Press', sets: 3, reps: 10, restSec: 90  },
          { name: 'Dips - Triceps Version',     sets: 3, reps: 12, restSec: 90  },
          { name: 'Front Dumbbell Raise',       sets: 3, reps: 12, restSec: 60  },
          { name: 'EZ-Bar Skullcrusher',        sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Pull B + Legs Light',
        dayOfWeek: 5,
        routineName: 'Pull B + Legs Light',
        exercises: [
          { name: 'Close-Grip Lat Pulldown', sets: 4, reps: 10, restSec: 90  },
          { name: 'Elevated Cable Rows',     sets: 3, reps: 12, restSec: 90  },
          { name: 'Preacher Curl',           sets: 3, reps: 10, restSec: 90  },
          { name: 'Hammer Curls',            sets: 3, reps: 12, restSec: 90  },
          { name: 'Lying Leg Curls',         sets: 3, reps: 15, restSec: 60  },
          { name: 'Standing Calf Raises',    sets: 4, reps: 20, restSec: 60  },
          { name: 'Hanging Leg Raise',       sets: 3, reps: 15, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'H5',
    name: '6-Day PPL Hypertrophy — Arnold Split',
    description: 'Push/Pull/Legs × 2. Based on RP Science Maximum Adaptive Volume + Arnold Blueprint. 20–24 weekly sets per muscle group.',
    goal: 'hypertrophy',
    levels: ['advanced'],
    daysPerWeek: 6,
    splitType: 'PPL × 2 (Arnold)',
    basedOn: 'RP Science MAV + Arnold Blueprint',
    days: [
      {
        dayLabel: 'Push A — Chest + Shoulders + Tris',
        dayOfWeek: 1,
        routineName: 'Push A',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 4, reps: 8,  restSec: 120 },
          { name: 'Barbell Incline Bench Press',  sets: 4, reps: 10, restSec: 90  },
          { name: 'Arnold Dumbbell Press',        sets: 4, reps: 10, restSec: 90  },
          { name: 'Cable Crossover',              sets: 3, reps: 15, restSec: 60  },
          { name: 'Seated Side Lateral Raise',    sets: 4, reps: 17, restSec: 60  },
          { name: 'Dips - Triceps Version',       sets: 3, reps: 12, restSec: 90  },
          { name: 'Triceps Pushdown - Rope',      sets: 3, reps: 15, restSec: 60  },
        ],
      },
      {
        dayLabel: 'Pull A — Back + Biceps',
        dayOfWeek: 2,
        routineName: 'Pull A',
        exercises: [
          { name: 'Pullups',            sets: 4, reps: 10, restSec: 120 },
          { name: 'Bent Over Barbell Row', sets: 4, reps: 10, restSec: 120 },
          { name: 'One-Arm Dumbbell Row', sets: 3, reps: 12, restSec: 90  },
          { name: 'Elevated Cable Rows', sets: 3, reps: 15, restSec: 60  },
          { name: 'Face Pull',          sets: 3, reps: 20, restSec: 60  },
          { name: 'Barbell Curl',       sets: 3, reps: 10, restSec: 90  },
          { name: 'Hammer Curls',       sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Legs A — Squat + Posterior',
        dayOfWeek: 3,
        routineName: 'Legs A',
        exercises: [
          { name: 'Barbell Squat',        sets: 5, reps: 10, restSec: 120 },
          { name: 'Romanian Deadlift',    sets: 4, reps: 12, restSec: 90  },
          { name: 'Barbell Hip Thrust',   sets: 4, reps: 15, restSec: 90  },
          { name: 'Lying Leg Curls',      sets: 3, reps: 15, restSec: 60  },
          { name: 'Seated Calf Raise',    sets: 4, reps: 15, restSec: 60  },
          { name: 'Cable Crunch',         sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Push B — Shoulder + Chest Variation',
        dayOfWeek: 4,
        routineName: 'Push B',
        exercises: [
          { name: 'Barbell Shoulder Press',     sets: 4, reps: 8,  restSec: 120 },
          { name: 'Barbell Incline Bench Press', sets: 3, reps: 10, restSec: 90  },
          { name: 'Seated Side Lateral Raise',  sets: 5, reps: 17, restSec: 60  },
          { name: 'Cable Crossover',            sets: 3, reps: 15, restSec: 60  },
          { name: 'Front Dumbbell Raise',       sets: 3, reps: 12, restSec: 60  },
          { name: 'EZ-Bar Skullcrusher',        sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Pull B — Lat + Mid-Back Variation',
        dayOfWeek: 5,
        routineName: 'Pull B',
        exercises: [
          { name: 'Close-Grip Lat Pulldown', sets: 4, reps: 10, restSec: 90  },
          { name: 'One-Arm Dumbbell Row',    sets: 4, reps: 12, restSec: 90  },
          { name: 'Elevated Cable Rows',     sets: 3, reps: 15, restSec: 60  },
          { name: 'Face Pull',               sets: 3, reps: 20, restSec: 60  },
          { name: 'Preacher Curl',           sets: 3, reps: 10, restSec: 90  },
          { name: 'Hammer Curls',            sets: 4, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Legs B — Hinge + Glute Dominant',
        dayOfWeek: 6,
        routineName: 'Legs B',
        exercises: [
          { name: 'Barbell Deadlift',     sets: 4, reps: 8,  restSec: 180 },
          { name: 'Front Squat',          sets: 3, reps: 10, restSec: 120 },
          { name: 'Barbell Hip Thrust',   sets: 4, reps: 15, restSec: 90  },
          { name: 'Barbell Lunge',        sets: 3, reps: 12, restSec: 90  },
          { name: 'Lying Leg Curls',      sets: 4, reps: 15, restSec: 60  },
          { name: 'Standing Calf Raises', sets: 4, reps: 20, restSec: 60  },
          { name: 'Hanging Leg Raise',    sets: 3, reps: 15, restSec: 90  },
        ],
      },
    ],
  },

  // ────────────────────────────────────────────────────────────────────────────
  // FAT LOSS PROGRAMS
  // ────────────────────────────────────────────────────────────────────────────

  {
    id: 'F1',
    name: '3-Day Full Body Fat Loss Circuit',
    description: 'Full body circuit. Based on EPOC research (Thornton & Potteiger, 2002). Rest only 45–60s — elevated heart rate is intentional.',
    goal: 'fat_loss',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 3,
    splitType: 'Full Body Circuit',
    basedOn: 'Metabolic Resistance Training / EPOC',
    days: [
      {
        dayLabel: 'Full Body Circuit A',
        dayOfWeek: 1,
        routineName: 'Circuit A',
        exercises: [
          { name: 'Barbell Squat',          sets: 4, reps: 12, restSec: 60 },
          { name: 'Barbell Bench Press',     sets: 4, reps: 12, restSec: 60 },
          { name: 'Bent Over Barbell Row',   sets: 4, reps: 12, restSec: 60 },
          { name: 'Romanian Deadlift',       sets: 3, reps: 15, restSec: 60 },
          { name: 'Barbell Curl',            sets: 3, reps: 15, restSec: 45 },
          { name: 'Triceps Pushdown - Rope', sets: 3, reps: 15, restSec: 45 },
          { name: 'Hanging Leg Raise',       sets: 3, reps: 20, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Full Body Circuit B',
        dayOfWeek: 3,
        routineName: 'Circuit B',
        exercises: [
          { name: 'Barbell Deadlift',         sets: 4, reps: 10, restSec: 60 },
          { name: 'Barbell Shoulder Press',   sets: 4, reps: 12, restSec: 60 },
          { name: 'Pullups',                  sets: 4, reps: 9,  restSec: 60 },
          { name: 'Barbell Lunge',            sets: 3, reps: 12, restSec: 60 },
          { name: 'Barbell Hip Thrust',       sets: 3, reps: 15, restSec: 60 },
          { name: 'Seated Side Lateral Raise', sets: 3, reps: 15, restSec: 45 },
          { name: 'Cable Crunch',             sets: 3, reps: 20, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Full Body Circuit C',
        dayOfWeek: 5,
        routineName: 'Circuit C',
        exercises: [
          { name: 'Front Squat',                sets: 4, reps: 12, restSec: 60 },
          { name: 'One-Arm Dumbbell Row',        sets: 4, reps: 12, restSec: 60 },
          { name: 'Barbell Incline Bench Press',  sets: 3, reps: 12, restSec: 60 },
          { name: 'Barbell Hip Thrust',           sets: 3, reps: 15, restSec: 60 },
          { name: 'Lying Leg Curls',              sets: 3, reps: 15, restSec: 45 },
          { name: 'Face Pull',                    sets: 3, reps: 20, restSec: 45 },
          { name: 'Hanging Leg Raise',            sets: 3, reps: 20, restSec: 45 },
        ],
      },
    ],
  },

  {
    id: 'F2',
    name: '4-Day Upper/Lower Fat Loss',
    description: 'Upper/Lower high-density. Based on Eric Helms "Muscle & Strength Pyramids" fat loss protocols. Rest 45–60s to maximise caloric burn.',
    goal: 'fat_loss',
    levels: ['intermediate'],
    daysPerWeek: 4,
    splitType: 'Upper/Lower High-Density',
    basedOn: 'Eric Helms Muscle & Strength Pyramids',
    days: [
      {
        dayLabel: 'Upper A — Push + Pull',
        dayOfWeek: 1,
        routineName: 'Upper A',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 4, reps: 12, restSec: 60 },
          { name: 'Bent Over Barbell Row',        sets: 4, reps: 12, restSec: 60 },
          { name: 'Barbell Incline Bench Press',  sets: 3, reps: 12, restSec: 60 },
          { name: 'Close-Grip Lat Pulldown',      sets: 3, reps: 15, restSec: 60 },
          { name: 'Barbell Curl',                 sets: 3, reps: 15, restSec: 45 },
          { name: 'Triceps Pushdown - Rope',      sets: 3, reps: 15, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Lower A — Quad Dominant',
        dayOfWeek: 2,
        routineName: 'Lower A',
        exercises: [
          { name: 'Barbell Squat',        sets: 4, reps: 12, restSec: 60 },
          { name: 'Romanian Deadlift',    sets: 4, reps: 15, restSec: 60 },
          { name: 'Barbell Lunge',        sets: 3, reps: 12, restSec: 60 },
          { name: 'Barbell Hip Thrust',   sets: 3, reps: 15, restSec: 60 },
          { name: 'Lying Leg Curls',      sets: 3, reps: 15, restSec: 45 },
          { name: 'Cable Crunch',         sets: 3, reps: 20, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Upper B — Shoulder + Back',
        dayOfWeek: 4,
        routineName: 'Upper B',
        exercises: [
          { name: 'Barbell Shoulder Press',     sets: 4, reps: 12, restSec: 60 },
          { name: 'Pullups',                    sets: 4, reps: 9,  restSec: 60 },
          { name: 'One-Arm Dumbbell Row',       sets: 3, reps: 12, restSec: 60 },
          { name: 'Seated Side Lateral Raise',  sets: 3, reps: 20, restSec: 45 },
          { name: 'Face Pull',                  sets: 3, reps: 20, restSec: 45 },
          { name: 'Hammer Curls',               sets: 3, reps: 15, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Lower B — Hinge Dominant',
        dayOfWeek: 5,
        routineName: 'Lower B',
        exercises: [
          { name: 'Barbell Deadlift',     sets: 4, reps: 10, restSec: 60 },
          { name: 'Front Squat',          sets: 3, reps: 12, restSec: 60 },
          { name: 'Barbell Hip Thrust',   sets: 4, reps: 15, restSec: 60 },
          { name: 'Lying Leg Curls',      sets: 4, reps: 15, restSec: 45 },
          { name: 'Standing Calf Raises', sets: 3, reps: 20, restSec: 45 },
          { name: 'Hanging Leg Raise',    sets: 3, reps: 20, restSec: 45 },
        ],
      },
    ],
  },

  {
    id: 'F3',
    name: '5-Day Fat Loss — PPL + Metabolic',
    description: 'PPL × 3 + full body metabolic × 2. Best for advanced trainees, maximum weekly calorie burn target.',
    goal: 'fat_loss',
    levels: ['intermediate', 'advanced'],
    daysPerWeek: 5,
    splitType: 'PPL + Metabolic Sessions',
    basedOn: 'Advanced Metabolic Resistance Training',
    days: [
      {
        dayLabel: 'Push — High Rep',
        dayOfWeek: 1,
        routineName: 'Push (High Rep)',
        exercises: [
          { name: 'Barbell Bench Press',        sets: 4, reps: 12, restSec: 60 },
          { name: 'Barbell Incline Bench Press', sets: 3, reps: 15, restSec: 60 },
          { name: 'Seated Dumbbell Press',       sets: 3, reps: 15, restSec: 60 },
          { name: 'Cable Crossover',             sets: 3, reps: 20, restSec: 45 },
          { name: 'Seated Side Lateral Raise',   sets: 4, reps: 20, restSec: 45 },
          { name: 'Triceps Pushdown - Rope',     sets: 3, reps: 20, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Pull — High Rep',
        dayOfWeek: 2,
        routineName: 'Pull (High Rep)',
        exercises: [
          { name: 'Pullups',            sets: 4, reps: 10, restSec: 60 },
          { name: 'Bent Over Barbell Row', sets: 4, reps: 12, restSec: 60 },
          { name: 'One-Arm Dumbbell Row', sets: 3, reps: 15, restSec: 60 },
          { name: 'Elevated Cable Rows', sets: 3, reps: 15, restSec: 45 },
          { name: 'Face Pull',          sets: 3, reps: 20, restSec: 45 },
          { name: 'Barbell Curl',       sets: 3, reps: 15, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Legs — High Rep',
        dayOfWeek: 3,
        routineName: 'Legs (High Rep)',
        exercises: [
          { name: 'Barbell Squat',        sets: 4, reps: 15, restSec: 60 },
          { name: 'Romanian Deadlift',    sets: 4, reps: 15, restSec: 60 },
          { name: 'Barbell Hip Thrust',   sets: 3, reps: 20, restSec: 60 },
          { name: 'Barbell Lunge',        sets: 3, reps: 15, restSec: 60 },
          { name: 'Lying Leg Curls',      sets: 3, reps: 15, restSec: 45 },
          { name: 'Standing Calf Raises', sets: 4, reps: 20, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Full Body Metabolic A',
        dayOfWeek: 4,
        routineName: 'Metabolic A',
        exercises: [
          { name: 'Barbell Squat',         sets: 3, reps: 20, restSec: 45 },
          { name: 'Barbell Bench Press',   sets: 3, reps: 15, restSec: 45 },
          { name: 'Bent Over Barbell Row', sets: 3, reps: 15, restSec: 45 },
          { name: 'Barbell Deadlift',      sets: 3, reps: 12, restSec: 60 },
          { name: 'Hanging Leg Raise',     sets: 3, reps: 20, restSec: 45 },
        ],
      },
      {
        dayLabel: 'Full Body Metabolic B',
        dayOfWeek: 5,
        routineName: 'Metabolic B',
        exercises: [
          { name: 'Front Squat',              sets: 3, reps: 15, restSec: 45 },
          { name: 'Barbell Shoulder Press',   sets: 3, reps: 15, restSec: 45 },
          { name: 'Pullups',                  sets: 3, reps: 12, restSec: 45 },
          { name: 'Barbell Hip Thrust',       sets: 3, reps: 20, restSec: 45 },
          { name: 'Cable Crunch',             sets: 3, reps: 20, restSec: 45 },
        ],
      },
    ],
  },

  // ────────────────────────────────────────────────────────────────────────────
  // GENERAL FITNESS PROGRAMS
  // ────────────────────────────────────────────────────────────────────────────

  {
    id: 'G1',
    name: '3-Day General Fitness — Beginner',
    description: 'Full body A/B/C. Based on Rippetoe novice progression / NSCA beginner guidelines. Add weight only when all sets and reps completed with good form.',
    goal: 'general_fitness',
    levels: ['beginner'],
    daysPerWeek: 3,
    splitType: 'Full Body A/B/C',
    basedOn: 'Rippetoe Novice Progression / NSCA',
    days: [
      {
        dayLabel: 'Full Body A',
        dayOfWeek: 1,
        routineName: 'Full Body A',
        exercises: [
          { name: 'Barbell Squat',          sets: 3, reps: 10, restSec: 120 },
          { name: 'Barbell Bench Press',    sets: 3, reps: 10, restSec: 120 },
          { name: 'Bent Over Barbell Row',  sets: 3, reps: 10, restSec: 120 },
          { name: 'Romanian Deadlift',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Cable Crunch',           sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Full Body B',
        dayOfWeek: 3,
        routineName: 'Full Body B',
        exercises: [
          { name: 'Barbell Deadlift',       sets: 3, reps: 8,  restSec: 180 },
          { name: 'Barbell Shoulder Press', sets: 3, reps: 10, restSec: 120 },
          { name: 'Pullups',                sets: 3, reps: 5,  restSec: 120 },
          { name: 'Barbell Lunge',          sets: 3, reps: 10, restSec: 90  },
          { name: 'Hanging Leg Raise',      sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Full Body C',
        dayOfWeek: 5,
        routineName: 'Full Body C',
        exercises: [
          { name: 'Barbell Squat',             sets: 3, reps: 10, restSec: 120 },
          { name: 'Barbell Incline Bench Press', sets: 3, reps: 10, restSec: 120 },
          { name: 'One-Arm Dumbbell Row',      sets: 3, reps: 10, restSec: 120 },
          { name: 'Barbell Hip Thrust',        sets: 3, reps: 12, restSec: 90  },
          { name: 'Face Pull',                 sets: 3, reps: 15, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'G2',
    name: '4-Day General Fitness — Intermediate',
    description: 'Upper/Lower split. Best for 6+ months training who want structure without extreme specialisation.',
    goal: 'general_fitness',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 4,
    splitType: 'Upper/Lower',
    basedOn: 'NSCA Intermediate Guidelines',
    days: [
      {
        dayLabel: 'Upper A',
        dayOfWeek: 1,
        routineName: 'Upper A',
        exercises: [
          { name: 'Barbell Bench Press',         sets: 3, reps: 10, restSec: 120 },
          { name: 'Bent Over Barbell Row',        sets: 3, reps: 10, restSec: 120 },
          { name: 'Barbell Shoulder Press',       sets: 3, reps: 10, restSec: 90  },
          { name: 'Close-Grip Lat Pulldown',      sets: 3, reps: 12, restSec: 90  },
          { name: 'Barbell Curl',                 sets: 3, reps: 12, restSec: 90  },
          { name: 'Triceps Pushdown - Rope',      sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Lower A',
        dayOfWeek: 2,
        routineName: 'Lower A',
        exercises: [
          { name: 'Barbell Squat',        sets: 3, reps: 10, restSec: 120 },
          { name: 'Romanian Deadlift',    sets: 3, reps: 12, restSec: 90  },
          { name: 'Barbell Lunge',        sets: 3, reps: 10, restSec: 90  },
          { name: 'Barbell Hip Thrust',   sets: 3, reps: 15, restSec: 90  },
          { name: 'Seated Calf Raise',    sets: 3, reps: 15, restSec: 90  },
          { name: 'Cable Crunch',         sets: 3, reps: 15, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Upper B',
        dayOfWeek: 4,
        routineName: 'Upper B',
        exercises: [
          { name: 'Barbell Incline Bench Press', sets: 3, reps: 10, restSec: 120 },
          { name: 'Pullups',                     sets: 3, reps: 8,  restSec: 120 },
          { name: 'One-Arm Dumbbell Row',        sets: 3, reps: 10, restSec: 90  },
          { name: 'Seated Side Lateral Raise',   sets: 3, reps: 15, restSec: 90  },
          { name: 'Face Pull',                   sets: 3, reps: 15, restSec: 90  },
          { name: 'Hammer Curls',                sets: 3, reps: 12, restSec: 90  },
        ],
      },
      {
        dayLabel: 'Lower B',
        dayOfWeek: 5,
        routineName: 'Lower B',
        exercises: [
          { name: 'Barbell Deadlift',      sets: 3, reps: 8,  restSec: 180 },
          { name: 'Front Squat',           sets: 3, reps: 10, restSec: 120 },
          { name: 'Barbell Hip Thrust',    sets: 3, reps: 15, restSec: 90  },
          { name: 'Lying Leg Curls',       sets: 3, reps: 12, restSec: 90  },
          { name: 'Standing Calf Raises',  sets: 3, reps: 20, restSec: 90  },
          { name: 'Hanging Leg Raise',     sets: 3, reps: 15, restSec: 90  },
        ],
      },
    ],
  },

  {
    id: 'A1',
    name: 'TEMPLATE A — Full Body Restart',
    description: 'For Members Returning After a Long Break (4+ Weeks) - 3 Days/Week. Neuromuscular re-activation.',
    goal: 'general_fitness',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 3,
    splitType: 'Full Body',
    basedOn: 'Return-to-Gym',
    days: [
      {
        dayLabel: 'Full Body (Posterior Chain + Push)',
        dayOfWeek: 1,
        routineName: 'Day A1',
        exercises: [
          { name: 'Barbell Squat', sets: 2, reps: 10, restSec: 90 },
          { name: 'Barbell Bench Press', sets: 2, reps: 10, restSec: 90 },
          { name: 'Bent Over Barbell Row', sets: 2, reps: 10, restSec: 90 },
          { name: 'Romanian Deadlift', sets: 2, reps: 10, restSec: 90 },
          { name: 'Dumbbell Shoulder Press', sets: 2, reps: 10, restSec: 90 },
          { name: 'Plank', sets: 2, restSec: 45 }
        ]
      },
      {
        dayLabel: 'Full Body (Anterior Chain + Pull)',
        dayOfWeek: 3,
        routineName: 'Day A2',
        exercises: [
          { name: 'Dumbbell Lunges', sets: 2, reps: 10, restSec: 90 },
          { name: 'Chin-Up', sets: 2, reps: 8, restSec: 90 },
          { name: 'Dumbbell Bench Press', sets: 2, reps: 10, restSec: 90 },
          { name: 'Leg Extensions', sets: 2, reps: 12, restSec: 60 },
          { name: 'Cable Crunch', sets: 2, reps: 12, restSec: 60 },
          { name: 'Seated Calf Raise', sets: 2, reps: 15, restSec: 60 }
        ]
      },
      {
        dayLabel: 'Full Body (Full Compound + Core)',
        dayOfWeek: 5,
        routineName: 'Day A3',
        exercises: [
          { name: 'Barbell Deadlift', sets: 2, reps: 8, restSec: 90 },
          { name: 'Dumbbell Flyes', sets: 2, reps: 12, restSec: 60 },
          { name: 'Seated Cable Rows', sets: 2, reps: 10, restSec: 90 },
          { name: 'Goblet Squat', sets: 2, reps: 12, restSec: 60 },
          { name: 'Alternate Hammer Curl', sets: 2, reps: 10, restSec: 60 },
          { name: 'Triceps Pushdown', sets: 2, reps: 12, restSec: 60 },
          { name: 'Dead Bug', sets: 2, reps: 8, restSec: 45 }
        ]
      }
    ]
  },
  {
    id: 'B1',
    name: 'TEMPLATE B — Upper/Lower Split',
    description: 'Upper/Lower Split - 4 days/week. Balanced volume split for intermediate+ returnees.',
    goal: 'general_fitness',
    levels: ['intermediate'],
    daysPerWeek: 4,
    splitType: 'Upper/Lower',
    basedOn: 'Return-to-Gym',
    days: [
      {
        dayLabel: 'Upper Body (Push Focus)',
        dayOfWeek: 1,
        routineName: 'Day B1',
        exercises: [
          { name: 'Barbell Bench Press', sets: 3, reps: 8, restSec: 120 },
          { name: 'Barbell Shoulder Press', sets: 3, reps: 8, restSec: 120 },
          { name: 'Dumbbell Incline Press', sets: 2, reps: 10, restSec: 90 },
          { name: 'Cable Crossover', sets: 2, reps: 12, restSec: 90 },
          { name: 'Triceps Pushdown', sets: 3, reps: 12, restSec: 90 },
          { name: 'Dumbbell Lateral Raise', sets: 2, reps: 15, restSec: 90 }
        ]
      },
      {
        dayLabel: 'Lower Body (Quad + Glute Focus)',
        dayOfWeek: 2,
        routineName: 'Day B2',
        exercises: [
          { name: 'Barbell Squat', sets: 3, reps: 8, restSec: 120 },
          { name: 'Leg Press', sets: 3, reps: 10, restSec: 120 },
          { name: 'Dumbbell Lunges', sets: 2, reps: 10, restSec: 90 },
          { name: 'Leg Extensions', sets: 3, reps: 12, restSec: 90 },
          { name: 'Standing Calf Raises', sets: 3, reps: 15, restSec: 90 },
          { name: 'Plank', sets: 3, restSec: 90 }
        ]
      },
      {
        dayLabel: 'Upper Body (Pull Focus)',
        dayOfWeek: 4,
        routineName: 'Day B3',
        exercises: [
          { name: 'Wide-Grip Lat Pulldown', sets: 3, reps: 8, restSec: 120 },
          { name: 'Bent Over Barbell Row', sets: 3, reps: 8, restSec: 120 },
          { name: 'One-Arm Dumbbell Row', sets: 2, reps: 10, restSec: 90 },
          { name: 'Face Pull', sets: 3, reps: 15, restSec: 90 },
          { name: 'Barbell Curl', sets: 3, reps: 10, restSec: 90 },
          { name: 'Hammer Curls', sets: 2, reps: 12, restSec: 90 }
        ]
      },
      {
        dayLabel: 'Lower Body (Hamstring + Hip Focus)',
        dayOfWeek: 5,
        routineName: 'Day B4',
        exercises: [
          { name: 'Romanian Deadlift', sets: 3, reps: 8, restSec: 120 },
          { name: 'Lying Leg Curls', sets: 3, reps: 10, restSec: 90 },
          { name: 'Barbell Hip Thrust', sets: 3, reps: 10, restSec: 120 },
          { name: 'Bodyweight Walking Lunge', sets: 2, reps: 12, restSec: 90 },
          { name: 'Seated Calf Raise', sets: 3, reps: 15, restSec: 90 },
          { name: 'Russian Twist', sets: 2, reps: 15, restSec: 90 }
        ]
      }
    ]
  },
  {
    id: 'C1',
    name: 'TEMPLATE C — Push / Pull / Legs Lite',
    description: 'Advanced returnees. Push / Pull / Legs Lite (3–4 Days/Week). Muscle group specificity.',
    goal: 'general_fitness',
    levels: ['advanced'],
    daysPerWeek: 3,
    splitType: 'PPL',
    basedOn: 'Return-to-Gym',
    days: [
      {
        dayLabel: 'PUSH (Chest / Shoulders / Triceps)',
        dayOfWeek: 1,
        routineName: 'Day C1',
        exercises: [
          { name: 'Barbell Bench Press', sets: 3, reps: 8, restSec: 120 },
          { name: 'Dumbbell Shoulder Press', sets: 3, reps: 10, restSec: 120 },
          { name: 'Incline Dumbbell Press', sets: 2, reps: 12, restSec: 90 },
          { name: 'Cable Crossover', sets: 2, reps: 15, restSec: 90 },
          { name: 'Arnold Dumbbell Press', sets: 2, reps: 10, restSec: 90 },
          { name: 'Triceps Pushdown', sets: 3, reps: 15, restSec: 90 },
          { name: 'Dumbbell Lateral Raise', sets: 3, reps: 15, restSec: 90 }
        ]
      },
      {
        dayLabel: 'PULL (Back / Biceps / Rear Delts)',
        dayOfWeek: 3,
        routineName: 'Day C2',
        exercises: [
          { name: 'Barbell Deadlift', sets: 3, reps: 5, restSec: 180 },
          { name: 'Wide-Grip Pullups (or Pulldowns)', sets: 3, reps: 8, restSec: 120 },
          { name: 'Seated Cable Rows', sets: 3, reps: 12, restSec: 120 },
          { name: 'One-Arm Dumbbell Row', sets: 2, reps: 12, restSec: 90 },
          { name: 'Cable Rear Delt Fly', sets: 2, reps: 15, restSec: 90 },
          { name: 'Barbell Curl', sets: 3, reps: 10, restSec: 90 },
          { name: 'Hammer Curls', sets: 2, reps: 12, restSec: 90 }
        ]
      },
      {
        dayLabel: 'LEGS (Quads / Hamstrings / Glutes / Calves)',
        dayOfWeek: 5,
        routineName: 'Day C3',
        exercises: [
          { name: 'Barbell Squat', sets: 4, reps: 8, restSec: 180 },
          { name: 'Romanian Deadlift', sets: 3, reps: 10, restSec: 120 },
          { name: 'Hack Squat', sets: 3, reps: 12, restSec: 120 },
          { name: 'Lying Leg Curls', sets: 3, reps: 12, restSec: 90 },
          { name: 'Barbell Hip Thrust', sets: 3, reps: 10, restSec: 120 },
          { name: 'Standing Calf Raises', sets: 4, reps: 15, restSec: 90 },
          { name: 'Leg Press Calf Raise', sets: 2, reps: 20, restSec: 60 }
        ]
      },
      {
        dayLabel: 'ACCESSORY (Core & Stability)',
        dayOfWeek: 6,
        routineName: 'Day C4 (Option 1)',
        exercises: [
          { name: 'Plank', sets: 3, restSec: 45 },
          { name: 'Dead Bug', sets: 3, reps: 10, restSec: 45 },
          { name: 'Cable Crunch', sets: 3, reps: 15, restSec: 45 },
          { name: 'Russian Twist', sets: 3, reps: 15, restSec: 45 },
          { name: 'Side Bridge', sets: 3, restSec: 45 }
        ]
      },
      {
        dayLabel: 'ACCESSORY (Shoulder Health & Mobility)',
        dayOfWeek: 6,
        routineName: 'Day C4 (Option 2)',
        exercises: [
          { name: 'Face Pull', sets: 3, reps: 20, restSec: 45 },
          { name: 'External Rotation with Band', sets: 3, reps: 15, restSec: 45 },
          { name: 'Band Pull Apart', sets: 3, reps: 20, restSec: 45 },
          { name: 'Arm Circles', sets: 2, reps: 20, restSec: 45 },
          { name: 'Overhead Stretch', sets: 2, restSec: 45 }
        ]
      },
      {
        dayLabel: 'ACCESSORY (Lagging Arms)',
        dayOfWeek: 6,
        routineName: 'Day C4 (Option 3)',
        exercises: [
          { name: 'EZ-Bar Curl', sets: 3, reps: 10, restSec: 60 },
          { name: 'Concentration Curls', sets: 3, reps: 12, restSec: 60 },
          { name: 'Close-Grip Bench Press', sets: 3, reps: 10, restSec: 60 },
          { name: 'Lying Triceps Press', sets: 3, reps: 10, restSec: 60 },
          { name: 'Cable Hammer Curls', sets: 2, reps: 15, restSec: 60 }
        ]
      }
    ]
  },
  {
    id: 'D1',
    name: 'TEMPLATE D — Minimal Equipment',
    description: 'Home or travel access. Bodyweight + light loads. 2–3 days/week.',
    goal: 'general_fitness',
    levels: ['beginner', 'intermediate'],
    daysPerWeek: 3,
    splitType: 'Full Body Circuit',
    basedOn: 'Return-to-Gym',
    days: [
      {
        dayLabel: 'Upper Body',
        dayOfWeek: 1,
        routineName: 'Day D1',
        exercises: [
          { name: 'Pushups', sets: 3, reps: 15, restSec: 60 },
          { name: 'Band Assisted Pull-Up (or Inverted Row)', sets: 3, reps: 10, restSec: 60 },
          { name: 'Dumbbell Shoulder Press', sets: 2, reps: 12, restSec: 60 },
          { name: 'Bench Dips', sets: 2, reps: 12, restSec: 60 },
          { name: 'Dumbbell Bicep Curl', sets: 2, reps: 12, restSec: 60 },
          { name: 'Band Pull Apart', sets: 2, reps: 20, restSec: 60 }
        ]
      },
      {
        dayLabel: 'Lower Body + Core',
        dayOfWeek: 3,
        routineName: 'Day D2',
        exercises: [
          { name: 'Bodyweight Squat', sets: 3, reps: 15, restSec: 60 },
          { name: 'Bodyweight Walking Lunge', sets: 3, reps: 10, restSec: 60 },
          { name: 'Glute Kickback', sets: 3, reps: 15, restSec: 60 },
          { name: 'Butt Lift (Bridge)', sets: 3, reps: 15, restSec: 60 },
          { name: 'Crunches', sets: 3, reps: 20, restSec: 60 },
          { name: 'Plank', sets: 3, restSec: 60 },
          { name: 'Ankle Circles', sets: 1, reps: 10, restSec: 60 }
        ]
      },
      {
        dayLabel: 'Full Body Circuit',
        dayOfWeek: 5,
        routineName: 'Day D3',
        exercises: [
          { name: 'Pushups', sets: 3, reps: 10, restSec: 45 },
          { name: 'Bodyweight Squat', sets: 3, reps: 15, restSec: 45 },
          { name: 'Band Assisted Pull-Up (or Inverted Row)', sets: 3, reps: 10, restSec: 45 },
          { name: 'Reverse Crunch', sets: 3, reps: 12, restSec: 45 },
          { name: 'Dumbbell Lateral Raise', sets: 3, reps: 12, restSec: 45 },
          { name: 'Mountain Climbers', sets: 3, reps: 20, restSec: 45 },
          { name: 'Butt Lift (Bridge)', sets: 3, reps: 15, restSec: 45 }
        ]
      }
    ]
  }

];

// ── Seed Logic ───────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🏋️  Iron Log — Template Seeder\n');

  // Step 1: Resolve exercise IDs
  await resolveExerciseIds();

  // Step 2: Ensure system user exists
  const SYSTEM_EMAIL = 'system@ironlog.app';
  let systemUser = await db.user.findUnique({ where: { email: SYSTEM_EMAIL } });

  if (!systemUser) {
    console.log('⚙️  Creating system user...');
    const randomPw = randomBytes(32).toString('hex');
    const hashedPw = `sha256$${createHash('sha256').update(randomPw).digest('hex')}`;
    systemUser = await db.user.create({
      data: {
        email: SYSTEM_EMAIL,
        password: hashedPw,
        displayName: 'System',
        role: 'admin',
      },
    });
    console.log(`  ✅ System user created: ${systemUser.id}\n`);
  } else {
    console.log(`  ✅ System user found: ${systemUser.id}\n`);
  }

  const systemUserId = systemUser.id;

  // Step 3: For each program…
  let programsCreated = 0;
  let routinesCreated = 0;

  for (const tpl of PROGRAMS) {
    // Idempotency check
    const existing = await db.program.findFirst({
      where: { name: tpl.name, isSystem: true },
    });

    if (existing) {
      console.log(`⏭️  Skipping "${tpl.name}" (already seeded)`);
      continue;
    }

    console.log(`📦 Seeding "${tpl.name}"...`);

    // Create sequentially (no transaction — avoids Neon 5s tx timeout on high-latency connections)
    const program = await db.program.create({
      data: {
        name: tpl.name,
        description: tpl.description,
        author: 'Iron Log',
        suitableForGoals: [tpl.goal],
        suitableForLevels: tpl.levels,
        daysPerWeek: tpl.daysPerWeek,
        durationWeeks: 8,
        periodizationType: 'linear',
        deloadFrequencyWeeks: 4,
        isSystem: true,
      },
    });

    const week = await db.programWeek.create({
      data: {
        programId: program.id,
        weekNumber: 1,
        isDeload: false,
        label: 'Week 1 (Repeat Weekly)',
      },
    });

    for (const day of tpl.days) {
      const routine = await db.routine.create({
        data: {
          userId: systemUserId,
          name: day.routineName,
          description: `${tpl.splitType} — ${day.dayLabel}`,
          isTemplate: true,
          sourceProgramId: program.id,
          tags: [tpl.goal, tpl.splitType.toLowerCase().replace(/[^a-z0-9]/g, '_')],
          exercises: {
            create: day.exercises.map((e, i) => ({
              exerciseId: ex(e.name),
              position: i,
              targetSets: e.sets,
              targetReps: e.reps ?? null,
              restSec: e.restSec,
            })),
          },
        },
      });

      await db.programDay.create({
        data: {
          programWeekId: week.id,
          dayOfWeek: day.dayOfWeek,
          routineId: routine.id,
          label: day.dayLabel,
        },
      });

      routinesCreated++;
    }

    programsCreated++;
    console.log(`  ✅ "${tpl.name}" — ${tpl.days.length} routines seeded`);
  }

  console.log(`\n✅ Done! Programs: ${programsCreated}, Routines: ${routinesCreated}`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
    await exerciseDb.$disconnect();
  });
