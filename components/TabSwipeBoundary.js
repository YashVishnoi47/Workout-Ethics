import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { TABS } from "../lib/tabGesture";
import { FloatingTabBar } from "./FloatingTabBar";

const last = TABS.length - 1;
const PAGE_SPRING = { duration: 400, dampingRatio: 0.8, overshootClamping: true };

// Keep one rail mounted. Neighbours are painted before the drag starts and
// the tab bar reads the same fractional page as the rail on every frame.
export function TabSwipeBoundary({ index, onSelect, children }) {
  const { width } = useWindowDimensions();
  const { theme } = useWorkoutSettings();
  const reduced = useReducedMotion();
  const position = useSharedValue(index);
  const selected = useSharedValue(index);
  const start = useSharedValue(index);
  const [warm, setWarm] = useState(0);

  useEffect(() => {
    const timers = TABS.slice(1).map((_, i) => setTimeout(() => setWarm(previous => Math.max(previous, i + 1)), 350 + i * 180));
    return () => timers.forEach(clearTimeout);
  }, []);

  useLayoutEffect(() => {
    // Keep every page between the old and new selection ready during a jump.
    setWarm(previous => Math.max(previous, index));
    scheduleOnUI(() => {
      "worklet";
      // A gesture has already started its own spring before updating the route.
      // Other route changes retarget the same rail and pill from their live position.
      if (selected.get() === index) return;
      selected.set(index);
      position.set(reduced ? index : withSpring(index, PAGE_SPRING));
    });
  }, [index, selected, position, reduced]);

  const gesture = useMemo(() => Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-10, 10])
    .maxPointers(1)
    .onStart(() => {
      "worklet";
      cancelAnimation(position);
      start.set(position.get());
    })
    .onUpdate(event => {
      "worklet";
      if (reduced) return;
      const x = start.get() - event.translationX / width;
      position.set(Math.max(0, Math.min(last, x)));
    })
    .onEnd((event, success) => {
      "worklet";
      const from = selected.get();
      const velocity = Math.max(-5, Math.min(5, -event.velocityX / width));
      const projected = start.get() - event.translationX / width + velocity * 0.18;
      const delta = projected - from;
      const step = success && Math.abs(delta) > 0.32 ? Math.sign(delta) : 0;
      const target = Math.max(0, Math.min(last, from + step));
      selected.set(target);
      position.set(reduced ? target : withSpring(target, {
        ...PAGE_SPRING, velocity: success ? velocity : 0,
      }));
      if (target !== from) scheduleOnRN(onSelect, target);
    }), [width, reduced, position, selected, start, onSelect]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -position.get() * width }],
  }));

  return (
    <View style={{ flex: 1, overflow: "hidden", backgroundColor: getThemeColors(theme).paper }}>
      <GestureDetector gesture={gesture} touchAction="pan-y">
        <Animated.View style={{ flex: 1, overflow: "hidden" }}>
          <Animated.View style={[{ flex: 1, width: width * TABS.length, flexDirection: "row" }, style]}>
            {TABS.map(({ name }, i) => (
              <View key={name} style={{ width, overflow: "hidden" }}
                pointerEvents={index === i ? "auto" : "none"}
                accessibilityElementsHidden={index !== i}
                importantForAccessibility={index === i ? "auto" : "no-hide-descendants"}>
                {i <= Math.max(warm, index) || Math.abs(index - i) <= 1 ? children[i] : null}
              </View>
            ))}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      <FloatingTabBar index={index} pillPosition={position} onSelect={onSelect} />
    </View>
  );
}
