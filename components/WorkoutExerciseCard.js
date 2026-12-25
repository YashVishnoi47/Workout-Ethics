import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { selectionHaptic, tapHaptic } from "../lib/haptics";
import { getThemeColors } from "../lib/theme";
import { AppDialog } from "./AppDialog";
import { Box } from "./Box";
import { Enter } from "./Enter";
import { ExerciseBadge } from "./ExerciseBadge";
import { SetEditorSheet } from "./SetEditorSheet";
import SetRow from "./SetRow";
import { pressable, useTw } from "../lib/tw";
import { CameraRepTrigger, CameraRepModal } from "../features/cameraRepCounter";
import { EASE_OUT } from "../lib/animation";
import { ExerciseAnalyticsButton } from "./analytics/ExerciseAnalyticsPanel";

const cleanNumber = (value) => {
  const number = Number(value) || 0;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
};

function previousSummary(previousExercise, unit) {
  const completed = (previousExercise?.sets || []).filter((set) => set.completed);
  if (!completed.length) return "";
  const top = completed.reduce((best, set) => {
    const weight = Number(set.weightKg) || 0;
    const bestWeight = Number(best?.weightKg) || 0;
    if (!best || weight > bestWeight || (weight === bestWeight && Number(set.reps) > Number(best.reps))) return set;
    return best;
  }, null);
  const weight = top?.weightKg === "" || top?.weightKg == null ? "BW" : `${cleanNumber(top?.weightKg)} ${unit}`;
  return `Last time ${weight} × ${top?.reps || "—"} · ${completed.length} set${completed.length === 1 ? "" : "s"}`;
}

