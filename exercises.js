// ============================================================
// EXERCISE LIBRARY: to add an exercise, copy one line and edit it.
// "id" must be unique. Sessions below refer to exercises by id.
// ============================================================
const EXERCISES = [
  // Upper body
  { id: "db-bench-press",    name: "Dumbbell Bench Press",  muscle: "Chest, triceps",         equipment: "dumbbell" },
  { id: "lat-pulldown",      name: "Lat Pulldown",          muscle: "Back, biceps",           equipment: "machine" },
  { id: "db-shoulder-press", name: "Dumbbell Shoulder Press", muscle: "Shoulders, triceps",   equipment: "dumbbell" },
  { id: "seated-cable-row",  name: "Seated Cable Row",      muscle: "Mid back, biceps",       equipment: "machine" },
  { id: "bicep-curl",        name: "Dumbbell Bicep Curl",   muscle: "Biceps",                 equipment: "dumbbell" },
  { id: "tricep-pushdown",   name: "Tricep Pushdown",       muscle: "Triceps",                equipment: "machine" },

  // Legs
  { id: "goblet-squat",      name: "Goblet Squat",          muscle: "Quads, glutes",          equipment: "dumbbell" },
  { id: "romanian-deadlift", name: "Romanian Deadlift",     muscle: "Hamstrings, glutes",     equipment: "dumbbell" },
  { id: "leg-press",         name: "Leg Press",             muscle: "Quads, glutes",          equipment: "machine" },
  { id: "leg-curl",          name: "Seated Leg Curl",       muscle: "Hamstrings",             equipment: "machine" },
  { id: "walking-lunge",     name: "Walking Lunge",         muscle: "Quads, glutes",          equipment: "dumbbell" },
  { id: "calf-raise",        name: "Standing Calf Raise",   muscle: "Calves",                 equipment: "machine" },

  // Core
  { id: "plank",             name: "Plank (30 sec)",        muscle: "Abs, whole core",        equipment: "bodyweight" },
  { id: "dead-bug",          name: "Dead Bug",              muscle: "Deep abs",               equipment: "bodyweight" },
  { id: "cable-crunch",      name: "Cable Crunch",          muscle: "Abs",                    equipment: "machine" },
  { id: "hanging-knee-raise",name: "Hanging Knee Raise",    muscle: "Lower abs, grip",        equipment: "bodyweight" },
  { id: "pallof-press",      name: "Pallof Press",          muscle: "Obliques, anti-rotation",equipment: "machine" },
  { id: "back-extension",    name: "Back Extension",        muscle: "Lower back, glutes",     equipment: "bodyweight" },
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
