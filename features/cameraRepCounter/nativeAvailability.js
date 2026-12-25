import { TurboModuleRegistry } from "react-native";

// Whether this binary was built with the camera rep counter's native modules.
// `TurboModuleRegistry.get` returns null instead of throwing, so this probe is
// safe on any binary — including Expo Go and stale dev clients. Use it BEFORE
// importing native-dependent modules: a module-scope throw inside import()
// still reaches the global error reporter in dev even when the rejection is
// caught, so the import must not be attempted at all when the native code is
// absent.
export function cameraNativeModulesPresent() {
  return (
    TurboModuleRegistry.get("NitroModules") != null &&
    TurboModuleRegistry.get("RnExecutorch") != null
  );
}
