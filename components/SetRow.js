import React, { useEffect } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { selectionHaptic } from "../lib/haptics";
import { getThemeColors } from "../lib/theme";
import { SPRING_SNAP } from "../lib/animation";
import { PressableScale } from "./PressableScale";

const cleanNumber = (value) => {
  const number = Number(value) || 0;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
};

// The ink check pops in on mount — a set flips to completed by re-render, so
// mounting the badge is the "set done" moment. Spring scale only; no re-render.
function CompletedCheck({ colors }) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.8);
  useEffect(() => {
    if (!reducedMotion) scale.set(withSpring(1, SPRING_SNAP));
  }, [reducedMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.positiveButton }, style]}>
      <Ionicons name="checkmark" size={16} color={colors.buttonText} />
    </Animated.View>
  );
}

function SetRow({ set, isNext, onOpen }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const completed = Boolean(set.completed);
  const weight = set.weightKg === "" || set.weightKg == null ? "—" : cleanNumber(set.weightKg);
  const reps = set.reps === "" || set.reps == null ? "—" : String(set.reps);
  const detail = [set.setType && set.setType !== "Working" ? set.setType : null, set.effort && set.effort !== "No failure" ? set.effort : null].filter(Boolean).join(" · ");

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Set ${set.setNumber}, ${weight} ${settings.weightUnit || "kg"} by ${reps} reps${completed ? ", completed" : ""}`}
      accessibilityHint="Opens set editing"
      accessibilityState={{ checked: completed }}
      onPress={() => {
        selectionHaptic();
        onOpen?.(set);
      }}
      hitSlop={4}
      pressRetentionOffset={{ top: 10, right: 10, bottom: 10, left: 10 }}
      scaleTo={0.98}
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 10,
        paddingHorizontal: 4,
        marginHorizontal: -4,
        borderRadius: 14,
        backgroundColor: "transparent",
      }}
    >
      {completed ? (
        <CompletedCheck colors={colors} />
      ) : (
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: isNext ? "transparent" : colors.surfaceAlt,
            borderWidth: isNext ? 1.5 : 0,
            borderColor: colors.ink,
          }}
        >
          <Text style={{ color: isNext ? colors.ink : colors.muted, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{set.setNumber}</Text>
        </View>
      )}
      <View style={{ marginLeft: 12, flex: 1, minWidth: 0 }}>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
          {weight} {settings.weightUnit || "kg"} × {reps}
        </Text>
        {detail ? <Text numberOfLines={1} style={{ marginTop: 1, color: colors.muted, fontSize: 11 }}>{detail}</Text> : null}
      </View>
      {isNext && !completed ? (
        <View style={{ marginRight: 10, borderRadius: 999, backgroundColor: colors.positiveButton, paddingHorizontal: 9, paddingVertical: 3 }}>
          <Text style={{ color: colors.buttonText, fontSize: 9, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" }}>Next</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={15} color={colors.muted} />
    </PressableScale>
  );
}

export default React.memo(SetRow);
