import React, { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { EASE_OUT, EASE_SHEET } from "../lib/animation";
import { getThemeColors, isDarkPalette } from "../lib/theme";
import { Glass } from "./Glass";
import { PressableScale } from "./PressableScale";

export function AppSheet({ visible, title, subtitle, onClose, onClosed, children, footer }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const dark = isDarkPalette(colors);
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const hasShown = useRef(false);
  const closedRef = useRef(onClosed);
  closedRef.current = onClosed;

  const show = useCallback(() => {
    hasShown.current = true;
    if (visible) progress.set(withTiming(1, { duration: reducedMotion ? 120 : 300, easing: EASE_SHEET }));
  }, [progress, visible, reducedMotion]);

  useEffect(() => {
    let timeout;
    if (visible) {
      setMounted(true);
      // Native modal presentation is asynchronous. Start from onShow so the
      // animation is visible from its first frame on Android and iOS.
      if (hasShown.current || Platform.OS === "web") show();
    } else if (mounted) {
      progress.set(withTiming(0, { duration: reducedMotion ? 80 : 180, easing: EASE_OUT }));
      timeout = setTimeout(() => {
        hasShown.current = false;
        setMounted(false);
        if (Platform.OS !== "ios") closedRef.current?.();
      }, reducedMotion ? 90 : 190);
    }
    return () => clearTimeout(timeout);
  }, [visible, mounted, reducedMotion, progress, show]);

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      { translateY: reducedMotion ? 0 : (1 - progress.get()) * 64 },
      { scale: reducedMotion ? 1 : 0.985 + progress.get() * 0.015 },
    ],
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose} onShow={show}
      onDismiss={Platform.OS === "ios" ? () => closedRef.current?.() : undefined}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: dark ? "rgba(0,0,0,0.72)" : "rgba(0,0,0,0.42)" }, backdropStyle]}>
          <Pressable accessibilityLabel="Dismiss" onPress={onClose} style={{ flex: 1 }} />
        </Animated.View>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ justifyContent: "flex-end" }}>
          <Animated.View
            style={[
              {
                width: "100%",
                maxWidth: 620,
                maxHeight: Math.round(height * 0.88),
                alignSelf: "center",
                transformOrigin: "50% 100%",
              },
              sheetStyle,
            ]}
          >
            <Glass
              radius={30}
              intensity="solid"
              style={{
                maxHeight: Math.round(height * 0.88),
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                borderBottomWidth: 0,
                paddingBottom: Math.max(insets.bottom, 10),
              }}
            >
            <View style={{ alignItems: "center", paddingTop: 8 }}>
              <View style={{ width: 38, height: 4, borderRadius: 999, backgroundColor: colors.line }} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingHorizontal: 24, paddingTop: 10, paddingBottom: 12 }}>
              <View style={{ flex: 1, paddingRight: 14 }}>
                <Text style={{ color: colors.ink, fontSize: 21, fontWeight: "700", letterSpacing: -0.4 }}>{title}</Text>
                {subtitle ? <Text style={{ marginTop: 3, color: colors.muted, fontSize: 12, lineHeight: 17 }}>{subtitle}</Text> : null}
              </View>
              <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} scaleTo={0.92} style={{ height: 40, width: 40, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: colors.control, borderWidth: 1, borderColor: colors.line }}>
                <Ionicons name="close" size={19} color={colors.controlText} />
              </PressableScale>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: footer ? 10 : 24 }}>
              {children}
            </ScrollView>
            {footer ? <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 24, paddingTop: 12 }}>{footer}</View> : null}
            </Glass>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
