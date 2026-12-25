import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "../PressableScale";
import { boxStyle } from "../Box";
import { useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { formatDate } from "../../lib/utils";

const clean = (value) => {
  const number = Number(value) || 0;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
};

export function PersonalRecordBars({ records, onSelect }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const rows = (records?.perExercise || []).filter((entry) => entry.weightPR > 0);
  if (!rows.length) {
    return <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>Complete working sets to start collecting records for every exercise.</Text>;
  }
  const best = Math.max(...rows.map((entry) => entry.weightPR));

  return (
    <View>
      {rows.map((entry, index) => {
        const width = Math.max(4, (entry.weightPR / best) * 100);
        const isBest = index === 0;
        return (
          <PressableScale
            key={entry.name}
            accessibilityRole="button"
            accessibilityLabel={`Open progression for ${entry.name}`}
            onPress={onSelect ? () => onSelect(entry) : undefined}
            scaleTo={0.982}
            pressableStyle={{ marginBottom: index === rows.length - 1 ? 0 : 10 }}
            style={boxStyle(colors, { padding: 13 })}
          >
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text style={{ color: colors.muted, fontSize: 10, fontWeight: "700" }}>{String(index + 1).padStart(2, "0")}</Text>
                  {isBest ? (
                    <View style={{ marginLeft: 7, borderRadius: 999, backgroundColor: colors.ink, paddingHorizontal: 7, paddingVertical: 2 }}>
                      <Text style={{ color: colors.paper, fontSize: 8, fontWeight: "800", letterSpacing: 0.7, textTransform: "uppercase" }}>Best PR</Text>
                    </View>
                  ) : null}
                </View>
                <Text numberOfLines={1} style={{ marginTop: 4, color: colors.ink, fontSize: 15, fontWeight: "700" }}>{entry.name}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: colors.ink, fontSize: 19, fontWeight: "800", letterSpacing: -0.4 }}>{clean(entry.weightPR)} kg</Text>
                <Text style={{ color: colors.muted, fontSize: 9, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.8 }}>Top weight</Text>
              </View>
            </View>

            <View style={{ marginTop: 12, height: 8, overflow: "hidden", borderRadius: 999, backgroundColor: colors.line }}>
              <View style={{ width: `${width}%`, height: "100%", borderRadius: 999, backgroundColor: isBest ? colors.ink : colors.muted }} />
            </View>

            <View style={{ marginTop: 10, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ color: colors.ink, fontSize: 11, fontWeight: "600" }}>
                  {clean(entry.weightPR)} kg × {entry.weightPRReps}
                </Text>
                <Text style={{ marginTop: 2, color: colors.muted, fontSize: 10 }}>
                  Record{entry.weightPRDate ? ` · ${formatDate(entry.weightPRDate)}` : ""}
                </Text>
              </View>
              {onSelect ? <Ionicons name="arrow-forward" size={14} color={colors.muted} /> : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}
