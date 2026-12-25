import React, { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { EASE_IN_OUT } from "../lib/animation";
import { selectionHaptic } from "../lib/haptics";
import { PressableScale } from "./PressableScale";

export function SegmentedControl({ options, value, onChange, size = "md", style, accessibilityLabel }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const normalized = options.map((option) => typeof option === "string" ? { value: option, label: option } : option);
  const activeIndex = Math.max(0, normalized.findIndex((option) => option.value === value));
  const position = useSharedValue(activeIndex);
  const segment = trackWidth / Math.max(1, normalized.length);
  const height = size === "sm" ? 36 : 42;

  useEffect(() => {
    position.set(reducedMotion ? activeIndex : withTiming(activeIndex, { duration: 220, easing: EASE_IN_OUT }));
  }, [activeIndex, position, reducedMotion]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * segment }],
  }), [segment]);
  const activeRowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -position.get() * segment }],
  }), [segment]);

  return (
    <View accessibilityLabel={accessibilityLabel} style={[{ height, borderRadius: 999, backgroundColor: colors.control, borderWidth: 1, borderColor: colors.line, padding: 3 }, style]}>
      <View
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        style={{ position: "relative", flex: 1, flexDirection: "row", opacity: trackWidth ? 1 : 0 }}
      >
        {normalized.map((option) => {
          const active = option.value === value;
          return (
            <PressableScale
              key={option.value}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (!active) selectionHaptic();
                onChange(option.value);
              }}
              scaleTo={0.96}
              pressableStyle={{ flex: 1, minWidth: 0 }}
              style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999 }}
            >
              <Text numberOfLines={1} style={{ fontSize: size === "sm" ? 11 : 12, fontWeight: "600", color: colors.controlText }}>{option.label}</Text>
            </PressableScale>
          );
        })}
        {segment > 0 ? (
          <Animated.View
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no"
            {...(Platform.OS === "web" ? { "aria-hidden": true } : {})}
            style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: segment, overflow: "hidden", borderRadius: 999, backgroundColor: colors.positiveButton }, pillStyle]}
          >
            <Animated.View style={[{ width: trackWidth, height: "100%", flexDirection: "row" }, activeRowStyle]}>
              {normalized.map((option) => (
                <View key={option.value} style={{ width: segment, height: "100%", alignItems: "center", justifyContent: "center" }}>
                  <Text numberOfLines={1} style={{ fontSize: size === "sm" ? 11 : 12, fontWeight: "700", color: colors.buttonText }}>{option.label}</Text>
                </View>
              ))}
            </Animated.View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
