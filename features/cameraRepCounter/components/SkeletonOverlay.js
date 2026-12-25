import React, { useMemo } from "react";
import Svg, { Circle, Polyline } from "react-native-svg";

// Thin, quiet skeleton over the preview. Monotone like the rest of the app —
// hairline strokes, small joint dots, nothing neon.
const EDGES = [
  ["leftShoulder", "rightShoulder"],
  ["leftShoulder", "leftElbow"], ["leftElbow", "leftWrist"],
  ["rightShoulder", "rightElbow"], ["rightElbow", "rightWrist"],
  ["leftShoulder", "leftHip"], ["rightShoulder", "rightHip"],
  ["leftHip", "rightHip"],
  ["leftHip", "leftKnee"], ["leftKnee", "leftAnkle"],
  ["rightHip", "rightKnee"], ["rightKnee", "rightAnkle"],
];

const MIN_CONFIDENCE = 0.3;

export function SkeletonOverlay({ skeleton, mapper, width, height, ink }) {
  const geometry = useMemo(() => {
    if (!skeleton || !mapper) return null;
    const points = {};
    for (const [name, point] of Object.entries(skeleton)) {
      if (!point || point.c < MIN_CONFIDENCE) continue;
      points[name] = mapper.mapNormalized(point.x, point.y);
    }
    const lines = EDGES.map(([a, b]) => {
      if (!points[a] || !points[b]) return null;
      return `${points[a].x},${points[a].y} ${points[b].x},${points[b].y}`;
    }).filter(Boolean);
    return { lines, points: Object.values(points) };
  }, [skeleton, mapper]);

  if (!geometry || !width || !height) return null;
  return (
    <Svg width={width} height={height} style={{ position: "absolute", top: 0, left: 0 }} pointerEvents="none">
      {geometry.lines.map((points, index) => (
        <Polyline key={index} points={points} fill="none" stroke={ink} strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {geometry.points.map((point, index) => (
        <Circle key={index} cx={point.x} cy={point.y} r={3} fill={ink} fillOpacity={0.7} />
      ))}
    </Svg>
  );
}
