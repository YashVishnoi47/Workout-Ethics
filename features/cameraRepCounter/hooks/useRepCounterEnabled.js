import { useEffect, useSyncExternalStore } from "react";
import {
  getCameraRepEnabledSnapshot,
  loadCameraRepEnabled,
  subscribeCameraRepEnabled,
} from "../storage";

// Reactive global toggle. Hydrates the in-memory snapshot from AsyncStorage on
// first mount, then stays in sync across every subscriber (Settings row,
// exercise cards) via the tiny listener set in storage.js.
export function useRepCounterEnabled() {
  useEffect(() => {
    loadCameraRepEnabled();
  }, []);
  return useSyncExternalStore(subscribeCameraRepEnabled, getCameraRepEnabledSnapshot, () => false);
}
