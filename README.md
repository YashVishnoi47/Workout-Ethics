# Workout Ethics

An offline workout tracker for custom splits, sets, exercise history and personal records. Workouts stay on the device. Use Settings to back up or restore your data as JSON.

## Development

Use pnpm with the hoisted linker configured in .npmrc. Install dependencies with `pnpm install --frozen-lockfile`. For Android, install the Android SDK and JDK 17, then run `npx expo run:android`. Native camera tracking requires a development build. For a browser preview use `npx expo start --web`.

## Android APK

To use EAS, link your own Expo project first. Run `eas build -p android --profile preview` for an installable APK.
