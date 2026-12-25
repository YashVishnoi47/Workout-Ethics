import { AppState } from "react-native";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useWorkoutSync, provider } from "workout-sync";
import { makeDefaultState } from "../data/defaultPlan";
import { loadAppState, persistAppState } from "../lib/storage";
import { makeId, localDateKey } from "../lib/utils";
import { scheduleWorkoutReminders } from "../lib/notifications";
import { applyWorkoutImport } from "../utils/workoutImport.js";
import { canonicalExerciseKey, catalogIdForName } from "../utils/exerciseLibrary.js";


const WorkoutContext = createContext(null);
const WorkoutSettingsContext = createContext(null);

function mergeLoadedState(saved) {
  const initial = makeDefaultState();
  if (!saved || typeof saved !== "object") return initial;
  const routines = Array.isArray(saved.routines) ? saved.routines.map((routine) => ({
    ...routine,
    id: routine.id || makeId("routine"),
    name: String(routine.name || "Untitled routine"),
    split: String(routine.split || "Custom"),
    focus: String(routine.focus || ""),
    durationMinutes: Math.max(1, Number(routine.durationMinutes) || 45),
    exercises: Array.isArray(routine.exercises) ? routine.exercises.map((exercise) => ({
      ...exercise,
      id: exercise.id || makeId("exercise-template"),
      name: String(exercise.name || ""),
      muscleGroup: String(exercise.muscleGroup || "Other"),
      catalogId: exercise.catalogId || catalogIdForName(exercise.name),
      sets: Math.max(1, Number(exercise.sets) || 3),
      repsMin: Math.max(1, Number(exercise.repsMin) || 8),
      repsMax: Math.max(Number(exercise.repsMin) || 1, Number(exercise.repsMax) || Number(exercise.repsMin) || 12),
    })) : [],
  })) : initial.routines;
  const routineIds = new Set(routines.map((routine) => routine.id));
  const schedule = Number(saved.scheduleVersion) >= 1 && Array.isArray(saved.schedule)
    ? Array.from({ length: 7 }, (_, dayIndex) => routineIds.has(saved.schedule[dayIndex]) ? saved.schedule[dayIndex] : null)
    : Array.from({ length: 7 }, (_, dayIndex) => routines.find((routine) => Number(routine.dayIndex) === dayIndex)?.id || null);
  return {
    ...initial,
    ...saved,
    routines,
    schedule,
    scheduleVersion: 1,
    sessions: Array.isArray(saved.sessions) ? saved.sessions : [],
    notionDeleteQueue: Array.isArray(saved.notionDeleteQueue) ? saved.notionDeleteQueue : [],
    planNotionPageId: saved.planNotionPageId || null,
    planNotionUrl: saved.planNotionUrl || null,
    planSyncStatus: saved.planSyncStatus || (provider ? "pending" : "local"),
    planSyncError: saved.planSyncError || "",
    planUpdatedAt: saved.planUpdatedAt || new Date().toISOString(),
    planRevision: Math.max(0, Number(saved.planRevision) || 0),
    settings: { ...initial.settings, ...(saved.settings || {}) },
  };
}

function createSet(setNumber, restSeconds, previousSet, defaultReps = 10) {
  return {
    id: makeId("set"),
    clientId: makeId("set-client"),
    setNumber,
    weightKg: previousSet?.weightKg ?? "",
    reps: previousSet?.reps ?? defaultReps,
    restSeconds,
    rpe: null,
    setType: "Working",
    effort: "No failure",
    completed: false,
    notes: "",
  };
}

function findPreviousSet(sessions, exerciseName) {
  const wantedKey = canonicalExerciseKey(exerciseName);
  const previous = sessions
    .filter((session) => session.status === "Completed")
    .sort((a, b) => new Date(b.endedAt || b.startedAt) - new Date(a.endedAt || a.startedAt));
  for (const session of previous) {
    const exercise = session.exercises.find((entry) => canonicalExerciseKey(entry) === wantedKey);
    if (exercise?.sets?.length) return exercise.sets[exercise.sets.length - 1];
  }
  return null;
}

function touchPlan(previous, patch) {
  return {
    ...previous,
    ...patch,
    planSyncStatus: (provider ? "pending" : "local"),
    planSyncError: "",
    planUpdatedAt: new Date().toISOString(),
    planRevision: (previous.planRevision || 0) + 1,
  };
}