function WorkoutExerciseCard({ sessionId, sessionStartedAt, exercise, record, previousExercise, updateSet, addSet, removeSet, onEdit, onSetCompleted }) {
  const tw = useTw();
  const done = exercise.sets.filter((set) => set.completed).length;
  const isComplete = exercise.sets.length > 0 && done === exercise.sets.length;
  const completion = exercise.sets.length ? done / exercise.sets.length : 0;
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(completion);
  useEffect(() => {
    progress.set(reducedMotion ? completion : withTiming(completion, { duration: 240, easing: EASE_OUT }));
  }, [completion, reducedMotion, progress]);
  const progressStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.get() }],
  }));
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const unit = settings.weightUnit || "kg";
  const [dialog, setDialog] = useState(null);
  const [cameraProfile, setCameraProfile] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [editingSetId, setEditingSetId] = useState(null);
  const editingSetRef = useRef(null);
  const editingSet = exercise.sets.find((set) => set.id === editingSetId);
  if (editingSet) editingSetRef.current = editingSet;
  const sheetSet = editingSet || editingSetRef.current;
  const nextSetId = exercise.sets.find((set) => !set.completed)?.id;
  const lastSummary = previousSummary(previousExercise, unit);
  const hasWeightPR = Number(record?.weightPR) > 0;
  const isSessionRecord = record?.weightPRDate && record.weightPRDate === sessionStartedAt;

  const confirmRemoveSet = (set) => setDialog({
    title: "Remove this set?",
    message: `Set ${set.setNumber} will be removed from ${exercise.name}.`,
    confirmLabel: "Remove set",
    onConfirm: () => removeSet(sessionId, exercise.id, set.id),
  });

  const openEditor = useCallback((set) => setEditingSetId(set.id), []);
  const closeEditor = useCallback(() => setEditingSetId(null), []);

  return (
    <Box padding={16} style={{ marginBottom: 12 }}>
      <View style={tw("flex-row items-center justify-between")}>
        <View style={tw("min-w-0 flex-1 flex-row items-center pr-3")}>
          <ExerciseBadge name={exercise.name} muscleGroup={exercise.muscleGroup} size={44} />
          <View style={tw("ml-3 min-w-0 flex-1")}>
            <Text style={tw("text-lg font-semibold leading-6 text-ink")}>{exercise.name}</Text>
            <Text style={tw("mt-0.5 text-xs text-muted")}>{exercise.muscleGroup} · {done}/{exercise.sets.length} sets done</Text>
            <View style={{ marginTop: 8, height: 3, borderRadius: 2, backgroundColor: colors.surfaceAlt, overflow: "hidden" }}>
              <Animated.View style={[{ width: "100%", height: "100%", backgroundColor: colors.success, borderRadius: 2, transformOrigin: "0% 50%" }, progressStyle]} />
            </View>
          </View>
        </View>
        <View style={tw("flex-row items-center gap-2")}>
          <CameraRepTrigger
            exercise={exercise}
            onPress={(profile) => {
              setCameraProfile(profile);
              setCameraOpen(true);
            }}
          />
          {isComplete ? (
            <Enter distance={5}>
              <View style={tw("h-8 w-8 items-center justify-center rounded-full bg-positive-button")}>
                <Ionicons name="checkmark" size={15} color={colors.buttonText} />
              </View>
            </Enter>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${exercise.name}`}
            onPress={() => {
              tapHaptic();
              onEdit(exercise);
            }}
            hitSlop={6}
            style={pressable(tw("h-10 w-10 items-center justify-center rounded-full bg-control"))}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.controlText} />
          </Pressable>
        </View>
      </View>

      <View style={tw("mt-3 flex-row items-center")}>
        <View style={tw("h-8 w-8 items-center justify-center rounded-full bg-surface-alt")}>
          <Ionicons name="trophy-outline" size={15} color={colors.ink} />
        </View>
        <View style={tw("ml-2.5 min-w-0 flex-1 flex-row items-center pr-2")}>
          <Text style={tw("text-xs font-medium text-muted")}>PR · </Text>
          {hasWeightPR ? (
            <Text numberOfLines={1} style={tw("text-xs font-semibold text-ink")}>
              {cleanNumber(record.weightPR)} {unit} × {record.weightPRReps}
            </Text>
          ) : (
            <Text numberOfLines={1} style={tw("text-xs font-medium text-muted")}>No weighted record yet</Text>
          )}
        </View>
        {isSessionRecord ? (
          <View style={tw("rounded-full bg-positive-button px-2.5 py-1.5")}>
            <Text style={tw("text-[8px] font-bold uppercase tracking-[0.8px] text-button-text")}>New</Text>
          </View>
        ) : null}
        <ExerciseAnalyticsButton exercise={exercise} size={32} />
      </View>

      {lastSummary ? <Text style={tw("mt-2 text-[11px] font-medium text-muted")}>{lastSummary}</Text> : null}

      <View style={tw("mt-3 border-t border-line")}>
        {exercise.sets.map((set, index) => (
          <View key={set.id} style={index ? tw("border-t border-line") : undefined}>
            <SetRow
              set={set}
              isNext={set.id === nextSetId}
              onOpen={openEditor}
            />
          </View>
        ))}
        <View style={exercise.sets.length ? tw("border-t border-line") : undefined}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add a set to ${exercise.name}`}
            onPress={() => {
              selectionHaptic();
              addSet(sessionId, exercise.id);
            }}
            style={({ pressed }) => [
              tw("min-h-12 flex-row items-center justify-center"),
              pressed ? { backgroundColor: colors.surfaceAlt, borderRadius: 14 } : null,
            ]}
          >
            <Ionicons name="add" size={17} color={colors.controlText} />
            <Text style={tw("ml-1.5 text-sm font-semibold text-control-text")}>Add set</Text>
          </Pressable>
        </View>
      </View>

      {sheetSet ? (
        <SetEditorSheet
          visible={Boolean(editingSet)}
          set={sheetSet}
          exercise={exercise}
          previousExercise={previousExercise}
          setCount={exercise.sets.length}
          completesExercise={!sheetSet.completed && done === exercise.sets.length - 1}
          onClose={closeEditor}
          onUpdate={(patch) => updateSet(sessionId, exercise.id, sheetSet.id, patch)}
          onCompleted={onSetCompleted}
          onRemove={() => confirmRemoveSet(sheetSet)}
        />
      ) : null}

      {cameraProfile ? (
        <CameraRepModal
          visible={cameraOpen}
          exerciseName={exercise.name}
          profile={cameraProfile}
          onApplyReps={(reps) => {
            const targetSetId = nextSetId ?? exercise.sets[exercise.sets.length - 1]?.id;
            if (targetSetId) updateSet(sessionId, exercise.id, targetSetId, { reps });
          }}
          onClose={() => setCameraOpen(false)}
        />
      ) : null}

      <AppDialog
        visible={Boolean(dialog)}
        title={dialog?.title || ""}
        message={dialog?.message || ""}
        onRequestClose={() => setDialog(null)}
        actions={[
          { label: "Keep", onPress: () => setDialog(null) },
          { label: dialog?.confirmLabel || "Remove", tone: "danger", onPress: () => { dialog?.onConfirm?.(); setDialog(null); } },
        ]}
      />
    </Box>
  );
}

export default React.memo(WorkoutExerciseCard);
