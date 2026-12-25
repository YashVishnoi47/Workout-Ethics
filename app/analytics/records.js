import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useWorkout } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { personalRecords } from "../../utils/workoutAnalytics";
import { completedLogs } from "../../utils/analyticsPeriods";
import { formatDate } from "../../lib/utils";
import { ScreenHeader } from "../../components/ScreenHeader";
import { SearchField } from "../../components/SearchField";
import { ExerciseBadge } from "../../components/ExerciseBadge";
import { ExerciseAnalyticsButton } from "../../components/analytics/ExerciseAnalyticsPanel";
import { formatNumber } from "../../components/analytics/AnalyticsDashboard";

export default function PersonalRecordsScreen() {
  const router = useRouter();
  const { sessions, settings } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const unit = settings.weightUnit || "kg";
  const [query, setQuery] = useState("");
  const records = useMemo(() => personalRecords(completedLogs(sessions)).perExercise, [sessions]);
  const weighted = records.filter(entry => entry.weightPR > 0);
  const newest = [...weighted].sort((a, b) => new Date(b.weightPRDate) - new Date(a.weightPRDate))[0];
  const rows = records.filter(entry => `${entry.name} ${entry.muscleGroup}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 50 }}>
        <ScreenHeader title="Personal records" subtitle="Your heaviest successful lift for every exercise." onBack={() => router.canGoBack() ? router.back() : router.replace("/stats")} />
        <View style={{ borderRadius: 24, backgroundColor: colors.button, padding: 22, marginBottom: 20 }}>
          <Ionicons name="trophy" size={30} color={"#62dd9c"} />
          <Text style={{ color: colors.buttonText, fontSize: 46, fontWeight: "800", letterSpacing: -2, marginTop: 14 }}>{weighted.length}</Text>
          <Text style={{ color: colors.buttonText, fontSize: 13, opacity: 0.8 }}>Personal weight records</Text>
          {newest ? <View style={{ borderTopWidth: 1, borderTopColor: colors.muted, marginTop: 20, paddingTop: 15 }}>
            <Text style={{ color: colors.buttonText, fontSize: 11, opacity: 0.7, marginBottom: 6 }}>LATEST RECORD · {formatDate(newest.weightPRDate)}</Text>
            <Text style={{ color: colors.buttonText, fontSize: 19, fontWeight: "700" }}>{newest.name}</Text>
            <Text style={{ color: colors.buttonText, fontSize: 16, fontWeight: "600", marginTop: 4 }}>{formatNumber(newest.weightPR)} {unit} × {newest.weightPRReps}</Text>
          </View> : null}
        </View>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search exercises or muscles" />
        <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "700", marginTop: 24, marginBottom: 13 }}>All records</Text>
        {rows.length ? rows.map(entry => (
          <View key={entry.name} style={{ flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 19, padding: 12, marginBottom: 9, backgroundColor: colors.surface }}>
            <ExerciseBadge name={entry.name} muscleGroup={entry.muscleGroup} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}>{entry.name}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{entry.weightPRDate ? `${entry.weightPRReps} ${entry.weightPRReps === 1 ? "rep" : "reps"} · ${formatDate(entry.weightPRDate)}` : "No weighted record"}</Text>
            </View>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{entry.weightPR ? `${formatNumber(entry.weightPR)} ${unit}` : "—"}</Text>
            <ExerciseAnalyticsButton exercise={entry.name} initialRange="ALL" />
          </View>
        )) : <Text style={{ color: colors.muted, fontSize: 13 }}>No matching exercises. Log completed sets to build your records.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}
