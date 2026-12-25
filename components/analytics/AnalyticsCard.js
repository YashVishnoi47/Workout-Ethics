import React from "react";
import { Text, View } from "react-native";
import { useTw } from "../../lib/tw";
import { SectionHeader } from "../SectionHeader";

// Analytics section: a SectionHeader (divider + 22px title) above open content.
export function AnalyticsCard({ title, subtitle, right, children, style, first = false }) {
  const tw = useTw();
  return (
    <View style={[tw("mb-2"), style]}>
      {title ? <SectionHeader title={title} subtitle={subtitle} right={right} first={first} /> : null}
      {children}
    </View>
  );
}

export function Kpi({ label, value, detail, tone }) {
  const tw = useTw();
  return (
    <View style={{ flex: 1 }}>
      <Text style={tw("text-[10px] font-semibold uppercase tracking-[1.2px] text-muted")}>{label}</Text>
      <Text style={[tw("mt-1 text-xl font-semibold text-ink"), { color: tone || undefined, fontVariant: ["tabular-nums"] }]}>{value}</Text>
      {detail ? <Text style={tw("mt-0.5 text-[10px] text-muted")}>{detail}</Text> : null}
    </View>
  );
}

export function DeltaText({ value, suffix = "", invert = false, style }) {
  const tw = useTw();
  if (value == null || Number.isNaN(value)) return <Text style={[tw("text-xs text-muted"), style]}>—</Text>;
  const positive = value > 0;
  const neutral = Math.abs(value) < 0.05;
  const sign = positive ? "+" : "";
  const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return (
    <Text style={[tw("text-xs font-semibold"), { color: undefined }, style]}>
      {neutral ? "±0" : `${sign}${rounded}${suffix}`}
    </Text>
  );
}

export function StatusPill({ status }) {
  const tw = useTw();
  const colors = {
    PR: { bg: "bg-ink", text: "text-paper" },
    Improved: { bg: "bg-ink", text: "text-paper" },
    Matched: { bg: "bg-surface-alt", text: "text-ink" },
    Regressed: { bg: "bg-danger-surface", text: "text-danger" },
    "First session": { bg: "bg-surface-alt", text: "text-muted" },
  }[status] || { bg: "bg-surface-alt", text: "text-muted" };
  return (
    <View style={tw(`rounded-full px-2.5 py-1 ${colors.bg}`)}>
      <Text style={tw(`text-[10px] font-semibold uppercase tracking-wider ${colors.text}`)}>{status}</Text>
    </View>
  );
}
