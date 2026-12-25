// Camera Rep Counter — optional, offline, on-device rep tracking.
// Public surface only; keep internal modules internal.

export { useRepCounterEnabled } from "./hooks/useRepCounterEnabled";
export {
  setCameraRepEnabled,
  loadCameraRepEnabled,
  getCameraRepEnabledSnapshot,
  subscribeCameraRepEnabled,
} from "./storage";
export { findRepProfile, getRepProfileById, REP_PROFILES } from "./exerciseRepProfiles";
export { createRepCounter } from "./repCounterEngine";

export { CameraRepTrigger } from "./components/CameraRepTrigger";
export { CameraRepModal } from "./components/CameraRepModal";
export { CameraRepSettingsRow } from "./components/CameraRepSettingsRow";
export { InstructionsSheet } from "./components/InstructionsSheet";
