import AsyncStorage from "@react-native-async-storage/async-storage";

const ENABLED_KEY = "@workout-ethics/camera-rep-counter/enabled";
const MUTED_KEY = "@workout-ethics/camera-rep-counter/muted";
const OVERLAY_KEY = "@workout-ethics/camera-rep-counter/skeleton-overlay";

// The toggle lives outside the main workout state document on purpose: it is a
// device-local preference and must never travel through Notion sync or exports.
const listeners = new Set();
let enabledCache = null;

const readBool = async (key, fallback) => {
  try {
    const value = await AsyncStorage.getItem(key);
    if (value === null) return fallback;
    return value === "1";
  } catch {
    return fallback;
  }
};

const writeBool = (key, value) => AsyncStorage.setItem(key, value ? "1" : "0").catch(() => {});

const notify = () => listeners.forEach((listener) => listener(enabledCache === true));

export function subscribeCameraRepEnabled(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Synchronous view used by render paths; hydrated by useRepCounterEnabled.
export function getCameraRepEnabledSnapshot() {
  return enabledCache === true;
}

export async function loadCameraRepEnabled() {
  const value = await readBool(ENABLED_KEY, false);
  if (enabledCache !== value) {
    enabledCache = value;
    notify();
  }
  return value;
}

export async function setCameraRepEnabled(value) {
  const next = Boolean(value);
  if (enabledCache === next) return;
  enabledCache = next;
  notify();
  await writeBool(ENABLED_KEY, next);
}

export const loadCameraRepMuted = () => readBool(MUTED_KEY, false);
export const setCameraRepMuted = (value) => writeBool(MUTED_KEY, value);

export const loadSkeletonOverlayEnabled = () => readBool(OVERLAY_KEY, true);
export const setSkeletonOverlayEnabled = (value) => writeBool(OVERLAY_KEY, value);
