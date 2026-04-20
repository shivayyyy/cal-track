const fs = require('fs');
let file = fs.readFileSync('packages/database/prisma/seed-templates.ts', 'utf8');

// Replace EXERCISE_SLUGS
const newSlugs = fs.readFileSync('output.txt', 'utf8');
// find const EXERCISE_SLUGS: Record<string, string> = { ... };
const slugsStart = file.indexOf('const EXERCISE_SLUGS: Record<string, string> = {');
const slugsEnd = file.indexOf('};', slugsStart) + 2;
file = file.substring(0, slugsStart) + newSlugs + file.substring(slugsEnd);

// New programs
const newPrograms = `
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
`;

const insertIndex = file.lastIndexOf('];');
if (insertIndex > -1) {
  file = file.substring(0, insertIndex) + newPrograms + '\n' + file.substring(insertIndex);
  fs.writeFileSync('packages/database/prisma/seed-templates.ts', file);
  console.log('Successfully added new templates.');
} else {
  console.log('Error finding end of PROGRAMS array.');
}
