import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { WEEKDAYS } from "../data/defaultPlan";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export const REST_CHANNEL_ID = "workout-rest";
export const REMINDER_CHANNEL_ID = "workout-reminders";

export async function prepareNotifications() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(REST_CHANNEL_ID, {
      name: "Rest timer",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: "#ffffff",
    });
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: "Workout reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: "#ffffff",
    });
  }
  return Notifications.getPermissionsAsync();
}

export async function requestNotificationPermission() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function scheduleRestNotification(seconds, sessionId) {
  const allowed = await requestNotificationPermission();
  if (!allowed) return null;
  await prepareNotifications();
  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Rest complete",
      body: "Your next set is ready when you are.",
      data: { sessionId },
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, seconds),
      repeats: false,
      channelId: REST_CHANNEL_ID,
    },
  });
}

export async function cancelNotification(id) {
  if (id) await Notifications.cancelScheduledNotificationAsync(id);
}

export async function scheduleWorkoutReminders(routines, schedule, hour, minute) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((entry) => entry.content?.data?.kind === "workout-reminder").map((entry) => Notifications.cancelScheduledNotificationAsync(entry.identifier)));
  await prepareNotifications();
  const allowed = await requestNotificationPermission();
  if (!allowed) return false;

  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const routine = routines.find((entry) => entry.id === schedule?.[dayIndex]);
    if (!routine) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${routine.name} day`,
        body: `Today is ${WEEKDAYS[dayIndex]} — your ${routine.split.toLowerCase()} session is ready.`,
        data: { kind: "workout-reminder", routineId: routine.id, dayIndex },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: dayIndex + 1,
        hour,
        minute,
        repeats: true,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  }
  return true;
}

export async function cancelWorkoutReminders() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((entry) => entry.content?.data?.kind === "workout-reminder").map((entry) => Notifications.cancelScheduledNotificationAsync(entry.identifier)));
}
