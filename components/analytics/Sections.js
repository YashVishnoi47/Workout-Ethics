import React from "react";
import { Text, View } from "react-native";
import { useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { useTw } from "../../lib/tw";
import { AnalyticsCard, DeltaText, StatusPill } from "./AnalyticsCard";

const kg = (value) => `${Math.round(value).toLocaleString()} kg`;

export function ComparisonCard({ comparison, split }) {
  const tw = useTw();
  if (!comparison?.current) {
    return (
      <AnalyticsCard title={split} subtitle="No sessions yet">
        <Text style={tw("text-xs text-muted")}>Finish a {split.toLowerCase()} workout to start comparing sessions.</Text>
      </AnalyticsCard>
    );
  }
  const { current, previous, deltas, rows, status } = comparison;
  const shared = rows.filter((row) => !row.isNew).slice(0, 4);
  const formatDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <AnalyticsCard
      title={`${split} · ${current.name}`}
      subtitle={previous ? `${formatDate(current.startedAt)} vs ${formatDate(previous.startedAt)}` : formatDate(current.startedAt)}
      right={<StatusPill status={status} />}
    >
      <View style={tw("mb-3 flex-row")}>
        <View style={{ flex: 1 }}>
          <Text style={tw("text-[10px] font-semibold uppercase tracking-[1.2px] text-muted")}>Tonnage</Text>
          <Text style={tw("mt-0.5 text-lg font-semibold text-ink")}>{kg(comparison.current.exercises.reduce((sum, ex) => sum + ex.sets.reduce((s, set) => s + (Number(set.weightKg) || 0) * (Number(set.reps) || 0), 0), 0))}</Text>
          <DeltaText value={deltas.tonnagePct} suffix="%" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={tw("text-[10px] font-semibold uppercase tracking-[1.2px] text-muted")}>Sets</Text>
          <Text style={tw("mt-0.5 text-lg font-semibold text-ink")}>{comparison.current.exercises.reduce((sum, ex) => sum + ex.sets.filter((set) => set.completed).length, 0)}</Text>
          <DeltaText value={deltas.sets} suffix={deltas.sets === 1 || deltas.sets === -1 ? " set" : " sets"} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={tw("text-[10px] font-semibold uppercase tracking-[1.2px] text-muted")}>Top weight Δ</Text>
          <Text style={tw("mt-0.5 text-lg font-semibold text-ink")}><DeltaText value={comparison.sharedWeightDelta} suffix=" kg" style={{ fontSize: 18 }} /></Text>
          <DeltaText value={comparison.sharedRepsDelta} suffix=" reps" />
        </View>
      </View>
      {shared.length ? (
        <View style={tw("border-t border-line pt-3")}>
          {shared.map((row) => (
            <View key={row.name} style={tw("mb-1.5 flex-row items-center justify-between")}>
              <Text numberOfLines={1} style={[tw("text-xs font-medium text-ink"), { flex: 1, paddingRight: 8 }]}>{row.name}</Text>
              <Text style={tw("text-[11px] text-muted")}>{row.topWeight} kg</Text>
              <View style={{ width: 56, alignItems: "flex-end" }}><DeltaText value={row.weightDelta} suffix=" kg" /></View>
              <View style={{ width: 44, alignItems: "flex-end" }}><DeltaText value={row.repsDelta} suffix=" r" /></View>
            </View>
          ))}
        </View>
      ) : null}
    </AnalyticsCard>
  );
}

export function PrRows({ records, maxRows = 4 }) {
  const tw = useTw();
  const rows = records.perExercise.filter((entry) => entry.weightPR > 0).slice(0, maxRows);
  if (!rows.length) return <Text style={tw("text-xs text-muted")}>Complete working sets to start collecting records.</Text>;
  return (
    <View>
      {rows.map((entry) => (
        <View key={entry.name} style={tw("mb-3 flex-row items-center justify-between")}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text numberOfLines={1} style={tw("text-sm font-semibold text-ink")}>{entry.name}</Text>
            <Text style={tw("mt-0.5 text-[11px] text-muted")}>
              {entry.weightPR} kg × {entry.weightPRReps}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={tw("text-sm font-semibold text-ink")}>{Math.round(entry.weightPR)} kg</Text>
            <Text style={tw("text-[10px] text-muted")}>{"heaviest lift"}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function ZoneBars({ zones, zonePct, avgRpe }) {
  const tw = useTw();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const entries = [
    ["Strength", "1–5 reps", zones.Strength, zonePct.Strength],
    ["Hypertrophy", "6–12 reps", zones.Hypertrophy, zonePct.Hypertrophy],
    ["Endurance", "13+ reps", zones.Endurance, zonePct.Endurance],
  ];
  const total = entries.reduce((sum, entry) => sum + entry[2], 0);
  if (!total) return <Text style={tw("text-xs text-muted")}>No working sets in this timeframe yet.</Text>;
  return (
    <View>
      <View style={{ flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", gap: 2 }}>
        {entries.map(([name, , count]) =>
          count ? <View key={name} style={{ flex: count, backgroundColor: name === "Hypertrophy" ? colors.ink : name === "Strength" ? colors.muted : colors.toggleOff, borderRadius: 5 }} /> : null
        )}
      </View>
      <View style={tw("mt-3 flex-row justify-between")}>
        {entries.map(([name, range, count, pct]) => (
          <View key={name}>
            <Text style={tw("text-[11px] font-semibold text-ink")}>{name}</Text>
            <Text style={tw("mt-0.5 text-[10px] text-muted")}>{range} · {Math.round(pct)}%</Text>
          </View>
        ))}
        {avgRpe ? (
          <View style={{ alignItems: "flex-end" }}>
            <Text style={tw("text-[11px] font-semibold text-ink")}>RPE {avgRpe.toFixed(1)}</Text>
            <Text style={tw("mt-0.5 text-[10px] text-muted")}>avg intensity</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const HEAT_SHADES = ["surfaceAlt", "line", "muted", "ink"];

export function ConsistencyGrid({ heatmap }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  return (
    <View style={{ gap: 3 }}>
      {heatmap.map((week) => (
        <View key={week.weekStart} style={{ flexDirection: "row", gap: 3 }}>
          {week.days.map((level, index) => (
            <View
              key={index}
              style={{
                flex: 1,
                height: 14,
                borderRadius: 4,
                backgroundColor: colors[HEAT_SHADES[level]] || colors.surfaceAlt,
                opacity: level === 0 ? 0.5 : 1,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
