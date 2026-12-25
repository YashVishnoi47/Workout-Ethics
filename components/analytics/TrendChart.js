import React from "react";
import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";

export function BalanceDonut({ entries }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  const sorted = [...entries].filter(entry => entry.sets > 0).sort((a, b) => b.sets - a.sets);
  const others = sorted.slice(5).reduce((sum, entry) => sum + entry.sets, 0);
  const rows = [...sorted.slice(0, 5), ...(others ? [{ name: "Other groups", sets: others }] : [])];
  const total = rows.reduce((sum, entry) => sum + entry.sets, 0);
  const shades = ["#199b64", "#58b6a9", "#68a8da", "#e2ac57", "#ba84d6", "#80838e"];
  const circumference = 2 * Math.PI * 47;
  let offset = 0;
  if (!total) return <Text style={{ color: colors.muted, fontSize: 12 }}>No completed sets in this period.</Text>;
  return (
    <View style={{ alignItems: "center", gap: 18 }}>
      <View style={{ width: 138, height: 138, alignItems: "center", justifyContent: "center" }}>
        <Svg width={138} height={138} style={{ position: "absolute" }}>
          {rows.map((entry, index) => {
            const length = circumference * entry.sets / total;
            const segment = <Circle key={entry.name} cx={69} cy={69} r={47} fill="none" stroke={shades[index]} strokeWidth={18} strokeDasharray={[length, circumference - length]} strokeDashoffset={-offset} transform="rotate(-90 69 69)" />;
            offset += length;
            return segment;
          })}
        </Svg>
        <Text style={{ color: colors.ink, fontSize: 24, fontWeight: "700" }}>{total}</Text>
        <Text style={{ color: colors.muted, fontSize: 11 }}>sets</Text>
      </View>
      <View style={{ alignSelf: "stretch", gap: 8 }}>
        {rows.map((entry, index) => (
          <View key={entry.name} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: shades[index] }} />
            <Text style={{ flex: 1, color: colors.ink, fontSize: 13 }}>{entry.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{entry.sets} · {Math.round(entry.sets / total * 100)}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
