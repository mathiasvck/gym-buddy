// ============================================================
// EXERCISE LIBRARY: to add an exercise, copy one line and edit it.
// "id" must be unique. Sessions below refer to exercises by id.
// "track" says what you log for it:
//   "weight" = weight in kg + reps, "reps" = reps only, "time" = seconds
// ============================================================
const EXERCISES = [
  // Upper body
  { id: "db-bench-press",    name: "Dumbbell Bench Press",  muscle: "Chest, triceps",         equipment: "dumbbell",   track: "weight" },
  { id: "lat-pulldown",      name: "Lat Pulldown",          muscle: "Back, biceps",           equipment: "machine",    track: "weight" },
  { id: "db-shoulder-press", name: "Dumbbell Shoulder Press", muscle: "Shoulders, triceps",   equipment: "dumbbell",   track: "weight" },
  { id: "seated-cable-row",  name: "Seated Cable Row",      muscle: "Mid back, biceps",       equipment: "machine",    track: "weight" },
  { id: "bicep-curl",        name: "Dumbbell Bicep Curl",   muscle: "Biceps",                 equipment: "dumbbell",   track: "weight" },
  { id: "tricep-pushdown",   name: "Tricep Pushdown",       muscle: "Triceps",                equipment: "machine",    track: "weight" },

  // Legs
  { id: "goblet-squat",      name: "Goblet Squat",          muscle: "Quads, glutes",          equipment: "dumbbell",   track: "weight" },
  { id: "romanian-deadlift", name: "Romanian Deadlift",     muscle: "Hamstrings, glutes",     equipment: "dumbbell",   track: "weight" },
  { id: "leg-press",         name: "Leg Press",             muscle: "Quads, glutes",          equipment: "machine",    track: "weight" },
  { id: "leg-curl",          name: "Seated Leg Curl",       muscle: "Hamstrings",             equipment: "machine",    track: "weight" },
  { id: "walking-lunge",     name: "Walking Lunge",         muscle: "Quads, glutes",          equipment: "dumbbell",   track: "weight" },
  { id: "calf-raise",        name: "Standing Calf Raise",   muscle: "Calves",                 equipment: "machine",    track: "weight" },

  // Core
  { id: "plank",             name: "Plank (30 sec)",        muscle: "Abs, whole core",        equipment: "bodyweight", track: "time" },
  { id: "dead-bug",          name: "Dead Bug",              muscle: "Deep abs",               equipment: "bodyweight", track: "reps" },
  { id: "cable-crunch",      name: "Cable Crunch",          muscle: "Abs",                    equipment: "machine",    track: "weight" },
  { id: "hanging-knee-raise",name: "Hanging Knee Raise",    muscle: "Lower abs, grip",        equipment: "bodyweight", track: "reps" },
  { id: "pallof-press",      name: "Pallof Press",          muscle: "Obliques, anti-rotation",equipment: "machine",    track: "weight" },
  { id: "back-extension",    name: "Back Extension",        muscle: "Lower back, glutes",     equipment: "bodyweight", track: "reps" },
];

// ============================================================
// SESSIONS: exercises listed in PRIORITY order.
// Mini session = first 3. Full session = all of them.
// ============================================================
const SESSIONS = [
  { id: "upper", name: "Upper body",
    exercises: ["db-bench-press", "lat-pulldown", "db-shoulder-press", "seated-cable-row", "bicep-curl", "tricep-pushdown"] },
  { id: "legs", name: "Legs",
    exercises: ["goblet-squat", "romanian-deadlift", "leg-press", "leg-curl", "walking-lunge", "calf-raise"] },
  { id: "core", name: "Core",
    exercises: ["plank", "dead-bug", "cable-crunch", "hanging-knee-raise", "pallof-press", "back-extension"] },
];

// ============================================================
// GOALS: how many sets/reps/rest for each goal.
// "sets" has one number for mini and one for full sessions.
// ============================================================
const GOALS = [
  { id: "fitness", name: "General fitness", reps: "10 to 12", sets: { mini: 2, full: 3 }, rest: "60 sec" },
  { id: "muscle",  name: "Build muscle",    reps: "8 to 12",  sets: { mini: 2, full: 4 }, rest: "90 sec" },
  { id: "fatloss", name: "Lose fat",        reps: "12 to 15", sets: { mini: 2, full: 3 }, rest: "45 sec" },
];
