import { canonicalExerciseKey, canonicalExerciseName, canonicalMuscleGroup } from "./exerciseLibrary.js";

/**
 * Pure, memoized workout analytics engine. Every function takes normalized
 * sessions (ascending by date) and returns plain data — no React, no storage.
 * `memo` caches the last call per function keyed by the identity of the session
 * objects inside the logs array. State updates are immutable, so an unchanged
 * session keeps its object identity even when the surrounding array is rebuilt;
 * unrelated edits therefore do not recompute every chart.
 */

export const TIMEFRAMES = ["1D", "1W", "1M", "3M", "6M", "1Y", "ALL"];
const DAY = 86400000;
const TIMEFRAME_DAYS = { "1D": 1, "1W": 7, "1M": 30, "3M": 90, "6M": 182, "1Y": 365, ALL: Infinity };

const objectIds = new WeakMap();
let nextObjectId = 1;

function objectId(value) {
  if (!value || (typeof value !== "object" && typeof value !== "function")) return `primitive:${String(value)}`;
  if (!objectIds.has(value)) objectIds.set(value, nextObjectId++);
  return objectIds.get(value);
}

function logsIdentity(logs) {
  return (logs || []).map((session) => objectId(session)).join("|");
}

function memoizeLast(fn) {
  let lastKey;
  let lastValue;
  return (logs, ...args) => {
    const key = `${logsIdentity(logs)}::${JSON.stringify(args)}`;
    if (key === lastKey) return lastValue;
    lastKey = key;
    lastValue = fn(logs, ...args);
    return lastValue;
  };
}

export const epley = (weight, reps) => (weight > 0 && reps > 0 ? weight * (1 + reps / 30) : 0);

const numeric = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const isWorkingSet = (set) => set.completed && (set.setType || "Working") === "Working";

export function sessionMetrics(session) {
  let tonnage = 0;
  let totalSets = 0;
  let workingSets = 0;
  for (const exercise of session.exercises || []) {
    for (const set of exercise.sets || []) {
      if (!set.completed) continue;
      totalSets += 1;
      if (isWorkingSet(set)) workingSets += 1;
      tonnage += numeric(set.weightKg) * numeric(set.reps);
    }
  }
  return { tonnage, totalSets, workingSets };
}

function byDateDesc(logs) {
  return [...logs].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
}

export function filterByTimeframe(logs, timeframe, now = Date.now()) {
  const days = TIMEFRAME_DAYS[timeframe] ?? Infinity;
  if (!Number.isFinite(days)) return logs;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  return logs.filter(session => {
    const date = new Date(session.startedAt).getTime();
    return date >= start.getTime() && date <= now;
  });
}

/* ---- 1. Session-over-session comparison -------------------------------- */

function exerciseStats(session) {
  const stats = new Map();
  for (const exercise of session.exercises || []) {
    const key = canonicalExerciseKey(exercise);
    const entry = stats.get(key) || {
      name: canonicalExerciseName(exercise),
      muscleGroup: canonicalMuscleGroup(exercise),
      topWeight: 0,
      topReps: 0,
      topE1rm: 0,
      volume: 0,
      sets: 0,
    };
    for (const set of exercise.sets || []) {
      if (!set.completed) continue;
      const weight = numeric(set.weightKg);
      const reps = numeric(set.reps);
      entry.sets += 1;
      entry.volume += weight * reps;
      if (isWorkingSet(set)) {
        entry.topWeight = Math.max(entry.topWeight, weight);
        if (weight === entry.topWeight) entry.topReps = Math.max(entry.topReps, reps);
        entry.topE1rm = Math.max(entry.topE1rm, epley(weight, reps));
      }
    }
    stats.set(key, entry);
  }
  return stats;
}

function comparisonStatus(deltas) {
  if (deltas.tonnage > 0 || deltas.topE1rm > 0.5) return "Improved";
  if (deltas.tonnage < 0 || deltas.topE1rm < -0.5) return "Regressed";
  return "Matched";
}

