import { db } from './src/config/database';
import { getWeekStart, addDays } from './src/utils/helpers';

async function run() {
  const enrollment = await db.userProgramEnrollment.findFirst({
    orderBy: { createdAt: 'desc' }
  });

  if (!enrollment) {
    console.log("No enrollment found");
    return;
  }

  console.log("LATEST ENROLLMENT:");
  console.log("Started At (DB):", enrollment.startedAt);
  
  const targetWeekStart = enrollment.currentWeek === 1 
    ? getWeekStart(enrollment.startedAt) 
    : addDays(getWeekStart(new Date()), 7);

  console.log("Target Week Start for generation:", targetWeekStart);
}

run().catch(console.error).finally(() => process.exit(0));
