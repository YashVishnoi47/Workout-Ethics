import React, { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useWorkoutSettings } from "../../../context/WorkoutContext";
import { getThemeColors } from "../../../lib/theme";
import { tapHaptic } from "../../../lib/haptics";
import { findRepProfile } from "../exerciseRepProfiles";
import { useRepCounterEnabled } from "../hooks/useRepCounterEnabled";
import { TIMING_FADE_OUT, TIMING_MED } from "../motionConfig";
import { PressableScale } from "../../../components/PressableScale";

// The whole button animates: fade + subtle scale + width so the header row
// opens a slot for it instead of it popping in. Collapses the same way.
function AnimatedIconSlot({ visible, onPress, colors, exerciseName }) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(visible ? 1 : 0);
  const [render, setRender] = useState(visible);

  useEffect(() => {
    if (visible) {
      setRender(true);
      progress.set(withTiming(1, TIMING_MED));
      return undefined;
    }
    progress.set(reducedMotion ? 0 : withTiming(0, TIMING_FADE_OUT));
    const timeout = setTimeout(() => setRender(false), reducedMotion ? 0 : 240);
    return () => clearTimeout(timeout);
  }, [visible, progress, reducedMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    width: progress.get() * 40,
    transform: [{ scale: 0.85 + progress.get() * 0.15 }],
  }));

  if (!render) return null;
  return (
    <Animated.View style={style}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Count reps for ${exerciseName} with the camera`}
        accessibilityHint="Opens on-device camera rep counting"
        onPress={onPress}
        scaleTo={0.9}
        pressableStyle={{ width: 40, height: 40 }}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: colors.control, borderWidth: 1, borderColor: colors.line }}
      >
        <Ionicons name="camera-outline" size={19} color={colors.controlText} />
      </PressableScale>
    </Animated.View>
  );
}

// Minimal camera affordance for a supported exercise. Renders nothing (and
// requests nothing) unless the feature is enabled AND the exercise matches.
export function CameraRepTrigger({ exercise, onPress }) {
  const enabled = useRepCounterEnabled();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const profile = findRepProfile(exercise);
  const visible = enabled && Boolean(profile);

  return (
    <AnimatedIconSlot
      visible={visible}
      colors={colors}
      exerciseName={exercise?.name || "exercise"}
      onPress={() => {
        tapHaptic();
        onPress?.(profile);
      }}
    />
  );
}
