import React, { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { selectionHaptic, tapHaptic } from "../lib/haptics";
import { PressableScale } from "./PressableScale";

export const MAX_REST_SECONDS = 5999;

export function formatClock(hour24, minute) {
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 || 12;
  return `${hour}:${String(minute).padStart(2, "0")} ${period}`;
}

export function formatRest(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (!minutes) return `${seconds}s`;
  return seconds ? `${minutes}m ${String(seconds).padStart(2, "0")}s` : `${minutes}m`;
}

const digits = (text) => text.replace(/[^0-9]/g, "").slice(0, 2);

function useColors() {
  return getThemeColors(useWorkoutSettings().theme);
}

export function Chip({ label, active, onPress }) {
  const colors = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={() => { if (!active) selectionHaptic(); onPress(); }}
      scaleTo={0.94}
      style={{ borderRadius: 999, borderCurve: "continuous", paddingHorizontal: 16, paddingVertical: 10, backgroundColor: active ? colors.positiveButton : colors.control, borderWidth: active ? 0 : 1, borderColor: colors.line }}
    >
      <Text style={{ fontSize: 12, fontWeight: "600", color: active ? colors.buttonText : colors.controlText }}>{label}</Text>
    </PressableScale>
  );
}

function Field({ value, onChangeText, label, placeholder, onSubmit }) {
  const colors = useColors();
  return (
    <View style={{ alignItems: "center" }}>
      <TextInput
        value={value}
        onChangeText={(text) => onChangeText(digits(text))}
        keyboardType="number-pad"
        maxLength={2}
        selectTextOnFocus
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        onSubmitEditing={onSubmit}
        style={{ height: 52, width: 68, borderRadius: 16, borderCurve: "continuous", textAlign: "center", fontSize: 22, fontWeight: "700", backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, color: colors.ink, padding: 0 }}
      />
      <Text style={{ marginTop: 4, fontSize: 10, fontWeight: "600", letterSpacing: 1, color: colors.muted }}>{label}</Text>
    </View>
  );
}

function SetButton({ disabled, onPress, label = "Set" }) {
  const colors = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => { tapHaptic(); onPress(); }}
      scaleTo={0.94}
      style={{ height: 52, borderRadius: 999, borderCurve: "continuous", paddingHorizontal: 22, alignItems: "center", justifyContent: "center", backgroundColor: disabled ? colors.button : colors.positiveButton, opacity: disabled ? 0.55 : 1 }}
    >
      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.buttonText }}>{label}</Text>
    </PressableScale>
  );
}

// Any time of day: hour, minute and AM/PM entered freely. The preset chips above
// stay as shortcuts; this is the escape hatch for everything else.
export function ReminderTimeEditor({ hour, minute, onChange }) {
  const colors = useColors();
  const [hourText, setHourText] = useState("");
  const [minuteText, setMinuteText] = useState("");
  const [pm, setPm] = useState(hour >= 12);

  useEffect(() => {
    setHourText(String(hour % 12 || 12));
    setMinuteText(String(minute).padStart(2, "0"));
    setPm(hour >= 12);
  }, [hour, minute]);

  const h12 = Number(hourText);
  const m = Number(minuteText);
  const valid = hourText !== "" && minuteText !== "" && h12 >= 1 && h12 <= 12 && m >= 0 && m <= 59;
  const next24 = valid ? (h12 % 12) + (pm ? 12 : 0) : hour;
  const dirty = valid && (next24 !== hour || m !== minute);

  const apply = () => { if (dirty) onChange(next24, m); };

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <Field value={hourText} onChangeText={setHourText} label="HOUR" placeholder="7" onSubmit={apply} />
        <Text style={{ height: 52, lineHeight: 52, fontSize: 22, fontWeight: "700", color: colors.muted }}>:</Text>
        <Field value={minuteText} onChangeText={setMinuteText} label="MIN" placeholder="00" onSubmit={apply} />
        <View style={{ height: 52, flexDirection: "row", borderRadius: 999, borderCurve: "continuous", padding: 3, backgroundColor: colors.control, borderWidth: 1, borderColor: colors.line }}>
          {["AM", "PM"].map((period) => {
            const active = (period === "PM") === pm;
            return (
              <PressableScale
                key={period}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => { if (!active) selectionHaptic(); setPm(period === "PM"); }}
                scaleTo={0.94}
                style={{ flex: 1, minWidth: 44, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: active ? colors.positiveButton : colors.control }}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.buttonText : colors.controlText }}>{period}</Text>
              </PressableScale>
            );
          })}
        </View>
      </View>
      <View style={{ marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 12, color: colors.muted }}>{valid ? `Remind me at ${formatClock(next24, m)}` : "Enter an hour 1–12 and minutes 0–59"}</Text>
        <SetButton disabled={!dirty} onPress={apply} />
      </View>
    </View>
  );
}

// Any rest length: minutes and seconds typed freely (up to 99:59).
export function RestTimerEditor({ seconds, onChange }) {
  const colors = useColors();
  const [minText, setMinText] = useState("");
  const [secText, setSecText] = useState("");

  useEffect(() => {
    setMinText(String(Math.floor(seconds / 60)));
    setSecText(String(seconds % 60).padStart(2, "0"));
  }, [seconds]);

  const total = (Number(minText) || 0) * 60 + (Number(secText) || 0);
  const valid = (minText !== "" || secText !== "") && total >= 1 && total <= MAX_REST_SECONDS;
  const dirty = valid && total !== seconds;
  const apply = () => { if (dirty) onChange(total); };

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <Field value={minText} onChangeText={setMinText} label="MIN" placeholder="1" onSubmit={apply} />
        <Text style={{ height: 52, lineHeight: 52, fontSize: 22, fontWeight: "700", color: colors.muted }}>:</Text>
        <Field value={secText} onChangeText={setSecText} label="SEC" placeholder="30" onSubmit={apply} />
        <View style={{ flex: 1 }} />
        <SetButton disabled={!dirty} onPress={apply} />
      </View>
      <Text style={{ marginTop: 10, fontSize: 12, color: colors.muted }}>
        {valid ? `Rest ${formatRest(total)} between sets` : "Enter between 1 second and 99:59"}
      </Text>
    </View>
  );
}
