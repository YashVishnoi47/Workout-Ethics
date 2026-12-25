// Exercise identity/linkage regression tests. Run with:
//   node --test utils/exerciseLibrary.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalExerciseKey, findCatalogExercise, searchExerciseCatalog } from "./exerciseLibrary.js";
import { buildExerciseHistoryIndex, describeExerciseHistory, historyForExercise } from "./exerciseHistory.js";
import { listExercises, personalRecords } from "./workoutAnalytics.js";
import { periodSeries, periodTotals } from "./analyticsPeriods.js";

test("PR uses the maximum completed weight and ignores rep count and estimates", () => {
  const logs = [
    { startedAt: "2026-12-01T10:00:00Z", exercises: [{ name: "Bench press", sets: [{ completed: true, weightKg: 80, reps: 1 }] }] },
    { startedAt: "2026-12-03T10:00:00Z", exercises: [{ name: "Barbell Bench Press", sets: [{ completed: true, weightKg: 60, reps: 20 }, { completed: false, weightKg: 100, reps: 1 }] }] },
  ];
  const record = personalRecords(logs).perExercise[0];
  assert.equal(record.weightPR, 80);
  assert.equal(record.weightPRReps, 1);
  assert.equal(record.weightPRDate, logs[0].startedAt);
  const totals = periodTotals(periodSeries(logs, "1W", "Bench press", new Date("2026-12-05T10:00:00Z").getTime()));
  assert.deepEqual(totals, { sessions: 2, sets: 2, reps: 21, tonnage: 1280, topWeight: 80 });
  assert.equal(periodTotals(periodSeries(logs, "1D", null, new Date("2026-12-05T10:00:00Z").getTime())).sessions, 0);
});

test("catalog aliases resolve to one canonical exercise identity", () => {
  const catalog = findCatalogExercise("Bench press");
  assert.equal(catalog.id, "barbell-bench-press");
  assert.equal(canonicalExerciseKey("Bench press"), "catalog:barbell-bench-press");
  assert.equal(canonicalExerciseKey("Flat Bench Press"), "catalog:barbell-bench-press");
  assert.equal(canonicalExerciseKey({ name: "Barbell Bench Press" }), "catalog:barbell-bench-press");
});

test("catalog search finds push/pull/leg staples and respects split filters", () => {
  assert.equal(searchExerciseCatalog("incline dumbbell")[0].id, "incline-dumbbell-press");
  assert.equal(searchExerciseCatalog("leg press")[0].id, "leg-press");
  assert.equal(searchExerciseCatalog("bench", { split: "Push" })[0].split, "Push");
  assert.equal(searchExerciseCatalog("bench", { split: "Legs" }).length, 0);
});

test("history groups old aliases and custom capitalization with catalog exercises", () => {
  const sessions = [
    {
      id: "older",
      name: "Push 1",
      status: "Completed",
      startedAt: "2026-12-01T10:00:00.000Z",
      exercises: [{ name: "Bench press", muscleGroup: "Chest", sets: [{ completed: true, weightKg: 60, reps: 8 }] }],
    },
    {
      id: "newer",
      name: "Push 1",
      status: "Completed",
      startedAt: "2026-12-08T10:00:00.000Z",
      exercises: [{ name: "Barbell Bench Press", muscleGroup: "Chest", sets: [{ completed: true, weightKg: 65, reps: 6 }] }],
    },
  ];
  const index = buildExerciseHistoryIndex(sessions);
  const summary = historyForExercise(index, { name: "Flat bench press" });
  assert.equal(summary.sessions, 2);
  assert.equal(summary.totalSets, 2);
  assert.equal(summary.lastWeight, 65);
  assert.equal(describeExerciseHistory(summary).isNew, false);
});

test("exercises with no completed sets are still new in history", () => {
  const index = buildExerciseHistoryIndex([{
    id: "s",
    status: "Completed",
    startedAt: "2026-12-08T10:00:00.000Z",
    exercises: [{ name: "Leg Press", muscleGroup: "Quads", sets: [{ completed: false, weightKg: 100, reps: 10 }] }],
  }]);
  const summary = historyForExercise(index, "Leg Press");
  assert.equal(summary?.sessions || 0, 0);
  assert.equal(describeExerciseHistory(summary).isNew, true);
});


test("analytics use the same canonical exercise identity as the library", () => {
  const logs = [
    {
      id: "one",
      status: "Completed",
      startedAt: "2026-12-01T10:00:00.000Z",
      exercises: [{ name: "Bench press", muscleGroup: "Chest", sets: [{ completed: true, setType: "Working", weightKg: 60, reps: 8 }] }],
    },
    {
      id: "two",
      status: "Completed",
      startedAt: "2026-12-08T10:00:00.000Z",
      exercises: [{ name: "Barbell Bench Press", muscleGroup: "Chest", sets: [{ completed: true, setType: "Working", weightKg: 65, reps: 6 }] }],
    },
  ];
  assert.equal(listExercises(logs).length, 1);
  assert.equal(listExercises(logs)[0].sessions, 2);
  const records = personalRecords(logs).perExercise;
  assert.equal(records.length, 1);
  assert.equal(records[0].name, "Barbell Bench Press");
  assert.equal(records[0].weightPR, 65);
  assert.equal(records[0].history.length, 2);
});
