import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import { useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { selectionHaptic } from "../../lib/haptics";
import { formatDate } from "../../lib/utils";

export const PROGRESSION_METRICS = {
  e1rm: { label: "Estimated 1RM", shortLabel: "1RM", unit: "kg" },
  topWeight: { label: "Top weight", shortLabel: "Weight", unit: "kg" },
  tonnage: { label: "Session volume", shortLabel: "Volume", unit: "kg" },
};

const PADDING = { top: 22, right: 18, bottom: 36, left: 46 };

const trimNumber = (value, decimals = 1) => {
  const fixed = value.toFixed(decimals);
  return fixed.endsWith(".0") ? fixed.slice(0, -2) : fixed;
};

export function formatMetricValue(value, metric = "e1rm") {
  if (!Number.isFinite(value)) return "—";
  if (metric === "tonnage") return Math.round(value).toLocaleString();
  return trimNumber(value);
}

function formatAxisValue(value, metric) {
  if (metric === "tonnage" && Math.abs(value) >= 1000) {
    const compact = value / 1000;
    return `${trimNumber(compact, compact >= 10 ? 0 : 1)}k`;
  }
  return trimNumber(value, value >= 100 ? 0 : 1);
}

function formatAxisDate(value) {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function linePath(points) {
  return points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");
}

function smoothPath(points) {
  if (points.length < 3) return linePath(points);
  let path = `M${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] || points[index];
    const current = points[index];
    const next = points[index + 1];
    const afterNext = points[index + 2] || next;
    const controlOneX = current.x + (next.x - previous.x) / 6;
    const controlOneY = current.y + (next.y - previous.y) / 6;
    const controlTwoX = next.x - (afterNext.x - current.x) / 6;
    const controlTwoY = next.y - (afterNext.y - current.y) / 6;
    path += ` C${controlOneX.toFixed(2)} ${controlOneY.toFixed(2)}, ${controlTwoX.toFixed(2)} ${controlTwoY.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
  }
  return path;
}

export function ProgressionChart({ series, metric = "e1rm", height = 242, detailed = false, smooth = false, emptyMessage, onPointPress }) {
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const [width, setWidth] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const points = useMemo(
    () => (series || [])
      .map((point, index) => ({ ...point, sourceIndex: index, value: Number(point[metric]) || 0 }))
      .filter((point) => point.value > 0),
    [series, metric]
  );

  useEffect(() => {
    setSelectedIndex(points.length ? points.length - 1 : null);
  }, [points.length, metric, series]);

  if (points.length < 2) {
    return <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>{emptyMessage || "Complete this lift in two or more sessions inside the selected range to see its trend."}</Text>;
  }

  const activeIndex = Math.min(selectedIndex ?? points.length - 1, points.length - 1);
  const selected = points[activeIndex];
  const values = points.map((point) => point.value);
  let minValue = Math.min(...values);
  let maxValue = Math.max(...values);
  if (minValue === maxValue) {
    minValue = Math.max(0, minValue - 1);
    maxValue += 1;
  }
  const valuePadding = (maxValue - minValue) * 0.16;
  minValue = Math.max(0, minValue - valuePadding);
  maxValue += valuePadding;

  const spacing = detailed ? 54 : 43;
  const chartWidth = width ? Math.max(width, PADDING.left + PADDING.right + (points.length - 1) * spacing) : 0;
  const plotWidth = Math.max(1, chartWidth - PADDING.left - PADDING.right);
  const plotHeight = height - PADDING.top - PADDING.bottom;
  const bottom = PADDING.top + plotHeight;
  const xFor = (index) => PADDING.left + (points.length === 1 ? plotWidth / 2 : (plotWidth * index) / (points.length - 1));
  const yFor = (value) => PADDING.top + plotHeight * (1 - (value - minValue) / (maxValue - minValue));
  const plotted = points.map((point, index) => ({ ...point, x: xFor(index), y: yFor(point.value) }));
  const path = smooth ? smoothPath(plotted) : linePath(plotted);
  const first = plotted[0];
  const last = plotted[plotted.length - 1];
  const areaPath = `${path} L${last.x.toFixed(2)} ${bottom.toFixed(2)} L${first.x.toFixed(2)} ${bottom.toFixed(2)} Z`;
  const ticks = Array.from({ length: 4 }, (_, index) => minValue + ((maxValue - minValue) * index) / 3);
  const labelEvery = Math.max(1, Math.ceil(points.length / (detailed ? 7 : 5)));
  const bestIndex = plotted.reduce((best, point, index) => point.value > plotted[best].value ? index : best, 0);
  const labelIndexes = new Set([activeIndex, bestIndex, plotted.length - 1]);
  if (detailed && plotted.length <= 8) plotted.forEach((_, index) => labelIndexes.add(index));
  else labelIndexes.add(0);

  const choosePoint = (index) => {
    if (index !== activeIndex) selectionHaptic();
    setSelectedIndex(index);
    onPointPress?.(points[index], index);
  };

  const previous = activeIndex > 0 ? points[activeIndex - 1] : null;
  const delta = previous ? selected.value - previous.value : null;
  const meta = PROGRESSION_METRICS[metric] || PROGRESSION_METRICS.e1rm;

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View style={{ marginBottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 18, borderCurve: "continuous", backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 11 }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: colors.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" }}>{formatDate(selected.date)}</Text>
          <Text numberOfLines={1} style={{ marginTop: 2, color: colors.ink, fontSize: 13, fontWeight: "600" }}>{selected.split || "Training"} session</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "700", letterSpacing: -0.4 }}>
            {formatMetricValue(selected.value, metric)} <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "600" }}>{meta.unit}</Text>
          </Text>
          <Text style={{ marginTop: 1, color: colors.muted, fontSize: 10, fontWeight: "600" }}>
            {delta == null ? "first point" : `${delta >= 0 ? "+" : ""}${formatMetricValue(delta, metric)} ${meta.unit} vs prior`}
          </Text>
        </View>
      </View>

      {width ? (
        <ScrollView horizontal nestedScrollEnabled scrollEnabled={chartWidth > width + 1} showsHorizontalScrollIndicator={false} contentContainerStyle={{ width: chartWidth }}>
          <View style={{ width: chartWidth, height }}>
            <Svg width={chartWidth} height={height}>
              {ticks.map((tick) => {
                const y = yFor(tick);
                return (
                  <React.Fragment key={tick}>
                    <Line x1={PADDING.left} x2={chartWidth - PADDING.right} y1={y} y2={y} stroke={colors.line} strokeWidth="1" strokeDasharray={tick === minValue ? undefined : "3 5"} />
                    <SvgText x={PADDING.left - 8} y={y + 3} fill={colors.muted} fontSize="10" textAnchor="end">{formatAxisValue(tick, metric)}</SvgText>
                  </React.Fragment>
                );
              })}
              <Path d={areaPath} fill={colors.ink} opacity={0.055} />
              <Path d={path} fill="none" stroke={colors.ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              {plotted.map((point, index) => (
                <Circle key={`${point.date}-${index}`} cx={point.x} cy={point.y} r={index === activeIndex ? 5 : 3.4} fill={index === activeIndex ? colors.ink : colors.surface} stroke={colors.ink} strokeWidth={index === activeIndex ? 2 : 1.5} />
              ))}
              {plotted.map((point, index) => labelIndexes.has(index) ? (
                <SvgText key={`value-${point.date}-${index}`} x={point.x} y={Math.max(11, point.y - 10)} fill={colors.ink} fontSize="9" fontWeight="700" textAnchor="middle">
                  {formatMetricValue(point.value, metric)}
                </SvgText>
              ) : null)}
              {plotted.map((point, index) => (index % labelEvery === 0 || index === plotted.length - 1) ? (
                <SvgText key={`date-${point.date}-${index}`} x={point.x} y={height - 10} fill={colors.muted} fontSize="10" textAnchor="middle">
                  {formatAxisDate(point.date)}
                </SvgText>
              ) : null)}
            </Svg>
            {plotted.map((point, index) => (
              <Pressable
                key={`hit-${point.date}-${index}`}
                accessibilityRole="button"
                accessibilityLabel={`${formatDate(point.date)}, ${formatMetricValue(point.value, metric)} ${meta.unit}`}
                onPress={() => choosePoint(index)}
                hitSlop={6}
                style={{ position: "absolute", left: point.x - 20, top: point.y - 18, width: 40, height: 36 }}
              />
            ))}
          </View>
        </ScrollView>
      ) : <View style={{ height }} />}
    </View>
  );
}
