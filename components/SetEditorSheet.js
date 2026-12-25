import React, { useState } from "react";
import { Platform, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppSheet } from "./AppSheet";
import { PressableScale } from "./PressableScale";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { selectionHaptic, successHaptic, tapHaptic, toggleHaptic } from "../lib/haptics";
import { getThemeColors } from "../lib/theme";

const EFFORTS = ["No failure", "Close to failure", "Failure"];
const SET_TYPES = ["Working", "Warm-up", "Drop"];
const REP_PRESETS = [6, 8, 10, 12];
const WEB_INPUT_RESET = Platform.OS === "web" ? { outlineStyle: "none" } : null;

const cleanNumber = (value) => {
  const number = Number(value) || 0;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
};

const decimalText = (value) => {
  const normalized = String(value).replace(",", ".").replace(/[^0-9.]/g, "");
  const parts = normalized.split(".");
  return parts.length > 1 ? `${parts[0]}.${parts.slice(1).join("")}` : normalized;
};

const integerText = (value) => String(value).replace(/[^0-9]/g, "");

function ValueStepper({ label, value, onChangeText, step, minimum, maximum, keyboardType, decimal, colors }) {
  const [focused, setFocused] = useState(false);
  const tick = (direction) => {
    const current = Number(value);
    const base = value !== "" && Number.isFinite(current) ? current : minimum;
    const next = Math.max(minimum, Math.min(maximum, base + step * direction));
    const precision = Number.isInteger(step) ? 0 : 1;
    const nextText = String(Number(next.toFixed(precision)));
    if (nextText !== String(value)) {
      selectionHaptic();
      onChangeText(nextText);
    }
  };

  const stepButton = (direction) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${direction > 0 ? "Increase" : "Decrease"} ${label}`}
      onPress={() => tick(direction)}
      scaleTo={0.92}
      pressableStyle={{ width: 38, height: "100%" }}
      style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: colors.control }}
    >
      <Ionicons name={direction > 0 ? "add" : "remove"} size={21} color={colors.controlText} />
    </PressableScale>
  );

  return (
    <View style={{ flex: 1 }}>
      <Text style={{ marginBottom: 7, color: colors.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" }}>{label}</Text>
      <View style={{ height: 72, flexDirection: "row", alignItems: "center", overflow: "hidden", borderRadius: 20, borderCurve: "continuous", backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: focused ? colors.ink : colors.line }}>
        {stepButton(-1)}
        <TextInput
          accessibilityLabel={label}
          value={value == null ? "" : String(value)}
          onChangeText={(text) => onChangeText(decimal ? decimalText(text) : integerText(text))}
          keyboardType={keyboardType}
          returnKeyType="done"
          selectTextOnFocus
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[{ minWidth: 0, flex: 1, height: "100%", paddingHorizontal: 0, textAlign: "center", color: colors.ink, fontSize: 23, fontWeight: "700", fontVariant: ["tabular-nums"] }, WEB_INPUT_RESET]}
        />
        {stepButton(1)}
      </View>
    </View>
  );
}

function OptionPills({ label, options, value, onSelect, colors }) {
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={{ marginBottom: 8, color: colors.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((option) => {
          const active = value === option;
          return (
            <PressableScale
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${label}: ${option}`}
              onPress={() => {
                if (!active) selectionHaptic();
                onSelect(option);
              }}
              scaleTo={0.95}
              style={{
                minHeight: 38,
                justifyContent: "center",
                borderRadius: 999,
                paddingHorizontal: 13,
                backgroundColor: active ? colors.positiveButton : colors.control,
              }}
            >
              <Text style={{ color: active ? colors.buttonText : colors.controlText, fontSize: 11, fontWeight: "600" }}>{option}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

