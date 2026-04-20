const fs = require('fs');
const exercises = JSON.parse(fs.readFileSync('exercises.json', 'utf8'));

const needed = [
  "Plank", "Dumbbell Lunges", "Chin-Up", "Dumbbell Bench Press", "Leg Extensions",
  "Cable Crunch", "Seated Calf Raise", "Barbell Deadlift", "Dumbbell Flyes",
  "Seated Cable Rows", "Goblet Squat", "Alternate Hammer Curl", "Triceps Pushdown",
  "Dead Bug", "Dumbbell Incline Press", "Leg Press", "Standing Calf Raises",
  "Wide-Grip Lat Pulldown", "Face Pull", "Russian Twist", "Incline Dumbbell Press",
  "Arnold Dumbbell Press", "Dumbbell Lateral Raise", "Wide-Grip Pullups (or Pulldowns)",
  "Cable Rear Delt Fly", "Hack Squat", "Leg Press Calf Raise", "Pushups",
  "Band Assisted Pull-Up (or Inverted Row)", "Bench Dips", "Dumbbell Bicep Curl",
  "Band Pull Apart", "Bodyweight Squat", "Bodyweight Walking Lunge", "Glute Kickback",
  "Butt Lift (Bridge)", "Crunches", "Ankle Circles", "Reverse Crunch", "Mountain Climbers",
  "Dumbbell Shoulder Press", "One-Arm Dumbbell Row", "Barbell Curl", "Hammer Curls",
  "Romanian Deadlift", "Lying Leg Curls", "Barbell Hip Thrust", "Barbell Bench Press", "Bent Over Barbell Row",
  "Barbell Squat", "Barbell Shoulder Press", "Cable Crossover"
];

const newMapping = {};

for (const name of needed) {
  // exact
  let match = exercises.find(e => e.name.toLowerCase() === name.toLowerCase());
  if (match) {
    newMapping[name] = match.id;
    continue;
  }
  // fallback mapping mapping
  if (name === "Dumbbell Bench Press") newMapping[name] = "Dumbbell_Bench_Press";
  else if (name === "Triceps Pushdown") newMapping[name] = "Triceps_Pushdown_-_Rope_Attachment";
  else if (name === "Dumbbell Incline Press") newMapping[name] = "Incline_Dumbbell_Press";
  else if (name === "Wide-Grip Lat Pulldown") newMapping[name] = "Wide-Grip_Lat_Pulldown";
  else if (name === "Dumbbell Lateral Raise") newMapping[name] = "Side_Lateral_Raise";
  else if (name === "Wide-Grip Pullups (or Pulldowns)") newMapping[name] = "Wide-Grip_Pull-Up";
  else if (name === "Hack Squat") newMapping[name] = "Hack_Squat";
  else if (name === "Crunches") newMapping[name] = "Crunches";
  else if (name === "Leg Press Calf Raise") newMapping[name] = "Calf_Press_On_The_Leg_Press_Machine";
  else if (name === "Band Assisted Pull-Up (or Inverted Row)") newMapping[name] = "Inverted_Row";
  else if (name === "Butt Lift (Bridge)") newMapping[name] = "Butt_Lift_Bridge";
  else {
    // Try contains
    match = exercises.find(e => e.name.toLowerCase().includes(name.toLowerCase()));
    if (match) newMapping[name] = match.id;
    else console.log("Missing:", name);
  }
}

let content = "const EXERCISE_SLUGS: Record<string, string> = {\n";
// Add old ones
content += `  'Barbell Squat':                             'Barbell_Squat',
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
  'Hammer Curls':                              'Hammer_Curls',\n`;

for(const [k, v] of Object.entries(newMapping)) {
   content += `  '${k}': '${v}',\n`;
}
content += "};\n";
fs.writeFileSync("output.txt", content);
