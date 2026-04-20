const fs = require('fs');
const exercises = JSON.parse(fs.readFileSync('/home/shivam-mishra/webdev-learning/cal-track/exercises.json', 'utf8'));

const targets = [
  "Dumbbell Lunge", "Dumbbell Lunges",
  "Chin-Up", "Chin-up",
  "Dumbbell Bench Press",
  "Leg Extension", "Leg Extensions",
  "Cable Crunch",
  "Dumbbell Flyes", "Dumbbell Flye", "Dumbbell Fly",
  "Seated Cable Row",
  "Goblet Squat",
  "Alternate Hammer Curl",
  "Triceps Pushdown",
  "Dead Bug",
  "Leg Press",
  "Russian Twist",
  "Incline Dumbbell Press",
  "Cable Rear Delt Fly",
  "Hack Squat",
  "Leg Press Calf Raise",
  "Pushup", "Pushups",
  "Bench Dip", "Bench Dips",
  "Dumbbell Bicep Curl", "Dumbbell Biceps Curl",
  "Band Pull Apart",
  "Bodyweight Squat",
  "Bodyweight Walking Lunge",
  "Glute Kickback",
  "Butt Lift", "Glute Bridge",
  "Crunch", "Crunches",
  "Plank",
  "Ankle Circles",
  "Mountain Climbers", "Mountain Climber",
  "Reverse Crunch",
  "Inverted Row"
];

const found = {};
exercises.forEach(e => {
  const name = e.name.toLowerCase();
  for (const t of targets) {
    if (name === t.toLowerCase() || name.includes(t.toLowerCase())) {
      found[t] = e.id;
    }
  }
});

console.log(JSON.stringify(found, null, 2));