export function compareSessions(current, previous) {
  if (!current) return null;
  const now = sessionMetrics(current);
  const before = previous ? sessionMetrics(previous) : { tonnage: 0, totalSets: 0, workingSets: 0 };
  const nowExercises = exerciseStats(current);
  const beforeExercises = previous ? exerciseStats(previous) : new Map();
  let sharedWeight = null;
  let sharedReps = null;
  let topE1rmNow = 0;
  let topE1rmBefore = 0;
  const rows = [];
  for (const [key, currentStats] of nowExercises) {
    const previousStats = beforeExercises.get(key);
    rows.push({
      name: currentStats.name,
      topWeight: currentStats.topWeight,
      weightDelta: previousStats ? currentStats.topWeight - previousStats.topWeight : null,
      repsDelta: previousStats ? currentStats.topReps - previousStats.topReps : null,
      e1rmDelta: previousStats ? currentStats.topE1rm - previousStats.topE1rm : null,
      isNew: !previousStats,
    });
    if (previousStats) {
      const weightDelta = currentStats.topWeight - previousStats.topWeight;
      const repsDelta = currentStats.topReps - previousStats.topReps;
      // Largest absolute movement across shared exercises — the headline of the session.
      if (sharedWeight === null || Math.abs(weightDelta) > Math.abs(sharedWeight)) sharedWeight = weightDelta;
      if (sharedReps === null || Math.abs(repsDelta) > Math.abs(sharedReps)) sharedReps = repsDelta;
      topE1rmBefore = Math.max(topE1rmBefore, previousStats.topE1rm);
    }
    topE1rmNow = Math.max(topE1rmNow, currentStats.topE1rm);
  }
  const deltas = {
    tonnage: now.tonnage - before.tonnage,
    tonnagePct: before.tonnage ? ((now.tonnage - before.tonnage) / before.tonnage) * 100 : null,
    sets: now.totalSets - before.totalSets,
    topE1rm: topE1rmNow - topE1rmBefore,
    isPR: false,
  };
  return {
    current,
    previous: previous || null,
    deltas,
    rows,
    status: previous ? comparisonStatus(deltas) : "First session",
    sharedWeightDelta: previous ? sharedWeight : null,
    sharedRepsDelta: previous ? sharedReps : null,
  };
}

export const splitComparison = memoizeLast((logs, split) => {
  const matching = byDateDesc(logs.filter((session) => (session.split || "").toLowerCase() === split.toLowerCase()));
  return compareSessions(matching[0], matching[1]);
});

export const exerciseComparison = memoizeLast((logs, exerciseName) => {
  const key = canonicalExerciseKey(exerciseName);
  const matching = byDateDesc(logs.filter((session) =>
    session.exercises?.some((exercise) => canonicalExerciseKey(exercise) === key)
  ));
  return compareSessions(matching[0], matching[1]);
});

/* ---- 2. e1RM & strength progression ------------------------------------ */

export const exerciseSeries = memoizeLast((logs, exerciseName) => {
  const key = canonicalExerciseKey(exerciseName);
  return logs
    .map((session) => {
      const exercises = (session.exercises || []).filter((entry) => canonicalExerciseKey(entry) === key);
      if (!exercises.some(exercise => exercise.sets?.some(set => set.completed))) return null;
      let topWeight = 0;
      let topRepsAtTop = 0;
      let bestE1rm = 0;
      let tonnage = 0;
      for (const exercise of exercises) {
        for (const set of exercise.sets || []) {
          if (!set.completed) continue;
          const weight = numeric(set.weightKg);
          const reps = numeric(set.reps);
          tonnage += weight * reps;
          if (reps <= 0) continue;
          if (weight > topWeight || (weight === topWeight && reps > topRepsAtTop)) {
            topWeight = weight;
            topRepsAtTop = reps;
          }
          bestE1rm = Math.max(bestE1rm, epley(weight, reps));
        }
      }
      return { date: session.startedAt, topWeight, topReps: topRepsAtTop, e1rm: bestE1rm, tonnage, split: session.split };
    })
    .filter(Boolean);
});

export const listExercises = memoizeLast((logs) => {
  const counts = new Map();
  for (const session of logs) {
    const seenInSession = new Set();
    for (const exercise of session.exercises || []) {
      if (!exercise.sets?.some(set => set.completed)) continue;
      const key = canonicalExerciseKey(exercise);
      if (seenInSession.has(key)) continue;
      seenInSession.add(key);
      const current = counts.get(key) || { name: canonicalExerciseName(exercise), muscleGroup: canonicalMuscleGroup(exercise), sessions: 0 };
      current.sessions += 1;
      counts.set(key, current);
    }
  }
  return [...counts.values()].sort((a, b) => b.sessions - a.sessions);
});

