import React from "react";
import { Image, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// Three real training photos represent movement categories; other exercises
// use equipment pictograms so an unrelated photo never implies technique.
const PHOTOS = require("../assets/training-photos.png");
function visualFor(split, name, muscleGroup) {
  const category = String(split || muscleGroup || "").toLowerCase();
  const lift = String(name || "").toLowerCase();
  if (category === "push" || /bench press|chest press/.test(lift)) return { photo: 0 };
  if (category === "pull" || /lat pulldown|pull down/.test(lift)) return { photo: 1 };
  if (category === "legs" || category === "lower" || /squat/.test(lift)) return { photo: 2 };
  if (category === "rest") return { icon: "moon-outline", color: "#8f9ad7" };
  if (/cardio|run|treadmill/.test(category + " " + lift)) return { icon: "walk-outline", color: "#57bfa1" };
  if (/core|abs/.test(category)) return { icon: "body-outline", color: "#e1ab65" };
  if (/bike|cycling/.test(lift)) return { icon: "bicycle-outline", color: "#77bbdc" };
  if (/back|pull|row/.test(category + " " + lift)) return { icon: "barbell-outline", color: "#79acd9" };
  if (/quads|hamstrings|glutes|calves|leg/.test(category)) return { icon: "fitness-outline", color: "#83c49b" };
  return { icon: "barbell-outline", color: "#8bc8a3" };
}

export function ExerciseBadge({ name, muscleGroup, split, size = 44, style }) {
  const visual = visualFor(split, name, muscleGroup);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[{ width: size, height: size, borderRadius: size * 0.24, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "#151b19" }, style]}
    >
      {visual.photo != null ? (
        <Image accessible={false} source={PHOTOS} fadeDuration={0} resizeMode="cover"
          style={{ position: "absolute", left: -visual.photo * size, top: 0, width: size * 3, height: size }} />
      ) : <Ionicons name={visual.icon} size={size * 0.53} color={visual.color} />}
    </View>
  );
}
