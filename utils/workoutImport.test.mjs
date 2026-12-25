import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWorkoutExport } from "./workoutExport.js";
import { applyWorkoutImport, parseWorkoutExport } from "./workoutImport.js";

const set = (id, extra = {}) => ({ id, clientId: `c-${id}`, setNumber: 1, weightKg: 82.125, reps: 8, completed: true, notes: "日本語 \"q\"\n", notionPageId: `page-${id}`, ...extra });
const session = (id, date, extra = {}) => ({ id, clientId: `c-${id}`, date, startedAt: `${date}T08:00:00.000Z`, status: "Completed", syncStatus: "synced", notionPageId: `page-${id}`, notionUrl: "https://n/x", exercises: [{ id: `e-${id}`, deletedNotionPageIds: ["gone"], sets: [set(`s-${id}`)] }], ...extra });
const base = () => ({
  routines: [{ id: "r1", name: "Push", exercises: [{ name: "Press" }] }], schedule: [null, "r1", null, null, null, null, null],
  settings: { theme: "dark", weightUnit: "kg", restSeconds: 120, remindersEnabled: true },
  sessions: [session("a", "2026-12-01"), session("b", "2026-12-02")], notionDeleteQueue: ["x"], planRevision: 3,
});
const exportText = (state, options) => JSON.stringify(buildWorkoutExport(state, options));
const parsed = (state = base(), options) => { const r = parseWorkoutExport(exportText(state, options)); assert.ok(r.ok, r.error); return r.exported; };
const all = { workouts: true, conflict: "keep-existing", plan: true, preferences: true };

test("export file parses and summarises", () => {
  const r = parseWorkoutExport(exportText(base()));
  assert.ok(r.ok);
  assert.equal(r.summary.sessionCount, 2);
  assert.equal(r.summary.setCount, 2);
  assert.equal(r.summary.firstDate, "2026-12-01");
  assert.ok(r.summary.hasPlan && r.summary.hasPreferences);
});

test("rejects anything that is not the exact export format", () => {
  const good = JSON.parse(exportText(base()));
  const bad = (mutate) => { const copy = structuredClone(good); mutate(copy); return parseWorkoutExport(JSON.stringify(copy)); };
  for (const r of [
    parseWorkoutExport(""), parseWorkoutExport("{nope"), parseWorkoutExport("[]"), parseWorkoutExport("{}"),
    bad((x) => { x.format = "other"; }), bad((x) => { x.schemaVersion = 2; }), bad((x) => { delete x.data; }), bad((x) => { delete x.metadata; }),
    bad((x) => { x.data.sessions = {}; }), bad((x) => { x.data.sessions[0].id = ""; }), bad((x) => { x.data.sessions[0].status = "Done"; }),
    bad((x) => { x.data.sessions[0].date = "2026-02-30"; }), bad((x) => { x.data.sessions[0].exercises = null; }),
    bad((x) => { x.data.sessions[0].exercises[0].sets[0] = 5; }), bad((x) => { x.data.sessions[1].id = "a"; }),
    bad((x) => { x.data.sessions[1].clientId = "c-a"; }), bad((x) => { x.metadata.sessionCount = 5; }),
    bad((x) => { x.metadata.setCount = 0; }), bad((x) => { x.data.schedule = [null]; }), bad((x) => { x.data.routines = [1]; }),
  ]) assert.equal(r.ok, false, r.error);
  assert.ok(parseWorkoutExport(`\ufeff${exportText(base())}`).ok);
});

test("a range export with zero workouts is valid and importable", () => {
  const r = parseWorkoutExport(exportText(base(), { scope: "range", startDate: "2000-01-01", endDate: "2000-01-02" }));
  assert.ok(r.ok);
  assert.equal(r.summary.sessionCount, 0);
});

test("fresh install import is lossless for workout content and is local-only without Notion ids", () => {
  const empty = { sessions: [], settings: {}, planRevision: 0 };
  const { state, result } = applyWorkoutImport(empty, parsed(), { ...all, plan: false, preferences: false });
  assert.equal(result.added, 2);
  const original = base().sessions;
  for (const s of state.sessions) {
    const o = original.find((x) => x.id === s.id);
    assert.equal(s.syncStatus, "local");
    assert.equal(s.localOnly, true);
    assert.equal(s.notionPageId, null);
    assert.equal(s.exercises[0].deletedNotionPageIds, undefined);
    assert.equal(s.exercises[0].sets[0].notionPageId, undefined);
    assert.deepEqual(s.exercises[0].sets[0].notes, o.exercises[0].sets[0].notes);
    assert.equal(s.exercises[0].sets[0].weightKg, 82.125);
    assert.equal(s.startedAt, o.startedAt);
  }
  assert.deepEqual(state.sessions.map((s) => s.id), ["b", "a"]);
});

