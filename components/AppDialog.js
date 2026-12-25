import React, { useEffect, useRef, useState } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { EASE_OUT, EASE_SHEET } from "../lib/animation";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors, isDarkPalette } from "../lib/theme";
import { Glass } from "./Glass";
import { PressableScale } from "./PressableScale";

function DialogSurface({ children, shown, leaving, onExitDone }) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (shown && !leaving) progress.set(withTiming(1, { duration: reducedMotion ? 120 : 260, easing: EASE_SHEET }));
  }, [shown, leaving, progress, reducedMotion]);

  useEffect(() => {
    if (!leaving) return;
    progress.set(withTiming(0, { duration: reducedMotion ? 80 : 180, easing: EASE_OUT }, (finished) => {
      "worklet";
      if (finished && onExitDone) scheduleOnRN(onExitDone);
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      { translateY: reducedMotion ? 0 : (1 - progress.get()) * 16 },
      { scale: reducedMotion ? 1 : 0.97 + progress.get() * 0.03 },
    ],
  }));

  return (
    <Animated.View style={style}>
      <Glass radius={28} intensity="solid" style={{ padding: 24 }}>
        {children}
      </Glass>
    </Animated.View>
  );
}

export function AppDialog({ visible, title, message, actions = [], children, onRequestClose }) {
  // RN Modal renders in a separate native hierarchy — root theme vars never reach
  // it, so colors inside would resolve to nothing. Re-apply them here.
  const settings = useWorkoutSettings();
  const theme = settings.theme || "dark";
  const colors = getThemeColors(theme);
  const dark = isDarkPalette(colors);
  const reducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [leaving, setLeaving] = useState(false);
  const [shown, setShown] = useState(false);
  const scrim = useSharedValue(0);
  const content = useRef({ title, message, actions, children });
  if (visible) content.current = { title, message, actions, children };
  const display = content.current;

  useEffect(() => {
    if (visible) {
      setLeaving(false);
      setMounted(true);
      if (Platform.OS === "web" || shown) {
        setShown(true);
        scrim.set(withTiming(1, { duration: reducedMotion ? 90 : 200 }));
      }
    } else if (mounted) {
      setLeaving(true);
      scrim.set(withTiming(0, { duration: reducedMotion ? 80 : 180, easing: EASE_OUT }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.get() }));
  const doneLeaving = () => { setMounted(false); setLeaving(false); setShown(false); };

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onRequestClose}
      onShow={() => { if (visible) { setShown(true); scrim.set(withTiming(1, { duration: reducedMotion ? 90 : 200 })); } }}>
      <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 32 }}>
        <Animated.View style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: dark ? "rgba(0,0,0,0.72)" : "rgba(0,0,0,0.42)" }, scrimStyle]}>
          <Pressable accessibilityLabel="Dismiss" onPress={onRequestClose} style={{ flex: 1 }} />
        </Animated.View>
        <DialogSurface shown={shown} leaving={leaving} onExitDone={doneLeaving}>
          <Text style={{ fontSize: 18, fontWeight: "600", color: colors.ink, letterSpacing: -0.3 }}>{display.title}</Text>
          {display.message ? <Text style={{ marginTop: 8, fontSize: 14, lineHeight: 20, color: colors.muted }}>{display.message}</Text> : null}
          {display.children ? <View style={{ marginTop: 16 }}>{display.children}</View> : null}
          {display.actions.length ? (
            <View style={{ marginTop: 20, flexDirection: display.actions.length > 2 ? "column" : "row", gap: 8 }}>
              {display.actions.map((action) => {
                const primary = action.tone === "primary";
                const danger = action.tone === "danger";
                const disabled = !visible || action.disabled || action.loading;
                return (
                  <PressableScale
                    key={action.label}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    disabled={disabled}
                    onPress={action.onPress}
                    scaleTo={0.965}
                    pressableStyle={{ flex: display.actions.length > 2 ? undefined : 1, opacity: action.disabled || action.loading ? 0.5 : 1 }}
                    style={{
                      minHeight: 48,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 999,
                      paddingHorizontal: 16,
                      backgroundColor: danger ? colors.dangerButton : primary ? colors.positiveButton : colors.button,
                      borderWidth: primary || danger ? 0 : 1,
                      borderColor: colors.buttonBorder,
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: danger || primary ? "700" : "600", color: colors.buttonText }}>{action.label}</Text>
                  </PressableScale>
                );
              })}
            </View>
          ) : null}
        </DialogSurface>
      </View>
    </Modal>
  );
}