/* ---- 3. Volume & tonnage ----------------------------------------------- */

export function weekStartKey(date) {
  const day = new Date(date);
  const dow = (day.getDay() + 6) % 7; // Monday = 0
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - dow);
  return day.getTime();
}

export const volumeSeries = memoizeLast((logs, weekCount = 8) => {
  const weeks = new Map();
  for (const session of logs) {
    const key = weekStartKey(session.startedAt);
    const current = weeks.get(key) || { weekStart: key, tonnage: 0, sets: 0, sessions: 0 };
    const metrics = sessionMetrics(session);
    current.tonnage += metrics.tonnage;
    current.sets += metrics.totalSets;
    current.sessions += 1;
    weeks.set(key, current);
  }
  const result = [];
  const now = weekStartKey(Date.now());
  for (let index = weekCount - 1; index >= 0; index -= 1) {
    const key = now - index * 7 * DAY;
    result.push(weeks.get(key) || { weekStart: key, tonnage: 0, sets: 0, sessions: 0 });
  }
  return result;
});

export const volumeStats = memoizeLast((logs) => {
  const series = volumeSeries(logs, 8);
  const recent4 = series.slice(-4);
  const rolling4 = recent4.reduce((sum, week) => sum + week.tonnage, 0) / 4;
  const thisWeek = series[series.length - 1]?.tonnage || 0;
  const lastWeek = series[series.length - 2]?.tonnage || 0;
  const wowGrowth = lastWeek ? ((thisWeek - lastWeek) / lastWeek) * 100 : null;
  const monthly = filterByTimeframe(logs, "1M").reduce((sum, session) => sum + sessionMetrics(session).tonnage, 0);
  return { series, rolling4, thisWeek, lastWeek, wowGrowth, monthly };
});

/* ---- 4. Muscle group & split balance ------------------------------------ */

export const balance = memoizeLast((logs) => {
  const bySplit = new Map();
  const byMuscle = new Map();
  for (const session of logs) {
    const metrics = sessionMetrics(session);
    const split = session.split || "Other";
    const splitEntry = bySplit.get(split) || { name: split, tonnage: 0, sets: 0 };
    splitEntry.tonnage += metrics.tonnage;
    splitEntry.sets += metrics.totalSets;
    bySplit.set(split, splitEntry);
    for (const exercise of session.exercises || []) {
      for (const set of exercise.sets || []) {
        if (!set.completed) continue;
        const group = canonicalMuscleGroup(exercise);
        const entry = byMuscle.get(group) || { name: group, tonnage: 0, sets: 0 };
        entry.sets += 1;
        entry.tonnage += numeric(set.weightKg) * numeric(set.reps);
        byMuscle.set(group, entry);
      }
    }
  }
  const muscleList = [...byMuscle.values()].sort((a, b) => b.tonnage - a.tonnage);
  const totalMuscleSets = muscleList.reduce((sum, entry) => sum + entry.sets, 0) || 1;
  return {
    bySplit: [...bySplit.values()].sort((a, b) => b.tonnage - a.tonnage),
    byMuscle: muscleList.map((entry) => ({ ...entry, pct: (entry.sets / totalMuscleSets) * 100 })),
  };
});

/* ---- 5. Actual weight records ------------------------------------------ */

