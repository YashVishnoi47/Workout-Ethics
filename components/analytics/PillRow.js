import React, { useCallback, useEffect, useRef } from "react";
import { ScrollView, Text } from "react-native";
import { PressableScale } from "../PressableScale";
import { useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { selectionHaptic } from "../../lib/haptics";

export function PillRow({ options, value, onChange, size = "sm" }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const scrollRef = useRef(null);
  const viewportWidth = useRef(0);
  const layouts = useRef({});
  const pendingScrollKey = useRef(value);

  const scrollValueIntoView = useCallback((key) => {
    const layout = layouts.current[key];
    if (!layout || !viewportWidth.current) return false;
    const target = Math.max(0, layout.x + layout.width / 2 - viewportWidth.current / 2);
    scrollRef.current?.scrollTo({ x: target, animated: false });
    return true;
  }, []);

  useEffect(() => {
    pendingScrollKey.current = value;
    if (value != null && scrollValueIntoView(value)) pendingScrollKey.current = null;
  }, [value, scrollValueIntoView]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(event) => {
        viewportWidth.current = event.nativeEvent.layout.width;
        if (pendingScrollKey.current != null && scrollValueIntoView(pendingScrollKey.current)) pendingScrollKey.current = null;
      }}
      contentContainerStyle={{ gap: 6, paddingRight: 8 }}
    >
      {options.map((option) => {
        const key = typeof option === "string" ? option : option.value;
        const label = typeof option === "string" ? option : option.label;
        const active = key === value;
        return (
          <PressableScale
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            onLayout={(event) => {
              layouts.current[key] = event.nativeEvent.layout;
              if (key === pendingScrollKey.current && scrollValueIntoView(key)) pendingScrollKey.current = null;
            }}
            onPress={() => {
              if (!active) selectionHaptic();
              onChange(key);
            }}
            scaleTo={0.95}
            style={{
              paddingHorizontal: size === "xs" ? 10 : 13,
              paddingVertical: size === "xs" ? 6 : 8,
              borderRadius: 999,
              backgroundColor: active ? colors.positiveButton : colors.control,
              borderWidth: active ? 0 : 1,
              borderColor: colors.line,
            }}
          >
            <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: "700", color: active ? colors.buttonText : colors.controlText }}>{label}</Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}
