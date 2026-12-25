import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useWorkout, useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { selectionHaptic } from "../../lib/haptics";
import { canonicalExerciseName, canonicalExerciseKey } from "../../utils/exerciseLibrary";
import { completedLogs } from "../../utils/analyticsPeriods";
import { personalRecords, exerciseSeries, filterByTimeframe } from "../../utils/workoutAnalytics";
import { formatDate } from "../../lib/utils";
import { PressableScale } from "../PressableScale";
import { AppSheet } from "../AppSheet";
import { DashboardCard, PeriodSelector, StatTiles, TrainingChart, formatNumber, usePeriodAnalytics } from "./AnalyticsDashboard";
import { BalanceDonut } from "./TrendChart";

export function ExerciseAnalyticsPanel({ exercise, initialRange = "1M" }) {
  const { sessions, settings } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const [range, setRange] = useState(initialRange);
  const logs = useMemo(() => completedLogs(sessions), [sessions]);
  const { series, totals, growth } = usePeriodAnalytics(logs, range, exercise);
  const record = useMemo(() => personalRecords(logs).perExercise.find(entry => canonicalExerciseKey(entry.name) === canonicalExerciseKey(exercise)), [logs, exercise]);
  const recent = useMemo(() => [...exerciseSeries(filterByTimeframe(logs, range), exercise)].reverse(), [logs, range, exercise]);
  const effort = useMemo(() => {
    const counts = new Map();
    const key = canonicalExerciseKey(exercise);
    for (const session of filterByTimeframe(logs, range)) {
      for (const entry of session.exercises || []) {
        if (canonicalExerciseKey(entry) !== key) continue;
        for (const set of entry.sets || []) {
          if (!set.completed) continue;
          const label = set.effort || "Unspecified";
          counts.set(label, (counts.get(label) || 0) + 1);
        }
      }
    }
    return [...counts].map(([name, sets]) => ({ name, sets }));
  }, [logs, range, exercise]);
  const unit = settings.weightUnit || "kg";

  return (
    <View>
      <View style={{ marginBottom: 14 }}><PeriodSelector value={range} onChange={setRange} /></View>
      <DashboardCard title="Personal record" subtitle={record?.weightPRDate ? formatDate(record.weightPRDate) : "No weighted set recorded"} right={<Ionicons name="trophy-outline" size={24} color={colors.ink} />}>
        <Text style={{ color: colors.ink, fontSize: 36, fontWeight: "800", letterSpacing: -1.4 }}>{record?.weightPR > 0 ? `${formatNumber(record.weightPR)} ${unit}` : "—"}</Text>
        {record?.weightPR > 0 ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{record.weightPRReps} {record.weightPRReps === 1 ? "rep" : "reps"} at this weight</Text> : null}
      </DashboardCard>
      <StatTiles items={[
        { label: "Peak weight", value: totals.topWeight ? `${formatNumber(totals.topWeight)} ${unit}` : "—", detail: growth("topWeight") },
        { label: "Training volume", value: `${formatNumber(totals.tonnage)} ${unit}`, detail: growth("tonnage") },
        { label: "Completed sets", value: formatNumber(totals.sets), detail: growth("sets") },
        { label: "Total reps", value: formatNumber(totals.reps), detail: growth("reps") },
      ]} />
      <DashboardCard title="Strength" subtitle="Heaviest completed lift per period">
        <TrainingChart series={series} range={range} metric="topWeight" kind="line" unit={unit} />
      </DashboardCard>
      <DashboardCard title="Training volume" subtitle="Weight × completed repetitions">
        <TrainingChart series={series} range={range} metric="tonnage" unit={unit} />
      </DashboardCard>
      <DashboardCard title="Set effort" subtitle="Distribution of your logged effort">
        <BalanceDonut entries={effort} />
      </DashboardCard>
      <DashboardCard title="Session history" subtitle={`${totals.sessions} ${totals.sessions === 1 ? "session" : "sessions"} · selected period`}>
        {recent.length ? recent.map((point, index) => (
          <View key={`${point.date}-${index}`} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: index === recent.length - 1 ? 0 : 1, borderBottomColor: colors.line }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{formatDate(point.date)}</Text>
            <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}>{point.topWeight ? `${formatNumber(point.topWeight)} ${unit}` : "BW"} × {point.topReps}</Text>
          </View>
        )) : <Text style={{ color: colors.muted, fontSize: 12 }}>No completed sets in this period.</Text>}
      </DashboardCard>
    </View>
  );
}

export function ExerciseAnalyticsButton({ exercise, size = 34, initialRange = "1M" }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const name = canonicalExerciseName(exercise);
  useEffect(() => {
    if (!visible && mounted) {
      const timer = setTimeout(() => setMounted(false), 220);
      return () => clearTimeout(timer);
    }
  }, [visible, mounted]);
  if (!name) return null;
  return (
    <>
      <PressableScale accessibilityRole="button" accessibilityLabel={`Analytics for ${name}`} hitSlop={4}
        onPress={() => { selectionHaptic(); setMounted(true); setVisible(true); }}
        scaleTo={0.92} style={{ width: size, height: size, alignItems: "center", justifyContent: "center", borderRadius: size / 2, backgroundColor: colors.control, borderWidth: 1, borderColor: colors.line }}>
        <Ionicons name="analytics-outline" size={18} color={colors.controlText} />
      </PressableScale>
      {mounted ? <AppSheet visible={visible} title={name} subtitle="Exercise analytics" onClose={() => setVisible(false)}>
        <ExerciseAnalyticsPanel exercise={exercise} initialRange={initialRange} />
      </AppSheet> : null}
    </>
  );
}
