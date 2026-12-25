import { provider } from "workout-sync";
import React, { useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useWorkout } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { localDateKey } from "../lib/utils";
import { useTw } from "../lib/tw";
import { saveWorkoutExport } from "../lib/saveWorkoutExport";
import { buildWorkoutExport, isExportDate, selectExportSessions } from "../utils/workoutExport";
import { PrimaryButton } from "./PrimaryButton";
import { SectionHeader } from "./SectionHeader";
import { Chip } from "./TimeEditors";

export function WorkoutExport() {
  const tw = useTw();
  const { sessions, settings, isHydrated, getExportState } = useWorkout();
  const colors = getThemeColors(settings.theme);
  const [scope, setScope] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState(localDateKey);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const options = { scope, startDate, endDate };
  let validation = "";
  let count = 0;
  try {
    count = selectExportSessions(sessions, options).length;
  } catch (error) {
    validation = error.message;
  }
  const undated = sessions.filter((session) => !isExportDate(session.date)).length;
  const changeScope = (value) => { setScope(value); setMessage(""); };

  const exportData = async () => {
    if (inFlight.current || !isHydrated) return;
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    try {
      const exported = buildWorkoutExport(getExportState(), options);
      const json = JSON.stringify(exported, null, 2);
      const stamp = exported.metadata.exportedAt.replace(/[:.]/g, "-");
      const range = scope === "range" ? `${startDate}_to_${endDate}` : "all";
      const result = await saveWorkoutExport(json, `workout-ethics_${range}_${stamp}.json`);
      setMessage(result);
    } catch (error) {
      setMessage(error.message || "Could not export your workouts. Please try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <View>
      <SectionHeader title="Export data" subtitle="A detailed JSON copy, yours to keep" />
      <Text style={tw("mb-4 text-sm leading-5 text-muted")}>Includes every stored workout field, exercise and set, plus routines, schedule and preferences. Unfinished workouts are included. No rounding or summaries replace your records.</Text>
      <View style={tw("mb-4 flex-row flex-wrap gap-2")}>
        <Chip label="All data" active={scope === "all"} onPress={() => { if (!busy) changeScope("all"); }} />
        <Chip label="Date range" active={scope === "range"} onPress={() => { if (!busy) changeScope("range"); }} />
      </View>
      {scope === "range" ? (
        <View style={tw("mb-4 gap-3")}>
          {[["From date", startDate, setStartDate], ["Through date", endDate, setEndDate]].map(([label, value, setter]) => (
            <View key={label}>
              <Text style={tw("mb-2 text-xs font-semibold text-muted")}>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                value={value}
                editable={!busy}
                onChangeText={(text) => { setter(text); setMessage(""); }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={10}
                style={tw("h-12 rounded-xl border border-line bg-surface-alt px-4 text-sm text-ink")}
              />
            </View>
          ))}
          <Text style={tw("text-xs leading-5 text-muted")}>Both dates are included, using each workout’s recorded date. Choose the same date for a single day. Routines, schedule and preferences are always included.</Text>
          {undated > 0 ? <Text style={tw("text-xs leading-5 text-muted")}>{undated} workout{undated === 1 ? " has" : "s have"} no valid date and will only be included in All data.</Text> : null}
        </View>
      ) : null}
      <Text accessibilityLiveRegion="polite" style={tw("mb-3 text-xs leading-5 text-muted")}>{!isHydrated ? "Loading your saved workouts…" : validation || `${count} workout${count === 1 ? "" : "s"} will be exported${count === 0 ? "; your plan and preferences are still included" : ""}.`}</Text>
      <PrimaryButton title="Export JSON" onPress={exportData} loading={busy} disabled={!isHydrated || Boolean(validation)} tone="secondary" />
      {message ? <Text selectable accessibilityRole="alert" style={tw("mt-3 text-sm leading-5 text-muted")}>{message}</Text> : null}
      <Text style={tw("mt-3 text-xs leading-5 text-muted")}>Exports data currently on this device without changing it.{provider ? ` Sync first to include remote changes. The file may contain private ${provider} links.` : ""} Share your workout data only with people you trust.</Text>
    </View>
  );
}
