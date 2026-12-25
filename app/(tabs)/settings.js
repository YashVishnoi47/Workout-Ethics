import { SyncSettings } from "workout-sync/settings";
import { provider } from "workout-sync";
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { WorkoutExport } from "../../components/WorkoutExport";
import { WorkoutImport } from "../../components/WorkoutImport";
import { ScreenHeader } from "../../components/ScreenHeader";
import { FreezeWhenBlurred } from "../../components/FreezeWhenBlurred";
import { useWorkout, useWorkoutSettings } from "../../context/WorkoutContext";
import { cancelWorkoutReminders, scheduleWorkoutReminders } from "../../lib/notifications";
import { SectionHeader } from "../../components/SectionHeader";
import { ThemeSwitch } from "../../components/ThemeSwitch";
import { Chip, ReminderTimeEditor, RestTimerEditor, formatRest } from "../../components/TimeEditors";
import { getThemeColors } from "../../lib/theme";
import { CameraRepSettingsRow } from "../../features/cameraRepCounter";
import { selectionHaptic, toggleHaptic } from "../../lib/haptics";
import { SPRING_SNAP } from "../../lib/animation";
import { pressable, useTw } from "../../lib/tw";

// iOS-style switch: the thumb slides on a spring — the motion is the state indication.
function Toggle({ value, onPress }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const reducedMotion = useReducedMotion();
  const travel = useSharedValue(value ? 24 : 0);

  useEffect(() => {
    const target = value ? 24 : 0;
    travel.set(reducedMotion ? target : withSpring(target, SPRING_SNAP));
  }, [value, reducedMotion, travel]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: travel.get() }] }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={onPress}
      hitSlop={8}
      style={pressable({ height: 32, width: 56, justifyContent: "center", borderRadius: 999, paddingHorizontal: 4, backgroundColor: value ? colors.positiveButton : colors.toggleOff })}
    >
      <Animated.View style={[{ height: 24, width: 24, borderRadius: 12, backgroundColor: colors.buttonText, boxShadow: "0 1px 4px rgba(0,0,0,0.2)" }, thumbStyle]} />
    </Pressable>
  );
}

const REMINDER_TIMES = [
  { label: "7:00", hour: 7, minute: 0 },
  { label: "8:00", hour: 8, minute: 0 },
  { label: "9:00", hour: 9, minute: 0 },
  { label: "18:00", hour: 18, minute: 0 },
];

function SettingsScreen() {
  const tw = useTw();
  const workout = useWorkout();
  const { routines, schedule, settings, updateSettings } = workout;
  const colors = getThemeColors(settings.theme);
  const [reminderMessage, setReminderMessage] = useState("");
  const reminderHour = Number.isInteger(settings.reminderHour) ? settings.reminderHour : 8;
  const reminderMinute = Number.isInteger(settings.reminderMinute) ? settings.reminderMinute : 0;
  const restSeconds = Number(settings.restSeconds) > 0 ? Number(settings.restSeconds) : 90;

  const toggleReminders = async () => {
    if (settings.remindersEnabled) {
      await cancelWorkoutReminders();
      updateSettings({ remindersEnabled: false });
      toggleHaptic(false);
      setReminderMessage("Workout reminders are off.");
      return;
    }
    try {
      const allowed = await scheduleWorkoutReminders(routines, schedule, reminderHour, reminderMinute);
      if (!allowed) {
        setReminderMessage("Allow notifications for Workout Ethics in Android Settings to turn on reminders.");
        return;
      }
      updateSettings({ remindersEnabled: true });
      toggleHaptic(true);
      setReminderMessage("Reminders are scheduled for each training day in your weekly plan.");
    } catch {
      setReminderMessage("Could not set reminders. Check notification permission in Android Settings and try again.");
    }
  };

  const changeReminderTime = async (time) => {
    updateSettings({ reminderHour: time.hour, reminderMinute: time.minute });
    if (settings.remindersEnabled) {
      try {
        const allowed = await scheduleWorkoutReminders(routines, schedule, time.hour, time.minute);
        if (!allowed) {
          updateSettings({ remindersEnabled: false });
          setReminderMessage("Notifications were disabled, so workout reminders are now off.");
        }
      } catch {
        setReminderMessage("Could not update the reminder time. Try again in a moment.");
      }
    }
  };

  return (
    <SafeAreaView style={tw("flex-1 bg-paper")} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 22, paddingBottom: 124 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader kicker="Make it yours" title="Settings" subtitle={provider ? "Your data stays on this phone until you choose to sync." : "Your data stays on this phone."} />

        <SectionHeader
          first
          title="Appearance"
          subtitle="Choose your training space"
          right={<ThemeSwitch value={settings.theme === "light" ? "light" : "dark"} onChange={(theme) => { selectionHaptic(); updateSettings({ theme }); }} />}
        />

        <SyncSettings workout={workout} />

        <View>
          <SectionHeader
            title="Workout reminders"
            subtitle="A quiet nudge on each training day"
            right={<Toggle value={Boolean(settings.remindersEnabled)} onPress={toggleReminders} />}
          />
          {reminderMessage ? <Text accessibilityRole="alert" style={tw("mb-3 text-xs leading-5 text-muted")}>{reminderMessage}</Text> : null}
          <Text style={tw("mb-3 text-xs font-semibold text-muted")}>Reminder time</Text>
          <View style={tw("mb-4 flex-row flex-wrap gap-2")}>
            {REMINDER_TIMES.map((time) => (
              <Chip key={time.label} label={time.label} active={time.hour === reminderHour && time.minute === reminderMinute} onPress={() => changeReminderTime(time)} />
            ))}
          </View>
          <Text style={tw("mb-3 text-xs font-semibold text-muted")}>Or any time you like</Text>
          <ReminderTimeEditor hour={reminderHour} minute={reminderMinute} onChange={(hour, minute) => changeReminderTime({ hour, minute })} />
        </View>

        <CameraRepSettingsRow />

        <View>
          <SectionHeader title="Training preferences" subtitle="Changes apply to new workout sessions." />
          <View style={tw("flex-row items-center justify-between")}>
            <Text style={tw("text-sm text-ink")}>Rest timer</Text>
            <Text style={tw("text-sm font-semibold text-ink")}>{formatRest(restSeconds)}</Text>
          </View>
          <View style={tw("mb-4 mt-3 flex-row flex-wrap gap-2")}>
            {[30, 60, 90, 120, 180].map((seconds) => (
              <Chip key={seconds} label={formatRest(seconds)} active={restSeconds === seconds} onPress={() => updateSettings({ restSeconds: seconds })} />
            ))}
          </View>
          <Text style={tw("mb-3 text-xs font-semibold text-muted")}>Or any length you like</Text>
          <RestTimerEditor seconds={restSeconds} onChange={(seconds) => updateSettings({ restSeconds: seconds })} />
        </View>
        <WorkoutExport />
        <WorkoutImport />
        <Text style={tw("mt-10 text-center text-[10px] font-medium uppercase tracking-[1.5px] text-muted")}>Workout Ethics · built for your training</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const MemoizedSettingsScreen = React.memo(SettingsScreen);

function SettingsScreenRoute() {
  return <FreezeWhenBlurred><MemoizedSettingsScreen /></FreezeWhenBlurred>;
}

export default React.memo(SettingsScreenRoute);
