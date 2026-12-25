export const EXPORT_FORMAT = "workout-ethics-export";
export const EXPORT_SCHEMA_VERSION = 1;

export function isExportDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function selectExportSessions(sessions, { scope = "all", startDate, endDate } = {}) {
  if (scope === "all") return sessions;
  if (scope !== "range") throw new Error("Choose all data or a date range.");
  if (!isExportDate(startDate) || !isExportDate(endDate)) throw new Error("Enter valid dates in YYYY-MM-DD format.");
  if (startDate > endDate) throw new Error("The end date must be on or after the start date.");
  return sessions.filter((session) => isExportDate(session.date) && session.date >= startDate && session.date <= endDate);
}

export function buildWorkoutExport(state, options = {}) {
  const sessions = selectExportSessions(state.sessions, options);
  const data = JSON.parse(JSON.stringify({ ...state, sessions }));
  return {
    format: EXPORT_FORMAT,
    schemaVersion: EXPORT_SCHEMA_VERSION,
    metadata: {
      exportedAt: options.exportedAt || new Date().toISOString(),
      source: "local-app-state",
      scope: options.scope || "all",
      dateRange: options.scope === "range" ? { startDate: options.startDate, endDate: options.endDate, inclusive: true, field: "session.date" } : null,
      sessionCount: sessions.length,
      exerciseCount: sessions.reduce((total, session) => total + (session.exercises || []).length, 0),
      setCount: sessions.reduce((total, session) => total + (session.exercises || []).reduce((count, exercise) => count + (exercise.sets || []).length, 0), 0),
      undatedSessionCount: state.sessions.filter((session) => !isExportDate(session.date)).length,
      units: { storedWeight: "kg", duration: "minutes", rest: "seconds" },
      notes: "Workout records are preserved as stored, including unfinished sessions and sync metadata. Routines, schedule, preferences and other app-state fields are included unchanged regardless of date range. Undated workouts are included only in all-data exports. Credentials are stored separately and are never included. This is a data export, not an import file or a visual representation of the app.",
    },
    data,
  };
}
