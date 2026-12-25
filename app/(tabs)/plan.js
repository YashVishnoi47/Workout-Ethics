import { provider } from "workout-sync";
import { ExerciseAnalyticsButton } from "../../components/analytics/ExerciseAnalyticsPanel";
import React, { useMemo, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AppDialog } from "../../components/AppDialog";
import { Box } from "../../components/Box";
import { ExerciseBadge } from "../../components/ExerciseBadge";
import { Enter } from "../../components/Enter";
import { PrimaryButton } from "../../components/PrimaryButton";
import { RoutineEditorModal } from "../../components/RoutineEditorSheet";
import { SchedulePickerModal } from "../../components/SchedulePickerModal";
import { ScreenHeader } from "../../components/ScreenHeader";
import { SearchField } from "../../components/SearchField";
import { SectionHeader } from "../../components/SectionHeader";
import { PressableScale } from "../../components/PressableScale";
import { Loader } from "../../components/Loader";
import { FreezeWhenBlurred } from "../../components/FreezeWhenBlurred";
import { useWorkout } from "../../context/WorkoutContext";
import { WEEKDAYS } from "../../data/defaultPlan";
import { makeId } from "../../lib/utils";
import { getThemeColors } from "../../lib/theme";
import { selectionHaptic } from "../../lib/haptics";
import { useTw } from "../../lib/tw";

function ActionButton({ label, icon, onPress, tone = "light", colors }) {
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} scaleTo={0.94} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 13, borderRadius: 999, backgroundColor: tone === "danger" ? colors.dangerButton : colors.control, borderWidth: tone === "danger" ? 0 : 1, borderColor: colors.line, gap: 6 }}>
      {icon ? <Ionicons name={icon} size={15} color={tone === "danger" ? colors.buttonText : colors.controlText} /> : null}
      <Text style={{ color: tone === "danger" ? colors.buttonText : colors.controlText, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    </PressableScale>
  );
}

function ScheduleCard({ day, routine, today, onPress, colors, index }) {
  return (
    <Enter index={index} distance={7}>
      <PressableScale accessibilityRole="button" accessibilityLabel={`${routine ? "Change" : "Choose"} workout for ${day}`}
        onPress={onPress} scaleTo={0.98}
        style={{ minHeight: 86, borderRadius: 19, backgroundColor: today ? colors.successSurface : colors.surfaceAlt, borderWidth: 1, borderColor: today ? colors.success : colors.line, flexDirection: "row", alignItems: "center", padding: 10, gap: 8 }}>
        <View style={{ width: 43, alignItems: "center", gap: 5 }}>
          <Text style={{ color: today ? colors.success : colors.muted, fontWeight: "800", fontSize: 13, textTransform: "uppercase" }}>{day.slice(0, 3)}</Text>
          {today ? <View style={{ backgroundColor: colors.positiveButton, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 3 }}>
            <Text style={{ color: colors.buttonText, fontSize: 9, fontWeight: "700" }}>TODAY</Text>
          </View> : <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: routine ? colors.success : colors.muted, opacity: routine ? 1 : 0.45 }} />}
        </View>
        <View style={{ width: 1, alignSelf: "stretch", backgroundColor: today ? colors.success : colors.line, opacity: 0.5 }} />
        <ExerciseBadge split={routine?.split || "Rest"} size={46} />
        <Enter key={routine?.id || "rest"} distance={5} style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 16, fontWeight: "700", letterSpacing: -0.3 }}>{routine?.name || "Rest day"}</Text>
          <Text numberOfLines={2} style={{ color: colors.muted, fontSize: 11, marginTop: 4, lineHeight: 15 }}>
            {routine ? `${routine.exercises.length} exercises · ${routine.durationMinutes || "—"} min` : "Recovery and preparation"}
          </Text>
        </Enter>
        <View style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: colors.control }}>
          <Ionicons name={routine ? "chevron-forward" : "add"} size={16} color={colors.controlText} />
        </View>
      </PressableScale>
    </Enter>
  );
}

