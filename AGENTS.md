# Workout Ethics — agent notes

Expo SDK 58 / RN 0.88 / Reanimated 4, Expo Router tabs. Package manager: pnpm (hoisted linker via `.npmrc` — required, isolated linking duplicates native modules).

## Styling (important)
- **No NativeWind.** It was removed because its native runtime used a different rem (14 vs 16 on web) and runtime CSS variables, so Android never matched web.
- Use `const tw = useTw()` from `lib/tw.js` → `style={tw("flex-row items-center px-4 bg-white text-ink")}`. It compiles Tailwind-style class strings to plain RN styles (1rem = 16px), so web and device render identically. Unknown classes log `tw: unknown class` in dev — extend `lib/tw.js` rather than ignoring.
- Color tokens come from `lib/theme.js` (`bg-white` = surface, `ink`/`paper` = foreground/background; monochrome only).
- Plain `Pressable`s use `style={pressable(tw("..."))}` for pressed feedback.
- Animated views: pass plain style objects only.

## Verify
- Android bundle: `npx expo export --platform android --output-dir <tmp>`
- Web: `npx expo start --web`, walk all five tabs + a workout.
- Exercise identity/catalog regression tests: `node --test utils/exerciseLibrary.test.mjs`
- Stop Metro before any `pnpm add/remove` (Windows file locks corrupt node_modules).
- JSON export regression tests: `node --test utils/workoutExport.test.mjs utils/workoutExportSave.test.mjs`. Export reads a fresh immutable state snapshot through `getExportState`; it must not trigger sync or modify state. Date ranges filter `session.date` inclusively, preserving whole records and including plan/preferences unchanged. Credentials live outside app state and are not exported.
- Native export uses `expo-file-system` + `expo-sharing` (requires a native rebuild after adding these modules). SDK 58 `File.write()` is asynchronous: await it before sharing. Keep successful export files in the OS-managed cache so receiving apps can finish reading them; web uses a JSON Blob download.
- JSON import lives in `components/WorkoutImport.js` (Settings, under Export). `utils/workoutImport.js` is strict by design: exact `format`/`schemaVersion`, per-workout shape checks, and metadata counts must match contents — any mismatch rejects the whole file before anything applies. Picker is `lib/pickWorkoutImport(.web).js`: native uses `expo-document-picker` with `type: "*/*"` (Android reports .json as octet-stream; validation is by content, not mime), web drives a hidden `<input type=file>`. Imported completed sessions get `localOnly: true, syncStatus: "local"`. Regression tests: `node --test utils/workoutImport.test.mjs`.

## Bottom navigation / liquid glass
- `@uginy/react-native-liquid-glass` renders only on iOS inside `components/FloatingTabBar.js`. Android always uses the plain-RN translucent fallback: the package's AGSL path samples a captured bitmap of the view tree and produced a dark, squared bar (it finds the largest view with a background — often a dark root — and applies `cornerRadius` in physical px, not dp). The pill shape/surface is plain RN (`borderRadius: 999`) so the bar is rounded on every platform regardless of the native module. A native dev-client/EAS rebuild is required after adding or upgrading the package — Expo Go cannot load it.
- Tab screens are wrapped in `components/FreezeWhenBlurred.js` so workout-log updates do not re-render every hidden tab. Do not remove the first-render allowance inside that component; without it, prefetched inactive screens freeze before producing their initial tree.
- `app/(tabs)/_layout.js` staggers `router.prefetch()` for inactive tabs shortly after launch. This is deliberate: it warms first tab visits without putting the cost inside the first tap.

## Camera rep counter (optional, on-device)
- `features/cameraRepCounter/` — VisionCamera v5 + ExecuTorch YOLO26 pose, fully opt-in via the Settings toggle (default off; when off, no camera UI renders, no permission is requested, no model loads). All code pure JS; every native-dependent module has a `.web.js` stub — web bundle must stay free of executorch/vision-camera imports.
- The rep engine (`repCounterEngine.js`) is pure/deterministic . Regression tests: `node --test features/cameraRepCounter/repCounterEngine.test.mjs`
- Needs a dev build (`npx expo run:android` or EAS dev profile) — never Expo Go. `minSdkVersion` is pinned at 26 via `expo-build-properties` + `android/gradle.properties`; do not lower it.
