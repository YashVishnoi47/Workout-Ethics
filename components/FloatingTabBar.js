import React from "react";
import { PixelRatio, Platform, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LiquidGlassView } from "@uginy/react-native-liquid-glass";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "../lib/theme";
import { PressableScale } from "./PressableScale";
import { TABS } from "../lib/tabGesture";

const ICONS = {
  index: ["home-outline", "home"],
  plan: ["calendar-outline", "calendar"],
  history: ["time-outline", "time"],
  stats: ["stats-chart-outline", "stats-chart"],
  settings: ["settings-outline", "settings"],
};

// Bar geometry is derived from the window width, not an onLayout round-trip,
// so the pill is correctly placed on the very first frame (no 0-width flash,
// no jump while screens animate in, no re-render when layout settles).
const BAR_HORIZONTAL_MARGIN = 8;
const SHELL_BORDER = 1;
const ROW_PADDING = 3;
const INDICATOR_INSET = 2;
const TAB_HEIGHT = 44;

const labelTextStyle = (color) => ({
  fontSize: 10,
  fontWeight: "700",
  letterSpacing: 0.1,
  color,
});

function glassPalette() {
  return {
    dark: true,
    tintColor: "#000000",
    glassOpacity: 0.12,
    borderColor: "rgba(255,255,255,0.16)",
    surfaceColor: "rgba(15,15,16,0.94)",
    backgroundColor: "rgba(15,15,16,0.9)",
  };
}

// The liquid-glass native view only ships its real implementation on iOS.
// Android's AGSL path samples a captured bitmap of the view tree; it renders a
// dark, nearly-square surface on this app (the capture finds a dark root view
// and `cornerRadius` is applied in physical pixels, not dp), so Android always
// gets the deterministic RN fallback below.
function nativeGlassSupported() {
  if (Platform.OS !== "ios") return false;
  if (Number.parseInt(String(Platform.Version), 10) < 15) return false;

  // Older dev clients do not contain this native module; fall back instead of
  // rendering an unregistered native view.
  try {
    return Boolean(globalThis.expo?.getViewConfig?.("LiquidGlass"));
  } catch {
    return false;
  }
}

function GlassShell({ children }) {
  const glass = glassPalette();

  // The pill shape, border, translucent surface and shadow are all plain RN —
  // identical on every platform, so the shell can never render square or dark
  // regardless of what the native shader does. The native glass (iOS only) is
  // layered on top purely for the refraction effect.
  const shellStyle = {
    borderRadius: 999,
    borderCurve: "continuous",
    borderWidth: SHELL_BORDER,
    borderColor: glass.borderColor,
    backgroundColor: Platform.OS === "web" ? glass.backgroundColor : glass.surfaceColor,
    overflow: "hidden",
    elevation: 8,
    shadowColor: "#000000",
    shadowOpacity: glass.dark ? 0.28 : 0.13,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 7 },
    ...(Platform.OS === "web"
      ? {
          backdropFilter: "blur(28px) saturate(180%)",
          WebkitBackdropFilter: "blur(28px) saturate(180%)",
        }
      : null),
  };

  if (!nativeGlassSupported()) {
    return <View style={shellStyle}>{children}</View>;
  }

  return (
    <View style={shellStyle}>
      <LiquidGlassView
        blurRadius={32}
        refractionStrength={0.018}
        chromaticAberration={0.015}
        edgeGlowIntensity={glass.dark ? 0.22 : 0.16}
        magnification={1.03}
        glassOpacity={glass.glassOpacity}
        tintColor={glass.tintColor}
        fresnelPower={3.2}
        // The shader's corner radius is in physical pixels; the bar is
        // (TAB_HEIGHT + 2 * ROW_PADDING) dp tall, so half-height in px is a
        // true pill. The clipped shell guarantees the shape either way.
        cornerRadius={Math.ceil(((TAB_HEIGHT + ROW_PADDING * 2) / 2) * PixelRatio.get())}
        shadowOpacity={0}
        glareIntensity={0.18}
        borderIntensity={glass.dark ? 0.16 : 0.22}
        edgeWidth={1.6}
        liquidPower={1.3}
        saturation={1.06}
        brightness={glass.dark ? 0.98 : 1.03}
        noiseIntensity={0}
        iridescence={0}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />
      {children}
    </View>
  );
}

