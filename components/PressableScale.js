import React from "react";
import { Pressable } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { EASE_OUT } from "../lib/animation";

/**
 * Press feedback wrapper: scales the visual container down on press-in and back
 * on release, driven by a shared value on the UI thread so it interrupts
 * correctly when the finger releases mid-animation. Reduced motion swaps the
 * scale for a quiet opacity change.
 *
 * `style` styles the animated visual container; `pressableStyle` styles the
 * outer touch target (use it for margins and flex sizing).
 */
export function PressableScale({
  children,
  style,
  pressableStyle,
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  ...props
}) {
  const reducedMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const setPressed = (value) => {
    pressed.set(value || reducedMotion
      ? withTiming(value, { duration: value ? 85 : 140, easing: EASE_OUT })
      : withSpring(0, { duration: 240, dampingRatio: 0.9, overshootClamping: true }));
  };

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reducedMotion ? 1 : 1 + pressed.get() * (scaleTo - 1) }],
    opacity: reducedMotion ? 1 - pressed.get() * 0.25 : 1,
  }));

  return (
    <Pressable
      {...props}
      style={pressableStyle}
      onPressIn={(event) => {
        setPressed(1);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(0);
        onPressOut?.(event);
      }}
    >
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </Pressable>
  );
}
