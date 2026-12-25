import { useMemo } from "react";
import { StyleSheet } from "react-native";
import { useWorkoutSettings } from "../context/WorkoutContext";
import { getThemeColors } from "./theme";

/**
 * Tiny utility-class resolver that turns the app's Tailwind-style class strings
 * into plain React Native style objects. Plain styles render identically through
 * react-native-web and on device — unlike NativeWind, whose native runtime uses
 * a different rem (14 vs 16) and resolves colors through runtime CSS variables.
 * Spacing follows Tailwind's scale at 1rem = 16px.
 */

const SPACE_UNIT = 4;
const TEXT_SIZES = {
  xs: [12, 16],
  sm: [14, 20],
  base: [16, 24],
  lg: [18, 28],
  xl: [20, 28],
};
const LEADING = { 5: 20, 6: 24, 9: 36 };
const WEIGHTS = { normal: "400", medium: "500", semibold: "600", bold: "700" };
const RADII = { lg: 8, xl: 12, "2xl": 16, full: 9999 };
const COLOR_TOKENS = {
  ink: "ink",
  paper: "paper",
  white: "surface",
  muted: "muted",
  line: "line",
  success: "success",
  danger: "danger",
  control: "control",
  "control-text": "controlText",
  button: "button",
  "button-text": "buttonText",
  "button-border": "buttonBorder",
  "positive-button": "positiveButton",
  "danger-button": "dangerButton",
  "success-surface": "successSurface",
  "surface-alt": "surfaceAlt",
  "selected-surface": "selectedSurface",
  "danger-surface": "dangerSurface",
  "toggle-off": "toggleOff",
};

const arbitrary = (value) => {
  const match = /^\[(-?[\d.]+)px\]$/.exec(value);
  return match ? Number(match[1]) : null;
};
const space = (value) => (value === "px" ? 1 : arbitrary(value) ?? Number(value) * SPACE_UNIT);

const SPACING_PROPS = {
  p: ["padding"],
  px: ["paddingHorizontal"],
  py: ["paddingVertical"],
  pt: ["paddingTop"],
  pb: ["paddingBottom"],
  pl: ["paddingLeft"],
  pr: ["paddingRight"],
  m: ["margin"],
  mx: ["marginHorizontal"],
  my: ["marginVertical"],
  mt: ["marginTop"],
  mb: ["marginBottom"],
  ml: ["marginLeft"],
  mr: ["marginRight"],
  gap: ["gap"],
  w: ["width"],
  h: ["height"],
  "min-w": ["minWidth"],
  "min-h": ["minHeight"],
  "max-w": ["maxWidth"],
};

const STATIC = {
  "flex-1": { flex: 1 },
  "flex-row": { flexDirection: "row" },
  "flex-wrap": { flexWrap: "wrap" },
  "shrink-0": { flexShrink: 0 },
  "items-center": { alignItems: "center" },
  "items-start": { alignItems: "flex-start" },
  "items-end": { alignItems: "flex-end" },
  "justify-center": { justifyContent: "center" },
  "justify-between": { justifyContent: "space-between" },
  "self-start": { alignSelf: "flex-start" },
  "self-stretch": { alignSelf: "stretch" },
  relative: { position: "relative" },
  absolute: { position: "absolute" },
  "overflow-hidden": { overflow: "hidden" },
  border: { borderWidth: 1 },
  "border-t": { borderTopWidth: 1 },
  "border-b": { borderBottomWidth: 1 },
  "border-dashed": { borderStyle: "dashed" },
  uppercase: { textTransform: "uppercase" },
  "text-center": { textAlign: "center" },
  "bg-transparent": { backgroundColor: "transparent" },
};

function resolveToken(token, colors, style) {
  if (STATIC[token]) return Object.assign(style, STATIC[token]);

  let match = /^(bg|text|border)-(.+)$/.exec(token);
  if (match && COLOR_TOKENS[match[2]]) {
    const color = colors[COLOR_TOKENS[match[2]]];
    style[match[1] === "bg" ? "backgroundColor" : match[1] === "text" ? "color" : "borderColor"] = color;
    return style;
  }
  if ((match = /^text-(xs|sm|base|lg|xl)$/.exec(token))) {
    const [fontSize, lineHeight] = TEXT_SIZES[match[1]];
    style.fontSize = fontSize;
    if (style.__leading == null) style.lineHeight = lineHeight;
    return style;
  }
  if ((match = /^text-(\[.+\])$/.exec(token))) {
    style.fontSize = arbitrary(match[1]);
    return style;
  }
  if ((match = /^leading-(.+)$/.exec(token))) {
    style.__leading = LEADING[match[1]] ?? arbitrary(match[1]);
    return style;
  }
  if ((match = /^tracking-(.+)$/.exec(token))) {
    if (match[1] === "wider") style.__trackingEm = 0.05;
    else style.letterSpacing = arbitrary(match[1]);
    return style;
  }
  if ((match = /^font-(.+)$/.exec(token)) && WEIGHTS[match[1]]) {
    style.fontWeight = WEIGHTS[match[1]];
    return style;
  }
  if ((match = /^rounded(?:-(.+))?$/.exec(token))) {
    style.borderRadius = match[1] ? RADII[match[1]] ?? arbitrary(match[1]) : 4;
    return style;
  }
  if ((match = /^opacity-(\d+)$/.exec(token))) {
    style.opacity = Number(match[1]) / 100;
    return style;
  }
  if ((match = /^(min-w|min-h|max-w|gap|px|py|pt|pb|pl|pr|p|mx|my|mt|mb|ml|mr|m|w|h)-(.+)$/.exec(token))) {
    for (const prop of SPACING_PROPS[match[1]]) style[prop] = space(match[2]);
    return style;
  }
  if (__DEV__ && !token.includes(":")) console.warn(`tw: unknown class "${token}"`);
  return style;
}

function compile(classes, colors) {
  const style = {};
  for (const token of classes.split(/\s+/)) if (token) resolveToken(token, colors, style);
  if (style.__leading != null) style.lineHeight = style.__leading;
  if (style.__trackingEm != null) style.letterSpacing = style.__trackingEm * (style.fontSize || 16);
  delete style.__leading;
  delete style.__trackingEm;
  return StyleSheet.create({ s: style }).s;
}

const caches = new Map();

export function createTw(theme) {
  const key = theme === "light" ? "light" : "dark";
  if (!caches.has(key)) {
    const colors = getThemeColors(key);
    const cache = new Map();
    caches.set(key, (classes) => {
      if (!classes) return undefined;
      if (!cache.has(classes)) cache.set(classes, compile(classes, colors));
      return cache.get(classes);
    });
  }
  return caches.get(key);
}

export function useTw() {
  const settings = useWorkoutSettings();
  const theme = settings.theme || "dark";
  return useMemo(() => createTw(theme), [theme]);
}

const PRESSED = { opacity: 0.6 };

// Pressable style with built-in pressed feedback, identical on web and device.
export const pressable = (style) => ({ pressed }) => (pressed ? [style, PRESSED] : style);
