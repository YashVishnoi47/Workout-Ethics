import { canonicalExerciseKey, canonicalExerciseName, canonicalMuscleGroup, findCatalogExercise } from "./exerciseLibrary.js";

const numeric = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const cleanNumber = (value) => {
  const number = numeric(value);
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
};

function makeEntry(exercise) {
  const catalog = findCatalogExercise(exercise);
  return {
    key: canonicalExerciseKey(exercise),
    catalogId: catalog?.id || null,
    name: canonicalExerciseName(exercise),
    muscleGroup: canonicalMuscleGroup(exercise),
    sessions: 0,
    totalSets: 0,
    totalReps: 0,
    tonnage: 0,
    lastDate: null,
    lastSessionName: "",
    lastWeight: 0,
    lastReps: 0,
    bestWeight: 0,
    bestWeightReps: 0,
  };
}

function betterTopSet(candidate, current) {
  if (!current) return true;
  if (candidate.weight !== current.weight) return candidate.weight > current.weight;
  return candidate.reps > current.reps;
}

// Builds one canonical history entry per exercise identity. Catalog aliases are
// resolved before grouping, so "Bench press", "Flat bench press", and the
// catalog's "Barbell Bench Press" all land in the same history.
export function buildExerciseHistoryIndex(sessions = []) {
  const index = new Map();
  const ordered = [...(sessions || [])]
    .filter((session) => session.status === "Completed")
    .sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));

  for (const session of ordered) {
    const keysInSession = new Set();
    const lastCandidates = new Map();

    for (const exercise of session.exercises || []) {
      const key = canonicalExerciseKey(exercise);
      if (!key || key === "custom:") continue;
      if (!index.has(key)) index.set(key, makeEntry(exercise));
      const entry = index.get(key);
      let hasCompletedSet = false;

      for (const set of exercise.sets || []) {
        if (!set.completed) continue;
        hasCompletedSet = true;
        const weight = numeric(set.weightKg);
        const reps = numeric(set.reps);
        entry.totalSets += 1;
        entry.totalReps += reps;
        entry.tonnage += weight * reps;
        if (weight > entry.bestWeight && reps > 0) {
          entry.bestWeight = weight;
          entry.bestWeightReps = reps;
        }
        const candidate = { weight, reps };
        const current = lastCandidates.get(key);
        if (betterTopSet(candidate, current)) lastCandidates.set(key, candidate);
      }
      if (hasCompletedSet) keysInSession.add(key);
    }

    for (const key of keysInSession) {
      const entry = index.get(key);
      entry.sessions += 1;
      entry.lastDate = session.startedAt;
      entry.lastSessionName = session.name || "Workout";
      const last = lastCandidates.get(key);
      if (last) {
        entry.lastWeight = last.weight;
        entry.lastReps = last.reps;
      }
    }
  }

  return index;
}

export function historyForExercise(index, exercise) {
  return index?.get(canonicalExerciseKey(exercise)) || null;
}

function shortDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const weightText = (weight, unit) => weight > 0 ? `${cleanNumber(weight)} ${unit}` : "BW";

export function describeExerciseHistory(summary, unit = "kg") {
  if (!summary || !summary.sessions) {
    return {
      isNew: true,
      status: "New",
      detail: "Not logged yet",
      meta: "No history",
    };
  }
  const last = summary.lastReps ? `${weightText(summary.lastWeight, unit)} × ${cleanNumber(summary.lastReps)}` : "logged";
  const best = summary.bestWeight > 0
    ? `Best ${weightText(summary.bestWeight, unit)} × ${cleanNumber(summary.bestWeightReps)}`
    : "";
  return {
    isNew: false,
    status: `${summary.sessions}× logged`,
    detail: `Last ${last}${summary.lastDate ? ` · ${shortDate(summary.lastDate)}` : ""}`,
    meta: best,
  };
}
