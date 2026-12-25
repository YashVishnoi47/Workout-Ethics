import React from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScreenHeader } from "../../components/ScreenHeader";
import { ExerciseAnalyticsPanel } from "../../components/analytics/ExerciseAnalyticsPanel";
import { useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";

export default function ExerciseAnalyticsScreen() {
  const { exercise, timeframe } = useLocalSearchParams();
  const router = useRouter();
  const colors = getThemeColors(useWorkoutSettings().theme);
  const name = Array.isArray(exercise) ? exercise[0] : exercise;
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 50 }}>
        <ScreenHeader title={name || "Exercise analytics"} onBack={() => router.canGoBack() ? router.back() : router.replace("/stats")} />
        {name ? <ExerciseAnalyticsPanel exercise={name} initialRange={timeframe || "1M"} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
