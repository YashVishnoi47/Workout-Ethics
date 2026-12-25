import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { tapHaptic } from "../lib/haptics";
import { Enter } from "./Enter";
import { pressable, useTw } from "../lib/tw";

export function ScreenHeader({ kicker, title, onBack, right, subtitle }) {
  const tw = useTw();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  return (
    <Enter index={0}><View style={tw("mb-8 flex-row items-start justify-between")}>
      <View style={tw("flex-1 flex-row items-start")}>
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => { tapHaptic(); onBack(); }} hitSlop={12} style={pressable(tw("mr-3 mt-1 h-10 w-10 items-center justify-center rounded-full bg-control"))}>
            <Ionicons name="arrow-back" size={19} color={colors.controlText} />
          </Pressable>
        ) : null}
        <View style={tw("flex-1")}>
          {kicker ? <Text style={tw("mb-2 text-xs font-semibold text-muted")}>{kicker}</Text> : null}
          <Text style={tw("text-[34px] font-bold leading-[40px] tracking-[-1px] text-ink")}>{title}</Text>
          {subtitle ? <Text style={tw("mt-2 text-sm leading-5 text-muted")}>{subtitle}</Text> : null}
        </View>
      </View>
      {right ? <View style={tw("ml-3 pt-1")}>{right}</View> : null}
    </View></Enter>
  );
}
