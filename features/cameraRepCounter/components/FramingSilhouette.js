import React from "react";
import Svg, { Circle, Line, Path } from "react-native-svg";

// Minimal framing silhouette matched to the exercise stance. Hairline strokes
// only — a quiet "put yourself here" cue, not a HUD.
function figure(silhouette, stroke) {
  const common = { stroke, strokeWidth: 3, strokeLinecap: "round", fill: "none" };
  if (silhouette === "lying") {
    return (
      <>
        <Circle cx={34} cy={46} r={7} {...common} />
        <Line x1={42} y1={46} x2={92} y2={46} {...common} />
        <Line x1={92} y1={46} x2={118} y2={46} {...common} />
        <Line x1={58} y1={46} x2={60} y2={18} {...common} />
        <Line x1={60} y1={18} x2={78} y2={14} {...common} />
        <Line x1={26} y1={52} x2={122} y2={52} {...common} strokeDasharray="1 7" strokeWidth={2.4} />
      </>
    );
  }
  if (silhouette === "prone") {
    return (
      <>
        <Circle cx={36} cy={34} r={7} {...common} />
        <Path d="M44 36 L86 42" {...common} />
        <Line x1={56} y1={38} x2={54} y2={60} {...common} />
        <Line x1={54} y1={60} x2={52} y2={66} {...common} />
        <Line x1={86} y1={42} x2={112} y2={58} {...common} />
        <Line x1={24} y1={68} x2={120} y2={68} {...common} strokeDasharray="1 7" strokeWidth={2.4} />
      </>
    );
  }
  // "fullbody" and "standing" share one upright figure.
  return (
    <>
      <Circle cx={72} cy={24} r={9} {...common} />
      <Line x1={72} y1={33} x2={72} y2={66} {...common} />
      <Line x1={72} y1={40} x2={52} y2={52} {...common} />
      <Line x1={72} y1={40} x2={92} y2={52} {...common} />
      <Line x1={72} y1={66} x2={58} y2={98} {...common} />
      <Line x1={72} y1={66} x2={86} y2={98} {...common} />
      <Line x1={38} y1={104} x2={106} y2={104} {...common} strokeDasharray="1 7" strokeWidth={2.4} />
    </>
  );
}

export function FramingSilhouette({ silhouette = "standing", ink, width = 144, height = 116, opacity = 0.4 }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 144 116" opacity={opacity}>
      {figure(silhouette, ink)}
    </Svg>
  );
}
