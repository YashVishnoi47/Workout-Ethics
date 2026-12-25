import React from "react";
import { Platform, View } from "react-native";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors, isDarkPalette } from "../lib/theme";

// Frosted-glass surface used for floating chrome (rest timer, action bars,
// sheets, dialogs). Web gets a real backdrop blur; native gets a translucent
// fill with a hairline edge and soft shadow so it reads as glass over content
// without a runtime blur pass on every frame.
export function Glass({ children, radius = 24, intensity = "regular", style, ...props }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  const dark = isDarkPalette(colors);
  // Native has no runtime backdrop blur, so legibility comes from opacity: even
  // the lightest level is mostly opaque, "strong"/"solid" are for anything that
  // overlays content (dialogs, sheets) and must never show what is behind it.
  const alpha = intensity === "solid" ? 1 : intensity === "strong" ? 0.98 : intensity === "soft" ? 0.88 : 0.94;
  const fill = dark ? `rgba(18,18,18,${alpha})` : `rgba(255,255,255,${alpha})`;
  return (
    <View
      {...props}
      style={[
        {
          borderRadius: radius,
          borderCurve: "continuous",
          borderWidth: 1,
          borderColor: dark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.07)",
          backgroundColor: fill,
          overflow: "hidden",
          boxShadow: dark ? "0 10px 30px rgba(0,0,0,0.5)" : "0 10px 30px rgba(0,0,0,0.08)",
        },
        Platform.OS === "web" ? { backdropFilter: "blur(24px) saturate(180%)", WebkitBackdropFilter: "blur(24px) saturate(180%)" } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}
