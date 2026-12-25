import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "workout-ethics-state-v1";

export async function loadAppState() {
  const value = await AsyncStorage.getItem(STORAGE_KEY);
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function persistAppState(value) {
  return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}
