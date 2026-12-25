import { EXPORT_FORMAT, EXPORT_SCHEMA_VERSION, isExportDate } from "./workoutExport.js";

export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
const STATUSES = ["Completed", "In Progress"];
const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.length > 0;
const fail = (error) => ({ ok: false, error });

function validateSession(session, index) {
  const label = `Workout ${index + 1}`;
  if (!isObject(session)) return `${label} is not a workout record.`;
  if (!isText(session.id)) return `${label} has no id.`;
  if (!STATUSES.includes(session.status)) return `${label} has an unknown status.`;
  if (session.date != null && !isExportDate(session.date)) return `${label} has an invalid date.`;
  if (!Array.isArray(session.exercises)) return `${label} has no exercise list.`;
  for (const [exerciseIndex, exercise] of session.exercises.entries()) {
    if (!isObject(exercise) || !isText(exercise.id) || !Array.isArray(exercise.sets)) return `${label}, exercise ${exerciseIndex + 1} is malformed.`;
    if (exercise.sets.some((set) => !isObject(set) || !isText(set.id))) return `${label}, exercise ${exerciseIndex + 1} has a malformed set.`;
  }
  return "";
}

function validatePlan(data) {
  if (data.routines !== undefined) {
    if (!Array.isArray(data.routines)) return "Routines are malformed.";
    for (const routine of data.routines) {
      if (!isObject(routine) || !isText(routine.id) || !Array.isArray(routine.exercises) || routine.exercises.some((exercise) => !isObject(exercise))) return "A routine in the file is malformed.";
    }
    if (new Set(data.routines.map((routine) => routine.id)).size !== data.routines.length) return "The file contains duplicate routines.";
  }
  if (data.schedule !== undefined && (!Array.isArray(data.schedule) || data.schedule.length !== 7 || data.schedule.some((entry) => entry !== null && typeof entry !== "string"))) return "The weekly schedule is malformed.";
  if (data.settings !== undefined && !isObject(data.settings)) return "Preferences are malformed.";
  return "";
}

export function parseWorkoutExport(text) {
  if (typeof text !== "string" || !text.trim()) return fail("The file is empty.");
  let exported;
  try {
    exported = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return fail("This is not a valid JSON file.");
  }
  if (!isObject(exported) || exported.format !== EXPORT_FORMAT) return fail("This is not a Workout Ethics export file.");
  if (exported.schemaVersion !== EXPORT_SCHEMA_VERSION) return fail(`Unsupported export version (${String(exported.schemaVersion)}). This app reads version ${EXPORT_SCHEMA_VERSION}.`);
  const { metadata, data } = exported;
  if (!isObject(metadata) || !isObject(data)) return fail("The export file is missing its metadata or data.");
  if (!Array.isArray(data.sessions)) return fail("The export file has no workout list.");
  for (const [index, session] of data.sessions.entries()) {
    const problem = validateSession(session, index);
    if (problem) return fail(problem);
  }
  const ids = data.sessions.map((session) => session.id);
  const clientIds = data.sessions.map((session) => session.clientId).filter(Boolean);
  if (new Set(ids).size !== ids.length || new Set(clientIds).size !== clientIds.length) return fail("The file contains duplicate workouts.");
  const planProblem = validatePlan(data);
  if (planProblem) return fail(planProblem);

  const exerciseCount = data.sessions.reduce((total, session) => total + session.exercises.length, 0);
  const setCount = data.sessions.reduce((total, session) => total + session.exercises.reduce((count, exercise) => count + exercise.sets.length, 0), 0);
  if (metadata.sessionCount !== data.sessions.length || metadata.exerciseCount !== exerciseCount || metadata.setCount !== setCount) {
    return fail("The workout counts in the file do not match its contents. It may be incomplete or edited.");
  }
  const dates = data.sessions.map((session) => session.date).filter(Boolean).sort();
  return {
    ok: true,
    exported,
    summary: {
      exportedAt: typeof metadata.exportedAt === "string" ? metadata.exportedAt : null,
      scope: metadata.scope === "range" ? "range" : "all",
      dateRange: metadata.dateRange || null,
      sessionCount: data.sessions.length,
      exerciseCount,
      setCount,
      firstDate: dates[0] || null,
      lastDate: dates[dates.length - 1] || null,
      routineCount: Array.isArray(data.routines) ? data.routines.length : 0,
      hasPlan: Array.isArray(data.routines) && Array.isArray(data.schedule),
      hasPreferences: isObject(data.settings),
    },
  };
}

