import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWorkoutExport, selectExportSessions } from "./workoutExport.js";

const state = {
  routines: [{ id: "routine", exercises: [{ name: "Press", repsMin: 6 }] }],
  schedule: [null, "routine"], settings: { weightUnit: "kg", theme: "dark" },
  lastFullSyncAt: null, notionDeleteQueue: ["deleted-page"], futureField: { keep: true },
  sessions: [
    { id: "a", date: "2026-12-01", status: "Completed", notes: "日本語\n\"exact\"", exercises: [{ id: "exercise", sets: [{ weightKg: 82.125, reps: "0", completed: false, rpe: null, notes: "", future: [0, false, null] }] }] },
    { id: "b", date: "2026-12-20", startedAt: "2026-12-19T23:30:00Z", status: "In Progress", exercises: [] },
    { id: "c", date: "2026-12-21", exercises: [] },
    { id: "undated", exercises: [] },
  ],
};

test("all-data export round trips every state field without mutation or shared references", () => {
  const before = structuredClone(state);
  const result = buildWorkoutExport(state, { exportedAt: "2026-12-20T10:00:00.000Z" });
  assert.deepEqual(JSON.parse(JSON.stringify(result)).data, before);
  assert.deepEqual(state, before);
  result.data.sessions[0].notes = "changed";
  assert.deepEqual(state, before);
  assert.equal(result.metadata.sessionCount, 4);
  assert.equal(result.metadata.setCount, 1);
});

test("range is inclusive, uses recorded dates, and retains entire matching workouts and plan", () => {
  const result = buildWorkoutExport(state, { scope: "range", startDate: "2026-12-01", endDate: "2026-12-20" });
  assert.deepEqual(result.data.sessions, state.sessions.slice(0, 2));
  assert.deepEqual(result.data.routines, state.routines);
  assert.deepEqual(result.metadata.dateRange, { startDate: "2026-12-01", endDate: "2026-12-20", inclusive: true, field: "session.date" });
  assert.equal(result.metadata.undatedSessionCount, 1);
});

test("same-day and empty ranges work without excluding in-progress sessions", () => {
  assert.deepEqual(selectExportSessions(state.sessions, { scope: "range", startDate: "2026-12-20", endDate: "2026-12-20" }).map((s) => s.id), ["b"]);
  assert.deepEqual(selectExportSessions(state.sessions, { scope: "range", startDate: "2025-01-01", endDate: "2025-01-02" }), []);
});

test("rejects incomplete, impossible, reversed dates and unknown scopes", () => {
  for (const [startDate, endDate] of [["", "2026-01-01"], ["2026-02-29", "2026-03-01"], ["2026-13-01", "2026-12-20"], ["2026-12-21", "2026-12-20"], ["2026-1-01", "2026-12-20"]]) {
    assert.throws(() => buildWorkoutExport(state, { scope: "range", startDate, endDate }));
  }
  assert.throws(() => buildWorkoutExport(state, { scope: "invalid" }));
  assert.doesNotThrow(() => buildWorkoutExport(state, { scope: "range", startDate: "2024-02-29", endDate: "2024-02-29" }));
});
