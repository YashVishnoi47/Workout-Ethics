import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useWorkout, useWorkoutSettings } from "../context/WorkoutContext";
import { EXERCISE_MUSCLE_GROUPS, EXERCISE_SPLIT_FILTERS, findCatalogExercise, searchExerciseCatalog, selectionFromCatalogEntry, selectionFromCustomName } from "../utils/exerciseLibrary";
import { buildExerciseHistoryIndex, describeExerciseHistory } from "../utils/exerciseHistory";
import { getThemeColors } from "../lib/theme";
import { selectionHaptic } from "../lib/haptics";
import { pressable, useTw } from "../lib/tw";
import { boxStyle } from "./Box";
import { ExerciseBadge } from "./ExerciseBadge";
import { SearchField } from "./SearchField";
import { ExerciseAnalyticsButton } from "./analytics/ExerciseAnalyticsPanel";
import { PressableScale } from "./PressableScale";

function FilterPill({ label, active, onPress, colors }) {
  const tw = useTw();
  return (
    <PressableScale accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} scaleTo={0.94} pressableStyle={{ marginRight: 8 }} style={tw(`rounded-full px-3 py-2 ${active ? "bg-positive-button" : "bg-control"}`)}>
      <Text style={tw(`text-[11px] font-semibold ${active ? "text-button-text" : "text-control-text"}`)}>{label}</Text>
    </PressableScale>
  );
}

function ExerciseOption({ entry, summary, unit, onPress, colors }) {
  const tw = useTw();
  const history = describeExerciseHistory(summary, unit);
  return (
    <View style={[boxStyle(colors, { padding: 12 }), { marginBottom: 8, minHeight: 56, flexDirection: "row", alignItems: "center", gap: 8 }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${entry.name}`} onPress={onPress} style={({ pressed }) => [{ flex: 1, flexDirection: "row", alignItems: "center" }, pressed ? { opacity: 0.8 } : null]}>
      <ExerciseBadge name={entry.name} muscleGroup={entry.muscleGroup} size={40} />
      <View style={tw("ml-3 min-w-0 flex-1 pr-2")}>
        <Text numberOfLines={1} style={tw("text-sm font-semibold text-ink")}>{entry.name}</Text>
        <Text numberOfLines={1} style={tw("mt-0.5 text-[10px] font-medium text-muted")}>{entry.muscleGroup} · {entry.equipment} · {entry.type}</Text>
        <View style={tw("mt-1.5 flex-row items-center")}>
          <View style={tw(`rounded-full px-2 py-0.5 ${history.isNew ? "bg-paper border border-line" : "bg-selected-surface"}`)}>
            <Text style={tw("text-[8px] font-bold uppercase tracking-[0.7px] text-ink")}>{history.status}</Text>
          </View>
          <Text numberOfLines={1} style={tw("ml-2 flex-1 text-[10px] text-muted")}>{history.detail}{history.meta && !history.isNew ? ` · ${history.meta}` : ""}</Text>
        </View>
      </View>
      <Ionicons name="add-circle-outline" size={20} color={colors.controlText} />
    </Pressable>
    <ExerciseAnalyticsButton exercise={entry.name} size={32} />
    </View>
  );
}

// Embedded catalog browser: searching/filtering stays in the current editor
// instead of opening another screen, and every row exposes linked history.
export function ExerciseLibraryBrowser({ onSelect, splitHint = "All", customQuery = "", allowCustom = true }) {
  const tw = useTw();
  const settings = useWorkoutSettings();
  const { sessions } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const [query, setQuery] = useState(customQuery);
  const [split, setSplit] = useState(splitHint);
  const [muscleGroup, setMuscleGroup] = useState("All");

  const historyIndex = useMemo(() => buildExerciseHistoryIndex(sessions), [sessions]);
  const searching = Boolean(query.trim()) || split !== "All" || muscleGroup !== "All";
  const results = useMemo(
    () => searchExerciseCatalog(query, { split, muscleGroup, limit: searching ? 36 : 12 }),
    [query, split, muscleGroup, searching]
  );
  const trimmed = query.trim();
  const exactCatalogMatch = trimmed ? findCatalogExercise(trimmed) : null;
  const canUseCustom = allowCustom && trimmed.length > 1 && !exactCatalogMatch;

  const choose = (selection) => {
    selectionHaptic();
    onSelect(selection);
  };

  return (
    <View>
      <View style={tw("mb-3")}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search the exercise library" />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
        {EXERCISE_SPLIT_FILTERS.map((value) => (
          <FilterPill key={value} label={value} active={split === value} colors={colors} onPress={() => { if (split !== value) selectionHaptic(); setSplit(value); }} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
        {["All", ...EXERCISE_MUSCLE_GROUPS.filter((group) => group !== "Other")].map((value) => (
          <FilterPill key={value} label={value} active={muscleGroup === value} colors={colors} onPress={() => { if (muscleGroup !== value) selectionHaptic(); setMuscleGroup(value); }} />
        ))}
      </ScrollView>

      {canUseCustom ? (
        <Pressable accessibilityRole="button" onPress={() => choose(selectionFromCustomName(trimmed))} style={({ pressed }) => [boxStyle(colors, { padding: 13 }), { marginBottom: 8, flexDirection: "row", alignItems: "center" }, pressed ? { opacity: 0.8 } : null]}>
          <Ionicons name="create-outline" size={17} color={colors.ink} />
          <View style={tw("ml-2.5 flex-1")}>
            <Text style={tw("text-sm font-semibold text-ink")}>Use “{trimmed}” as a custom exercise</Text>
            <Text style={tw("mt-0.5 text-[10px] text-muted")}>Custom names still link by their exact name in future workouts.</Text>
          </View>
        </Pressable>
      ) : null}

      {results.length ? results.map((entry) => (
        <ExerciseOption
          key={entry.id}
          entry={entry}
          summary={historyIndex.get(`catalog:${entry.id}`)}
          unit={settings.weightUnit || "kg"}
          colors={colors}
          onPress={() => choose(selectionFromCatalogEntry(entry))}
        />
      )) : (
        <View style={[boxStyle(colors, { padding: 16 })]}>
          <Text style={tw("text-sm font-semibold text-ink")}>No library matches</Text>
          <Text style={tw("mt-1 text-xs leading-5 text-muted")}>Try fewer words, another muscle group, or use the custom exercise option above.</Text>
        </View>
      )}
    </View>
  );
}