export function SetEditorSheet({ visible, set, exercise, previousExercise, setCount, completesExercise, onClose, onUpdate, onCompleted, onRemove }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  if (!set) return null;

  const unit = settings.weightUnit || "kg";
  const previousSet = previousExercise?.sets?.find((entry) => entry.setNumber === set.setNumber) || previousExercise?.sets?.[previousExercise.sets.length - 1];
  const previousText = previousSet ? `${previousSet.weightKg === "" || previousSet.weightKg == null ? "BW" : `${cleanNumber(previousSet.weightKg)} ${unit}`} × ${previousSet.reps || "—"}` : "";
  const completed = Boolean(set.completed);

  const toggleComplete = () => {
    const next = !completed;
    onUpdate({ completed: next });
    if (next) {
      if (completesExercise) successHaptic();
      else toggleHaptic(true);
      onCompleted?.();
      onClose();
    } else {
      toggleHaptic(false);
    }
  };

  const removeSet = () => {
    tapHaptic();
    onClose();
    setTimeout(() => onRemove?.(), 180);
  };

  const footer = (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {setCount > 1 ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Remove set ${set.setNumber}`}
          onPress={removeSet}
          scaleTo={0.94}
          pressableStyle={{ width: 56 }}
          style={{ height: 56, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: colors.dangerButton }}
        >
          <Ionicons name="trash-outline" size={19} color={colors.buttonText} />
        </PressableScale>
      ) : null}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={completed ? `Set ${set.setNumber} completed. Activate to mark incomplete.` : `Complete set ${set.setNumber}`}
        accessibilityState={{ checked: completed }}
        onPress={toggleComplete}
        scaleTo={0.965}
        pressableStyle={{ flex: 1 }}
        style={{
          height: 56,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          backgroundColor: completed ? colors.button : colors.positiveButton,
        }}
      >
        <Ionicons name={completed ? "checkmark-circle" : "checkmark"} size={19} color={colors.buttonText} />
        <Text style={{ marginLeft: 8, color: colors.buttonText, fontSize: 15, fontWeight: "700" }}>{completed ? "Completed · undo" : "Complete set"}</Text>
      </PressableScale>
    </View>
  );

  return (
    <AppSheet visible={visible} title={`Set ${set.setNumber}`} subtitle={`${exercise?.name || "Exercise"} · changes save automatically`} onClose={onClose} footer={footer}>
      {previousText ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Use last time, ${previousText}`}
          onPress={() => {
            selectionHaptic();
            onUpdate({ weightKg: previousSet.weightKg ?? "", reps: previousSet.reps });
          }}
          scaleTo={0.985}
          pressableStyle={{ marginBottom: 16 }}
          style={{ flexDirection: "row", alignItems: "center", borderRadius: 16, borderCurve: "continuous", backgroundColor: colors.control, paddingHorizontal: 14, paddingVertical: 12 }}
        >
          <Ionicons name="time-outline" size={16} color={colors.controlText} />
          <Text style={{ marginLeft: 8, flex: 1, color: colors.controlText, fontSize: 12, fontWeight: "500" }}>Last time <Text style={{ color: colors.controlText, fontWeight: "700" }}>{previousText}</Text></Text>
          <Ionicons name="arrow-up-outline" size={14} color={colors.controlText} />
          <Text style={{ marginLeft: 4, color: colors.controlText, fontSize: 10, fontWeight: "700" }}>Use</Text>
        </PressableScale>
      ) : null}

      <View style={{ flexDirection: "row", gap: 10 }}>
        <ValueStepper label={`Weight · ${unit}`} value={set.weightKg} onChangeText={(weightKg) => onUpdate({ weightKg })} step={unit === "lb" ? 5 : 2.5} minimum={0} maximum={1000} keyboardType="decimal-pad" decimal colors={colors} />
        <ValueStepper label="Reps" value={set.reps} onChangeText={(reps) => onUpdate({ reps })} step={1} minimum={1} maximum={1000} keyboardType="number-pad" colors={colors} />
      </View>

      <View style={{ marginTop: 10, flexDirection: "row", gap: 8 }}>
        {REP_PRESETS.map((reps) => {
          const active = Number(set.reps) === reps;
          return (
            <PressableScale
              key={reps}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Set ${reps} reps`}
              onPress={() => {
                if (!active) selectionHaptic();
                onUpdate({ reps });
              }}
              scaleTo={0.94}
              pressableStyle={{ flex: 1 }}
              style={{ height: 38, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: active ? colors.positiveButton : colors.control }}
            >
              <Text style={{ color: active ? colors.buttonText : colors.controlText, fontSize: 11, fontWeight: "700" }}>{reps}</Text>
            </PressableScale>
          );
        })}
      </View>

      <OptionPills label="Set type" options={SET_TYPES} value={set.setType || "Working"} onSelect={(setType) => onUpdate({ setType })} colors={colors} />
      <OptionPills label="Effort" options={EFFORTS} value={set.effort || "No failure"} onSelect={(effort) => onUpdate({ effort })} colors={colors} />
    </AppSheet>
  );
}
