import { provider } from "workout-sync";
import React, { memo, useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "../../components/ScreenHeader";
import { AppDialog } from "../../components/AppDialog";
import { boxStyle } from "../../components/Box";
import { ExerciseBadge } from "../../components/ExerciseBadge";
import { PressableScale } from "../../components/PressableScale";
import { FreezeWhenBlurred } from "../../components/FreezeWhenBlurred";
import { useWorkout } from "../../context/WorkoutContext";
import { formatDate } from "../../lib/utils";
import { getThemeColors } from "../../lib/theme";
import { tapHaptic } from "../../lib/haptics";
import { pressable, useTw } from "../../lib/tw";

const SessionCard = memo(function SessionCard({ session, onOpen, onDelete, colors }) {
  const tw = useTw();
  const totalSets = session.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  const completedSets = session.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length, 0);

  return (
    <View style={tw("relative mb-3")}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Open ${session.name}`}
        onPress={() => { tapHaptic(); onOpen(session); }}
        scaleTo={0.98}
        style={boxStyle(colors, { padding: 16 })}
      >
        <View style={tw("flex-row items-center")}>
          <ExerciseBadge split={session.split} size={44} />
          <View style={tw("ml-3 min-w-0 flex-1 pr-7")}>
            <Text numberOfLines={1} style={tw("text-lg font-semibold text-ink")}>{session.name}</Text>
            <Text style={tw("mt-0.5 text-xs text-muted")}>{formatDate(session.startedAt)} · {session.split}</Text>
          </View>
        </View>
        <View style={tw("mt-4 flex-row items-center justify-between pt-1")}>
          <Text style={[tw("text-xs text-muted"), { fontVariant: ["tabular-nums"] }]}>{session.exercises.length} exercises · {completedSets}/{totalSets} sets</Text>
          <View style={tw("rounded-full border border-line bg-paper px-3 py-1.5")}>
            <Text style={tw("text-[10px] font-semibold text-ink")}>{session.status === "Completed" ? (provider && session.syncStatus === "synced" ? "Synced" : "Complete") : "In progress"}</Text>
          </View>
        </View>
      </PressableScale>
      <View pointerEvents="box-none" style={{ position: "absolute", top: 12, right: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${session.name}`} onPress={() => { tapHaptic(); onDelete(session); }} hitSlop={8} style={pressable(tw("h-9 w-9 items-center justify-center rounded-full bg-danger-button"))}>
          <Ionicons name="trash-outline" size={15} color={colors.buttonText} />
        </Pressable>
      </View>
    </View>
  );
});

function HistoryScreen() {
  const tw = useTw();
  const router = useRouter();
  const { sessions, settings, deleteSession } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const sorted = useMemo(
    () => [...sessions].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt)),
    [sessions]
  );

  const openSession = useCallback((session) => {
    router.push(`/workout/${session.id}`);
  }, [router]);
  const requestDelete = useCallback((session) => setDeleteTarget(session), []);
  const renderItem = useCallback(({ item }) => (
    <SessionCard session={item} onOpen={openSession} onDelete={requestDelete} colors={colors} />
  ), [colors, openSession, requestDelete]);

  return (
    <SafeAreaView style={tw("flex-1 bg-paper")} edges={["top"]}>
      <FlatList
        data={sorted}
        renderItem={renderItem}
        keyExtractor={(session) => session.id}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={8}
        removeClippedSubviews
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 22, paddingBottom: 124 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<ScreenHeader kicker="Your training" title="History" subtitle="Every session, kept close at hand." />}
        ListEmptyComponent={(
          <View style={tw("mt-8 items-center px-7 py-10")}>
            <ExerciseBadge split="Full Body" size={64} />
            <Text style={tw("mt-5 text-lg font-semibold text-ink")}>Your log starts here</Text>
            <Text style={tw("mt-2 text-center text-sm leading-5 text-muted")}>Finish a workout and it will appear in your history, ready to compare next time.</Text>
          </View>
        )}
      />
      <AppDialog
        visible={Boolean(deleteTarget)}
        title="Delete workout?"
        message={provider ? `This removes the workout from this phone and queues any ${provider} records for archiving at the next sync.` : "This removes the workout from this phone."}
        onRequestClose={() => setDeleteTarget(null)}
        actions={[
          { label: "Keep workout", onPress: () => setDeleteTarget(null) },
          { label: "Delete", tone: "danger", onPress: () => { deleteSession(deleteTarget.id); setDeleteTarget(null); } },
        ]}
      />
    </SafeAreaView>
  );
}

const MemoizedHistoryScreen = React.memo(HistoryScreen);

function HistoryScreenRoute() {
  return <FreezeWhenBlurred><MemoizedHistoryScreen /></FreezeWhenBlurred>;
}

export default React.memo(HistoryScreenRoute);
