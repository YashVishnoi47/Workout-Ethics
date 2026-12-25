import React, { useMemo, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useWorkout } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { balance, filterByTimeframe, listExercises, personalRecords } from "../../utils/workoutAnalytics";
import { completedLogs } from "../../utils/analyticsPeriods";
import { canonicalExerciseKey, searchExerciseCatalog } from "../../utils/exerciseLibrary";
import { DashboardCard, PeriodSelector, StatTiles, TrainingChart, formatNumber, usePeriodAnalytics } from "../../components/analytics/AnalyticsDashboard";
import { BalanceDonut } from "../../components/analytics/TrendChart";
import { ExerciseAnalyticsButton } from "../../components/analytics/ExerciseAnalyticsPanel";
import { ExerciseBadge } from "../../components/ExerciseBadge";
import { PressableScale } from "../../components/PressableScale";
import { FreezeWhenBlurred } from "../../components/FreezeWhenBlurred";
import { SearchField } from "../../components/SearchField";
import { selectionHaptic } from "../../lib/haptics";

function StatsScreen() {
  const router = useRouter();
  const { sessions, settings, performFullSync } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const [range, setRange] = useState("1M");
  const [query, setQuery] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const logs = useMemo(() => completedLogs(sessions), [sessions]);
  const { series, totals, growth } = usePeriodAnalytics(logs, range);
  const distribution = useMemo(() => balance(filterByTimeframe(logs, range)), [logs, range]);
  const records = useMemo(() => personalRecords(logs).perExercise.filter(entry => entry.weightPR > 0), [logs]);
  const exercises = useMemo(() => {
    const logged = listExercises(logs);
    const matching = logged.filter(entry => `${entry.name} ${entry.muscleGroup}`.toLowerCase().includes(query.trim().toLowerCase()));
    if (!query.trim() && logged.length) return matching;
    const keys = new Set(matching.map(entry => canonicalExerciseKey(entry.name)));
    const catalog = searchExerciseCatalog(query, { limit: 36 })
      .filter(entry => !keys.has(canonicalExerciseKey(entry)))
      .map(entry => ({ ...entry, sessions: 0 }));
    return [...matching, ...catalog];
  }, [logs, query]);
  const unit = settings.weightUnit || "kg";

  const sync = async () => {
    setSyncing(true);
    setError("");
    try { await performFullSync(); } catch (cause) { setError(cause.message || "Sync failed."); }
    finally { setSyncing(false); }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 124 }} showsVerticalScrollIndicator={false}
        refreshControl={performFullSync ? <RefreshControl refreshing={syncing} onRefresh={sync} tintColor={colors.muted} /> : undefined}>
        <Text style={{ color: colors.ink, fontSize: 34, fontWeight: "800", letterSpacing: -1.2 }}>Analytics</Text>
        <Text style={{ color: colors.muted, marginTop: 5, fontSize: 13, marginBottom: 22 }}>Your training, over time</Text>
        <View style={{ marginBottom: 16 }}><PeriodSelector value={range} onChange={setRange} /></View>
        {error ? <Text style={{ color: colors.danger, marginBottom: 14 }}>{error}</Text> : null}
        <StatTiles items={[
          { label: "Workouts", value: formatNumber(totals.sessions), detail: growth("sessions") },
          { label: "Volume lifted", value: `${formatNumber(totals.tonnage)} ${unit}`, detail: growth("tonnage") },
          { label: "Completed sets", value: formatNumber(totals.sets), detail: growth("sets") },
          { label: "Total reps", value: formatNumber(totals.reps), detail: growth("reps") },
        ]} />
        <DashboardCard title="Training volume" subtitle="Total weight lifted over time"><TrainingChart series={series} range={range} metric="tonnage" kind="line" unit={unit} /></DashboardCard>
        <DashboardCard title="Training activity" subtitle="Completed sets per period"><TrainingChart series={series} range={range} metric="sets" /></DashboardCard>
        <DashboardCard title="Muscle distribution" subtitle="Share of completed sets"><BalanceDonut entries={distribution.byMuscle} /></DashboardCard>
        <PressableScale accessibilityRole="button" accessibilityLabel="Open personal records" onPress={() => { selectionHaptic(); router.push("/analytics/records"); }}
          pressableStyle={{ marginBottom: 14 }} style={{ borderRadius: 22, padding: 19, backgroundColor: colors.button, borderWidth: 1, borderColor: colors.buttonBorder, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Ionicons name="trophy" size={30} color={"#62dd9c"} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.buttonText, fontSize: 20, fontWeight: "800" }}>Personal records</Text>
            <Text style={{ color: colors.buttonText, fontSize: 12, opacity: 0.72, marginTop: 4 }}>{records.length} lifts with weight records</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.buttonText} />
        </PressableScale>
        <DashboardCard title="Exercise library" subtitle="Tap the chart icon for detailed progress">
          <View style={{ marginBottom: 10 }}><SearchField value={query} onChangeText={setQuery} placeholder="Find an exercise or muscle" /></View>
          {exercises.length ? exercises.map((exercise, index) => (
            <View key={exercise.name} style={{ flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 10, borderBottomWidth: index === exercises.length - 1 ? 0 : 1, borderBottomColor: colors.line }}>
              <ExerciseBadge name={exercise.name} muscleGroup={exercise.muscleGroup} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "600" }}>{exercise.name}</Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>{exercise.muscleGroup} · {exercise.sessions ? `${exercise.sessions} workouts` : "No history yet"}</Text>
              </View>
              <ExerciseAnalyticsButton exercise={exercise.name} initialRange={range} />
            </View>
          )) : <Text style={{ color: colors.muted, fontSize: 12, paddingVertical: 10 }}>No matching logged exercises.</Text>}
        </DashboardCard>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function StatsScreenRoute() {
  return <FreezeWhenBlurred><StatsScreen /></FreezeWhenBlurred>;
}
