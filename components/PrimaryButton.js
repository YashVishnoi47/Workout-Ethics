import React from "react";
import { Text } from "react-native";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { tapHaptic } from "../lib/haptics";
import { PressableScale } from "./PressableScale";
import { Loader } from "./Loader";

export function PrimaryButton({ title, onPress, disabled = false, loading = false, style, tone = "primary" }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const secondary = tone === "light" || tone === "secondary";
  const background = tone === "danger" ? colors.dangerButton : secondary ? colors.button : colors.positiveButton;
  const foreground = colors.buttonText;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      onPressIn={() => tapHaptic()}
      scaleTo={0.965}
      pressableStyle={[style, { opacity: disabled ? 0.45 : 1 }]}
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        paddingHorizontal: 20,
        backgroundColor: background,
        borderWidth: secondary ? 1 : 0,
        borderColor: colors.buttonBorder,
      }}
    >
      {loading ? <Loader size={20} color={foreground} /> : <Text style={{ fontSize: 16, fontWeight: "600", color: foreground, letterSpacing: -0.2 }}>{title}</Text>}
    </PressableScale>
  );
}
