import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { EASE_OUT } from "../lib/animation";

// One light entrance per mount: a short fade with an 8px rise, delayed at most
// ~105ms for staggered siblings. Content is never held invisible longer than
// about a third of a second, so prefetched tab screens still render their first
// tree before the freeze can catch them. Reduced motion renders children
// immediately — the entrance adds nothing there.
export function Enter({ index = 0, distance = 8, children, style, ...props }) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const offset = useSharedValue(reducedMotion ? 0 : distance);

  useEffect(() => {
    if (reducedMotion) return;
    const delay = Math.min(index, 3) * 35;
    opacity.set(withDelay(delay, withTiming(1, { duration: 220, easing: EASE_OUT })));
    offset.set(withDelay(delay, withTiming(0, { duration: 220, easing: EASE_OUT })));
    // Runs once per mount by design — index/distance changes must not replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: offset.get() }],
  }));

  if (reducedMotion) return <View style={style} {...props}>{children}</View>;
  return <Animated.View style={[style, animStyle]} {...props}>{children}</Animated.View>;
}