const startedMs = (session) => Date.parse(session.startedAt) || 0;

function stripNotionIds(session) {
  const { notionPageId, notionUrl, syncedAt, deletedNotionPageIds, ...rest } = session;
  return {
    ...rest,
    notionPageId: null,
    notionUrl: null,
    syncedAt: null,
    exercises: rest.exercises.map(({ deletedNotionPageIds: _deleted, ...exercise }) => ({
      ...exercise,
      sets: exercise.sets.map(({ notionPageId: _page, ...set }) => set),
    })),
  };
}

function prepareImported(session, existing) {
  const base = existing ? carryNotionIds(session, existing) : stripNotionIds(session);
  const completed = base.status === "Completed";
  return { ...base, clientId: base.clientId || `imported-${base.id}`, syncStatus: "local", syncError: "", localOnly: completed };
}

function carryNotionIds(session, existing) {
  const stripped = stripNotionIds(session);
  const setPages = new Map();
  for (const exercise of existing.exercises || []) {
    for (const set of exercise.sets || []) {
      if (set.notionPageId) { setPages.set(set.clientId, set.notionPageId); setPages.set(set.id, set.notionPageId); }
    }
  }
  return {
    ...stripped,
    id: existing.id,
    notionPageId: existing.notionPageId || null,
    notionUrl: existing.notionUrl || null,
    exercises: stripped.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => {
        const page = (set.clientId && setPages.get(set.clientId)) || setPages.get(set.id);
        return page ? { ...set, notionPageId: page } : set;
      }),
    })),
  };
}

function findExisting(sessions, imported) {
  return sessions.find((local) => local.id === imported.id)
    || (imported.clientId && sessions.find((local) => local.clientId === imported.clientId))
    || null;
}

export const IMPORT_SETTINGS_KEYS = ["theme", "weightUnit", "restSeconds"];

/**
 * options: { workouts: boolean, conflict: "keep-existing" | "overwrite" | "replace", plan: boolean, preferences: boolean }
 * normalize: optional (state) => state used to sanitize imported routines/schedule.
 * Pure: never mutates `state` or `exported`.
 */
export function applyWorkoutImport(state, exported, options, normalize = (value) => value) {
  const incoming = JSON.parse(JSON.stringify(exported.data));
  const result = { added: 0, overwritten: 0, kept: 0, removed: 0, skippedInProgress: 0, plan: false, preferences: false };
  let next = { ...state };

  if (options.workouts) {
    const localActive = state.sessions.find((session) => session.status === "In Progress") || null;
    let sessions = options.conflict === "replace" ? (localActive ? [localActive] : []) : [...state.sessions];
    if (options.conflict === "replace") result.removed = state.sessions.length - sessions.length;
    let activeTaken = Boolean(localActive);
    for (const imported of incoming.sessions) {
      const existing = options.conflict === "replace" ? null : findExisting(sessions, imported);
      if (existing) {
        if (options.conflict === "keep-existing" || existing.status === "In Progress" || imported.status === "In Progress") { result.kept += 1; continue; }
        sessions = sessions.map((local) => local === existing ? prepareImported(imported, existing) : local);
        result.overwritten += 1;
        continue;
      }
      if (imported.status === "In Progress") {
        if (activeTaken) { result.skippedInProgress += 1; continue; }
        activeTaken = true;
      }
      sessions.push(prepareImported(imported, null));
      result.added += 1;
    }
    next.sessions = sessions.sort((a, b) => startedMs(b) - startedMs(a));
  }

  if (options.plan && Array.isArray(incoming.routines) && Array.isArray(incoming.schedule)) {
    next = normalize({
      ...next,
      routines: incoming.routines,
      schedule: incoming.schedule,
      planSyncStatus: "pending",
      planSyncError: "",
      planUpdatedAt: new Date().toISOString(),
      planRevision: (state.planRevision || 0) + 1,
    });
    result.plan = true;
  }

  if (options.preferences && isObject(incoming.settings)) {
    const patch = {};
    const { theme, weightUnit, restSeconds } = incoming.settings;
    if (theme === "light" || theme === "dark") patch.theme = theme;
    if (weightUnit === "kg" || weightUnit === "lb") patch.weightUnit = weightUnit;
    if (Number.isInteger(restSeconds) && restSeconds > 0 && restSeconds <= 5999) patch.restSeconds = restSeconds;
    next.settings = { ...state.settings, ...patch };
    result.preferences = Object.keys(patch).length > 0;
  }
  return { state: next, result };
}
