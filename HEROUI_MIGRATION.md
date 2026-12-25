# HeroUI Native migration plan

> **Update:** NativeWind has since been removed entirely (see AGENTS.md / lib/tw.js). A HeroUI migration would now start from plain RN styles, adding Uniwind fresh.

Goal: adopt heroui-native components (buttons, bottom bar, dialogs, switches, inputs),
replacing the custom-built equivalents. User requirement: monochrome theme (already done).

## Critical constraint discovered

HeroUI Native requires **Uniwind** (not NativeWind) and **Tailwind CSS 4**.
NativeWind 4.2.7 requires `tailwindcss@~3`. **The two styling engines cannot coexist** —
the migration must be atomic, not incremental: swapping tailwind 3→4 breaks every
nativewind class in the app until the engine swap is complete.

## Steps (in order)

1. Stop any running metro server first — pnpm re-linking corrupts node_modules
   while metro holds file locks (happened twice; EPERM/ENOENT rename errors).
2. `pnpm add heroui-native uniwind react-native-gesture-handler tailwind-variants tailwind-merge tailwindcss@^4`
   `pnpm remove nativewind react-native-css-interop` — BUT NOTE: app code currently
   depends on `cssInterop` (app/_layout.js registers Animated.View) and `vars`
   (lib/theme.js + modal theme fixes). Remove those usages FIRST or in the same commit.
3. babel.config.js: remove `nativewind/babel` preset and `jsxImportSource: nativewind`.
4. metro.config.js: `withUniwindConfig(config, { cssEntryFile: './global.css' })` from `uniwind/metro`.
5. global.css: `@import 'tailwindcss'; @import 'uniwind'; @import 'heroui-native/styles';`
   plus monochrome theme tokens in Tailwind 4 `@theme` / `@variant light/dark` syntax
   (port lib/theme.js palettes — they are already monochrome).
   NOTE the in-app theme setting (light/dark/system in WorkoutContext) needs uniwind's
   theme-switching API — check https://docs.uniwind.dev for dark-mode control.
6. Delete tailwind.config.js (config moves into CSS).
7. app/_layout.js: wrap with GestureHandlerRootView (outermost, style flex:1) then
   HeroUINativeProvider. Remove vars()/cssInterop usage.
8. Replace components: PrimaryButton → heroui Button; toggles → heroui Switch;
   AppDialog/modals → heroui Dialog (also solves modal theming properly);
   bottom bar rebuild with heroui primitives; inputs → heroui Input where sensible.
   Use granular imports (heroui-native/button etc.) to keep bundle size down.
9. Remap all custom class tokens (bg-ink, bg-paper, bg-lime, text-muted, etc.) to the
   new CSS theme — most names can be preserved as @theme color tokens.
10. Verify: web bundle + Android device. Watch for: rem scale differences (uniwind
    rem=16 vs nativewind 14 — use polyfills: { rem: 14 } in metro config if layouts shift).

## State at time of writing

- package.json is at the pre-migration committed state (working).
- The monochrome conversion is DONE (accent = ink, white/black only).
- Popup transparency on native is FIXED (vars re-applied inside Modals) — becomes
  unnecessary once heroui Dialog is adopted.
- One failed install attempt happened (peer conflict + metro lock interference);
  node_modules was restored. If anything is odd: `pnpm install` then `npx expo start -c`.
