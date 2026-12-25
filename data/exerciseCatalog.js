const exercise = (id, name, muscleGroup, split, equipment, defaultSets, repsMin, repsMax, aliases = [], type = "Compound") => ({
  id,
  name,
  muscleGroup,
  split,
  equipment,
  type,
  defaultSets,
  repsMin,
  repsMax,
  aliases,
});

// Built-in exercise database. Names are canonical for new routines; aliases are
// the linkage layer that keeps older/custom-logged workouts attached to the
// same exercise identity.
export const EXERCISE_CATALOG = [
  // Push · chest
  exercise("barbell-bench-press", "Barbell Bench Press", "Chest", "Push", "Barbell", 3, 5, 8, ["Bench Press", "Flat Bench Press"]),
  exercise("incline-barbell-bench-press", "Incline Barbell Bench Press", "Chest", "Push", "Barbell", 3, 6, 10, ["Incline Bench Press"]),
  exercise("dumbbell-bench-press", "Flat Dumbbell Press", "Chest", "Push", "Dumbbell", 3, 6, 10, ["Dumbbell Bench Press", "Flat Dumbbell Bench Press"]),
  exercise("incline-dumbbell-press", "Incline Dumbbell Press", "Chest", "Push", "Dumbbell", 3, 8, 12, ["Incline Dumbbell Bench Press"]),
  exercise("machine-chest-press", "Machine Chest Press", "Chest", "Push", "Machine", 3, 8, 12, ["Chest Press Machine"]),
  exercise("push-up", "Push-Up", "Chest", "Push", "Bodyweight", 3, 8, 20, ["Pushups", "Push Ups"], "Bodyweight"),
  exercise("chest-dip", "Chest Dip", "Chest", "Push", "Bodyweight", 3, 6, 12, ["Chest Dips", "Dips"], "Bodyweight"),
  exercise("cable-fly", "Cable Fly", "Chest", "Push", "Cable", 3, 10, 15, ["Cable Chest Fly"], "Isolation"),
  exercise("pec-deck", "Pec Deck", "Chest", "Push", "Machine", 3, 10, 15, ["Machine Fly", "Pec Deck Fly"], "Isolation"),
  exercise("low-cable-fly", "Low Cable Fly", "Chest", "Push", "Cable", 3, 10, 15, ["Low Chest Fly"], "Isolation"),

  // Push · shoulders
  exercise("overhead-press", "Overhead Press", "Shoulders", "Push", "Barbell", 3, 5, 8, ["Barbell Overhead Press", "Military Press", "OHP"]),
  exercise("seated-dumbbell-shoulder-press", "Seated Dumbbell Shoulder Press", "Shoulders", "Push", "Dumbbell", 3, 6, 10, ["Dumbbell Shoulder Press", "Seated Shoulder Press"]),
  exercise("arnold-press", "Arnold Press", "Shoulders", "Push", "Dumbbell", 3, 8, 12),
  exercise("machine-shoulder-press", "Machine Shoulder Press", "Shoulders", "Push", "Machine", 3, 8, 12),
  exercise("lateral-raise", "Lateral Raise", "Shoulders", "Push", "Dumbbell", 3, 10, 20, ["Dumbbell Lateral Raise", "Lateral Raises", "Side Raise"], "Isolation"),
  exercise("cable-lateral-raise", "Cable Lateral Raise", "Shoulders", "Push", "Cable", 3, 10, 15, ["Cable Side Raise"], "Isolation"),
  exercise("rear-delt-fly", "Rear Delt Fly", "Shoulders", "Pull", "Dumbbell", 3, 10, 15, ["Reverse Fly", "Rear Delt Raise"], "Isolation"),
  exercise("face-pull", "Face Pull", "Shoulders", "Pull", "Cable", 3, 12, 20, ["Cable Face Pull"], "Isolation"),
  exercise("upright-row", "Upright Row", "Shoulders", "Pull", "Barbell", 3, 8, 12),
  exercise("front-raise", "Front Raise", "Shoulders", "Push", "Dumbbell", 3, 10, 15, ["Dumbbell Front Raise"], "Isolation"),

  // Push · triceps
  exercise("cable-triceps-pushdown", "Cable Triceps Pushdown", "Triceps", "Push", "Cable", 3, 8, 12, ["Cable Pushdown", "Triceps Pushdown"], "Isolation"),
  exercise("rope-triceps-pushdown", "Rope Triceps Pushdown", "Triceps", "Push", "Cable", 3, 8, 12, ["Rope Pushdown"], "Isolation"),
  exercise("overhead-triceps-extension", "Overhead Triceps Extension", "Triceps", "Push", "Dumbbell", 3, 8, 12, ["Overhead Tricep Extension", "Dumbbell Overhead Triceps Extension"], "Isolation"),
  exercise("skull-crusher", "Skull Crusher", "Triceps", "Push", "Barbell", 3, 8, 12, ["Lying Triceps Extension"], "Isolation"),
  exercise("close-grip-bench-press", "Close-Grip Bench Press", "Triceps", "Push", "Barbell", 3, 6, 10),
  exercise("triceps-dip", "Triceps Dip", "Triceps", "Push", "Bodyweight", 3, 8, 15, ["Bench Dip", "Tricep Dip"], "Bodyweight"),
  exercise("dumbbell-kickback", "Dumbbell Kickback", "Triceps", "Push", "Dumbbell", 3, 10, 15, ["Triceps Kickback"], "Isolation"),

  // Pull · back
  exercise("pull-up", "Pull-Up", "Back", "Pull", "Bodyweight", 3, 5, 10, ["Pull-ups", "Pull Ups"], "Bodyweight"),
  exercise("chin-up", "Chin-Up", "Back", "Pull", "Bodyweight", 3, 5, 10, ["Chin-ups", "Chin Ups"], "Bodyweight"),
  exercise("lat-pulldown", "Lat Pulldown", "Back", "Pull", "Cable", 3, 8, 12, ["Cable Lat Pulldown"]),
  exercise("seated-cable-row", "Seated Cable Row", "Back", "Pull", "Cable", 3, 8, 12, ["Cable Row"]),
  exercise("bent-over-barbell-row", "Bent-Over Barbell Row", "Back", "Pull", "Barbell", 3, 6, 10, ["Bent Over Row", "Barbell Row"]),
  exercise("incline-dumbbell-row", "Incline Dumbbell Row", "Back", "Pull", "Dumbbell", 3, 8, 12, ["Chest Supported Dumbbell Row"]),
  exercise("one-arm-dumbbell-row", "One-Arm Dumbbell Row", "Back", "Pull", "Dumbbell", 3, 8, 12, ["Single Arm Dumbbell Row"]),
  exercise("t-bar-row", "T-Bar Row", "Back", "Pull", "Machine", 3, 6, 10),
  exercise("chest-supported-row", "Chest-Supported Row", "Back", "Pull", "Machine", 3, 8, 12, ["Machine Row"]),
  exercise("straight-arm-cable-pulldown", "Straight-Arm Cable Pulldown", "Back", "Pull", "Cable", 3, 10, 15, ["Straight Arm Pulldown"], "Isolation"),
  exercise("lat-prayer", "Lat Prayer", "Back", "Pull", "Cable", 3, 10, 15, ["Cable Lat Prayer"], "Isolation"),
  exercise("deadlift", "Deadlift", "Full Body", "Pull", "Barbell", 3, 3, 6, ["Conventional Deadlift"]),

  // Pull · biceps
  exercise("barbell-curl", "Barbell Curl", "Biceps", "Pull", "Barbell", 3, 6, 10, ["Bicep Curl", "Biceps Curl"], "Isolation"),
  exercise("strict-curl", "Strict Curl", "Biceps", "Pull", "Barbell", 3, 6, 10, ["Strict Barbell Curl"], "Isolation"),
  exercise("dumbbell-curl", "Dumbbell Curl", "Biceps", "Pull", "Dumbbell", 3, 8, 12, ["Alternating Dumbbell Curl"], "Isolation"),
  exercise("incline-dumbbell-curl", "Incline Dumbbell Curl", "Biceps", "Pull", "Dumbbell", 3, 8, 12, ["Incline Curl"], "Isolation"),
  exercise("hammer-curl", "Hammer Curl", "Biceps", "Pull", "Dumbbell", 3, 8, 12, ["Dumbbell Hammer Curl"], "Isolation"),
  exercise("preacher-curl", "Preacher Curl", "Biceps", "Pull", "Machine", 3, 8, 12, ["Machine Preacher Curl"], "Isolation"),
  exercise("concentration-curl", "Concentration Curl", "Biceps", "Pull", "Dumbbell", 2, 10, 15, ["Dumbbell Concentration Curl"], "Isolation"),
  exercise("cable-curl", "Cable Curl", "Biceps", "Pull", "Cable", 3, 8, 12, ["Cable Biceps Curl"], "Isolation"),

  // Legs · quads
  exercise("barbell-back-squat", "Barbell Back Squat", "Quads", "Legs", "Barbell", 3, 5, 8, ["Squat", "Back Squat"]),
  exercise("front-squat", "Front Squat", "Quads", "Legs", "Barbell", 3, 5, 8),
  exercise("leg-press", "Leg Press", "Quads", "Legs", "Machine", 3, 8, 12),
  exercise("hack-squat", "Hack Squat", "Quads", "Legs", "Machine", 3, 6, 10),
  exercise("bulgarian-split-squat", "Bulgarian Split Squat", "Quads", "Legs", "Dumbbell", 3, 8, 12, ["Rear Foot Elevated Split Squat"]),
  exercise("lunge", "Lunge", "Quads", "Legs", "Bodyweight", 3, 8, 12, ["Lunges", "Walking Lunge", "Forward Lunge"], "Bodyweight"),
  exercise("leg-extension", "Leg Extension", "Quads", "Legs", "Machine", 3, 12, 20, ["Machine Leg Extension"], "Isolation"),
  exercise("goblet-squat", "Goblet Squat", "Quads", "Legs", "Dumbbell", 3, 8, 12),
  exercise("step-up", "Step-Up", "Quads", "Legs", "Dumbbell", 3, 8, 12, ["Dumbbell Step Up", "Step Ups"]),

  // Legs · hamstrings
  exercise("romanian-deadlift", "Romanian Deadlift", "Hamstrings", "Legs", "Barbell", 3, 6, 10, ["RDL"]),
  exercise("lying-leg-curl", "Lying Leg Curl", "Hamstrings", "Legs", "Machine", 3, 8, 12, ["Lying Hamstring Curl"], "Isolation"),
  exercise("seated-hamstring-curl", "Seated Hamstring Curl", "Hamstrings", "Legs", "Machine", 3, 8, 12, ["Seated Leg Curl"], "Isolation"),
  exercise("nordic-curl", "Nordic Curl", "Hamstrings", "Legs", "Bodyweight", 3, 4, 8, ["Nordic Hamstring Curl"], "Bodyweight"),
  exercise("good-morning", "Good Morning", "Hamstrings", "Legs", "Barbell", 3, 8, 12),
  exercise("back-extension", "Back Extension", "Hamstrings", "Legs", "Bodyweight", 3, 10, 15, ["Hyperextension", "Back Extensions"], "Bodyweight"),
  exercise("single-leg-rdl", "Single-Leg Romanian Deadlift", "Hamstrings", "Legs", "Dumbbell", 3, 8, 12, ["Single Leg RDL"]),

  // Legs · glutes
  exercise("hip-thrust", "Hip Thrust", "Glutes", "Legs", "Barbell", 3, 6, 10, ["Barbell Hip Thrust"]),
  exercise("glute-bridge", "Glute Bridge", "Glutes", "Legs", "Bodyweight", 3, 10, 15, ["Bodyweight Glute Bridge"], "Bodyweight"),
  exercise("sumo-deadlift", "Sumo Deadlift", "Glutes", "Legs", "Barbell", 3, 3, 6),
  exercise("cable-glute-kickback", "Cable Glute Kickback", "Glutes", "Legs", "Cable", 3, 10, 15, ["Cable Kickback", "Glute Kickback"], "Isolation"),
  exercise("hip-abduction-machine", "Hip Abduction Machine", "Glutes", "Legs", "Machine", 3, 10, 15, ["Abductor Machine"], "Isolation"),
  exercise("single-leg-hip-thrust", "Single-Leg Hip Thrust", "Glutes", "Legs", "Bodyweight", 3, 8, 12, ["Single Leg Hip Thrust"], "Bodyweight"),

  // Legs · calves
  exercise("standing-calf-raise", "Standing Calf Raise", "Calves", "Legs", "Machine", 3, 10, 15, ["Calf Raises", "Calf Raise"], "Isolation"),
  exercise("seated-calf-raise", "Seated Calf Raise", "Calves", "Legs", "Machine", 3, 12, 20, ["Seated Calf Raises"], "Isolation"),
  exercise("leg-press-calf-raise", "Leg Press Calf Raise", "Calves", "Legs", "Machine", 3, 12, 20, ["Calf Press"], "Isolation"),
  exercise("single-leg-calf-raise", "Single-Leg Calf Raise", "Calves", "Legs", "Bodyweight", 3, 10, 15, ["Single Leg Calf Raise"], "Isolation"),

  // Core
  exercise("plank", "Plank", "Core", "Core", "Bodyweight", 3, 30, 60, ["Front Plank"], "Bodyweight"),
  exercise("hanging-leg-raise", "Hanging Leg Raise", "Core", "Core", "Bodyweight", 3, 8, 15, ["Hanging Knee Raise"], "Bodyweight"),
  exercise("cable-crunch", "Cable Crunch", "Core", "Core", "Cable", 3, 10, 15, ["Kneeling Cable Crunch"], "Isolation"),
  exercise("ab-wheel-rollout", "Ab Wheel Rollout", "Core", "Core", "Bodyweight", 3, 6, 12, ["Ab Rollout"], "Bodyweight"),
  exercise("russian-twist", "Russian Twist", "Core", "Core", "Bodyweight", 3, 12, 20, ["Weighted Russian Twist"], "Isolation"),
  exercise("dead-bug", "Dead Bug", "Core", "Core", "Bodyweight", 3, 8, 12, ["Deadbug"], "Bodyweight"),
  exercise("side-plank", "Side Plank", "Core", "Core", "Bodyweight", 3, 20, 45, ["Side Plank Hold"], "Bodyweight"),
  exercise("mountain-climbers", "Mountain Climbers", "Core", "Core", "Bodyweight", 3, 20, 40, ["Mountain Climber"], "Bodyweight"),

  // Full body and conditioning basics
  exercise("power-clean", "Power Clean", "Full Body", "Full Body", "Barbell", 3, 3, 5),
  exercise("kettlebell-swing", "Kettlebell Swing", "Full Body", "Full Body", "Kettlebell", 3, 10, 20, ["Kettlebell Swings"]),
  exercise("farmers-carry", "Farmer's Carry", "Full Body", "Full Body", "Dumbbell", 3, 20, 60, ["Farmers Walk", "Farmer Carry"]),
  exercise("turkish-get-up", "Turkish Get-Up", "Full Body", "Full Body", "Kettlebell", 2, 3, 6, ["TGU"]),
];

export default EXERCISE_CATALOG;
