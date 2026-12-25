# Workout Ethics

An offline workout tracker for lifters who want to plan their week, log sets quickly between rests, and see how their lifts change over time. No account is required.

> **Android APK coming soon.** The first public APK will be available on [GitHub Releases](https://github.com/YashVishnoi47/Workout-Ethics/releases). Installation instructions and release notes will accompany the download. Until then, you can [run the app from source](#run-from-source).

![Bench press, lat pulldown and squat training](assets/training-photos.png)

## From your weekly plan to your next personal record

| Screen | What you can do |
| --- | --- |
| **Today** | Start the routine scheduled for today or resume an unfinished workout. |
| **Plan** | Build a push/pull/legs split or create your own. Assign routines to weekdays, add rest days, and reorder exercises. |
| **History** | Revisit past workouts and review the weight, reps, and effort you logged for each set. |
| **Analytics** | Compare training volume, workout frequency, and exercise progress across daily, weekly, monthly, yearly, and all-time views. |
| **Settings** | Choose a light or dark theme, set rest timers and training reminders, enable camera counting, and manage backups. |

### Logging a set

If Monday is leg day, assign a legs routine to Monday in **Plan**. When you start it from **Today**, the exercises are already listed. Tap a set to adjust weight and reps with the plus and minus controls, enter a number directly, or reuse your previous numbers. Record how hard the set felt and mark it complete.

| Effort | What it means |
| --- | --- |
| No failure | You could have done several more reps. |
| Close to failure | You had very few reps left. |
| Failure | You couldn't complete another rep. |

### Tracking progress

Open the analytics icon beside an exercise to see its history. The personal records page collects your heaviest completed lifts across exercises.

If you bench 60 kg for 8 reps and later lift 80 kg for 1 rep, your bench press PR is **80 kg**. Reps stay in the log, but they don't increase the record through an estimated one-rep max.

### Optional camera rep counter

Camera tracking is off by default. Enable it in **Settings** and open the camera during a supported exercise. The first use downloads a pose model, so you'll need an internet connection for that step. Pose estimation runs on the device.

Use the in-app accuracy guide to position your phone. Check the count before saving, especially if part of your movement went out of frame. You can delete the downloaded model in Settings.

## Data and backups

The app stores your workout log, routines, schedule, and preferences locally. Before switching phones or uninstalling, export a JSON backup from **Settings** and save it somewhere you control. Choose the full history for a complete backup or a date range for selected workouts.

When importing, review the summary before choosing whether to merge or replace workouts. **Replace removes the current local workouts.** Export a backup first if you might need them again. Backup files contain personal training data.

## Technology

| Area | Implementation |
| --- | --- |
| App | JavaScript, React 19.3, React Native 0.88, Expo SDK 58 |
| Navigation | Expo Router with file-based screens in [app](app/) |
| Interface | React Native styles, a [shared theme](lib/theme.js), and [Tailwind-style utilities](lib/tw.js) |
| Motion and touch | Reanimated 4, Gesture Handler, Expo Haptics, and Android vibration feedback |
| Charts | Custom charts drawn with React Native SVG |
| Storage and backups | AsyncStorage, Expo FileSystem, Document Picker, and Sharing |
| Reminders | Local notifications through Expo Notifications |
| Camera | VisionCamera 5, React Native ExecuTorch, and YOLO26 Pose |

## Run from source

Use Node.js 22.13+ on the 22.x line and pnpm 10.13.1. Keep the hoisted linker in [.npmrc](.npmrc) so native modules resolve consistently.

```sh
git clone https://github.com/YashVishnoi47/Workout-Ethics.git
cd Workout-Ethics
pnpm install --frozen-lockfile
```

### Android

Install JDK 17 and the Android SDK. Connect an Android device with USB debugging enabled or start an emulator. The project targets a minimum of Android 8.0 (API 26).

```sh
npx expo run:android
```

Use a native development build for the camera counter. Expo Go doesn't include the required native modules. For subsequent JavaScript changes, start Metro with `npx expo start --dev-client`.

### Browser preview

```sh
npx expo start --web
```

The browser preview is useful for checking layouts and workout flows. Camera rep counting requires a native build.

### Build your own APK

To build through EAS, sign in with the EAS CLI, link your own Expo project with `eas init`, then run the [preview profile](eas.json).

```sh
eas build -p android --profile preview
```

## Tests and feedback

Run the exercise library, backup, import, and rep-counting tests from the project root.

```sh
node --test utils/exerciseLibrary.test.mjs utils/workoutExport.test.mjs utils/workoutExportSave.test.mjs utils/workoutImport.test.mjs features/cameraRepCounter/repCounterEngine.test.mjs
```

[Report an issue](https://github.com/YashVishnoi47/Workout-Ethics/issues) with your device model, OS version, steps to reproduce, and what you expected to happen. Please leave personal workout backups out of public reports.
