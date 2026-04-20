import { db } from './src/config/database';

async function main() {
  const s = await db.scheduledWorkout.findMany({ select: { scheduledDate: true, routineId: true } });
  console.log("Total schedules:", s.length);
  if (s.length > 0) {
     console.log("Sample schedule:", s[0].scheduledDate);
  }
}
main().catch(console.error).finally(() => process.exit(0));
