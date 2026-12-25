import React, { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { PrimaryButton } from "../../components/PrimaryButton";
import { Enter } from "../../components/Enter";
import { Loader } from "../../components/Loader";
import { AppDialog } from "../../components/AppDialog";
import { AppSheet } from "../../components/AppSheet";
import { ScreenHeader } from "../../components/ScreenHeader";
import WorkoutExerciseCard from "../../components/WorkoutExerciseCard";
import { useWorkout } from "../../context/WorkoutContext";
import { cancelNotification, scheduleRestNotification } from "../../lib/notifications";
import { provider, isConnected } from "workout-sync";
import { formatDuration } from "../../lib/utils";
import { errorHaptic, selectionHaptic, successHaptic, tapHaptic } from "../../lib/haptics";
import { getThemeColors } from "../../lib/theme";
import { pressable, useTw } from "../../lib/tw";
import { personalRecords } from "../../utils/workoutAnalytics";
import { canonicalExerciseKey, catalogIdForName } from "../../utils/exerciseLibrary.js";
import { Celebration } from "../../components/Celebration";
import { Glass } from "../../components/Glass";
import { PressableScale } from "../../components/PressableScale";
import { SectionHeader } from "../../components/SectionHeader";
import { ExerciseLibraryBrowser } from "../../components/ExerciseLibraryBrowser";
import { PreviousSessionCard, PreviousSessionSheet } from "../../components/PreviousSessionReview";


const completedDataFingerprints = new WeakMap();

// Identity fingerprints let the expensive all-history PR scan skip renders where
// only an uncompleted draft value changed. Unchanged sessions keep object identity,
// so only the currently edited session is fingerprinted again.
function completedDataFingerprint(session) {
  const cached = completedDataFingerprints.get(session);
  if (cached) return cached;
  const fingerprint = [
    session.id,
    session.status,
    ...(session.exercises || []).map((exercise) => [
      exercise.id,
      exercise.name,
      ...(exercise.sets || []).filter((set) => set.completed).map((set) => [set.id, set.weightKg, set.reps, set.setType].join("~")),
    ].join("^")),
  ].join("|");
  completedDataFingerprints.set(session, fingerprint);
  return fingerprint;
}

const MUSCLE_GROUPS = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Quads", "Hamstrings", "Glutes", "Calves", "Core", "Full Body", "Other"];
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const WEB_INPUT_RESET = Platform.OS === "web" ? { outlineStyle: "none" } : null;

function workoutHeadline(session) {
  if (!session) return "Workout";
  if (session.split === "Legs") return "Leg Day";
  if (session.split && session.split !== "Other") return `${session.split} Day`;
  return session.name || "Workout";
}

function ProgressStat({ label, value, colors }) {
  return (
    <View style={{ flex: 1, borderRadius: 15, borderCurve: "continuous", backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 9 }}>
      <Text style={{ color: colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 0.9, textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ marginTop: 3, color: colors.ink, fontSize: 13, fontWeight: "700" }}>{value}</Text>
    </View>
  );
}

// Ticking is isolated in these tiny components, so the once-per-second re-render
// touches a single Text node instead of the whole screen (every exercise and set).
function finiteSessionEnd(session) {
  if (session.endedAt) return session.endedAt;
  if (session.status !== "Completed") return null;
  const startedMs = new Date(session.startedAt).getTime();
  if (!Number.isFinite(startedMs)) return null;
  // Older cached workouts did not include endedAt. Use the stored duration
  // as the terminal timestamp so those workouts never become live timers again.
  return new Date(startedMs + Math.max(0, Number(session.durationMinutes) || 0) * 60000).toISOString();
}

function ElapsedSeconds({ startedAt, endedAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (endedAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endedAt]);
  const end = endedAt ? new Date(endedAt).getTime() : now;
  return formatDuration(Math.max(0, Math.floor((end - new Date(startedAt).getTime()) / 1000)));
}

function RestCountdown({ endsAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  return formatDuration(Math.max(0, Math.ceil((endsAt - now) / 1000)));
}

// The progress track drains with a single UI-thread timing animation — no per-frame JS.
function RestTimerBar({ endsAt, totalSeconds, onEnd, colors }) {
  const tw = useTw();
  const progress = useSharedValue(1);

  useEffect(() => {
    const remainingMs = Math.max(0, endsAt - Date.now());
    progress.set(withTiming(0, { duration: remainingMs, easing: Easing.linear }));
  }, [endsAt, progress]);

  const trackStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));

  return (
    <View style={tw("mb-2 overflow-hidden px-1 pb-1 pt-1")}>
      <View style={tw("flex-row items-center justify-between")}>
        <View style={tw("flex-row items-center")}>
          <Ionicons name="timer-outline" size={19} color={colors.ink} />
          <Text style={tw("ml-2 text-sm font-semibold text-ink")}>Rest · <RestCountdown endsAt={endsAt} /></Text>
          <Text style={tw("ml-1.5 text-xs text-muted")}>of {totalSeconds}s</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="End rest timer" onPress={() => { selectionHaptic(); onEnd(); }} style={pressable(tw("rounded-full bg-button px-3 py-2"))}><Text style={tw("text-xs font-semibold text-button-text")}>End</Text></Pressable>
      </View>
      <View style={tw("relative mt-2.5 h-1 overflow-hidden rounded-full bg-line")}>
        <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: "100%", borderRadius: 999, backgroundColor: colors.success, transformOrigin: "0% 50%" }, trackStyle]} />
      </View>
    </View>
  );
}

