import { filterByTimeframe } from "./workoutAnalytics.js";
import { canonicalExerciseKey } from "./exerciseLibrary.js";

export const PERIODS = [
  { value: "1D", label: "Day" }, { value: "1W", label: "Week" },
  { value: "1M", label: "Month" }, { value: "3M", label: "3M" },
  { value: "6M", label: "6M" },
  { value: "1Y", label: "Year" }, { value: "ALL", label: "All" },
];

export function completedLogs(sessions) {
  return [...(sessions || [])].filter(session =>
    session.exercises?.some(exercise => exercise.sets?.some(set => set.completed))
  ).sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));
}

function bucketDate(value, range) {
  const date = new Date(value);
  if (range === "1D") date.setMinutes(0, 0, 0);
  else {
    date.setHours(0, 0, 0, 0);
    if (range === "1M" || range === "3M") date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    if (range === "6M" || range === "1Y" || range === "ALL") date.setDate(1);
  }
  return date;
}

export function periodSeries(logs, range, exercise, now = Date.now()) {
  const scoped = filterByTimeframe(logs, range, now);
  const key = exercise ? canonicalExerciseKey(exercise) : null;
  const start = range === "ALL" ? new Date(scoped[0]?.startedAt || now) : new Date(now);
  if (range !== "ALL") {
    start.setDate(start.getDate() - ({ "1D": 0, "1W": 6, "1M": 29, "3M": 89, "6M": 181, "1Y": 364 }[range] || 0));
  }
  if (range === "1D") start.setHours(0, 0, 0, 0);
  const buckets = new Map();
  const cursor = bucketDate(start, range);
  const end = bucketDate(now, range);
  while (cursor <= end) {
    buckets.set(cursor.getTime(), { date: cursor.toISOString(), tonnage: 0, sets: 0, reps: 0, sessions: 0, topWeight: 0, topReps: 0 });
    if (range === "1D") cursor.setHours(cursor.getHours() + 1);
    else if (range === "6M" || range === "1Y" || range === "ALL") cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + (range === "1M" || range === "3M" ? 7 : 1));
  }
  for (const session of scoped) {
    const exercises = session.exercises.filter(entry => !key || canonicalExerciseKey(entry) === key);
    const sets = exercises.flatMap(entry => entry.sets || []).filter(set => set.completed);
    if (!sets.length) continue;
    const bucket = buckets.get(bucketDate(session.startedAt, range).getTime());
    if (!bucket) continue;
    bucket.sessions += 1;
    for (const set of sets) {
      const weight = Number(set.weightKg) || 0;
      const reps = Number(set.reps) || 0;
      bucket.sets += 1;
      bucket.reps += reps;
      bucket.tonnage += weight * reps;
      if (reps > 0 && weight > bucket.topWeight) {
        bucket.topWeight = weight;
        bucket.topReps = reps;
      }
    }
  }
  return [...buckets.values()];
}

export function periodLabel(value, range) {
  const date = new Date(value);
  if (range === "1D") return date.toLocaleTimeString(undefined, { hour: "numeric" });
  if (range === "6M" || range === "1Y" || range === "ALL") return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function periodTotals(series) {
  return series.reduce((total, point) => ({
    sessions: total.sessions + point.sessions, sets: total.sets + point.sets,
    reps: total.reps + point.reps, tonnage: total.tonnage + point.tonnage,
    topWeight: Math.max(total.topWeight, point.topWeight),
  }), { sessions: 0, sets: 0, reps: 0, tonnage: 0, topWeight: 0 });
}

export function previousPeriodEnd(range, now = Date.now()) {
  const days = { "1D": 1, "1W": 7, "1M": 30, "3M": 90, "6M": 182, "1Y": 365 }[range];
  if (!days) return null;
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  date.setHours(23, 59, 59, 999);
  return date.getTime();
}
