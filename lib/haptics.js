import { Platform, Vibration } from "react-native";
import * as Haptics from "expo-haptics";

// Android's view feedback can silently do nothing. Short system-amplitude
// pulses are perceptible on more Android devices, including Expo Go.
function feedback(duration, iosEffect) {
  if (Platform.OS === "web") return;
  try {
    if (Platform.OS === "android") {
      Vibration.vibrate(duration);
      return;
    }
    iosEffect().catch(() => {});
  } catch {
    // Haptics are supplementary; unavailable hardware must never block a tap.
  }
}

export function selectionHaptic() {
  feedback(24, () => Haptics.selectionAsync());
}

export function tapHaptic() {
  feedback(28, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

export function commitHaptic() {
  feedback(42, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

export function toggleHaptic(enabled) {
  feedback(enabled ? 32 : 24, () => Haptics.selectionAsync());
}

export function successHaptic() {
  feedback(55, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

export function errorHaptic() {
  feedback(65, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}
