import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppSheet } from "../../../components/AppSheet";
import { useWorkoutSettings } from "../../../context/WorkoutContext";
import { getThemeColors } from "../../../lib/theme";
import { GUIDE_FOOTER, GUIDE_SECTIONS } from "../instructionsContent";
import { FramingSilhouette } from "./FramingSilhouette";

// The built-in accuracy guide — reachable from Settings and from the tiny "?"
// icon in the camera header. Optionally shows the setup card for one exercise.
export function InstructionsSheet({ visible, profile, exerciseName, onClose }) {
  const colors = getThemeColors(useWorkoutSettings().theme);
  return (
    <AppSheet visible={visible} title="Camera accuracy guide" subtitle="A minute of setup = near-perfect counting" onClose={onClose}>
      {profile ? (
        <View style={{ marginBottom: 20, borderRadius: 18, borderCurve: "continuous", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt, padding: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <FramingSilhouette silhouette={profile.setup.silhouette} ink={colors.ink} width={88} height={72} opacity={0.5} />
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={{ color: colors.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" }}>{exerciseName || "This exercise"}</Text>
              <Text style={{ marginTop: 5, color: colors.ink, fontSize: 14, fontWeight: "600" }}>{profile.setup.angle} · {profile.setup.height}</Text>
              <Text style={{ marginTop: 4, color: colors.muted, fontSize: 12, lineHeight: 17 }}>Keep {profile.setup.joints} in frame.</Text>
            </View>
          </View>
        </View>
      ) : null}

      {GUIDE_SECTIONS.map((section) => (
        <View key={section.title} style={{ flexDirection: "row", marginBottom: 18 }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={section.icon} size={16} color={colors.ink} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "600" }}>{section.title}</Text>
            <Text style={{ marginTop: 3, color: colors.muted, fontSize: 12.5, lineHeight: 18 }}>{section.body}</Text>
          </View>
        </View>
      ))}

      <View style={{ marginTop: 2, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 }}>
        <Text style={{ color: colors.muted, fontSize: 11.5, lineHeight: 16 }}>{GUIDE_FOOTER}</Text>
      </View>
    </AppSheet>
  );
}
