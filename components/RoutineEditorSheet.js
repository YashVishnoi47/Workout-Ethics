import { ExerciseAnalyticsButton } from "./analytics/ExerciseAnalyticsPanel";
import React, { useEffect, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { LinearTransition, useReducedMotion } from "react-native-reanimated";
import { PrimaryButton } from "./PrimaryButton";
import { PressableScale } from "./PressableScale";
import { Box } from "./Box";
import { ExerciseBadge } from "./ExerciseBadge";
import { ExerciseLibraryBrowser } from "./ExerciseLibraryBrowser";
import { AppSheet } from "./AppSheet";
import { makeId } from "../lib/utils";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { pressable, useTw } from "../lib/tw";

const SPLIT_SUGGESTIONS = ["Push", "Pull", "Legs", "Upper", "Lower", "Full Body", "Custom"];
const ROUTINE_LAYOUT = LinearTransition.duration(220);

function makeDraft(routine) {
  if (!routine) return { id: null, name: "", split: "Push", focus: "", durationMinutes: "45", exercises: [] };
  return {
    ...routine,
    durationMinutes: String(routine.durationMinutes || 45),
    exercises: (routine.exercises || []).map((exercise) => ({
      ...exercise,
      sets: String(exercise.sets || 3),
      repsMin: String(exercise.repsMin || 8),
      repsMax: String(exercise.repsMax || 12),
    })),
  };
}

function Field({ label, value, onChangeText, placeholder, keyboardType = "default", style }) {
  const tw = useTw();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  return (
    <View style={style}>
      <Text style={tw("mb-1.5 text-xs font-semibold text-muted")}>{label}</Text>
      <TextInput
        value={String(value ?? "")}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        selectTextOnFocus={keyboardType !== "default"}
        style={[tw("h-12 rounded-2xl border border-line bg-surface-alt px-3.5 text-sm text-ink"), Platform.OS === "web" ? { outlineStyle: "none" } : null]}
      />
    </View>
  );
}

// Same export name and props as the previous full-screen modal — it now rides
// on the shared glass bottom sheet.
export function RoutineEditorModal({ visible, initial, onClose, onSave, assignDayName }) {
  const reduceMotion = useReducedMotion();
  const tw = useTw();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const [draft, setDraft] = useState(() => makeDraft(initial));
  const [error, setError] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(true);

  useEffect(() => {
    if (!visible) return;
    setDraft(makeDraft(initial));
    setError("");
    setLibraryOpen(true);
  }, [visible, initial]);

  const updateRoutine = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const updateExercise = (index, patch) => setDraft((current) => ({
    ...current,
    exercises: current.exercises.map((exercise, exerciseIndex) => exerciseIndex === index ? { ...exercise, ...patch } : exercise),
  }));
  const addExercise = (selection) => {
    setDraft((current) => ({
      ...current,
      exercises: [...current.exercises, {
        id: makeId("exercise-template"),
        name: selection.name,
        muscleGroup: selection.muscleGroup || "Other",
        catalogId: selection.catalogId || null,
        sets: String(selection.sets || 3),
        repsMin: String(selection.repsMin || 8),
        repsMax: String(selection.repsMax || 12),
      }],
    }));
    setError("");
  };
  const moveExercise = (index, direction) => setDraft((current) => {
    const target = index + direction;
    if (target < 0 || target >= current.exercises.length) return current;
    const exercises = [...current.exercises];
    [exercises[index], exercises[target]] = [exercises[target], exercises[index]];
    return { ...current, exercises };
  });

  const save = () => {
    if (!draft.name.trim()) return setError("Add a name for this routine.");
    if (!draft.split.trim()) return setError("Add a split label, or use a suggestion below.");
    if (draft.exercises.some((exercise) => !exercise.name.trim())) return setError("Name each exercise or remove any empty exercise row.");
    try {
      const exercises = draft.exercises.map((exercise) => {
        const sets = Number(exercise.sets);
        const repsMin = Number(exercise.repsMin);
        const repsMax = Number(exercise.repsMax);
        if (!Number.isInteger(sets) || sets < 1 || sets > 30) throw new Error("Sets must be a whole number from 1 to 30.");
        if (!Number.isInteger(repsMin) || !Number.isInteger(repsMax) || repsMin < 1 || repsMax < repsMin || repsMax > 100) {
          throw new Error("Use a rep range from 1 to 100, with the maximum at least as high as the minimum.");
        }
        return { ...exercise, name: exercise.name.trim(), muscleGroup: exercise.muscleGroup.trim() || "Other", sets, repsMin, repsMax };
      });
      const durationMinutes = Number(draft.durationMinutes || 45);
      if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) throw new Error("Duration must be between 1 and 600 minutes.");
      onSave({ ...draft, name: draft.name.trim(), split: draft.split.trim(), focus: draft.focus.trim(), durationMinutes, exercises });
    } catch (validationError) {
      setError(validationError.message || "Check the routine details and try again.");
    }
  };

  return (
    <AppSheet
      visible={visible}
      title={initial ? "Edit routine" : "New routine"}
      subtitle={assignDayName ? `This routine will be assigned to ${assignDayName}.` : "Set targets now; tune weight and reps while training."}
      onClose={onClose}
      footer={<PrimaryButton title={initial ? "Save routine" : "Create routine"} onPress={save} />}
    >
      <Field label="Routine name" value={draft.name} onChangeText={(name) => updateRoutine({ name })} placeholder="e.g. Legs strength" />
      <Field style={tw("mt-4")} label="Split / focus label" value={draft.split} onChangeText={(split) => updateRoutine({ split })} placeholder="e.g. Legs, Arms, Conditioning" />
      <View style={tw("mt-3 flex-row flex-wrap gap-2")}>
        {SPLIT_SUGGESTIONS.map((split) => (
          <Pressable key={split} accessibilityRole="button" accessibilityState={{ selected: draft.split === split }} onPress={() => updateRoutine({ split })} style={pressable(tw(`rounded-full px-3 py-2 ${draft.split === split ? "bg-positive-button" : "bg-control"}`))}>
            <Text style={tw(`text-[11px] font-medium ${draft.split === split ? "text-button-text" : "text-control-text"}`)}>{split}</Text>
          </Pressable>
        ))}
      </View>
      <Field style={tw("mt-4")} label="Session focus (optional)" value={draft.focus} onChangeText={(focus) => updateRoutine({ focus })} placeholder="e.g. Quads and calves" />
      <Field style={tw("mt-4")} label="Estimated duration · minutes" value={draft.durationMinutes} onChangeText={(durationMinutes) => updateRoutine({ durationMinutes })} keyboardType="number-pad" />

      <View style={tw("mb-1 mt-8 flex-row items-end justify-between")}>
        <View>
          <Text style={tw("text-lg font-semibold text-ink")}>Exercises</Text>
          <Text style={tw("mt-1 text-xs text-muted")}>{draft.exercises.length ? `${draft.exercises.length} in this routine` : "Add your first exercise below"}</Text>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        {draft.exercises.map((exercise, index) => (
          <Animated.View key={exercise.id} layout={Platform.OS === "web" || reduceMotion ? undefined : ROUTINE_LAYOUT}>
          <Box padding={14}>
            <View style={tw("mb-3 flex-row items-center justify-between")}>
              <View style={tw("min-w-0 flex-1 flex-row items-center pr-3")}>
                <ExerciseBadge name={exercise.name} muscleGroup={exercise.muscleGroup} size={38} />
                <View style={tw("ml-3 min-w-0 flex-1")}>
                  <Text numberOfLines={1} style={tw("text-sm font-semibold text-ink")}>{exercise.name || "Choose from the library below"}</Text>
                  <Text style={tw("mt-0.5 text-[10px] font-medium text-muted")}>{exercise.muscleGroup || "Other"}{exercise.catalogId ? " · linked to history" : " · custom"}</Text>
                </View>
              </View>
              <View style={tw("flex-row items-center gap-1.5")}>
                <PressableScale accessibilityRole="button" accessibilityLabel="Move exercise up" disabled={index === 0} onPress={() => moveExercise(index, -1)} scaleTo={0.92} style={tw(`h-9 w-9 items-center justify-center rounded-full bg-control ${index === 0 ? "opacity-30" : ""}`)}>
                  <Ionicons name="chevron-up" size={16} color={colors.controlText} />
                </PressableScale>
                <PressableScale accessibilityRole="button" accessibilityLabel="Move exercise down" disabled={index === draft.exercises.length - 1} onPress={() => moveExercise(index, 1)} scaleTo={0.92} style={tw(`h-9 w-9 items-center justify-center rounded-full bg-control ${index === draft.exercises.length - 1 ? "opacity-30" : ""}`)}>
                  <Ionicons name="chevron-down" size={16} color={colors.controlText} />
                </PressableScale>
                <PressableScale accessibilityRole="button" accessibilityLabel="Remove exercise" onPress={() => setDraft((current) => ({ ...current, exercises: current.exercises.filter((_, itemIndex) => itemIndex !== index) }))} scaleTo={0.92} style={tw("h-9 w-9 items-center justify-center rounded-full bg-danger-button")}>
                  <Ionicons name="trash-outline" size={15} color={colors.buttonText} />
                </PressableScale>
              </View>
            </View>
            {!exercise.catalogId ? <Field label="Muscle group" value={exercise.muscleGroup} onChangeText={(muscleGroup) => updateExercise(index, { muscleGroup })} placeholder="e.g. Quads" /> : null}
            {exercise.name ? <View style={{ alignSelf: "flex-end", marginTop: 6 }}><ExerciseAnalyticsButton exercise={exercise} size={32} /></View> : null}
            <View style={tw("mt-3 flex-row gap-2")}>
              <Field style={tw("flex-1")} label="Sets" value={exercise.sets} onChangeText={(sets) => updateExercise(index, { sets })} keyboardType="number-pad" />
              <Field style={tw("flex-1")} label="Rep min" value={exercise.repsMin} onChangeText={(repsMin) => updateExercise(index, { repsMin })} keyboardType="number-pad" />
              <Field style={tw("flex-1")} label="Rep max" value={exercise.repsMax} onChangeText={(repsMax) => updateExercise(index, { repsMax })} keyboardType="number-pad" />
            </View>
          </Box>
          </Animated.View>
        ))}
      </View>

      <View style={tw("mt-4 rounded-[22px] border border-dashed border-line")}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: libraryOpen }} onPress={() => setLibraryOpen((open) => !open)} style={pressable(tw("flex-row items-center justify-between px-4 py-4"))}>
          <View style={tw("flex-1 pr-3")}>
            <Text style={tw("text-sm font-semibold text-ink")}>Add exercise</Text>
            <Text style={tw("mt-1 text-xs leading-5 text-muted")}>Search push, pull and leg exercises. Each result shows whether you have logged it before.</Text>
          </View>
          <Ionicons name={libraryOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
        </Pressable>
        {libraryOpen ? <View style={tw("px-3 pb-3")}><ExerciseLibraryBrowser onSelect={addExercise} /></View> : null}
      </View>
      {error ? <Text accessibilityRole="alert" style={tw("mt-4 rounded-xl border border-line bg-surface-alt px-4 py-3 text-sm font-medium leading-5 text-ink")}>{error}</Text> : null}
    </AppSheet>
  );
}
