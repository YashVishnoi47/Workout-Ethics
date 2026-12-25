import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { useWorkoutSettings } from "../../context/WorkoutContext";
import { getThemeColors } from "../../lib/theme";
import { selectionHaptic } from "../../lib/haptics";
import { PERIODS, periodLabel, periodSeries, periodTotals, previousPeriodEnd } from "../../utils/analyticsPeriods";
import { SegmentedControl } from "../SegmentedControl";

export const formatNumber = value => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });

export function DashboardCard({ title, subtitle, children, right }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  return (
    <View style={{ marginBottom: 14, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16, gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.ink, fontSize: 19, fontWeight: "700", letterSpacing: -0.4 }}>{title}</Text>
          {subtitle ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

export function PeriodSelector({ value, onChange }) {
  return <SegmentedControl options={PERIODS} value={value} onChange={onChange} accessibilityLabel="Analytics period" />;
}

export function StatTiles({ items }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
      {items.map(item => (
        <View key={item.label} style={{ flexBasis: "47%", flexGrow: 1, minHeight: 84, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "600" }}>{item.label}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 7, color: colors.ink, fontSize: 24, fontWeight: "700", fontVariant: ["tabular-nums"], letterSpacing: -0.7 }}>{item.value}</Text>
          {item.detail ? <Text style={{ marginTop: 4, color: colors.muted, fontSize: 10 }}>{item.detail}</Text> : null}
        </View>
      ))}
    </View>
  );
}

export function TrainingChart({ series, metric, range, kind = "bar", unit = "" }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  const [width, setWidth] = useState(0);
  const [selection, setSelection] = useState(null);
  const points = series;
  const strength = kind === "line" && metric === "topWeight";
  const visiblePoints = points.map((point, index) => ({ point, index })).filter(({ point }) => !strength || point.topWeight > 0);
  const chosen = visiblePoints.find(({ point }) => point.date === selection)?.point
    || [...visiblePoints].reverse().find(({ point }) => point[metric] > 0)?.point
    || visiblePoints.at(-1)?.point;
  const height = 174;
  const top = 14, bottom = 145, left = 37, right = 5;
  const maxValue = Math.max(1, ...points.map(point => point[metric] || 0));
  const max = maxValue * 1.12;
  const plotWidth = Math.max(1, width - left - right);
  const spacing = plotWidth / Math.max(1, points.length);
  const x = index => left + spacing * (index + 0.5);
  const y = value => bottom - (bottom - top) * value / max;
  const line = visiblePoints.map(({ point, index }, i) => `${i ? "L" : "M"}${x(index)} ${y(point[metric])}`).join(" ");
  const active = points.findIndex(point => point.date === chosen?.date);
  const labelEvery = Math.max(1, Math.ceil(points.length / 5));
  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {!points.some(point => point[metric] > 0) ? (
        <View style={{ minHeight: 116, alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Ionicons name="analytics-outline" size={28} color={colors.muted} />
          <Text style={{ color: colors.muted, fontSize: 12 }}>No data in this period</Text>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 4 }}>
            <Text style={{ color: colors.ink, fontSize: 23, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{formatNumber(chosen?.[metric])}{unit ? ` ${unit}` : ""}</Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>{periodLabel(chosen.date, range)}</Text>
          </View>
          {width > 0 ? (
            <View style={{ height }}>
              <Svg width={width} height={height}>
                {[0, 0.5, 1].map(fraction => (
                  <React.Fragment key={fraction}>
                    <Line x1={left} x2={width - right} y1={y(max * fraction)} y2={y(max * fraction)} stroke={colors.line} strokeDasharray={fraction ? "3 4" : undefined} />
                    <SvgText x={left - 5} y={y(max * fraction) + 3} fontSize={9} textAnchor="end" fill={colors.muted}>{max * fraction >= 1000 ? formatNumber(max * fraction / 1000) + "k" : Math.round(max * fraction)}</SvgText>
                  </React.Fragment>
                ))}
                {kind === "line" ? <Path d={line} fill="none" stroke={colors.success} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
                {visiblePoints.map(({ point, index }) => kind === "line"
                  ? <Circle key={point.date} cx={x(index)} cy={y(point[metric])} r={active === index ? 4.5 : 2.5} fill={active === index ? colors.success : colors.muted} />
                  : <Rect key={point.date} x={x(index) - Math.max(1, Math.min(22, spacing * 0.62)) / 2} y={y(point[metric])} width={Math.max(1, Math.min(22, spacing * 0.62))} height={Math.max(0, bottom - y(point[metric]))} rx={2} fill={active === index ? colors.success : colors.muted} opacity={active === index ? 1 : 0.55} />)}
                {points.map((point, index) => index % labelEvery === 0 ? <SvgText key={point.date} x={x(index)} y={height - 9} fill={colors.muted} fontSize={9} textAnchor="middle">{periodLabel(point.date, range)}</SvgText> : null)}
              </Svg>
              {visiblePoints.map(({ point, index }) => (
                <Pressable key={point.date} accessibilityRole="button" accessibilityLabel={`${periodLabel(point.date, range)}, ${formatNumber(point[metric])} ${unit}`}
                  style={{ position: "absolute", left: left + index * spacing, width: spacing, top: 0, bottom: 0 }}
                  onPress={() => { selectionHaptic(); setSelection(point.date); }} />
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

export function usePeriodAnalytics(logs, range, exercise) {
  const series = useMemo(() => periodSeries(logs, range, exercise), [logs, range, exercise]);
  const totals = useMemo(() => periodTotals(series), [series]);
  const previous = useMemo(() => {
    const end = previousPeriodEnd(range);
    return end == null ? null : periodTotals(periodSeries(logs, range, exercise, end));
  }, [logs, range, exercise]);
  const growth = (metric) => {
    if (!previous || !previous[metric]) return null;
    const delta = Math.round((totals[metric] - previous[metric]) / previous[metric] * 100);
    return `${delta > 0 ? "+" : ""}${delta}% vs prior period`;
  };
  return { series, totals, growth };
}
