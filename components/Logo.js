import React from "react";
import Svg, { Rect } from "react-native-svg";

const INK = "#09090a";
const MARK = "#f5f5f7";

/**
 * The Workout Ethics mark: a geometric dumbbell — two plate pairs and a bar.
 * variant "badge" draws the dark squircle behind the white mark; "contrast" is
 * the fixed black-badge/white-mark variant; "mark" is the glyph alone.
 */
export function Logo({ size = 32, variant = "badge", color = MARK, background = INK, outline = null }) {
  const contrast = variant === "contrast";
  const hasBadge = variant === "badge" || contrast;
  const markColor = contrast ? MARK : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {hasBadge ? <Rect width="64" height="64" rx="16" fill={contrast ? INK : background} stroke={outline || undefined} strokeWidth={outline ? 2 : 0} /> : null}
      <Rect x="10" y="18" width="7" height="28" rx="3" fill={markColor} />
      <Rect x="19" y="24" width="6" height="16" rx="2.5" fill={markColor} />
      <Rect x="25" y="30" width="14" height="4" rx="2" fill={markColor} />
      <Rect x="39" y="24" width="6" height="16" rx="2.5" fill={markColor} />
      <Rect x="47" y="18" width="7" height="28" rx="3" fill={markColor} />
    </Svg>
  );
}