test("keep-existing never touches matching workouts; overwrite replaces them but keeps local ids and Notion links", () => {
  const local = { sessions: [session("a", "2026-12-01", { name: "LOCAL" })], settings: {}, planRevision: 0 };
  const file = parsed();
  file.data.sessions[0].name = "FILE";
  file.data.sessions[0].id = "other-id";
  const keep = applyWorkoutImport(local, file, { workouts: true, conflict: "keep-existing" });
  assert.deepEqual([keep.result.added, keep.result.kept], [1, 1]);
  assert.equal(keep.state.sessions.find((s) => s.id === "a").name, "LOCAL");
  const over = applyWorkoutImport(local, file, { workouts: true, conflict: "overwrite" });
  const a = over.state.sessions.find((s) => s.id === "a");
  assert.equal(over.result.overwritten, 1);
  assert.equal(a.name, "FILE");
  assert.equal(a.notionPageId, "page-a");
  assert.equal(a.exercises[0].sets[0].notionPageId, "page-s-a");
  assert.equal(a.localOnly, true);
  assert.equal(over.state.sessions.filter((s) => s.clientId === "c-a").length, 1);
});

test("replace swaps all workouts but keeps a live workout, queues nothing for Notion deletion", () => {
  const live = session("live", "2026-12-05", { status: "In Progress", syncStatus: "local", notionPageId: null });
  const local = { sessions: [live, session("old", "2026-11-01")], notionDeleteQueue: [], settings: {}, planRevision: 0 };
  const file = parsed();
  file.data.sessions.push(session("fileLive", "2026-12-06", { status: "In Progress" }));
  file.metadata.sessionCount = 3; file.metadata.exerciseCount = 3; file.metadata.setCount = 3;
  const { state, result } = applyWorkoutImport(local, file, { workouts: true, conflict: "replace" });
  assert.deepEqual(state.sessions.map((s) => s.id).sort(), ["a", "b", "live"]);
  assert.equal(result.removed, 1);
  assert.equal(result.skippedInProgress, 1);
  assert.deepEqual(state.notionDeleteQueue, []);
});

test("plan and preferences are opt-in, mark the plan pending, and never import reminders or sync state", () => {
  const local = { sessions: [], routines: [], schedule: Array(7).fill(null), settings: { theme: "light", remindersEnabled: false, restSeconds: 90 }, planRevision: 3, planSyncStatus: "synced", notionDeleteQueue: ["keep"], planNotionPageId: "plan" };
  const none = applyWorkoutImport(local, parsed(), { workouts: false, plan: false, preferences: false });
  assert.deepEqual(none.state, local);
  const out = applyWorkoutImport(local, parsed(), { workouts: false, plan: true, preferences: true });
  assert.equal(out.state.routines[0].id, "r1");
  assert.equal(out.state.planSyncStatus, "pending");
  assert.equal(out.state.planRevision, 4);
  assert.equal(out.state.planNotionPageId, "plan");
  assert.deepEqual(out.state.settings, { theme: "dark", remindersEnabled: false, restSeconds: 120, weightUnit: "kg" });
  assert.deepEqual(out.state.notionDeleteQueue, ["keep"]);
  assert.deepEqual(out.state.sessions, []);
});

test("import never mutates its inputs and export -> import -> export round trips workout content", () => {
  const local = { sessions: [], settings: {}, planRevision: 0 };
  const file = parsed();
  const before = structuredClone(file);
  const { state } = applyWorkoutImport(local, file, { workouts: true, conflict: "keep-existing" });
  assert.deepEqual(file, before);
  assert.deepEqual(local, { sessions: [], settings: {}, planRevision: 0 });
  const again = JSON.parse(exportText(state)).data.sessions;
  const strip = (s) => ({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, notionPageId: undefined })) })) });
  for (const s of again) {
    const o = base().sessions.find((x) => x.id === s.id);
    assert.equal(JSON.stringify(s.exercises[0].sets[0].reps), JSON.stringify(o.exercises[0].sets[0].reps));
    assert.equal(s.exercises[0].sets[0].notes, o.exercises[0].sets[0].notes);
    assert.equal(s.date, o.date);
    assert.ok(strip(s));
  }
});
