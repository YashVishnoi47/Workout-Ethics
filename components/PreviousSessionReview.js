import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppSheet } from "./AppSheet";
import { boxStyle } from "./Box";
import { ExerciseBadge } from "./ExerciseBadge";
import { PressableScale } from "./PressableScale";
import { ExerciseAnalyticsButton } from "./analytics/ExerciseAnalyticsPanel";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { tapHaptic } from "../lib/haptics";
import { getThemeColors } from "../lib/theme";
import { formatDate } from "../lib/utils";

const cleanNumber = (value) => {
  const number = Number(value) || 0;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
};

function totals(session) {
  const exercises = session?.exercises || [];
  const sets = exercises.reduce((sum, exercise) => sum + (exercise.sets?.length || 0), 0);
  const completed = exercises.reduce((sum, exercise) => sum + (exercise.sets || []).filter((set) => set.completed).length, 0);
  return { exercises: exercises.length, sets, completed };
}

function splitLabel(split) {
  const value = String(split || "workout");
  if (value.toLowerCase() === "legs") return "Leg";
  if (value.toLowerCase() === "other" || value.toLowerCase() === "workout") return "Workout";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function durationLabel(session) {
  if (session?.durationMinutes) return `${session.durationMinutes} min`;
  if (session?.startedAt && session?.endedAt) {
    const minutes = Math.max(1, Math.round((new Date(session.endedAt) - new Date(session.startedAt)) / 60000));
    return `${minutes} min`;
  }
  return "Duration not logged";
}

function setWeight(set, unit) {
  return set.weightKg === "" || set.weightKg == null ? "BW" : `${cleanNumber(set.weightKg)} ${unit}`;
}

function SheetStat({ label, value, colors }) {
  return (
    <View style={[boxStyle(colors, { padding: 0 }), { flex: 1, paddingHorizontal: 10, paddingVertical: 11, borderRadius: 16 }]}>
      <Text style={{ color: colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 0.9, textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ marginTop: 4, color: colors.ink, fontSize: 14, fontWeight: "700" }}>{value}</Text>
    </View>
  );
}

export function PreviousSessionCard({ session, split, onPress }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const summary = totals(session);
  const label = `Last ${splitLabel(split)} Day`;

  if (!session) {
    return (
      <View style={[boxStyle(colors, { padding: 14 }), { marginBottom: 18 }]}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <ExerciseBadge split={split} size={38} />
          <View style={{ marginLeft: 11, flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" }}>{label}</Text>
            <Text style={{ marginTop: 3, color: colors.ink, fontSize: 14, fontWeight: "700" }}>No previous session</Text>
            <Text style={{ marginTop: 2, color: colors.muted, fontSize: 11 }}>Today becomes your baseline.</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Review last ${split} day from ${formatDate(session.startedAt)}`}
      onPress={() => {
        tapHaptic();
        onPress?.();
      }}
      scaleTo={0.982}
      pressableStyle={{ marginBottom: 18 }}
      style={boxStyle(colors, { padding: 14 })}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <ExerciseBadge split={split} size={38} />
        <View style={{ marginLeft: 11, flex: 1, paddingRight: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" }}>{label}</Text>
          <Text style={{ marginTop: 3, color: colors.ink, fontSize: 14, fontWeight: "700" }}>{formatDate(session.startedAt)}</Text>
          <Text numberOfLines={1} style={{ marginTop: 2, color: colors.muted, fontSize: 11 }}>
            {durationLabel(session)} · {summary.exercises} exercises · {summary.completed}/{summary.sets} sets
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </View>
    </PressableScale>
  );
}

export function PreviousSessionSheet({ visible, session, split, onClose }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const unit = settings.weightUnit || "kg";
  const summary = totals(session);

  return (
    <AppSheet visible={visible} title={`Last ${splitLabel(split)} Day`} subtitle={session ? `${formatDate(session.startedAt)} · review before you lift` : "No previous session"} onClose={onClose}>
      {session ? (
        <>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
            <SheetStat label="Duration" value={durationLabel(session)} colors={colors} />
            <SheetStat label="Exercises" value={summary.exercises} colors={colors} />
            <SheetStat label="Sets" value={`${summary.completed}/${summary.sets}`} colors={colors} />
          </View>
          {(session.exercises || []).map((exercise) => (
            <View key={exercise.id} style={[boxStyle(colors, { padding: 0 }), { marginBottom: 12, overflow: "hidden", paddingHorizontal: 14, paddingVertical: 12 }]}>
              <View style={{ marginBottom: 8, flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                <Text style={{ flex: 1, paddingRight: 10, color: colors.ink, fontSize: 14, fontWeight: "700" }}>{exercise.name}</Text>
                <Text style={{ color: colors.muted, fontSize: 10, fontWeight: "600" }}>{exercise.muscleGroup}</Text>
                <View style={{ marginLeft: 8 }}><ExerciseAnalyticsButton exercise={exercise} size={30} /></View>
              </View>
              {(exercise.sets || []).map((set, index) => (
                <View key={set.id} style={{ minHeight: 34, flexDirection: "row", alignItems: "center", borderTopWidth: index ? 1 : 0, borderTopColor: colors.line }}>
                  <Text style={{ width: 25, color: colors.muted, fontSize: 11, fontWeight: "700" }}>{set.setNumber}</Text>
                  <Text style={{ flex: 1, color: colors.ink, fontSize: 12, fontWeight: "600" }}>
                    {setWeight(set, unit)} × {set.reps || "—"}
                    {set.effort && set.effort !== "No failure" ? <Text style={{ color: colors.muted, fontWeight: "400" }}> · {set.effort === "Failure" ? "failure" : "close"}</Text> : null}
                  </Text>
                  <Text style={{ marginRight: 8, color: colors.muted, fontSize: 10 }}>{set.setType || "Working"}</Text>
                  <Ionicons name={set.completed ? "checkmark-circle" : "ellipse-outline"} size={14} color={set.completed ? colors.ink : colors.muted} />
                </View>
              ))}
            </View>
          ))}
        </>
      ) : (
        <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>Complete this session and it will become the reference for your next {split} day.</Text>
      )}
    </AppSheet>
  );
}
