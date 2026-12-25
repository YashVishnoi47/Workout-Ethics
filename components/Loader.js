import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";

/**
 * Arc spinner on the UI thread: a bordered circle with three transparent sides,
 * rotated linearly and indefinitely. Replaces ActivityIndicator so the motion
 * curve and color match the rest of the app.
 */
export function Loader({ size = 22, stroke = 2.5, color }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.set(withRepeat(withTiming(360, { duration: 750, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(rotation);
  }, [rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.get()}deg` }],
  }));

  return (
    <View accessibilityRole="progressbar" style={{ width: size, height: size }}>
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: stroke,
            borderColor: color || colors.accent,
            borderTopColor: "transparent",
            borderRightColor: "transparent",
          },
          spinStyle,
        ]}
      />
    </View>
  );
}
