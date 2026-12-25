import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { SectionHeader } from "../../../components/SectionHeader";
import { useWorkoutSettings } from "../../../context/WorkoutContext";
import { getThemeColors } from "../../../lib/theme";
import { toggleHaptic, selectionHaptic, tapHaptic } from "../../../lib/haptics";
import { pressable, useTw } from "../../../lib/tw";
import { SPRING_SNAP } from "../../../lib/animation";
import { TIMING_MED } from "../motionConfig";
import { useRepCounterEnabled } from "../hooks/useRepCounterEnabled";
import { setCameraRepEnabled } from "../storage";
import { InstructionsSheet } from "./InstructionsSheet";
import { cameraNativeModulesPresent } from "../nativeAvailability";

// Native-only module (blob-util + executorch cache path) — loaded lazily so a
// binary without it can't break the Settings screen. Probed first: importing it
// when the native code is absent would throw at module scope and hit the global
// error reporter in dev.
const loadModelCache = () =>
  cameraNativeModulesPresent()
    ? import("../hooks/modelCache")
    : Promise.reject(new Error("camera native modules unavailable"));

// iOS-style switch identical to the one in Settings — the thumb slides on a
// spring; the motion is the state indication.
function CameraToggle({ value, onPress, colors }) {
  const reducedMotion = useReducedMotion();
  const travel = useSharedValue(value ? 24 : 0);
  useEffect(() => {
    const target = value ? 24 : 0;
    travel.set(reducedMotion ? target : withSpring(target, SPRING_SNAP));
  }, [value, reducedMotion, travel]);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: travel.get() }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel="Camera rep counter"
      onPress={onPress}
      hitSlop={8}
      style={pressable({ height: 32, width: 56, justifyContent: "center", borderRadius: 999, paddingHorizontal: 4, backgroundColor: value ? colors.positiveButton : colors.toggleOff })}
    >
      <Animated.View style={[{ height: 24, width: 24, borderRadius: 12, backgroundColor: colors.buttonText, boxShadow: "0 1px 4px rgba(0,0,0,0.2)" }, thumbStyle]} />
    </Pressable>
  );
}

// Settings row: global enable toggle + Accuracy Guide link + (only when a model
// is cached) a quiet delete-model action.
export function CameraRepSettingsRow() {
  const tw = useTw();
  const settings = useWorkoutSettings();
  const colors = getThemeColors(settings.theme);
  const enabled = useRepCounterEnabled();
  const reducedMotion = useReducedMotion();
  const [guideVisible, setGuideVisible] = useState(false);
  const [modelBytes, setModelBytes] = useState(0);
  const [deletedNote, setDeletedNote] = useState(false);
  const detail = useSharedValue(enabled ? 1 : 0);

  useEffect(() => {
    detail.set(reducedMotion ? (enabled ? 1 : 0) : withTiming(enabled ? 1 : 0, TIMING_MED));
  }, [enabled, detail, reducedMotion]);

  useEffect(() => {
    if (!enabled) {
      setModelBytes(0);
      setDeletedNote(false);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const modelCache = await loadModelCache();
        if (!(await modelCache.isPoseModelCached()) || !alive) return;
        setModelBytes(await modelCache.getPoseModelSize());
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [enabled]);

  const detailStyle = useAnimatedStyle(() => ({
    opacity: detail.get(),
    transform: [{ translateY: (1 - detail.get()) * -6 }],
  }));

  const toggle = () => {
    const next = !enabled;
    toggleHaptic(next);
    setCameraRepEnabled(next);
  };

  const deleteModel = async () => {
    tapHaptic();
    try {
      const modelCache = await loadModelCache();
      if (await modelCache.deletePoseModelCache()) {
        setModelBytes(0);
        setDeletedNote(true);
        setTimeout(() => setDeletedNote(false), 3000);
      }
    } catch {}
  };

  return (
    <View>
      <SectionHeader
        title="Camera rep counter"
        subtitle="Use on-device camera tracking for supported exercises"
        right={<CameraToggle value={enabled} onPress={toggle} colors={colors} />}
      />
      <Animated.View style={detailStyle}>
        {enabled ? (
          <View style={tw("mb-4 rounded-2xl border border-line bg-surface-alt px-4 py-3.5")}>
            <Text style={tw("text-xs leading-5 text-muted")}>
              On supported exercises, a camera icon counts your reps with on-device pose tracking — private, offline, nothing uploaded.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open the accuracy guide and setup tips"
              onPress={() => {
                selectionHaptic();
                setGuideVisible(true);
              }}
              style={pressable(tw("mt-3 flex-row items-center self-start"))}
            >
              <Ionicons name="help-circle-outline" size={15} color={colors.ink} />
              <Text style={tw("ml-1.5 text-xs font-semibold text-ink")}>Accuracy guide & setup</Text>
            </Pressable>
            {modelBytes > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete the downloaded pose model"
                onPress={deleteModel}
                style={pressable(tw("mt-2.5 flex-row items-center self-start"))}
              >
                <Ionicons name="trash-outline" size={14} color={colors.danger} />
                <Text style={tw("ml-1.5 text-xs font-medium text-muted")}>
                  Delete downloaded model (~{Math.max(1, Math.round(modelBytes / 1048576))} MB)
                </Text>
              </Pressable>
            ) : null}
            {deletedNote ? <Text style={tw("mt-2 text-xs text-muted")}>Model deleted — it downloads again the next time you open the camera.</Text> : null}
          </View>
        ) : null}
      </Animated.View>
      <InstructionsSheet visible={guideVisible} onClose={() => setGuideVisible(false)} />
    </View>
  );
}
