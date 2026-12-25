import React, { useEffect } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { EASE_OUT, SPRING_SNAP } from "../lib/animation";
import { pressable } from "../lib/tw";

const TRACK_PADDING = 4;
const THUMB_WIDTH = 40;
const THUMB_HEIGHT = 36;
const TRAVEL = THUMB_WIDTH;

// Icon-only dark/light switch. The ink thumb slides on a spring; each icon is a
// muted base plus a paper overlay whose opacity follows the same shared value,
// so the icon colour flips continuously with the thumb instead of snapping.
export function ThemeSwitch({ value, onChange }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const reducedMotion = useReducedMotion();
  const light = value === "light";
  const progress = useSharedValue(light ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    progress.set(reducedMotion ? withTiming(light ? 1 : 0, { duration: 80 }) : withSpring(light ? 1 : 0, SPRING_SNAP));
  }, [light, reducedMotion, progress]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.get() * TRAVEL },
      { scaleX: reducedMotion ? 1 : 1 + pressed.get() * 0.1 },
    ],
  }));
  const moonOn = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, 1 - progress.get())),
    transform: [{ scale: reducedMotion ? 1 : 0.8 + 0.2 * (1 - Math.min(1, progress.get())) }],
  }));
  const sunOn = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, progress.get())),
    transform: [{ scale: reducedMotion ? 1 : 0.8 + 0.2 * Math.max(0, progress.get()) }],
  }));

  const slot = { width: THUMB_WIDTH, height: THUMB_HEIGHT, alignItems: "center", justifyContent: "center" };
  const layer = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" };

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Theme"
      accessibilityValue={{ text: light ? "Light" : "Dark" }}
      accessibilityState={{ checked: light }}
      onPress={() => onChange(light ? "dark" : "light")}
      onPressIn={() => pressed.set(withTiming(1, { duration: 110, easing: EASE_OUT }))}
      onPressOut={() => pressed.set(withTiming(0, { duration: 200, easing: EASE_OUT }))}
      hitSlop={6}
      style={pressable({
        width: THUMB_WIDTH * 2 + TRACK_PADDING * 2,
        height: THUMB_HEIGHT + TRACK_PADDING * 2,
        borderRadius: 999,
        borderCurve: "continuous",
        padding: TRACK_PADDING,
        backgroundColor: colors.control,
        borderWidth: 1,
        borderColor: colors.line,
        flexDirection: "row",
      })}
    >
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", top: TRACK_PADDING, left: TRACK_PADDING, width: THUMB_WIDTH, height: THUMB_HEIGHT, borderRadius: 999, borderCurve: "continuous", backgroundColor: colors.positiveButton }, thumbStyle]}
      />
      <View style={slot}>
        <Ionicons name="moon" size={17} color={colors.controlText} />
        <Animated.View pointerEvents="none" style={[layer, moonOn]}><Ionicons name="moon" size={17} color={colors.buttonText} /></Animated.View>
      </View>
      <View style={slot}>
        <Ionicons name="sunny" size={18} color={colors.controlText} />
        <Animated.View pointerEvents="none" style={[layer, sunOn]}><Ionicons name="sunny" size={18} color={colors.buttonText} /></Animated.View>
      </View>
    </Pressable>
  );
}
