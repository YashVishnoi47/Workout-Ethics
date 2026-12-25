import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useWorkout } from "../context/WorkoutContext";
import { EASE_OUT, EASE_SHEET } from "../lib/animation";
import { Logo } from "./Logo";

const BG = "#09090a";
const MUTED = "#a1a1a6";

// Keep the mark centered through the handoff to the hydrated first screen.
export function SplashOverlay() {
  const [done, setDone] = useState(false);
  return done ? null : <LaunchReveal setDone={setDone} />;
}

function LaunchReveal({ setDone }) {
  const { isHydrated } = useWorkout();
  const reducedMotion = useReducedMotion();
  const reveal = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    if (!reducedMotion) reveal.set(withTiming(1, { duration: 300, easing: EASE_OUT }));
  }, [reveal, reducedMotion]);

  useEffect(() => {
    if (!isHydrated) return;
    if (reducedMotion) {
      setDone(true);
      return;
    }
    exit.set(withDelay(300, withTiming(1, { duration: 300, easing: EASE_SHEET }, finished => {
      if (finished) scheduleOnRN(setDone, true);
    })));
  }, [isHydrated, reducedMotion, exit, setDone]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.get() }));
  const markStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -exit.get() * 28 }, { scale: 1 + exit.get() * 0.16 }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: reveal.get() * Math.max(0, 1 - exit.get() * 2),
    transform: [{ translateY: (1 - reveal.get()) * 10 - exit.get() * 12 }],
  }));
  const ruleStyle = useAnimatedStyle(() => ({
    opacity: (1 - exit.get()) * reveal.get(),
    transform: [{ scaleX: reveal.get() }],
  }));

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        {
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 100,
          backgroundColor: BG,
          alignItems: "center",
          justifyContent: "center",
        },
        overlayStyle,
      ]}
    >
      <View style={{ alignItems: "center" }}>
        <Animated.View style={markStyle}>
          <Logo size={160} variant="badge" />
        </Animated.View>
        <Animated.View style={[{ position: "absolute", top: 151, width: 280, alignItems: "center" }, wordStyle]}>
          <Text style={{ textAlign: "center", fontSize: 15, fontWeight: "700", letterSpacing: 3.6, color: "#f5f5f7" }}>WORKOUT ETHICS</Text>
          <Animated.View style={[{ marginTop: 17, width: 34, height: 2, borderRadius: 1, backgroundColor: MUTED }, ruleStyle]} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}
