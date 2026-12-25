import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { commitHaptic } from "../lib/haptics";
import { useTw } from "../lib/tw";
import { AppSheet } from "./AppSheet";
import { ExerciseBadge } from "./ExerciseBadge";
import { PressableScale } from "./PressableScale";

function OptionRow({ active, badge, title, subtitle, onPress }) {
  const tw = useTw();
  const colors = getThemeColors(useWorkoutSettings().theme);
  return (
    <PressableScale accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      scaleTo={0.98} style={{ minHeight: 72, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: active ? colors.positiveButton : colors.line, backgroundColor: active ? colors.positiveButton : colors.control, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={tw("min-w-0 flex-1 flex-row items-center pr-3")}>
          {badge}
          <View style={tw("ml-3 min-w-0 flex-1")}>
            <Text numberOfLines={1} style={tw(`text-sm font-semibold ${active ? "text-button-text" : "text-control-text"}`)}>{title}</Text>
            <Text numberOfLines={1} style={tw(`mt-0.5 text-xs ${active ? "text-button-text" : "text-control-text"}`)}>{subtitle}</Text>
          </View>
        </View>
        <Ionicons name={active ? "checkmark-circle" : "ellipse-outline"} size={22} color={active ? colors.buttonText : colors.controlText} />
    </PressableScale>
  );
}

export function SchedulePickerModal({ visible, dayName, routines, currentRoutineId, onClose, onClosed, onSelect, onCreate }) {
  const tw = useTw();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const chooseRoutine = (routineId) => {
    if (routineId !== currentRoutineId) commitHaptic();
    onSelect(routineId);
  };
  return (
    <AppSheet visible={visible} title={dayName || "Choose a day"} subtitle="Pick a routine or schedule recovery." onClose={onClose} onClosed={onClosed}>
      <View style={{ gap: 10 }}>
        <OptionRow
          active={currentRoutineId == null}
          badge={<ExerciseBadge split="Rest" size={40} />}
          title="Rest day"
          subtitle="No planned workout"
          onPress={() => chooseRoutine(null)}
        />
        {routines.map((routine) => (
          <OptionRow
            key={routine.id}
            active={currentRoutineId === routine.id}
            badge={<ExerciseBadge split={routine.split} size={40} />}
            title={routine.name}
            subtitle={`${routine.split} · ${routine.exercises?.length || 0} exercises`}
            onPress={() => chooseRoutine(routine.id)}
          />
        ))}
      </View>
      <PressableScale accessibilityRole="button" onPress={onCreate} pressableStyle={tw("mt-4")} scaleTo={0.96} style={tw("h-14 flex-row items-center justify-center rounded-full bg-positive-button")}>
        <Ionicons name="add" size={19} color={colors.buttonText} />
        <Text style={tw("ml-2 text-sm font-semibold text-button-text")}>Create a routine for {dayName || "this day"}</Text>
      </PressableScale>
    </AppSheet>
  );
}