function PlanScreen() {
  const tw = useTw();
  const { routines, schedule, settings, planSyncStatus, isHydrated, saveRoutine, deleteRoutine, setScheduleDay } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const [dayToEdit, setDayToEdit] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editorInitial, setEditorInitial] = useState(null);
  const [assignNewToDay, setAssignNewToDay] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [search, setSearch] = useState("");
  const pendingCreate = useRef(false);

  const assignedRoutine = (dayIndex) => routines.find((routine) => routine.id === schedule?.[dayIndex]) || null;
  const filteredRoutines = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return routines;
    return routines.filter((routine) => `${routine.name} ${routine.split} ${routine.focus}`.toLowerCase().includes(query));
  }, [routines, search]);

  const openPicker = (dayIndex) => { setDayToEdit(dayIndex); setPickerOpen(true); };

  const createRoutine = (dayIndex = null) => {
    setEditorInitial(null);
    setAssignNewToDay(dayIndex);
    if (pickerOpen) {
      pendingCreate.current = true;
      setPickerOpen(false);
    } else setEditorVisible(true);
  };

  const saveDraft = (routine) => {
    const id = saveRoutine(routine);
    if (assignNewToDay != null) setScheduleDay(assignNewToDay, id);
    setEditorVisible(false);
  };

  const duplicateRoutine = (routine) => {
    saveRoutine({
      ...routine,
      id: null,
      name: `${routine.name} copy`,
      exercises: routine.exercises.map((exercise) => ({ ...exercise, id: makeId("exercise-template") })),
    });
  };

  const syncLabel = provider && planSyncStatus === "synced" ? `Plan synced to ${provider}` : planSyncStatus === "syncing" ? "Syncing your plan" : "Plan saves on this phone";

  if (!isHydrated) return <View style={tw("flex-1 items-center justify-center bg-paper")}><Loader /></View>;

  return (
    <SafeAreaView style={tw("flex-1 bg-paper")} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 22, paddingBottom: 124 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Plan" subtitle="Tap a day to change what you train. Leave any day open for recovery." />

        <SectionHeader first title="Workout schedule" right={<Text style={{ fontSize: 12, color: colors.success, fontWeight: "700" }}>{WEEKDAYS.filter((_, i) => assignedRoutine(i)).length} training days</Text>} />
        <View style={{ gap: 10, marginBottom: 10 }}>
          {WEEKDAYS.map((day, dayIndex) => {
            const routine = assignedRoutine(dayIndex);
            const isToday = dayIndex === new Date().getDay();
            return (
              <ScheduleCard key={day} day={day} routine={routine} today={isToday} colors={colors} index={dayIndex} onPress={() => { selectionHaptic(); openPicker(dayIndex); }} />
            );
          })}
        </View>
        <Text style={tw("mb-2 text-[10px] font-medium text-muted")}>{syncLabel}</Text>

        <SectionHeader title="Routine library" subtitle="Create, copy, and tailor every session." right={<Text style={tw("text-xs font-semibold text-muted")}>{routines.length} routines</Text>} />

        <View style={tw("mb-4")}>
          <SearchField value={search} onChangeText={setSearch} placeholder="Find a routine" />
        </View>

        {filteredRoutines.length ? filteredRoutines.map((routine) => (
          <Box key={routine.id} padding={16} style={{ marginBottom: 16 }}>
            <View style={tw("flex-row items-center justify-between")}>
              <View style={tw("min-w-0 flex-1 flex-row items-center pr-3")}>
                <ExerciseBadge split={routine.split} size={44} />
                <View style={tw("ml-3 min-w-0 flex-1")}>
                  <Text numberOfLines={1} style={tw("text-base font-semibold text-ink")}>{routine.name}</Text>
                  <Text style={tw("mt-1 text-xs text-muted")}>{routine.split}{routine.focus ? ` · ${routine.focus}` : ""} · about {routine.durationMinutes} min</Text>
                </View>
              </View>
              <View style={tw("rounded-full bg-paper px-3 py-1.5 border border-line")}><Text style={tw("text-[10px] font-semibold text-ink")}>{routine.exercises.length} moves</Text></View>
            </View>
            {routine.exercises.length ? (
              <View style={{ marginTop: 10 }}>
                {routine.exercises.slice(0, 4).map((exercise, i) => (
                  <View key={exercise.id || i} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 3 }}>
                    <Text style={[tw("text-xs text-muted"), { flex: 1 }]}>{exercise.name}</Text>
                    <ExerciseAnalyticsButton exercise={exercise} size={28} />
                  </View>
                ))}
                {routine.exercises.length > 4 ? <Text style={[tw("text-xs text-muted"), { marginTop: 5 }]}>+{routine.exercises.length - 4} more · open Edit to view</Text> : null}
              </View>
            ) : <Text style={tw("mt-3 text-xs text-muted")}>No exercises yet. Add them whenever you’re ready.</Text>}
            <View style={tw("mt-4 flex-row gap-2 border-t border-line pt-4")}>
              <ActionButton label="Edit" icon="create-outline" onPress={() => { setEditorInitial(routine); setAssignNewToDay(null); setEditorVisible(true); }} colors={colors} />
              <ActionButton label="Copy" icon="copy-outline" onPress={() => duplicateRoutine(routine)} colors={colors} />
              <ActionButton label="Delete" icon="trash-outline" tone="danger" onPress={() => setDeleteTarget(routine)} colors={colors} />
            </View>
          </Box>
        )) : (
          <View style={tw("mb-6 items-center px-6 py-8")}>
            <Text style={tw("text-base font-semibold text-ink")}>No routines found</Text>
            <Text style={tw("mt-2 text-center text-sm leading-5 text-muted")}>{search ? "Try a different search." : "Create your first routine to start shaping the week."}</Text>
          </View>
        )}

        <PrimaryButton title="Create a routine" onPress={() => createRoutine()} />
      </ScrollView>

      <SchedulePickerModal
        visible={pickerOpen}
        dayName={dayToEdit == null ? "" : WEEKDAYS[dayToEdit]}
        routines={routines}
        currentRoutineId={dayToEdit == null ? null : schedule?.[dayToEdit]}
        onClose={() => setPickerOpen(false)}
        onClosed={() => {
          if (pendingCreate.current) {
            pendingCreate.current = false;
            setEditorVisible(true);
          }
        }}
        onSelect={(routineId) => { setScheduleDay(dayToEdit, routineId); setPickerOpen(false); }}
        onCreate={() => createRoutine(dayToEdit)}
      />
      <RoutineEditorModal
        visible={editorVisible}
        initial={editorInitial}
        assignDayName={assignNewToDay == null ? "" : WEEKDAYS[assignNewToDay]}
        onClose={() => setEditorVisible(false)}
        onSave={saveDraft}
      />
      <AppDialog
        visible={Boolean(deleteTarget)}
        title="Delete this routine?"
        message={deleteTarget ? `${deleteTarget.name} will be removed from the library. Any days assigned to it will become rest days. Past workouts stay in your history.` : ""}
        onRequestClose={() => setDeleteTarget(null)}
        actions={[
          { label: "Keep routine", onPress: () => setDeleteTarget(null) },
          { label: "Delete", tone: "danger", onPress: () => { deleteRoutine(deleteTarget.id); setDeleteTarget(null); } },
        ]}
      />
    </SafeAreaView>
  );
}

const MemoizedPlanScreen = React.memo(PlanScreen);

function PlanScreenRoute() {
  return <FreezeWhenBlurred><MemoizedPlanScreen /></FreezeWhenBlurred>;
}

export default React.memo(PlanScreenRoute);
