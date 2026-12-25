const BY_NAME = [
  [/run|treadmill|jog|sprint/i, "🏃"],
  [/bike|cycle|cycling/i, "🚴"],
  [/swim/i, "🏊"],
  [/rope|skip/i, "🪢"],
  [/stretch|yoga|mobility/i, "🧘"],
  [/row/i, "🚣"],
  [/pull-?up|chin-?up|pulldown|lat /i, "🧗"],
  [/deadlift|rdl|good morning/i, "🏋️"],
  [/squat|lunge|leg press|split squat/i, "🦵"],
  [/curl/i, "💪"],
  [/dip|pushdown|extension|skull/i, "🦾"],
  [/plank|crunch|sit-?up|ab /i, "🧘"],
];

const BY_GROUP = {
  chest: "🏋️",
  back: "🧗",
  shoulders: "🙌",
  biceps: "💪",
  triceps: "🦾",
  arms: "💪",
  legs: "🦵",
  quads: "🦵",
  hamstrings: "🦵",
  glutes: "🍑",
  calves: "🦶",
  core: "🧘",
  abs: "🧘",
  cardio: "🏃",
  "full body": "🔥",
  other: "🏋️",
};

const BY_SPLIT = { push: "💥", pull: "🧲", legs: "🦵", rest: "🌙", upper: "💪", lower: "🦵", "full body": "🔥" };

export function exerciseEmoji(name = "", muscleGroup = "") {
  const byName = BY_NAME.find(([pattern]) => pattern.test(name));
  if (byName) return byName[1];
  return BY_GROUP[String(muscleGroup).trim().toLowerCase()] || "🏋️";
}

export function splitEmoji(split = "") {
  return BY_SPLIT[String(split).trim().toLowerCase()] || "🏋️";
}