function ActiveTabLabel({ children, color, maxWidth, index, position }) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(position.get() - index) * 2),
  }));
  return (
    <Animated.Text accessible={false} numberOfLines={1}
      style={[labelTextStyle(color), { maxWidth, marginLeft: 3, flexShrink: 1 }, style]}>
      {children}
    </Animated.Text>
  );
}

function TabIcon({ outline, filled, colors, index, position }) {
  const activeStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(position.get() - index)),
  }));
  const inactiveStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(position.get() - index)),
  }));
  return (
    <View accessible={false} style={{ width: 19, height: 19 }}>
      <Animated.View style={[{ position: "absolute" }, inactiveStyle]}>
        <Ionicons name={outline} size={19} color={"#babac0"} />
      </Animated.View>
      <Animated.View style={[{ position: "absolute" }, activeStyle]}>
        <Ionicons name={filled} size={19} color={colors.buttonText} />
      </Animated.View>
    </View>
  );
}

export function FloatingTabBar({ index: activeIndex, pillPosition, onSelect }) {
  const insets = useSafeAreaInsets();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const { width: windowWidth } = useWindowDimensions();
  const slotWidth = Math.max(0, (windowWidth - BAR_HORIZONTAL_MARGIN * 2 - SHELL_BORDER * 2 - ROW_PADDING * 2) / TABS.length);
  const targetWidth = Math.max(0, slotWidth - INDICATOR_INSET * 2);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: targetWidth,
    transform: [{ translateX: ROW_PADDING + pillPosition.get() * slotWidth + INDICATOR_INSET }],
  }), [targetWidth, slotWidth]);

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: BAR_HORIZONTAL_MARGIN, right: BAR_HORIZONTAL_MARGIN, bottom: Math.max(insets.bottom, 6) + 6, zIndex: 20 }}>
      <GlassShell>
        <View style={{ position: "relative", flexDirection: "row", padding: ROW_PADDING }}>
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                left: 0,
                top: ROW_PADDING,
                bottom: ROW_PADDING,
                borderRadius: 999,
                borderCurve: "continuous",
                backgroundColor: colors.positiveButton,
              },
              indicatorStyle,
            ]}
          />
          {TABS.map((route, index) => {
            const focused = activeIndex === index;
            const label = route.title;
            const [outlineIcon, filledIcon] = ICONS[route.name] || ["ellipse-outline", "ellipse"];
            const showLabel = focused && slotWidth >= 54;
            return (
              <View key={route.name} style={{ flex: 1, minWidth: 0 }}>
                <PressableScale
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: focused }}
                  onPress={() => onSelect(index)}

                  hitSlop={3}
                  pressRetentionOffset={{ top: 10, right: 10, bottom: 10, left: 10 }}
                  scaleTo={0.95}
                  pressableStyle={{ width: "100%" }}
                  style={{
                    height: TAB_HEIGHT,
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "row",
                    borderRadius: 999,
                    backgroundColor: "transparent",
                    overflow: "hidden",
                  }}
                >
                  <TabIcon outline={outlineIcon} filled={filledIcon} colors={colors} index={index} position={pillPosition} />
                  {showLabel ? <ActiveTabLabel color={colors.buttonText} maxWidth={Math.max(24, slotWidth - 25)} index={index} position={pillPosition}>{label}</ActiveTabLabel> : null}
                </PressableScale>
              </View>
            );
          })}
        </View>
      </GlassShell>
    </View>
  );
}
