import React from "react";
import { View } from "react-native";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors, isDarkPalette } from "../lib/theme";

// The one shared "box" look: a quiet grey fill with a hairline edge. Selected
// boxes get an ink outline on a slightly deeper fill. No shadow — definition
// comes from the border.
export function boxStyle(colors, { active = false, padding = 18 } = {}) {
  const dark = isDarkPalette(colors);
  return {
    backgroundColor: active ? colors.selectedSurface : colors.surfaceAlt,
    borderWidth: active ? 1.5 : 1,
    borderColor: active ? colors.ink : dark ? "#2a2a2a" : colors.line,
    borderRadius: 22,
    borderCurve: "continuous",
    padding,
  };
}

export function Box({ active = false, padding = 18, style, children, ...props }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  return (
    <View {...props} style={[boxStyle(colors, { active, padding }), style]}>
      {children}
    </View>
  );
}
