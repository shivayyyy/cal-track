// ============================================================================
// 🏋️ Seed Data — Exercises, Programs, Achievements
// ============================================================================

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...\n');

  // ── Exercises ─────────────────────────────────────────────────────────────
  const exercises = [
    // Push Horizontal
    { name: 'Barbell Bench Press', musclesPrimary: ['chest'], musclesSecondary: ['triceps', 'front_delts'], movementPattern: 'push_horizontal', equipmentRequired: ['barbell', 'bench'], isCompound: true, isBilateral: true, difficulty: 2, skillRequirement: 3, fatigueCost: 4, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '3-12', typicalSetRange: '3-5', timePerSetSec: 60, instructions: ['Lie flat on bench', 'Grip bar slightly wider than shoulders', 'Lower to sternum', 'Press back up'], formCues: ['Arch upper back', 'Retract scapulae', 'Drive feet into floor'], commonMistakes: ['Flaring elbows too wide', 'Bouncing off chest'] },
    { name: 'Dumbbell Bench Press', musclesPrimary: ['chest'], musclesSecondary: ['triceps', 'front_delts'], movementPattern: 'push_horizontal', equipmentRequired: ['dumbbells', 'bench'], isCompound: true, isBilateral: false, difficulty: 2, skillRequirement: 2, fatigueCost: 3, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '6-12', typicalSetRange: '3-4', timePerSetSec: 50 },
    { name: 'Incline Barbell Press', musclesPrimary: ['chest'], musclesSecondary: ['front_delts', 'triceps'], movementPattern: 'push_horizontal', equipmentRequired: ['barbell', 'incline_bench'], isCompound: true, isBilateral: true, difficulty: 2, skillRequirement: 3, fatigueCost: 4, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '4-10', typicalSetRange: '3-5', timePerSetSec: 60 },
    { name: 'Dumbbell Fly', musclesPrimary: ['chest'], musclesSecondary: [], movementPattern: 'push_horizontal', equipmentRequired: ['dumbbells', 'bench'], isCompound: false, isBilateral: false, difficulty: 1, skillRequirement: 2, fatigueCost: 2, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '10-15', typicalSetRange: '3-4', timePerSetSec: 45 },
    { name: 'Push-Up', musclesPrimary: ['chest'], musclesSecondary: ['triceps', 'front_delts'], movementPattern: 'push_horizontal', equipmentRequired: ['bodyweight'], isCompound: true, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 2, suitableForGoals: ['general_fitness', 'hypertrophy'], suitableForLevels: ['beginner', 'intermediate'], typicalRepRange: '8-20', typicalSetRange: '3-4', timePerSetSec: 40 },

    // Push Vertical
    { name: 'Overhead Press', musclesPrimary: ['shoulders'], musclesSecondary: ['triceps', 'upper_chest'], movementPattern: 'push_vertical', equipmentRequired: ['barbell'], isCompound: true, isBilateral: true, difficulty: 3, skillRequirement: 4, fatigueCost: 4, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '3-8', typicalSetRange: '3-5', timePerSetSec: 55 },
    { name: 'Dumbbell Shoulder Press', musclesPrimary: ['shoulders'], musclesSecondary: ['triceps'], movementPattern: 'push_vertical', equipmentRequired: ['dumbbells'], isCompound: true, isBilateral: false, difficulty: 2, skillRequirement: 2, fatigueCost: 3, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '6-12', typicalSetRange: '3-4', timePerSetSec: 50 },
    { name: 'Lateral Raise', musclesPrimary: ['shoulders'], musclesSecondary: [], movementPattern: 'push_vertical', equipmentRequired: ['dumbbells'], isCompound: false, isBilateral: false, difficulty: 1, skillRequirement: 2, fatigueCost: 2, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '12-20', typicalSetRange: '3-4', timePerSetSec: 35 },

    // Pull Horizontal
    { name: 'Barbell Row', musclesPrimary: ['back'], musclesSecondary: ['biceps', 'rear_delts'], movementPattern: 'pull_horizontal', equipmentRequired: ['barbell'], isCompound: true, isBilateral: true, difficulty: 3, skillRequirement: 3, fatigueCost: 4, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '5-10', typicalSetRange: '3-5', timePerSetSec: 55 },
    { name: 'Dumbbell Row', musclesPrimary: ['back'], musclesSecondary: ['biceps', 'rear_delts'], movementPattern: 'pull_horizontal', equipmentRequired: ['dumbbells', 'bench'], isCompound: true, isBilateral: false, difficulty: 2, skillRequirement: 2, fatigueCost: 3, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '6-12', typicalSetRange: '3-4', timePerSetSec: 50 },
    { name: 'Cable Row', musclesPrimary: ['back'], musclesSecondary: ['biceps'], movementPattern: 'pull_horizontal', equipmentRequired: ['cable_machine'], isCompound: true, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 2, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '8-15', typicalSetRange: '3-4', timePerSetSec: 45 },
    { name: 'Face Pull', musclesPrimary: ['rear_delts'], musclesSecondary: ['upper_back', 'external_rotators'], movementPattern: 'pull_horizontal', equipmentRequired: ['cable_machine'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 2, fatigueCost: 1, suitableForGoals: ['hypertrophy', 'general_fitness'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '12-20', typicalSetRange: '3-4', timePerSetSec: 35 },

    // Pull Vertical
    { name: 'Pull-Up', musclesPrimary: ['back'], musclesSecondary: ['biceps', 'forearms'], movementPattern: 'pull_vertical', equipmentRequired: ['pull_up_bar'], isCompound: true, isBilateral: true, difficulty: 3, skillRequirement: 4, fatigueCost: 3, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '3-12', typicalSetRange: '3-5', timePerSetSec: 45 },
    { name: 'Lat Pulldown', musclesPrimary: ['back'], musclesSecondary: ['biceps'], movementPattern: 'pull_vertical', equipmentRequired: ['cable_machine'], isCompound: true, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 2, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '8-15', typicalSetRange: '3-4', timePerSetSec: 45 },
    { name: 'Chin-Up', musclesPrimary: ['back'], musclesSecondary: ['biceps'], movementPattern: 'pull_vertical', equipmentRequired: ['pull_up_bar'], isCompound: true, isBilateral: true, difficulty: 3, skillRequirement: 3, fatigueCost: 3, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '5-10', typicalSetRange: '3-4', timePerSetSec: 45 },

    // Squat
    { name: 'Barbell Squat', nameAliases: ['back squat'], musclesPrimary: ['quads'], musclesSecondary: ['glutes', 'hamstrings', 'core'], movementPattern: 'squat', equipmentRequired: ['barbell', 'squat_rack'], isCompound: true, isBilateral: true, difficulty: 3, skillRequirement: 4, fatigueCost: 5, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '3-10', typicalSetRange: '3-5', timePerSetSec: 70 },
    { name: 'Front Squat', musclesPrimary: ['quads'], musclesSecondary: ['core', 'upper_back'], movementPattern: 'squat', equipmentRequired: ['barbell', 'squat_rack'], isCompound: true, isBilateral: true, difficulty: 4, skillRequirement: 5, fatigueCost: 5, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '3-8', typicalSetRange: '3-5', timePerSetSec: 70 },
    { name: 'Goblet Squat', musclesPrimary: ['quads'], musclesSecondary: ['glutes', 'core'], movementPattern: 'squat', equipmentRequired: ['dumbbells'], isCompound: true, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 2, suitableForGoals: ['general_fitness', 'hypertrophy'], suitableForLevels: ['beginner'], typicalRepRange: '8-15', typicalSetRange: '3-4', timePerSetSec: 50 },
    { name: 'Leg Press', musclesPrimary: ['quads'], musclesSecondary: ['glutes'], movementPattern: 'squat', equipmentRequired: ['leg_press_machine'], isCompound: true, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 3, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '8-15', typicalSetRange: '3-4', timePerSetSec: 50 },

    // Hinge
    { name: 'Conventional Deadlift', nameAliases: ['deadlift'], musclesPrimary: ['hamstrings', 'glutes'], musclesSecondary: ['back', 'core', 'forearms'], movementPattern: 'hinge', equipmentRequired: ['barbell'], isCompound: true, isBilateral: true, difficulty: 4, skillRequirement: 4, fatigueCost: 5, suitableForGoals: ['strength'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '1-6', typicalSetRange: '3-5', timePerSetSec: 80 },
    { name: 'Romanian Deadlift', nameAliases: ['RDL'], musclesPrimary: ['hamstrings'], musclesSecondary: ['glutes', 'lower_back'], movementPattern: 'hinge', equipmentRequired: ['barbell'], isCompound: true, isBilateral: true, difficulty: 3, skillRequirement: 3, fatigueCost: 4, suitableForGoals: ['strength', 'hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '6-12', typicalSetRange: '3-4', timePerSetSec: 60 },
    { name: 'Hip Thrust', musclesPrimary: ['glutes'], musclesSecondary: ['hamstrings'], movementPattern: 'hinge', equipmentRequired: ['barbell', 'bench'], isCompound: true, isBilateral: true, difficulty: 2, skillRequirement: 2, fatigueCost: 3, suitableForGoals: ['hypertrophy', 'strength'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '6-15', typicalSetRange: '3-4', timePerSetSec: 50 },

    // Lunge
    { name: 'Walking Lunge', musclesPrimary: ['quads', 'glutes'], musclesSecondary: ['hamstrings', 'core'], movementPattern: 'lunge', equipmentRequired: ['dumbbells'], isCompound: true, isBilateral: false, difficulty: 2, skillRequirement: 2, fatigueCost: 3, suitableForGoals: ['hypertrophy', 'fat_loss'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '8-12', typicalSetRange: '3-4', timePerSetSec: 55 },
    { name: 'Bulgarian Split Squat', musclesPrimary: ['quads', 'glutes'], musclesSecondary: ['hamstrings'], movementPattern: 'lunge', equipmentRequired: ['dumbbells', 'bench'], isCompound: true, isBilateral: false, difficulty: 3, skillRequirement: 3, fatigueCost: 4, suitableForGoals: ['hypertrophy', 'strength'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '6-12', typicalSetRange: '3-4', timePerSetSec: 55 },

    // Isolation
    { name: 'Bicep Curl', nameAliases: ['dumbbell curl'], musclesPrimary: ['biceps'], musclesSecondary: [], movementPattern: 'isolation', equipmentRequired: ['dumbbells'], isCompound: false, isBilateral: false, difficulty: 1, skillRequirement: 1, fatigueCost: 1, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '8-15', typicalSetRange: '3-4', timePerSetSec: 35 },
    { name: 'Barbell Curl', musclesPrimary: ['biceps'], musclesSecondary: ['forearms'], movementPattern: 'isolation', equipmentRequired: ['barbell'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 1, suitableForGoals: ['hypertrophy', 'strength'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '6-12', typicalSetRange: '3-4', timePerSetSec: 35 },
    { name: 'Tricep Pushdown', musclesPrimary: ['triceps'], musclesSecondary: [], movementPattern: 'isolation', equipmentRequired: ['cable_machine'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 1, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '10-15', typicalSetRange: '3-4', timePerSetSec: 30 },
    { name: 'Skull Crusher', nameAliases: ['lying tricep extension'], musclesPrimary: ['triceps'], musclesSecondary: [], movementPattern: 'isolation', equipmentRequired: ['barbell', 'bench'], isCompound: false, isBilateral: true, difficulty: 2, skillRequirement: 2, fatigueCost: 2, suitableForGoals: ['hypertrophy'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '8-12', typicalSetRange: '3-4', timePerSetSec: 40 },
    { name: 'Leg Curl', musclesPrimary: ['hamstrings'], musclesSecondary: [], movementPattern: 'isolation', equipmentRequired: ['leg_curl_machine'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 2, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '10-15', typicalSetRange: '3-4', timePerSetSec: 35 },
    { name: 'Leg Extension', musclesPrimary: ['quads'], musclesSecondary: [], movementPattern: 'isolation', equipmentRequired: ['leg_extension_machine'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 2, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '10-15', typicalSetRange: '3-4', timePerSetSec: 35 },
    { name: 'Calf Raise', musclesPrimary: ['calves'], musclesSecondary: [], movementPattern: 'isolation', equipmentRequired: ['bodyweight'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 1, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '12-20', typicalSetRange: '3-5', timePerSetSec: 30 },

    // Core
    { name: 'Plank', musclesPrimary: ['core'], musclesSecondary: ['shoulders'], movementPattern: 'core', equipmentRequired: ['bodyweight'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 1, fatigueCost: 1, suitableForGoals: ['general_fitness'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '30-60', typicalSetRange: '3-4', timePerSetSec: 45 },
    { name: 'Cable Crunch', musclesPrimary: ['core'], musclesSecondary: [], movementPattern: 'core', equipmentRequired: ['cable_machine'], isCompound: false, isBilateral: true, difficulty: 1, skillRequirement: 2, fatigueCost: 1, suitableForGoals: ['hypertrophy'], suitableForLevels: ['beginner', 'intermediate', 'advanced'], typicalRepRange: '12-20', typicalSetRange: '3-4', timePerSetSec: 30 },
    { name: 'Hanging Leg Raise', musclesPrimary: ['core'], musclesSecondary: ['hip_flexors'], movementPattern: 'core', equipmentRequired: ['pull_up_bar'], isCompound: false, isBilateral: true, difficulty: 3, skillRequirement: 3, fatigueCost: 2, suitableForGoals: ['hypertrophy', 'strength'], suitableForLevels: ['intermediate', 'advanced'], typicalRepRange: '8-15', typicalSetRange: '3-4', timePerSetSec: 40 },
  ];

  console.log(`📋 Seeding ${exercises.length} exercises...`);
  for (const ex of exercises) {
    await prisma.exercise.upsert({
      where: { id: undefined as any }, // Force create
      update: {},
      create: { ...ex, isCustom: false } as any,
    }).catch(async () => {
      // Fallback: create if upsert fails
      await prisma.exercise.create({ data: { ...ex, isCustom: false } as any });
    });
  }
  console.log('✅ Exercises seeded\n');

  // ── Achievement Definitions ───────────────────────────────────────────────
  const achievements = [
    { slug: 'first-workout', name: 'First Steps', description: 'Complete your first workout session.', icon: '🎯', condition: { type: 'session_count', threshold: 1 } },
    { slug: '10-workouts', name: 'Getting Serious', description: 'Complete 10 workout sessions.', icon: '💪', condition: { type: 'session_count', threshold: 10 } },
    { slug: '50-workouts', name: 'Iron Regular', description: 'Complete 50 workout sessions.', icon: '🏋️', condition: { type: 'session_count', threshold: 50 } },
    { slug: '100-workouts', name: 'Century Club', description: 'Complete 100 workout sessions.', icon: '💯', condition: { type: 'session_count', threshold: 100 } },
    { slug: '7-day-streak', name: 'Week Warrior', description: 'Train 7 days in a row.', icon: '🔥', condition: { type: 'streak_days', threshold: 7 } },
    { slug: '30-day-streak', name: 'Consistency King', description: 'Train 30 days in a row.', icon: '👑', condition: { type: 'streak_days', threshold: 30 } },
    { slug: 'first-pr', name: 'Personal Best', description: 'Set your first personal record.', icon: '🏆', condition: { type: 'pr_count', threshold: 1 } },
    { slug: '10-prs', name: 'Record Breaker', description: 'Set 10 personal records.', icon: '📈', condition: { type: 'pr_count', threshold: 10 } },
    { slug: '100k-volume', name: 'Volume Monster', description: 'Move a total of 100,000 kg.', icon: '🦍', condition: { type: 'total_volume', threshold: 100000 } },
    { slug: '500k-volume', name: 'Tonnage Titan', description: 'Move a total of 500,000 kg.', icon: '⚡', condition: { type: 'total_volume', threshold: 500000 } },
  ];

  console.log(`🏆 Seeding ${achievements.length} achievements...`);
  for (const ach of achievements) {
    await prisma.achievementDefinition.upsert({
      where: { slug: ach.slug },
      update: ach,
      create: ach,
    });
  }
  console.log('✅ Achievements seeded\n');

  console.log('🎉 Database seeding complete!\n');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error('❌ Seed failed:', e);
    await prisma.$disconnect();
    process.exit(1);
  });