function ExerciseModal({ visible, initial, onClose, onSave, colors }) {
  const tw = useTw();
  const [name, setName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState("Other");
  const [catalogId, setCatalogId] = useState(null);
  const [sets, setSets] = useState("3");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!visible) return;
    setName(initial?.name || "");
    setMuscleGroup(initial?.muscleGroup || "Other");
    setCatalogId(initial?.catalogId || null);
    setSets(String(initial?.sets?.length || 3));
    setError("");
  }, [initial, visible]);

  const validStartingSets = () => Number.isInteger(Number(sets)) && Number(sets) >= 1 && Number(sets) <= 30;

  const save = () => {
    if (!name.trim()) {
      errorHaptic();
      setError("Give this exercise a name to continue.");
      return;
    }
    if (!initial && !validStartingSets()) {
      errorHaptic();
      setError("Starting sets must be a whole number from 1 to 30.");
      return;
    }
    onSave({ name: name.trim(), muscleGroup, catalogId, sets: Math.max(1, Math.min(20, Number(sets) || 1)) });
  };

  const chooseLibraryExercise = (selection) => {
    if (!validStartingSets()) {
      errorHaptic();
      setError("Starting sets must be a whole number from 1 to 30.");
      return;
    }
    onSave({
      name: selection.name,
      muscleGroup: selection.muscleGroup || "Other",
      catalogId: selection.catalogId || null,
      sets: Math.max(1, Math.min(20, Number(sets) || 1)),
    });
  };

  const changeSets = (direction) => {
    const next = Math.max(1, Math.min(30, (Number(sets) || 3) + direction));
    if (String(next) !== sets) selectionHaptic();
    setSets(String(next));
    setError("");
  };

  const setStepButton = (direction) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${direction > 0 ? "Increase" : "Decrease"} starting sets`}
      onPress={() => changeSets(direction)}
      scaleTo={0.92}
      pressableStyle={{ width: 54, height: "100%" }}
      style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 17 }}
    >
      <Ionicons name={direction > 0 ? "add" : "remove"} size={21} color={colors.ink} />
    </PressableScale>
  );

  const setsEditor = (
    <>
      <Text style={tw("mb-2 text-xs font-semibold uppercase tracking-[1.2px] text-muted")}>Starting sets</Text>
      <View style={{ marginBottom: 20, height: 60, flexDirection: "row", alignItems: "center", overflow: "hidden", borderRadius: 18, borderCurve: "continuous", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt }}>
        {setStepButton(-1)}
        <TextInput
          accessibilityLabel="Starting sets"
          value={sets}
          onChangeText={(value) => { setSets(value.replace(/[^0-9]/g, "").slice(0, 2)); setError(""); }}
          keyboardType="number-pad"
          selectTextOnFocus
          style={[{ minWidth: 0, flex: 1, height: "100%", textAlign: "center", color: colors.ink, fontSize: 21, fontWeight: "700" }, WEB_INPUT_RESET]}
        />
        {setStepButton(1)}
      </View>
    </>
  );

  return (
    <AppSheet
      visible={visible}
      title={initial ? "Edit exercise" : "Add exercise"}
      subtitle={initial ? "Update the exercise details" : "Choose from the library; history is shown before you add it"}
      onClose={onClose}
      footer={initial ? <PrimaryButton title="Save changes" onPress={save} /> : null}
    >
      {initial ? (
        <>
          <Text style={tw("mb-2 text-xs font-semibold uppercase tracking-[1.2px] text-muted")}>Exercise name</Text>
          <TextInput value={name} onChangeText={(value) => { setName(value); setError(""); }} placeholder="e.g. Cable row" placeholderTextColor={colors.muted} style={[tw("mb-5 h-14 rounded-2xl border border-line bg-surface-alt px-4 text-base font-semibold text-ink"), WEB_INPUT_RESET]} />
          <Text style={tw("mb-2 text-xs font-semibold uppercase tracking-[1.2px] text-muted")}>Muscle group</Text>
          <View style={tw("mb-5 flex-row flex-wrap gap-2")}>
            {MUSCLE_GROUPS.map((group) => {
              const active = muscleGroup === group;
              return (
                <Pressable
                  key={group}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    if (!active) selectionHaptic();
                    setMuscleGroup(group);
                  }}
                  style={pressable(tw(`rounded-full px-3.5 py-2.5 ${active ? "bg-positive-button" : "bg-control"}`))}
                >
                  <Text style={tw(`text-xs font-medium ${active ? "text-button-text" : "text-control-text"}`)}>{group}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <>
          {setsEditor}
          <ExerciseLibraryBrowser onSelect={chooseLibraryExercise} />
        </>
      )}
      {error ? <Text accessibilityRole="alert" style={tw("mb-2 rounded-xl bg-danger-surface px-4 py-3 text-sm leading-5 text-danger")}>{error}</Text> : null}
    </AppSheet>
  );
}

export default function WorkoutScreen() {
  const tw = useTw();
  const { id } = useLocalSearchParams();
  const sessionId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { sessions, isHydrated, settings, updateSet, addSet, removeSet, addExercise, removeExercise, updateExercise, updateSession, finishWorkout, syncSession } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const session = sessions.find((entry) => entry.id === sessionId);
  const previousSplitSession = session ? [...sessions]
    .filter((entry) => entry.id !== session.id && entry.status === "Completed" && entry.split === session.split && new Date(entry.startedAt) < new Date(session.startedAt))
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))[0] : null;
  const [restEndsAt, setRestEndsAt] = useState(null);
  const [restNotificationId, setRestNotificationId] = useState(null);
  const [restNotice, setRestNotice] = useState("");
  const [exerciseModal, setExerciseModal] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [busySync, setBusySync] = useState(false);
  const [connected, setConnected] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showPrevious, setShowPrevious] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [celebrate, setCelebrate] = useState(0);
  const reducedMotion = useReducedMotion();

  const recordsFingerprint = sessions.map(completedDataFingerprint).join("|");
  const recordsByName = useMemo(() => {
    const ascending = [...sessions].sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));
    return new Map(personalRecords(ascending).perExercise.map((record) => [canonicalExerciseKey(record.name), record]));
    // The fingerprint changes exactly when any completed-set data relevant to
    // PRs changes; draft keystrokes therefore reuse the previous scan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordsFingerprint]);

  useEffect(() => {
    let alive = true;
    isConnected().then((token) => { if (alive) setConnected(Boolean(token)); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => () => { cancelNotification(restNotificationId).catch(() => {}); }, [restNotificationId]);

  const doneSets = session?.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length, 0) || 0;
  const totalSets = session?.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0) || 0;
  const exerciseCount = session?.exercises.length || 0;
  const completedExercises = session?.exercises.filter((exercise) => exercise.sets.length > 0 && exercise.sets.every((set) => set.completed)).length || 0;
  const completionRate = totalSets ? doneSets / totalSets : 0;
  const completionProgress = useSharedValue(completionRate);
  const completionBarStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: completionProgress.get() }] }));

  useEffect(() => {
    completionProgress.set(reducedMotion ? completionRate : withTiming(completionRate, { duration: 250, easing: EASE_OUT }));
  }, [completionProgress, completionRate, reducedMotion]);

  // The rest timer ends on a timeout set for exactly its duration — no per-second polling.
  useEffect(() => {
    if (!restEndsAt) return undefined;
    const timeout = setTimeout(() => {
      setRestEndsAt(null);
      setRestNotificationId(null);
      successHaptic();
    }, Math.max(0, restEndsAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [restEndsAt]);

  const startRest = useCallback(async () => {
    if (restNotificationId) await cancelNotification(restNotificationId).catch(() => {});
    setRestNotice("");
    const seconds = settings.restSeconds || 90;
    setRestEndsAt(Date.now() + seconds * 1000);
    try {
      const notificationId = await scheduleRestNotification(seconds, sessionId);
      if (notificationId) setRestNotificationId(notificationId);
    } catch {
      setRestNotice("Timer is running. Notifications are unavailable on this device.");
    }
  }, [restNotificationId, settings.restSeconds, sessionId]);

  const stopRest = useCallback(async () => {
    await cancelNotification(restNotificationId).catch(() => {});
    setRestNotificationId(null);
    setRestEndsAt(null);
    setRestNotice("");
  }, [restNotificationId]);

  const showAfterCelebration = (next) => setTimeout(() => setDialog(next), 1500);

  const finishConfirmed = async () => {
      setDialog(null);
      finishWorkout(sessionId);
      setCelebrate(Date.now());
      successHaptic();
      await stopRest();
      if (connected) {
        setBusySync(true);
        try {
          await syncSession(sessionId);
          showAfterCelebration({ title: "Workout complete", message: `Your workout and sets are synced to ${provider}.`, actions: [{ label: "Done", tone: "primary", onPress: () => setDialog(null) }] });
        } catch (error) {
          showAfterCelebration({ title: "Workout complete 🎉 · saved on this phone", message: error.message || "Sync it from Settings when you're back online.", actions: [{ label: "Done", tone: "primary", onPress: () => setDialog(null) }] });
        } finally {
          setBusySync(false);
        }
      } else {
        showAfterCelebration({ title: "Workout complete 🎉", message: provider ? `Your workout is saved on this phone. Connect ${provider} in Settings whenever you’re ready to sync it.` : "Your workout is saved on this phone.", actions: [{ label: "Done", tone: "primary", onPress: () => setDialog(null) }] });
      }
  };

  const completeWorkout = () => setDialog({
    title: "Finish workout?",
    message: provider ? `Your sets will be saved on this phone and queued for ${provider} sync.` : "Your sets will be saved on this phone.",
    actions: [
      { label: "Keep training", onPress: () => setDialog(null) },
      { label: "Finish", tone: "primary", onPress: finishConfirmed },
    ],
  });

  const saveExercise = (value) => {
    if (editTarget) {
      updateExercise(sessionId, editTarget.id, { name: value.name, muscleGroup: value.muscleGroup, catalogId: value.catalogId || catalogIdForName(value.name) });
    } else {
      addExercise(sessionId, value.name, value.muscleGroup, value.sets, value.catalogId || catalogIdForName(value.name));
    }
    setExerciseModal(false);
  };

  const confirmRemoveExercise = useCallback((exercise) => setDialog({
    title: "Remove exercise?",
    message: `${exercise.name} and its sets will be removed from this workout.`,
    actions: [
      { label: "Keep", onPress: () => setDialog(null) },
      { label: "Remove", tone: "danger", onPress: () => { removeExercise(sessionId, exercise.id); setDialog(null); } },
    ],
  }), [removeExercise, sessionId]);

  const editExercise = useCallback((exercise) => setDialog({
    title: exercise.name,
    message: "Choose what you’d like to change.",
    actions: [
      { label: "Edit details", tone: "primary", onPress: () => { setDialog(null); setEditTarget(exercise); setExerciseModal(true); } },
      { label: "Remove", tone: "danger", onPress: () => confirmRemoveExercise(exercise) },
      { label: "Cancel", onPress: () => setDialog(null) },
    ],
  }), [confirmRemoveExercise]);

  const syncThisWorkout = async () => {
    setBusySync(true);
    try {
      await syncSession(sessionId);
      setDialog({ title: "Synced", message: `This workout is up to date in ${provider}.`, actions: [{ label: "Done", tone: "primary", onPress: () => setDialog(null) }] });
    } catch (error) {
      setDialog({ title: "Sync paused", message: error.message || "Your workout is still saved on this phone.", actions: [{ label: "Done", tone: "primary", onPress: () => setDialog(null) }] });
    } finally {
      setBusySync(false);
    }
  };

  if (!isHydrated) return <View style={tw("flex-1 items-center justify-center bg-paper")}><Loader /></View>;
  if (!session) return <SafeAreaView style={tw("flex-1 bg-paper p-6")}><ScreenHeader title="Workout not found" onBack={() => router.back()} /><Text style={tw("text-sm text-muted")}>This session is no longer on this device.</Text></SafeAreaView>;

  return (
    <SafeAreaView style={tw("flex-1 bg-paper")} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={[tw("flex-1"), { flex: 1 }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[tw("flex-1"), { flex: 1 }]}>
          <ScrollView style={[tw("flex-1"), { flex: 1 }]} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: "row", marginBottom: 18 }}>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => {
                  tapHaptic();
                  router.back();
                }}
                scaleTo={0.94}
                pressableStyle={{ width: 44, height: 44 }}
                style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: colors.control, borderWidth: 1, borderColor: colors.line }}
              >
                <Ionicons name="arrow-back" size={20} color={colors.controlText} />
              </PressableScale>
            </View>

            <Text style={{ marginBottom: 20, color: colors.ink, fontSize: 34, lineHeight: 39, fontWeight: "700", letterSpacing: -1 }}>{workoutHeadline(session)}</Text>

            <Enter index={0}>
              <View>
                <SectionHeader
                  first
                  title="Session progress"
                  right={(
                    <View style={{ borderRadius: 999, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 9, paddingVertical: 5 }}>
                      <Text style={{ color: colors.ink, fontSize: 9, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8 }}>
                        {session.status === "Completed" ? (provider && session.syncStatus === "synced" ? "Synced" : "Saved") : "Live"}
                      </Text>
                    </View>
                  )}
                />
                <Text style={{ marginTop: 8, color: colors.ink, fontSize: 34, lineHeight: 39, fontWeight: "700", letterSpacing: -1, fontVariant: ["tabular-nums"] }}>
                  <ElapsedSeconds startedAt={session.startedAt} endedAt={finiteSessionEnd(session)} />
                </Text>
                <View style={{ marginTop: 14, flexDirection: "row", gap: 8 }}>
                  <ProgressStat label="Sets" value={`${doneSets}/${totalSets}`} colors={colors} />
                  <ProgressStat label="Exercises" value={`${completedExercises}/${exerciseCount}`} colors={colors} />
                  <ProgressStat label="Complete" value={`${totalSets ? Math.round(completionRate * 100) : 0}%`} colors={colors} />
                </View>
                <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(completionRate * 100) }} style={tw("relative mt-4 h-1.5 overflow-hidden rounded-full bg-surface-alt")}>
                  <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: "100%", borderRadius: 999, backgroundColor: colors.success, transformOrigin: "0% 50%" }, completionBarStyle]} />
                </View>
                {totalSets > 0 && doneSets === totalSets ? (
                  <Enter distance={6} style={{ alignSelf: "flex-start" }}>
                    <View style={tw("mt-3 flex-row items-center rounded-full bg-success-surface px-3 py-2")}>
                      <Ionicons name="sparkles-outline" size={14} color={colors.success} />
                      <Text style={tw("ml-1.5 text-xs font-semibold text-ink")}>Every set complete. Nice work.</Text>
                    </View>
                  </Enter>
                ) : null}
              </View>
            </Enter>

            <Enter index={1}>
              <PreviousSessionCard session={previousSplitSession} split={session.split} onPress={() => setShowPrevious(true)} />
            </Enter>

            <SectionHeader title="Exercises" right={<Text style={tw("text-xs font-semibold text-muted")}>{completedExercises}/{exerciseCount} done</Text>} />
            {session.exercises.map((exercise, index) => {
              const exerciseKey = canonicalExerciseKey(exercise);
              const previousExercise = previousSplitSession?.exercises?.find((entry) => canonicalExerciseKey(entry) === exerciseKey);
              return (
                <Enter key={exercise.id} index={Math.min(index + 2, 8)}>
                  <WorkoutExerciseCard
                    sessionId={session.id}
                    sessionStartedAt={session.startedAt}
                    exercise={exercise}
                    record={recordsByName.get(exerciseKey)}
                    previousExercise={previousExercise}
                    updateSet={updateSet}
                    addSet={addSet}
                    removeSet={removeSet}
                    onEdit={editExercise}
                    onSetCompleted={session.status === "In Progress" ? startRest : undefined}
                  />
                </Enter>
              );
            })}

            <Pressable accessibilityRole="button" onPress={() => { tapHaptic(); setEditTarget(null); setExerciseModal(true); }} style={pressable(tw("mb-6 h-14 flex-row items-center justify-center rounded-2xl border border-dashed border-line bg-transparent"))}>
              <Ionicons name="add" size={20} color={colors.controlText} /><Text style={tw("ml-2 text-sm font-semibold text-control-text")}>Add exercise</Text>
            </Pressable>

            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showDetails }} onPress={() => { selectionHaptic(); setShowDetails(!showDetails); }} style={pressable()}>
              <SectionHeader title="Session details" right={<Ionicons name={showDetails ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />} />
            </Pressable>
            {showDetails ? (
              <View style={tw("mb-6 pt-1")}>
                <Text style={tw("mb-2 text-xs font-medium text-muted")}>Bodyweight (kg)</Text>
                <TextInput value={String(session.bodyweightKg ?? "")} onChangeText={(value) => updateSession(sessionId, { bodyweightKg: value })} keyboardType="decimal-pad" placeholder="Optional" placeholderTextColor={colors.muted} style={[tw("mb-4 h-12 rounded-xl border border-line bg-surface-alt px-4 text-sm text-ink"), WEB_INPUT_RESET]} />
                <Text style={tw("mb-2 text-xs font-medium text-muted")}>Session RPE · 1 to 10</Text>
                <TextInput value={String(session.sessionRpe ?? "")} onChangeText={(value) => updateSession(sessionId, { sessionRpe: value })} keyboardType="decimal-pad" placeholder="Optional" placeholderTextColor={colors.muted} style={[tw("mb-4 h-12 rounded-xl border border-line bg-surface-alt px-4 text-sm text-ink"), WEB_INPUT_RESET]} />
                <Text style={tw("mb-2 text-xs font-medium text-muted")}>Energy</Text>
                <View style={tw("mb-4 flex-row gap-2")}>
                  {["Low", "Medium", "High"].map((energy) => {
                    const active = session.energy === energy;
                    return <Pressable key={energy} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => { if (!active) selectionHaptic(); updateSession(sessionId, { energy }); }} style={pressable(tw(`rounded-full px-4 py-2.5 ${active ? "bg-positive-button" : "bg-control"}`))}><Text style={tw(`text-xs font-semibold ${active ? "text-button-text" : "text-control-text"}`)}>{energy}</Text></Pressable>;
                  })}
                </View>
                <Text style={tw("mb-2 text-xs font-medium text-muted")}>Notes</Text>
                <TextInput value={session.notes || ""} onChangeText={(value) => updateSession(sessionId, { notes: value })} multiline placeholder="Anything you want to remember" placeholderTextColor={colors.muted} textAlignVertical="top" style={[tw("min-h-20 rounded-xl border border-line bg-surface-alt px-4 py-3 text-sm text-ink"), WEB_INPUT_RESET]} />
              </View>
            ) : null}
            {provider && session.syncError ? <Text style={tw("mb-4 px-2 text-xs leading-5 text-danger")}>{session.syncError}</Text> : null}
          </ScrollView>

          <View style={tw("shrink-0 px-3 pb-3")}>
            <Glass radius={28} style={{ paddingHorizontal: 12, paddingVertical: 10 }}>
              {restEndsAt ? (
                <RestTimerBar key={restEndsAt} endsAt={restEndsAt} totalSeconds={settings.restSeconds || 90} onEnd={stopRest} colors={colors} />
              ) : null}
              {restNotice ? <Text style={tw("mb-2 text-center text-xs text-muted")}>{restNotice}</Text> : null}
              {session.status === "In Progress" ? (
                <View style={tw("flex-row gap-2.5")}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Start rest timer" onPress={() => { tapHaptic(); startRest(); }} style={pressable(tw("h-14 w-14 items-center justify-center rounded-full bg-control"))}><Ionicons name="timer-outline" size={21} color={colors.controlText} /></Pressable>
                  <PrimaryButton style={tw("flex-1")} title="Finish workout" onPress={completeWorkout} loading={busySync} />
                </View>
              ) : (
                <PrimaryButton title={session.syncStatus === "synced" ? "Back to today" : connected ? `Sync to ${provider}` : "Back to today"} onPress={session.syncStatus === "synced" || !connected ? () => router.replace("/(tabs)") : syncThisWorkout} loading={busySync} />
              )}
            </Glass>
          </View>
        </View>
      </KeyboardAvoidingView>
      <ExerciseModal
        visible={exerciseModal}
        initial={editTarget}
        colors={colors}
        onClose={() => setExerciseModal(false)}
        onSave={saveExercise}
      />
      <PreviousSessionSheet visible={showPrevious} session={previousSplitSession} split={session.split} onClose={() => setShowPrevious(false)} />
      <Celebration trigger={celebrate} />
      <AppDialog
        visible={Boolean(dialog)}
        title={dialog?.title || ""}
        message={dialog?.message || ""}
        onRequestClose={() => setDialog(null)}
        actions={dialog?.actions || []}
      />
    </SafeAreaView>
  );
}
