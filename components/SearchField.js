import React from "react";
import { Platform, Pressable, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { useTw } from "../lib/tw";

// Secondary-coloured search bar: grey fill with a hairline edge so it reads as
// a field, not a blank row.
export function SearchField({ value, onChangeText, placeholder = "Search", onClear, accessibilityLabel }) {
  const tw = useTw();
  const colors = getThemeColors(useWorkoutSettings().theme);
  const clear = onClear || (() => onChangeText?.(""));
  return (
    <View style={tw("h-12 flex-row items-center rounded-2xl border border-line bg-surface-alt px-4")}>
      <Ionicons name="search-outline" size={18} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={accessibilityLabel || placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={[tw("h-12 flex-1 px-3 text-sm text-ink"), Platform.OS === "web" ? { outlineStyle: "none" } : null]}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={clear} hitSlop={8}>
          <Ionicons name="close-circle" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}
