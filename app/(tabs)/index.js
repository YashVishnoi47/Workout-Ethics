import React from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PrimaryButton } from "../../components/PrimaryButton";
import { Enter } from "../../components/Enter";
import { boxStyle } from "../../components/Box";
import { ExerciseBadge } from "../../components/ExerciseBadge";
import { SectionHeader } from "../../components/SectionHeader";
import { Loader } from "../../components/Loader";
import { PressableScale } from "../../components/PressableScale";
import { ExerciseAnalyticsButton } from "../../components/analytics/ExerciseAnalyticsPanel";
import { FreezeWhenBlurred } from "../../components/FreezeWhenBlurred";
import { useWorkout } from "../../context/WorkoutContext";
import { localDateKey } from "../../lib/utils";
import { getThemeColors } from "../../lib/theme";
import { selectionHaptic } from "../../lib/haptics";
import { useTw } from "../../lib/tw";

const formatLongDate = (date) => date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

function exerciseTarget(exercise) {
  if (Array.isArray(exercise.sets)) return `${exercise.sets.length} sets`;
  return `${exercise.sets} sets × ${exercise.repsMin}–${exercise.repsMax}`;
}

// One dot per weekday: filled with a check when a session was completed that
// day, ringed when it is today.
function WeekDots({ doneDays, todayIndex, colors }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 2 }}>
      {DAY_LETTERS.map((letter, index) => {
        const done = doneDays.has(index);
        const isToday = index === todayIndex;
        return (
          <View key={index} style={{ alignItems: "center", gap: 6 }}>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: done ? colors.positiveButton : colors.surfaceAlt,
                borderWidth: isToday && !done ? 1.5 : 0,
                borderColor: colors.ink,
              }}
            >
              {done ? <Ionicons name="checkmark" size={15} color={colors.buttonText} /> : <Text style={{ color: isToday ? colors.ink : colors.muted, fontSize: 11, fontWeight: "700" }}>{letter}</Text>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function TodayScreen() {
  const tw = useTw();
  const router = useRouter();
  const { routines, schedule, sessions, settings, isHydrated, startWorkout } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const now = new Date();
  const todayRoutine = routines.find((routine) => routine.id === schedule?.[now.getDay()]);
  const activeSession = sessions.find((session) => session.status === "In Progress");
  const completedToday = sessions.find((session) => session.date === localDateKey(now) && session.status === "Completed");
  const cardExercises = activeSession?.exercises || todayRoutine?.exercises || [];
  const split = activeSession?.split || todayRoutine?.split || "Rest";
  const headline = split === "Rest" ? "Rest Day" : `${split === "Legs" ? "Leg" : split} Day`;
  const muscles = [...new Set(cardExercises.map((exercise) => exercise.muscleGroup).filter(Boolean))];
  const muscleLine = muscles.length ? muscles.join(" · ") : activeSession?.focus || todayRoutine?.focus || "Recovery · Mobility · Consistency";

  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(now.getDate() - now.getDay());
  const weekSessions = sessions
    .filter((session) => session.status === "Completed" && new Date(session.endedAt || session.startedAt) >= weekStart)
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  const doneDays = new Set(weekSessions.map((session) => new Date(session.endedAt || session.startedAt).getDay()));

  const begin = () => {
    const id = activeSession?.id || startWorkout(todayRoutine);
    router.push(`/workout/${id}`);
  };

  const openSession = (session) => {
    selectionHaptic();
    router.push(`/workout/${session.id}`);
  };

  if (!isHydrated) {
    return <View style={tw("flex-1 items-center justify-center bg-paper")}><Loader /></View>;
  }

  return (
    <SafeAreaView style={tw("flex-1 bg-paper")} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 18, paddingBottom: 124 }} showsVerticalScrollIndicator={false}>
        <Enter index={0} style={{ marginTop: 12 }}>
          <Text style={tw("text-[46px] font-bold leading-[48px] tracking-[-1.7px] text-ink")}>{headline}</Text>
          <Text style={tw("mt-2 text-sm font-medium text-muted")}>{formatLongDate(now)}</Text>
        </Enter>

        {activeSession || todayRoutine ? (
          <Enter index={2} style={{ marginTop: 36 }}>
            <SectionHeader first title="Today's workout" subtitle={activeSession?.name || todayRoutine.name} right={<Text style={tw("text-xs text-muted")}>{cardExercises.length} exercises · {activeSession ? "in progress" : `about ${todayRoutine.durationMinutes} min`}</Text>} />
            <View style={boxStyle(colors, { padding: 14 })}>
              {cardExercises.map((exercise, index) => (
                <View key={exercise.id || index} style={tw(`min-h-14 flex-row items-center py-2 ${index ? "border-t border-line" : ""}`)}>
                  <ExerciseBadge name={exercise.name} muscleGroup={exercise.muscleGroup} size={44} />
                  <View style={tw("ml-3 min-w-0 flex-1")}>
                    <Text numberOfLines={1} style={tw("text-base font-medium text-ink")}>{exercise.name}</Text>
                  </View>
                  <Text style={[tw("text-xs text-muted"), { fontVariant: ["tabular-nums"] }]}>{exerciseTarget(exercise)}</Text>
                  <View style={{ marginLeft: 8 }}><ExerciseAnalyticsButton exercise={exercise} size={32} /></View>
                </View>
              ))}
            </View>
            <PrimaryButton style={tw("mt-5")} title={activeSession ? "Resume workout" : completedToday ? "Start another session" : "Start workout"} onPress={begin} />
            {activeSession ? <Text style={tw("mt-3 text-center text-xs text-muted")}>Your workout is saved on this device as you go.</Text> : null}
          </Enter>
        ) : (
          <Enter index={2} style={{ marginTop: 36 }}>
            <View style={tw("items-center py-6")}>
              <ExerciseBadge split="Rest" size={72} />
              <Text style={tw("mt-5 text-center text-base font-semibold text-ink")}>Nothing planned today</Text>
              <Text style={tw("mt-2 text-center text-sm leading-5 text-muted")}>Your weekly plan has a rest day.{"\n"}Recover well — or lift anyway.</Text>
              <PrimaryButton style={tw("mt-6 self-stretch")} title="Start freestyle workout" onPress={begin} />
            </View>
          </Enter>
        )}

        <Enter index={3} style={{ marginTop: 40 }}>
          <SectionHeader first={!(activeSession || todayRoutine)} title="This week" right={<Text style={tw("text-xs text-muted")}>{weekSessions.length ? `${weekSessions.length} session${weekSessions.length === 1 ? "" : "s"}` : "Nothing logged yet"}</Text>} />
          <WeekDots doneDays={doneDays} todayIndex={now.getDay()} colors={colors} />
          {weekSessions.length ? (
            <View style={{ marginTop: 20, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
              {weekSessions.map((session) => {
                const totalSets = session.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length, 0);
                const dayLabel = new Date(session.startedAt).toLocaleDateString(undefined, { weekday: "short" });
                return (
                  <PressableScale
                    key={session.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${session.name}`}
                    onPress={() => openSession(session)}
                    scaleTo={0.97}
                    pressableStyle={{ width: "48.5%" }}
                    style={[boxStyle(colors, { padding: 16 }), { width: "100%", minHeight: 128 }]}
                  >
                    <ExerciseBadge split={session.split} size={38} />
                    <Text numberOfLines={2} style={tw("mt-3 text-base font-semibold leading-5 text-ink")}>{session.name}</Text>
                    <View style={{ marginTop: "auto", paddingTop: 12 }}>
                      <View style={tw("flex-row items-center justify-between")}>
                        <Text style={tw("text-[11px] font-medium text-muted")}>{dayLabel}{session.durationMinutes ? ` · ${session.durationMinutes}m` : ""}</Text>
                        <Text style={[tw("text-[11px] font-semibold text-ink"), { fontVariant: ["tabular-nums"] }]}>{totalSets} sets</Text>
                      </View>
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          ) : (
            <Text style={tw("mt-5 text-sm leading-5 text-muted")}>Finished sessions will appear here as compact tiles you can reopen.</Text>
          )}
        </Enter>
      </ScrollView>
    </SafeAreaView>
  );
}

const MemoizedTodayScreen = React.memo(TodayScreen);

function TodayScreenRoute() {
  return <FreezeWhenBlurred><MemoizedTodayScreen /></FreezeWhenBlurred>;
}

export default React.memo(TodayScreenRoute);
