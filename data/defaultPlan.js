const exercise = (name, muscleGroup, sets, repsMin = 8, repsMax = 12) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  muscleGroup,
  sets,
  repsMin,
  repsMax,
});

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const DEFAULT_ROUTINES = [
  {
    id: "push-1",
    name: "Push 1",
    dayIndex: 1,
    split: "Push",
    focus: "Chest focused",
    durationMinutes: 50,
    exercises: [
      exercise("Bench press", "Chest", 2),
      exercise("Incline dumbbell bench press", "Chest", 2),
      exercise("Chest dips", "Chest", 1),
      exercise("Rear delt fly", "Shoulders", 2),
      exercise("Cable pushdown", "Triceps", 1),
      exercise("Overhead tricep extension", "Triceps", 1),
    ],
  },
  {
    id: "pull-1",
    name: "Pull 1",
    dayIndex: 2,
    split: "Pull",
    focus: "Vertical pulling",
    durationMinutes: 50,
    exercises: [
      exercise("Pull-ups", "Back", 2),
      exercise("Straight-arm cable pulldown", "Back", 2),
      exercise("Incline dumbbell row", "Back", 3),
      exercise("Preacher curl", "Biceps", 2),
      exercise("Incline dumbbell curl", "Biceps", 2),
    ],
  },
  {
    id: "legs-1",
    name: "Legs 1",
    dayIndex: 3,
    split: "Legs",
    focus: "Quad focused",
    durationMinutes: 45,
    exercises: [
      exercise("Squat", "Quads", 2),
      exercise("Lunges", "Quads", 2),
      exercise("Leg extension", "Quads", 2, 12, 20),
      exercise("Calf raises", "Calves", 3),
    ],
  },
  {
    id: "push-2",
    name: "Push 2",
    dayIndex: 4,
    split: "Push",
    focus: "Shoulder focused",
    durationMinutes: 50,
    exercises: [
      exercise("Overhead press", "Shoulders", 2),
      exercise("Lateral raises", "Shoulders", 2),
      exercise("Chest dips", "Chest", 1),
      exercise("Low chest fly", "Chest", 2),
      exercise("Cable pushdown", "Triceps", 2),
      exercise("Overhead tricep extension", "Triceps", 2),
    ],
  },
  {
    id: "pull-2",
    name: "Pull 2",
    dayIndex: 5,
    split: "Pull",
    focus: "Horizontal pulling",
    durationMinutes: 50,
    exercises: [
      exercise("Incline dumbbell row", "Back", 2),
      exercise("Seated cable row", "Back", 2),
      exercise("Lat pulldown", "Back", 2),
      exercise("Strict curl", "Biceps", 3),
      exercise("Hammer curl", "Biceps", 2),
      exercise("Concentration curl", "Biceps", 1),
    ],
  },
  {
    id: "legs-2",
    name: "Legs 2",
    dayIndex: 6,
    split: "Legs",
    focus: "Glutes and hamstrings",
    durationMinutes: 45,
    exercises: [
      exercise("Back extension", "Hamstrings", 3),
      exercise("Seated hamstring curl", "Hamstrings", 2),
      exercise("Calf raises", "Calves", 3, 15, 20),
    ],
  },
];

export function makeDefaultState() {
  return {
    routines: DEFAULT_ROUTINES,
    schedule: Array.from({ length: 7 }, (_, dayIndex) => DEFAULT_ROUTINES.find((routine) => routine.dayIndex === dayIndex)?.id || null),
    scheduleVersion: 1,
    sessions: [],
    notionDeleteQueue: [],
    planNotionPageId: null,
    planNotionUrl: null,
    planSyncStatus: "pending",
    planSyncError: "",
    planUpdatedAt: new Date().toISOString(),
    planRevision: 0,
    settings: {
      theme: "light",
      weightUnit: "kg",
      restSeconds: 90,
      remindersEnabled: false,
      reminderHour: 8,
      reminderMinute: 0,
    },
  };
}
