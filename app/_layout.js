import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { useReducedMotion } from "react-native-reanimated";
import { WorkoutProvider, useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SplashOverlay } from "../components/SplashOverlay";

// Keep the native splash up until the overlay beneath it is rendered —
// the handoff is then invisible.
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigation() {
  const settings = useWorkoutSettings();
  const theme = settings.theme || "dark";
  const colors = getThemeColors(theme);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.style.colorScheme = theme;
      document.body.style.backgroundColor = colors.paper;
    }
  }, [theme, colors.paper]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <StatusBar style={theme === "dark" ? "light" : "dark"} backgroundColor={colors.paper} />
      <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? "fade" : "default", contentStyle: { backgroundColor: colors.paper } }} />
      <SplashOverlay />
    </View>
  );
}

export default function RootLayout() {
  return <GestureHandlerRootView style={{ flex: 1 }}><WorkoutProvider><RootNavigation /></WorkoutProvider></GestureHandlerRootView>;
}