export function WorkoutProvider({ children }) {
  const [state, setState] = useState(makeDefaultState);
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageError, setStorageError] = useState("");
  const stateRef = useRef(state);
  const hydratedRef = useRef(false);
  const pendingPersist = useRef(null);
  const persistInFlight = useRef(false);
  const persistScheduled = useRef(false);

  useEffect(() => {
    let active = true;
    loadAppState()
      .then((saved) => {
        if (!active) return;
        const next = mergeLoadedState(saved);
        stateRef.current = next;
        setState(next);
      })
      .catch(() => setStorageError("Workout storage could not be loaded."))
      .finally(() => {
        if (active) {
          hydratedRef.current = true;
          setIsHydrated(true);
        }
      });
    return () => { active = false; };
  }, []);

  // Persistence is coalesced and deferred until the current interaction finishes.
  // Writing every keystroke used to serialize the whole workout log on the JS
  // thread right inside the tap path, which made otherwise instant buttons feel
  // delayed once the history grew. The latest immutable snapshot always wins;
  // intermediate writes are simply skipped.
  const flushPersist = useCallback(() => {
    if (persistInFlight.current) return;
    const snapshot = pendingPersist.current;
    if (!snapshot) return;
    pendingPersist.current = null;
    persistInFlight.current = true;
    persistAppState(snapshot)
      .then(() => setStorageError(""))
      .catch(() => setStorageError("This change could not be saved to the phone."))
      .finally(() => {
        persistInFlight.current = false;
        if (pendingPersist.current) flushPersist();
      });
  }, []);

  const schedulePersist = useCallback(() => {
    if (persistScheduled.current) return;
    persistScheduled.current = true;
    // InteractionManager was removed from RN core; deferring one macrotask (or
    // an idle callback where available) keeps storage writes out of the tap path.
    const defer = typeof requestIdleCallback === "function" ? requestIdleCallback : (fn) => setTimeout(fn, 32);
    defer(() => {
      persistScheduled.current = false;
      flushPersist();
    });
  }, [flushPersist]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") flushPersist();
    });
    return () => subscription.remove();
  }, [flushPersist]);

  const commit = useCallback((update) => {
    if (!hydratedRef.current) return;
    const previous = stateRef.current;
    const next = typeof update === "function" ? update(previous) : { ...previous, ...update };
    stateRef.current = next;
    setState(next);
    pendingPersist.current = next;
    schedulePersist();
  }, [schedulePersist]);

  const startWorkout = useCallback((routine) => {
    const current = stateRef.current;
    const activeSession = current.sessions.find((session) => session.status === "In Progress");
    if (activeSession) return activeSession.id;
    const restSeconds = current.settings.restSeconds || 90;
    const exercises = (routine?.exercises || []).map((template, index) => {
      const prior = findPreviousSet(current.sessions, template.name);
      return {
        id: makeId("exercise"),
        clientId: makeId("exercise-client"),
        templateId: template.id,
        catalogId: template.catalogId || catalogIdForName(template.name),
        order: index + 1,
        name: template.name,
        muscleGroup: template.muscleGroup || "Other",
        sets: Array.from({ length: Math.max(1, Number(template.sets) || 1) }, (_, setIndex) =>
          createSet(setIndex + 1, restSeconds, prior, Number(template.repsMin) || 8)),
      };
    });
    const session = {
      id: makeId("session"),
      clientId: makeId("session-client"),
      name: routine?.name || "Freestyle workout",
      split: routine?.split || "Other",
      focus: routine?.focus || "",
      routineId: routine?.id || null,
      date: localDateKey(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      durationMinutes: null,
      bodyweightKg: "",
      sessionRpe: "",
      energy: "",
      notes: "",
      status: "In Progress",
      syncStatus: "local",
      notionPageId: null,
      notionUrl: null,
      exercises,
    };
    commit((previous) => ({ ...previous, sessions: [session, ...previous.sessions] }));
    return session.id;
  }, [commit]);

  const updateSet = useCallback((sessionId, exerciseId, setId, patch) => {
    commit((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) => session.id !== sessionId ? session : {
        ...session,
        syncStatus: session.status === "Completed" ? (provider ? "pending" : "local") : session.syncStatus,
        exercises: session.exercises.map((exercise) => exercise.id !== exerciseId ? exercise : {
          ...exercise,
          sets: exercise.sets.map((set) => set.id === setId ? { ...set, ...patch } : set),
        }),
      }),
    }));
  }, [commit]);

  const addSet = useCallback((sessionId, exerciseId) => {
    commit((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) => session.id !== sessionId ? session : {
        ...session,
        syncStatus: session.status === "Completed" ? (provider ? "pending" : "local") : session.syncStatus,
        exercises: session.exercises.map((exercise) => {
          if (exercise.id !== exerciseId) return exercise;
          const last = exercise.sets[exercise.sets.length - 1];
          return { ...exercise, sets: [...exercise.sets, createSet(exercise.sets.length + 1, previous.settings.restSeconds, last)] };
        }),
      }),
    }));
  }, [commit]);

  const removeSet = useCallback((sessionId, exerciseId, setId) => {
    commit((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) => session.id !== sessionId ? session : {
        ...session,
        syncStatus: session.status === "Completed" ? (provider ? "pending" : "local") : session.syncStatus,
        exercises: session.exercises.map((exercise) => exercise.id !== exerciseId ? exercise : {
          ...exercise,
          sets: exercise.sets.filter((set) => set.id !== setId).map((set, index) => ({ ...set, setNumber: index + 1 })),
          deletedNotionPageIds: [
            ...(exercise.deletedNotionPageIds || []),
            ...(exercise.sets.find((set) => set.id === setId)?.notionPageId ? [exercise.sets.find((set) => set.id === setId).notionPageId] : []),
          ],
        }),
      }),
    }));
  }, [commit]);

  const addExercise = useCallback((sessionId, name, muscleGroup = "Other", sets = 1, catalogId = null) => {
    const newId = makeId("exercise");
    commit((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) => session.id !== sessionId ? session : {
        ...session,
        syncStatus: session.status === "Completed" ? (provider ? "pending" : "local") : session.syncStatus,
        exercises: [...session.exercises, {
          id: newId,
          clientId: makeId("exercise-client"),
          catalogId: catalogId || catalogIdForName(name),
          order: session.exercises.length + 1,
          name: name.trim(),
          muscleGroup,
          sets: Array.from({ length: Math.max(1, Number(sets) || 1) }, (_, index) => createSet(index + 1, previous.settings.restSeconds, findPreviousSet(previous.sessions, name))),
        }],
      }),
    }));
    return newId;
  }, [commit]);

  const removeExercise = useCallback((sessionId, exerciseId) => {
    commit((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) => session.id !== sessionId ? session : {
        ...session,
        syncStatus: session.status === "Completed" ? (provider ? "pending" : "local") : session.syncStatus,
        deletedNotionPageIds: [
          ...(session.deletedNotionPageIds || []),
          ...(session.exercises.find((exercise) => exercise.id === exerciseId)?.sets || []).map((set) => set.notionPageId).filter(Boolean),
        ],
        exercises: session.exercises.filter((exercise) => exercise.id !== exerciseId).map((exercise, index) => ({ ...exercise, order: index + 1 })),
      }),
    }));
  }, [commit]);

  const updateExercise = useCallback((sessionId, exerciseId, patch) => {
    commit((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) => session.id !== sessionId ? session : {
        ...session,
        syncStatus: session.status === "Completed" ? (provider ? "pending" : "local") : session.syncStatus,
        exercises: session.exercises.map((exercise) => exercise.id === exerciseId ? { ...exercise, ...patch } : exercise),
      }),
    }));
  }, [commit]);

  const updateSession = useCallback((sessionId, patch) => {
    commit((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) => session.id === sessionId ? {
        ...session,
        ...patch,
        syncStatus: session.status === "Completed" && patch.syncStatus === undefined ? (provider ? "pending" : "local") : (patch.syncStatus ?? session.syncStatus),
      } : session),
    }));
  }, [commit]);

  const finishWorkout = useCallback((sessionId) => {
    const session = stateRef.current.sessions.find((entry) => entry.id === sessionId);
    if (!session || session.status === "Completed") return;
    const endedAt = new Date().toISOString();
    const durationMinutes = Math.max(1, Math.round((Date.now() - new Date(session.startedAt).getTime()) / 60000));
    updateSession(sessionId, { status: "Completed", endedAt, durationMinutes, syncStatus: (provider ? "pending" : "local") });
  }, [updateSession]);

  const deleteSession = useCallback((sessionId) => {
    commit((previous) => {
      const session = previous.sessions.find((entry) => entry.id === sessionId);
      const pageIds = [session?.notionPageId, ...(session?.exercises || []).flatMap((exercise) => exercise.sets.map((set) => set.notionPageId))].filter(Boolean);
      return {
        ...previous,
        notionDeleteQueue: [...new Set([...(previous.notionDeleteQueue || []), ...pageIds])],
        sessions: previous.sessions.filter((entry) => entry.id !== sessionId),
      };
    });
  }, [commit]);

  const saveRoutine = useCallback((routine) => {
    const id = routine.id || makeId("routine");
    const normalized = {
      ...routine,
      id,
      name: String(routine.name || "").trim(),
      split: String(routine.split || "Custom").trim() || "Custom",
      focus: String(routine.focus || "").trim(),
      durationMinutes: Math.max(1, Number(routine.durationMinutes) || 45),
      exercises: (routine.exercises || []).map((exercise) => ({
        ...exercise,
        id: exercise.id || makeId("exercise-template"),
        name: String(exercise.name || "").trim(),
        muscleGroup: String(exercise.muscleGroup || "Other").trim() || "Other",
        catalogId: exercise.catalogId || catalogIdForName(exercise.name),
        sets: Math.max(1, Math.min(30, Number(exercise.sets) || 3)),
        repsMin: Math.max(1, Math.min(100, Number(exercise.repsMin) || 8)),
        repsMax: Math.max(1, Math.min(100, Number(exercise.repsMax) || 12)),
      })),
    };
    commit((previous) => {
      const exists = previous.routines.some((entry) => entry.id === id);
      const routines = exists
        ? previous.routines.map((entry) => entry.id === id ? normalized : entry)
        : [...previous.routines, normalized];
      return touchPlan(previous, { routines });
    });
    const latest = stateRef.current;
    if (latest.settings.remindersEnabled) {
      scheduleWorkoutReminders(latest.routines, latest.schedule, latest.settings.reminderHour, latest.settings.reminderMinute).catch(() => {});
    }
    return id;
  }, [commit]);

  const deleteRoutine = useCallback((routineId) => {
    commit((previous) => touchPlan(previous, {
      routines: previous.routines.filter((routine) => routine.id !== routineId),
      schedule: previous.schedule.map((assignedId) => assignedId === routineId ? null : assignedId),
    }));
    const latest = stateRef.current;
    if (latest.settings.remindersEnabled) {
      scheduleWorkoutReminders(latest.routines, latest.schedule, latest.settings.reminderHour, latest.settings.reminderMinute).catch(() => {});
    }
  }, [commit]);

  const setScheduleDay = useCallback((dayIndex, routineId) => {
    const day = Number(dayIndex);
    if (!Number.isInteger(day) || day < 0 || day > 6) return;
    commit((previous) => {
      const assignedId = routineId && previous.routines.some((routine) => routine.id === routineId) ? routineId : null;
      const schedule = [...previous.schedule];
      schedule[day] = assignedId;
      return touchPlan(previous, { schedule });
    });
    const latest = stateRef.current;
    if (latest.settings.remindersEnabled) {
      scheduleWorkoutReminders(latest.routines, latest.schedule, latest.settings.reminderHour, latest.settings.reminderMinute).catch(() => {});
    }
  }, [commit]);

  const updateSettings = useCallback((patch) => {
    commit((previous) => ({ ...previous, settings: { ...previous.settings, ...patch } }));
  }, [commit]);

  const { syncPlan, syncSession, syncCompletedSessions, performFullSync } =
    useWorkoutSync({ state, stateRef, isHydrated, updateSession, commit, mergeLoadedState });


  const getExportState = useCallback(() => stateRef.current, []);

  // File imports land in a single commit so the merge is all-or-nothing. No
  // sync function is called from here — imported completed workouts are
  // localOnly and only ever upload through their own sync button.
  const importWorkoutExport = useCallback((exported, options) => {
    if (!hydratedRef.current) throw new Error("Your saved workouts are still loading. Try again in a moment.");
    let captured = null;
    commit((previous) => {
      const out = applyWorkoutImport(previous, exported, options, mergeLoadedState);
      captured = out.result;
      return out.state;
    });
    if (captured?.plan) {
      const latest = stateRef.current;
      if (latest.settings.remindersEnabled) {
        scheduleWorkoutReminders(latest.routines, latest.schedule, latest.settings.reminderHour, latest.settings.reminderMinute).catch(() => {});
      }
    }
    return captured;
  }, [commit]);

  const value = useMemo(() => ({
    ...state,
    isHydrated,
    storageError,
    getExportState,
    importWorkoutExport,
    startWorkout,
    updateSet,
    addSet,
    removeSet,
    addExercise,
    removeExercise,
    updateExercise,
    updateSession,
    finishWorkout,
    deleteSession,
    updateSettings,
    saveRoutine,
    deleteRoutine,
    setScheduleDay,
    syncPlan,
    syncSession,
    syncCompletedSessions,
    performFullSync,
  }), [state, isHydrated, storageError, getExportState, importWorkoutExport, startWorkout, updateSet, addSet, removeSet, addExercise, removeExercise, updateExercise, updateSession, finishWorkout, deleteSession, updateSettings, saveRoutine, deleteRoutine, setScheduleDay, syncPlan, syncSession, syncCompletedSessions, performFullSync]);

  return (
    <WorkoutSettingsContext.Provider value={state.settings}>
      <WorkoutContext.Provider value={value}>{children}</WorkoutContext.Provider>
    </WorkoutSettingsContext.Provider>
  );
}

export function useWorkout() {
  const value = useContext(WorkoutContext);
  if (!value) throw new Error("useWorkout must be used inside WorkoutProvider");
  return value;
}

// Theme/unit preferences change rarely, while workout state changes on every
// rep. Static visual components subscribe here instead so logging a set does
// not invalidate the entire UI tree beneath them.
export function useWorkoutSettings() {
  const value = useContext(WorkoutSettingsContext);
  if (!value) throw new Error("useWorkoutSettings must be used inside WorkoutProvider");
  return value;
}
