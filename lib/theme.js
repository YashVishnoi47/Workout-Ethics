// Neutral content surfaces with consistent high-contrast action colors.
const ACTIONS = {
  button: "#151515",
  buttonText: "#ffffff",
  buttonBorder: "#383838",
  positiveButton: "#137748",
  dangerButton: "#b92839",
};

const PALETTES = {
  dark: {
    ...ACTIONS,
    ink: "#ffffff",
    paper: "#000000",
    surface: "#000000",
    surfaceAlt: "#141414",
    muted: "#8e8e93",
    control: "#29292c",
    controlText: "#ccccd1",
    line: "#1f1f1f",
    accent: "#52d991",
    selectedSurface: "#1c1c1c",
    dangerSurface: "#34181c",
    danger: "#ff828a",
    toggleOff: "#2c2c2e",
    success: "#52d991",
    successSurface: "#102b1e",
  },
  light: {
    ...ACTIONS,
    ink: "#000000",
    paper: "#ffffff",
    surface: "#ffffff",
    surfaceAlt: "#f4f4f4",
    muted: "#6e6e73",
    control: "#eeeef1",
    controlText: "#55555d",
    line: "#ececec",
    accent: "#137748",
    selectedSurface: "#ededed",
    dangerSurface: "#ffebed",
    danger: "#b92839",
    toggleOff: "#dcdcdc",
    success: "#137748",
    successSurface: "#e5f5eb",
  },
};

export function getThemeColors(theme = "dark") {
  return PALETTES[theme === "light" ? "light" : "dark"];
}

export const isDarkPalette = (colors) => colors.paper === "#000000";
