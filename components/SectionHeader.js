import React from "react";
import { Text, View } from "react-native";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";

// Section header: a hairline divider above a 22px title, with an optional
// muted subtitle and a right-hand slot for controls. `first` drops the
// divider and the top gap for the first section on a screen.
export function SectionHeader({ title, subtitle, right, first = false, style }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  return (
    <View style={[{ paddingBottom: 16 }, first ? null : { paddingTop: 36 }, style]}>
      {first ? null : <View style={{ height: 1, backgroundColor: colors.line, marginBottom: 32 }} />}
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ fontSize: 22, fontWeight: "700", letterSpacing: -0.4, color: colors.ink }}>{title}</Text>
          {subtitle ? <Text style={{ marginTop: 3, fontSize: 13, lineHeight: 18, color: colors.muted }}>{subtitle}</Text> : null}
        </View>
        {right ? <View style={{ paddingBottom: 2 }}>{right}</View> : null}
      </View>
    </View>
  );
}