export const personalRecords = memoizeLast((logs) => {
  const exercises = new Map();
  for (const session of [...logs].sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt))) {
    const sessionBest = new Map();
    for (const exercise of session.exercises || []) {
      const key = canonicalExerciseKey(exercise);
      const entry = exercises.get(key) || {
        name: canonicalExerciseName(exercise), muscleGroup: canonicalMuscleGroup(exercise),
        weightPR: 0, weightPRReps: 0, weightPRDate: null, history: [],
      };
      exercises.set(key, entry);
      for (const set of exercise.sets || []) {
        const weight = numeric(set.weightKg);
        const reps = numeric(set.reps);
        if (!set.completed || weight <= 0 || reps <= 0) continue;
        if (weight > entry.weightPR) {
          entry.weightPR = weight;
          entry.weightPRReps = reps;
          entry.weightPRDate = session.startedAt;
        }
        sessionBest.set(key, Math.max(sessionBest.get(key) || 0, weight));
      }
    }
    for (const [key, weight] of sessionBest) {
      exercises.get(key).history.push({ date: session.startedAt, topWeight: weight });
    }
  }
  return { perExercise: [...exercises.values()].sort((a, b) => b.weightPR - a.weightPR || a.name.localeCompare(b.name)) };
});

/* ---- 6. Zones, intensity & fatigue -------------------------------------- */

export const zonesAndIntensity = memoizeLast((logs, timeframe = "3M") => {
  const scoped = filterByTimeframe(logs, timeframe);
  const zones = { Strength: 0, Hypertrophy: 0, Endurance: 0 };
  let rpeSum = 0;
  let rpeCount = 0;
  for (const session of scoped) {
    for (const exercise of session.exercises || []) {
      for (const set of exercise.sets || []) {
        if (!isWorkingSet(set)) continue;
        const reps = numeric(set.reps);
        if (reps <= 5) zones.Strength += 1;
        else if (reps <= 12) zones.Hypertrophy += 1;
        else zones.Endurance += 1;
        const rpe = numeric(set.rpe);
        if (rpe > 0) {
          rpeSum += rpe;
          rpeCount += 1;
        }
      }
    }
  }
  const total = zones.Strength + zones.Hypertrophy + zones.Endurance || 1;
  return {
    zones,
    zonePct: {
      Strength: (zones.Strength / total) * 100,
      Hypertrophy: (zones.Hypertrophy / total) * 100,
      Endurance: (zones.Endurance / total) * 100,
    },
    avgRpe: rpeCount ? rpeSum / rpeCount : null,
    rir: rpeCount ? 10 - rpeSum / rpeCount : null,
  };
});

export const fatigueLoad = memoizeLast((logs) => {
  const series = volumeSeries(logs, 5);
  const acute = series[series.length - 1]?.tonnage || 0;
  const chronicWeeks = series.slice(-5, -1);
  const chronicAvg = chronicWeeks.reduce((sum, week) => sum + week.tonnage, 0) / 4;
  const acwr = chronicAvg > 0 ? acute / chronicAvg : null;
  return {
    acute,
    chronicAvg,
    acwr,
    readiness: acwr == null ? "Not enough data" : acwr < 0.8 ? "Under-reaching" : acwr <= 1.3 ? "Optimal load" : acwr <= 1.5 ? "High — watch recovery" : "Deload recommended",
  };
});

/* ---- 7. Consistency & recovery cadence ---------------------------------- */

export const consistency = memoizeLast((logs) => {
  const desc = byDateDesc(logs);
  const series = volumeSeries(logs, 8);
  const activeWeeks = series.filter((week) => week.sessions > 0).length;
  let streak = 0;
  for (let index = series.length - 1; index >= 0; index -= 1) {
    const week = series[index];
    if (week.sessions > 0) streak += 1;
    else if (index === series.length - 1) continue; // current partial week doesn't break the streak
    else break;
  }
  const daysSince = {};
  for (const split of ["Push", "Pull", "Legs", "Upper", "Lower"]) {
    const last = desc.find((session) => (session.split || "").toLowerCase() === split.toLowerCase());
    if (last) daysSince[split] = Math.floor((Date.now() - new Date(last.startedAt).getTime()) / DAY);
  }
  const frequency = activeWeeks ? series.reduce((sum, week) => sum + week.sessions, 0) / activeWeeks : 0;
  const heatmap = series.map((week) => {
    const days = Array(7).fill(0);
    for (const session of logs) {
      if (weekStartKey(session.startedAt) !== week.weekStart) continue;
      const dow = (new Date(session.startedAt).getDay() + 6) % 7;
      days[dow] = Math.min(3, days[dow] + 1);
    }
    return { weekStart: week.weekStart, days };
  });
  return { frequency, streak, activeWeeks, daysSince, heatmap, totalSessions: logs.length };
});
