import { db } from './src/config/database';

async function main() {
  const cnt = await db.scheduledWorkout.count();
  console.log("Total scheduled workouts:", cnt);
  const user = await db.user.findFirst();
  console.log("User email:", user?.email);
  const enrollments = await db.userProgramEnrollment.findMany();
  console.log("Enrollments:", enrollments.length);
}
main().catch(console.error).finally(() => process.exit(0));
