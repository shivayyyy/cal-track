import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding achievements...\n');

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

  for (const ach of achievements) {
    await prisma.achievementDefinition.upsert({
      where: { slug: ach.slug },
      update: ach,
      create: ach,
    });
  }
  console.log('✅ Achievements seeded\n');
  console.log('🎉 Done!');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error('❌ Seed failed:', e);
    await prisma.$disconnect();
    process.exit(1);
  });
