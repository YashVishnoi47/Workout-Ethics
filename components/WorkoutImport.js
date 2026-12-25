import { provider } from "workout-sync";
import React, { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useWorkout } from "../context/WorkoutContext";
import { pressable, useTw } from "../lib/tw";
import { pickWorkoutImport } from "../lib/pickWorkoutImport";
import { MAX_IMPORT_BYTES, parseWorkoutExport } from "../utils/workoutImport";
import { AppDialog } from "./AppDialog";
import { PrimaryButton } from "./PrimaryButton";
import { SectionHeader } from "./SectionHeader";
import { Chip } from "./TimeEditors";

const CONFLICT_OPTIONS = [
  { value: "keep-existing", label: "Add new, keep existing" },
  { value: "overwrite", label: "Add new, overwrite matches" },
  { value: "replace", label: "Replace all workouts" },
];

const plural = (count, word, words = `${word}s`) => `${count} ${count === 1 ? word : words}`;

function formatExportedAt(value) {
  const ms = Date.parse(value || "");
  if (!Number.isFinite(ms)) return "an unknown date";
  return new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

// A disabled Chip keeps its shape but fades and ignores presses.
function OptionChip({ label, active, disabled, onPress }) {
  return (
    <View pointerEvents={disabled ? "none" : "auto"} style={{ opacity: disabled ? 0.4 : 1 }}>
      <Chip label={label} active={active} onPress={onPress} />
    </View>
  );
}

function describeResult(result) {
  const parts = [];
  if (result.added) parts.push(`${plural(result.added, "workout")} added`);
  if (result.overwritten) parts.push(`${plural(result.overwritten, "workout")} overwritten`);
  if (result.kept) parts.push(`${plural(result.kept, "workout")} kept as they were`);
  if (result.removed) parts.push(`${plural(result.removed, "workout")} removed`);
  if (result.skippedInProgress) parts.push(`${plural(result.skippedInProgress, "unfinished workout")} skipped`);
  if (result.plan) parts.push("routines and the weekly schedule imported");
  if (result.preferences) parts.push("preferences imported");
  if (!parts.length) return "Nothing changed — there was nothing selected to import.";
  return `Import complete: ${parts.join(", ")}.`;
}

export function WorkoutImport() {
  const tw = useTw();
  const { isHydrated, importWorkoutExport } = useWorkout();
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [workouts, setWorkouts] = useState(false);
  const [conflict, setConflict] = useState("keep-existing");
  const [plan, setPlan] = useState(false);
  const [preferences, setPreferences] = useState(false);
  const [picking, setPicking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const inFlight = useRef(false);
  const summary = file?.summary || null;
  const busy = picking || importing;

  const resetOptions = (nextSummary) => {
    setWorkouts(nextSummary.sessionCount > 0);
    setConflict("keep-existing");
    setPlan(false);
    setPreferences(false);
  };

  const clearPreview = () => {
    setFile(null);
    setError("");
    setConfirmReplace(false);
  };

  const chooseFile = async () => {
    if (inFlight.current || !isHydrated) return;
    inFlight.current = true;
    setPicking(true);
    setError("");
    setMessage("");
    try {
      const picked = await pickWorkoutImport();
      if (!picked) return;
      if (picked.text.length > MAX_IMPORT_BYTES) {
        clearPreview();
        setError(`That file is too large to import — exports can be up to ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)} MB.`);
        return;
      }
      const parsed = parseWorkoutExport(picked.text);
      if (!parsed.ok) {
        clearPreview();
        setError(parsed.error);
        return;
      }
      setFile({ name: picked.name, exported: parsed.exported, summary: parsed.summary });
      resetOptions(parsed.summary);
    } catch (e) {
      clearPreview();
      setError(e.message || "The file could not be read. Try exporting it again.");
    } finally {
      inFlight.current = false;
      setPicking(false);
    }
  };

  const runImport = () => {
    if (inFlight.current || !file) return;
    inFlight.current = true;
    setImporting(true);
    setError("");
    try {
      const result = importWorkoutExport(file.exported, { workouts, conflict, plan, preferences });
      setFile(null);
      setConfirmReplace(false);
      setMessage(describeResult(result));
    } catch (e) {
      setConfirmReplace(false);
      setError(e.message || "The import could not be completed. Your data was not changed.");
    } finally {
      inFlight.current = false;
      setImporting(false);
    }
  };

  const requestImport = () => {
    if (!file) return;
    if (workouts && conflict === "replace") setConfirmReplace(true);
    else runImport();
  };

  const liveLine = () => {
    if (!summary) return "";
    const parts = [];
    if (workouts && summary.sessionCount) {
      if (conflict === "replace") parts.push(`every workout on this phone will be replaced by the ${plural(summary.sessionCount, "workout")} in the file`);
      else if (conflict === "overwrite") parts.push(`${plural(summary.sessionCount, "workout")} will be added and matching workouts on this phone will be overwritten`);
      else parts.push(`${plural(summary.sessionCount, "workout")} will be added; workouts already on this phone are kept as they are`);
    }
    if (plan) parts.push("routines and the weekly schedule will be imported");
    if (preferences) parts.push("theme, units and the rest timer will be imported");
    if (!parts.length) return "Nothing selected yet — turn on at least one option to import.";
    return `This will be imported: ${parts.join("; ")}.`;
  };

  const canImport = Boolean(file) && !busy && (workouts || plan || preferences);

  return (
    <View>
      <SectionHeader title="Import data" subtitle="Restore a Workout Ethics export" />
      <Text style={tw("mb-4 text-sm leading-5 text-muted")}>Reads a JSON file created by Export data above — nothing else. Choose what comes back: workouts, your plan, or your preferences.</Text>
      <PrimaryButton title="Choose JSON file" onPress={chooseFile} loading={picking} disabled={!isHydrated} tone="secondary" />
      {error ? <Text selectable accessibilityRole="alert" style={tw("mt-3 text-sm leading-5 text-muted")}>{error}</Text> : null}
      {file && summary ? (
        <View style={tw("mt-4")}>
          <View style={tw("mb-4 rounded-2xl border border-line bg-surface-alt p-3.5")}>
            <Text numberOfLines={1} style={tw("text-sm font-semibold text-ink")}>{file.name}</Text>
            <Text style={tw("mt-1.5 text-xs leading-5 text-muted")}>
              Exported {formatExportedAt(summary.exportedAt)} · {plural(summary.sessionCount, "workout")} · {plural(summary.exerciseCount, "exercise")} · {plural(summary.setCount, "set")}
            </Text>
            {summary.firstDate ? <Text style={tw("mt-1 text-xs leading-5 text-muted")}>Workouts from {summary.firstDate} to {summary.lastDate}</Text> : null}
            {summary.scope === "range" && summary.dateRange ? (
              <Text style={tw("mt-1 text-xs leading-5 text-muted")}>Date-range export ({summary.dateRange.startDate} to {summary.dateRange.endDate}) — workouts outside that range are not in the file.</Text>
            ) : null}
            <Text style={tw("mt-1 text-xs leading-5 text-muted")}>{summary.hasPlan ? `Includes ${plural(summary.routineCount, "routine")} and the weekly schedule.` : "No routines or schedule in this file."}</Text>
            <Text style={tw("mt-1 text-xs leading-5 text-muted")}>{summary.hasPreferences ? "Includes theme, units and rest timer." : "No preferences in this file."}</Text>
          </View>

          <Text style={tw("mb-2 text-xs font-semibold text-muted")}>What to import</Text>
          <View style={tw("mb-4 flex-row flex-wrap gap-2")}>
            <OptionChip label="Workouts" active={workouts} disabled={!summary.sessionCount} onPress={() => setWorkouts(!workouts)} />
            <OptionChip label="Routines & weekly schedule" active={plan} disabled={!summary.hasPlan} onPress={() => setPlan(!plan)} />
            <OptionChip label="Theme, units & rest timer" active={preferences} disabled={!summary.hasPreferences} onPress={() => setPreferences(!preferences)} />
          </View>

          {workouts && summary.sessionCount ? (
            <View>
              <Text style={tw("mb-2 text-xs font-semibold text-muted")}>When a workout already exists</Text>
              <View style={tw("mb-4 flex-row flex-wrap gap-2")}>
                {CONFLICT_OPTIONS.map((option) => (
                  <Chip key={option.value} label={option.label} active={conflict === option.value} onPress={() => setConflict(option.value)} />
                ))}
              </View>
            </View>
          ) : null}

          <Text accessibilityLiveRegion="polite" style={tw("mb-4 text-xs leading-5 text-ink")}>{liveLine()}</Text>

          <PrimaryButton title="Import" onPress={requestImport} loading={importing} disabled={!canImport} />
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel import" onPress={() => { if (!importing) clearPreview(); }} style={pressable(tw("mt-3 items-center py-2"))}>
            <Text style={tw("text-xs font-semibold text-muted")}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}
      {message ? <Text selectable accessibilityRole="alert" style={tw("mt-3 text-sm leading-5 text-muted")}>{message}</Text> : null}
      <Text style={tw("mt-3 text-xs leading-5 text-muted")}>Imported workouts stay on this phone.{provider ? ` Use Sync to ${provider} on a workout to upload it. Replaced remote workouts return on the next sync.` : ""} Reminders are never imported.</Text>
      <AppDialog
        visible={confirmReplace}
        title="Replace all workouts?"
        message={`Every workout on this phone will be removed and replaced by the ${plural(summary?.sessionCount || 0, "workout")} in the file. Export first if you want a copy of what is here now.${provider ? " Synced workouts return on the next sync." : ""}`}
        onRequestClose={() => setConfirmReplace(false)}
        actions={[
          { label: "Cancel", onPress: () => setConfirmReplace(false) },
          { label: "Replace all", tone: "danger", onPress: runImport },
        ]}
      />
    </View>
  );
}
