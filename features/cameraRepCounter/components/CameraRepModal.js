import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { getThemeColors } from "../../../lib/theme";
import { selectionHaptic, tapHaptic, toggleHaptic } from "../../../lib/haptics";
import { pressable } from "../../../lib/tw";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { PressableScale } from "../../../components/PressableScale";
import { Loader } from "../../../components/Loader";
import { createRepCounter } from "../repCounterEngine";
import { createViewMapper } from "../frameMapping";
import { loadSkeletonOverlayEnabled, setSkeletonOverlayEnabled } from "../storage";
import { TIMING_FADE_IN, TIMING_FADE_OUT, TIMING_QUICK } from "../motionConfig";
import { cameraNativeModulesPresent } from "../nativeAvailability";
import { FramingSilhouette } from "./FramingSilhouette";
import { SkeletonOverlay } from "./SkeletonOverlay";
import { InstructionsSheet } from "./InstructionsSheet";

const SKELETON_MIN_MS = 120; // overlay state throttled to ~8 fps
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

function phaseLabel(status) {
  if (status.trackingQuality === "lost") return "Step into frame";
  if (status.trackingQuality === "occluded") return "Joint blocked";
  if (status.trackingQuality === "warming") return "Hold still…";
  if (status.partialRepDetected) return "Short rep";
  switch (status.phase) {
    case "concentric": return "Going…";
    case "peak": return "Hold";
    case "eccentric": return "Return…";
    default: return "Ready";
  }
}

function HeaderButton({ icon, onPress, colors, label, active = false }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.9}
      pressableStyle={{ width: 40, height: 40 }}
      style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: active ? colors.positiveButton : colors.control }}
    >
      <Ionicons name={icon} size={18} color={active ? colors.buttonText : colors.controlText} />
    </PressableScale>
  );
}

// Rep digit: remounts per value so each count gets a gentle rise + fade.
function RepNumber({ value, ink }) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, reducedMotion ? { duration: 1 } : { duration: 300, easing: EASE_OUT }));
  }, [value, progress, reducedMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 10 }, { scale: 0.92 + progress.get() * 0.08 }],
  }));
  return (
    <Animated.View style={style}>
      <Text style={{ color: ink, fontSize: 88, lineHeight: 96, fontWeight: "700", letterSpacing: -3, fontVariant: ["tabular-nums"], textAlign: "center" }}>{value}</Text>
    </Animated.View>
  );
}

function RoundControl({ icon, label, onPress, colors, subtle = false }) {
  return (
    <View style={{ alignItems: "center" }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        scaleTo={0.92}
        pressableStyle={{ width: 56, height: 56 }}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.control }}
      >
        <Ionicons name={icon} size={22} color={colors.controlText} />
      </PressableScale>
      <Text style={{ marginTop: 7, color: colors.muted, fontSize: 10.5, fontWeight: "600", letterSpacing: 0.4 }}>{label}</Text>
    </View>
  );
}

/**
 * Full-screen camera rep counter. Stages: tips (setup + framing) → tracking →
 * review. `running` gates the whole native pipeline — camera and the
 * pose model only spin up while the user is inside tips/tracking.
 */
export function CameraRepModal({ visible, exerciseName, profile, onApplyReps, onClose }) {
  // The camera surface is always the dark palette — a camera UI reads wrong on
  // white regardless of the app theme.
  const colors = getThemeColors("dark");
  const reducedMotion = useReducedMotion();

  const [mounted, setMounted] = useState(visible);
  const [stage, setStage] = useState("tips"); // tips | tracking | review
  // Native surface is loaded lazily — a device/binary without the camera+ML
  // modules lands on the error view instead of crashing the route.
  const [PoseCamera, setPoseCamera] = useState(null);
  const [cameraModuleError, setCameraModuleError] = useState(false);
  const [trackerSnap, setTrackerSnap] = useState(null);
  const cameraRef = useRef(null);
  const [status, setStatus] = useState({ reps: 0, phase: "rest", progress0to1: 0, trackingQuality: "lost", warningMessage: null, partialRepDetected: false, activeSide: null });
  const [skeleton, setSkeleton] = useState(null);
  const [frameMeta, setFrameMeta] = useState(null);
  const [previewSize, setPreviewSize] = useState(null);
  const [appActive, setAppActive] = useState(true);
  const [overlayOn, setOverlayOn] = useState(true);
  const [guideVisible, setGuideVisible] = useState(false);
  const [pipelinePaused, setPipelinePaused] = useState(false);

  const inputSize = useRef({ width: 1, height: 1 });
  const startedAt = useRef(0);
  const counterRef = useRef(null);
  const statusRef = useRef(status);
  const stageRef = useRef(stage);
  const lastSkeletonTsRef = useRef(0);
  const permissionAskedRef = useRef(false);
  const backdrop = useSharedValue(0);
  const stageFade = useSharedValue(1);
  const repProgress = useSharedValue(0);

  stageRef.current = stage;
  statusRef.current = status;

  const newCounter = useCallback(() => {
    counterRef.current = createRepCounter(profile, { inputSize: inputSize.current });
  }, [profile]);

  // Open/close lifecycle — reset everything on open; fade backdrop either way.
  useEffect(() => {
    if (!visible) {
      backdrop.set(withTiming(0, TIMING_FADE_OUT));
      const timer = setTimeout(() => setMounted(false), 220);
      return () => clearTimeout(timer);
    }
    setMounted(true);
    if (mounted) backdrop.set(withTiming(1, TIMING_FADE_IN));
    permissionAskedRef.current = false;
    lastSkeletonTsRef.current = 0;
    startedAt.current = 0;
    setStage("tips");
    setSkeleton(null);
    setFrameMeta(null);
    setTrackerSnap(null);
    setCameraModuleError(false);
    setStatus({ reps: 0, phase: "rest", progress0to1: 0, trackingQuality: "lost", warningMessage: null, partialRepDetected: false, activeSide: null });
    newCounter();
    repProgress.set(0);
  }, [visible, backdrop, repProgress, newCounter]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => setAppActive(next === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (visible) loadSkeletonOverlayEnabled().then(setOverlayOn);
  }, [visible]);

  // Smoothly re-present whenever the stage flips.
  useEffect(() => {
    stageFade.set(0);
    stageFade.set(withTiming(1, reducedMotion ? { duration: 1 } : TIMING_QUICK));
  }, [stage, stageFade, reducedMotion]);

  const running = visible && appActive && !pipelinePaused && (stage === "tips" || stage === "tracking");

  // ─── Detections → engine → quiet status updates ──────────────────────────
  const onDetections = useCallback((detections, frameInfo) => {
    if (stageRef.current === "review" || frameInfo.timestamp < startedAt.current) return;
    inputSize.current.width = frameInfo.frameW;
    inputSize.current.height = frameInfo.frameH;
    setFrameMeta((prev) => prev && prev.frameW === frameInfo.frameW &&
      prev.frameH === frameInfo.frameH && prev.mirrored === frameInfo.mirrored ? prev : frameInfo);
    const counter = counterRef.current;
    if (!counter) return;
    const next = counter.processFrame(detections, frameInfo.timestamp);

    if (stageRef.current === "tracking") {
      for (const event of next.events) {
        if (event?.type === "rep") cameraRef.current?.repFeedback();
        else if (event?.type === "partial") cameraRef.current?.partialFeedback();
      }
    }
    repProgress.set(withTiming(next.progress0to1, { duration: 140, easing: EASE_OUT }));

    const prev = statusRef.current;
    const changed =
      prev.reps !== next.reps ||
      prev.phase !== next.phase ||
      prev.trackingQuality !== next.trackingQuality ||
      prev.warningMessage !== next.warningMessage ||
      prev.partialRepDetected !== next.partialRepDetected ||
      prev.activeSide !== next.activeSide;
    if (changed) setStatus(next);

    const now = Date.now();
    if (now - lastSkeletonTsRef.current >= SKELETON_MIN_MS) {
      lastSkeletonTsRef.current = now;
      setSkeleton(next.skeleton);
    }
  }, [repProgress]);

  // Lazy-load the native surface (camera + pose model + audio) only while the
  // user is inside the camera flow.
  useEffect(() => {
    if (!running || PoseCamera || cameraModuleError) return undefined;
    // Probe before importing: a module-scope throw inside import() still hits
    // the global error reporter in dev, so we must not attempt the import when
    // this binary lacks the native modules.
    if (!cameraNativeModulesPresent()) {
      setCameraModuleError(true);
      return undefined;
    }
    let alive = true;
    import("./PoseCamera")
      .then((module) => {
        if (alive && module.PoseCamera) setPoseCamera(() => module.PoseCamera);
        else if (alive) setCameraModuleError(true);
      })
      .catch(() => {
        if (alive) setCameraModuleError(true);
      });
    return () => {
      alive = false;
    };
  }, [running, PoseCamera, cameraModuleError]);

  // Lazy permission ask — only once the user has actually opened the camera.
  const permissionSnapshot = trackerSnap?.permission;
  useEffect(() => {
    if (!running || !permissionSnapshot?.canRequestPermission || permissionSnapshot.hasPermission || permissionAskedRef.current) return;
    permissionAskedRef.current = true;
    permissionSnapshot.requestPermission?.();
  }, [running, permissionSnapshot]);

  const mapper = useMemo(() => {
    if (!frameMeta || !previewSize) return null;
    return createViewMapper({
      frameW: frameMeta.frameW,
      frameH: frameMeta.frameH,
      mirrored: frameMeta.mirrored,
      viewW: previewSize.width,
      viewH: previewSize.height,
    });
  }, [frameMeta, previewSize]);

  const adjust = (delta) => {
    tapHaptic();
    counterRef.current?.adjustReps(delta);
    setStatus((prev) => ({ ...prev, reps: Math.max(0, prev.reps + delta) }));
  };

  const startSet = () => {
    selectionHaptic();
    startedAt.current = Date.now();
    newCounter();
    setStatus((prev) => ({ ...prev, reps: 0, phase: "rest", progress0to1: 0, partialRepDetected: false }));
    repProgress.set(0);
    setStage("tracking");
  };

  const finishSet = () => {
    selectionHaptic();
    stageRef.current = "review";
    setStage("review");
  };

  const useReps = () => {
    selectionHaptic();
    onApplyReps?.(statusRef.current.reps);
    onClose?.();
  };

  const toggleOverlay = () => {
    const next = !overlayOn;
    setOverlayOn(next);
    toggleHaptic(next);
    setSkeletonOverlayEnabled(next);
  };

  // ─── Derived view state ───────────────────────────────────────────────────
  const permission = trackerSnap?.permission || {};
  const needsPermission = permission.hasPermission === false;
  const permissionLocked = needsPermission && permission.canRequestPermission === false;
  const modelError = trackerSnap?.modelError || (cameraModuleError ? new Error("native modules unavailable") : null);
  // Expo Go and stale dev clients can never contain the camera/ML binaries —
  // say so instead of a generic failure message.
  const isExpoGo = Constants.executionEnvironment === "storeClient";
  const missingNativeModules = !cameraNativeModulesPresent();
  const downloading = running && trackerSnap?.loadingModel && !modelError;
  const cameraOn = running && Boolean(trackerSnap?.cameraActive) && !needsPermission && !modelError;
  const pillText = trackerSnap?.modelReady ? phaseLabel(status) : "Preparing…";

  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.get() }));
  const stageStyle = useAnimatedStyle(() => ({ opacity: stageFade.get() }));
  const progressStyle = useAnimatedStyle(() => ({ width: `${Math.round(repProgress.get() * 100)}%` }));

  const pill = (
    <View style={{ alignSelf: "flex-start", borderRadius: 999, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}>
      <Text style={{ color: colors.ink, fontSize: 11.5, fontWeight: "600", letterSpacing: 0.3 }}>{pillText}</Text>
    </View>
  );

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}
      onShow={() => { if (visible) backdrop.set(withTiming(1, TIMING_FADE_IN)); }}>
      <Animated.View style={[{ flex: 1, backgroundColor: colors.paper }, backdropStyle]}>
        <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
          {/* Header */}
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingTop: 6, paddingBottom: 10, gap: 8 }}>
            <HeaderButton icon="close" label="Close camera rep counter" colors={colors} onPress={() => { tapHaptic(); onClose?.(); }} />
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "600" }} numberOfLines={1}>{exerciseName || "Rep counter"}</Text>
              <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 1 }}>On-device · nothing leaves your phone</Text>
            </View>
            <HeaderButton
              icon={trackerSnap?.muted ? "volume-mute-outline" : "volume-low-outline"}
              label={trackerSnap?.muted ? "Unmute rep sounds" : "Mute rep sounds"}
              colors={colors}
              onPress={() => cameraRef.current?.toggleMuted()}
            />
            <HeaderButton
              icon={overlayOn ? "body-outline" : "body"}
              label={overlayOn ? "Hide skeleton overlay" : "Show skeleton overlay"}
              colors={colors}
              active={overlayOn}
              onPress={toggleOverlay}
            />
            <HeaderButton icon="help-circle-outline" label="Open accuracy guide" colors={colors} onPress={() => { tapHaptic(); setGuideVisible(true); }} />
          </View>

          {/* Preview / stage body */}
          <Animated.View style={[{ flex: 1, paddingHorizontal: 14 }, stageStyle]}>
            <View
              style={{ flex: 1, borderRadius: 24, borderCurve: "continuous", overflow: "hidden", borderWidth: 1, borderColor: colors.line, backgroundColor: "#050505" }}
              onLayout={(e) => {
                const { width, height } = e.nativeEvent.layout;
                setPreviewSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
              }}
            >
              {running && PoseCamera ? (
                <PoseCamera
                  ref={cameraRef}
                  running={running}
                  onDetections={onDetections}
                  onTracker={setTrackerSnap}
                  style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
                />
              ) : null}

              {/* Skeleton + silhouette overlays */}
              {overlayOn && previewSize ? (
                <SkeletonOverlay skeleton={skeleton} mapper={mapper} width={previewSize.width} height={previewSize.height} ink={colors.ink} />
              ) : null}
              {stage === "tips" && status.trackingQuality === "lost" && !needsPermission && !modelError ? (
                <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }} pointerEvents="none">
                  <FramingSilhouette silhouette={profile?.setup?.silhouette} ink={colors.ink} opacity={cameraOn ? 0.35 : 0.6} width={190} height={150} />
                </View>
              ) : null}

              {/* Phase pill */}
              <View style={{ position: "absolute", top: 14, left: 14 }}>{pill}</View>

              {/* Rep progress hairline */}
              {stage === "tracking" ? (
                <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, backgroundColor: "rgba(255,255,255,0.14)" }}>
                  <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: colors.ink }, progressStyle]} />
                </View>
              ) : null}

              {/* Center states over the preview */}
              {needsPermission ? (
                <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", padding: 28 }}>
                  <Ionicons name="camera-outline" size={30} color={colors.muted} />
                  <Text style={{ marginTop: 14, color: colors.ink, fontSize: 16, fontWeight: "600", textAlign: "center" }}>Camera access needed</Text>
                  <Text style={{ marginTop: 6, color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" }}>
                    The rep counter runs entirely on this device. Allow camera access to see your form — no photo or video is ever saved or uploaded.
                  </Text>
                  <View style={{ marginTop: 18, alignSelf: "stretch" }}>
                    <PrimaryButton
                      title={permissionLocked ? "Open app settings" : "Allow camera"}
                      onPress={() => {
                        tapHaptic();
                        if (permissionLocked) Linking.openSettings();
                        else permission.requestPermission?.();
                      }}
                    />
                  </View>
                </View>
              ) : modelError ? (
                <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", padding: 28 }}>
                  <Ionicons name="alert-circle-outline" size={30} color={colors.muted} />
                  <Text style={{ marginTop: 14, color: colors.ink, fontSize: 16, fontWeight: "600", textAlign: "center" }}>Tracking unavailable</Text>
                  <Text style={{ marginTop: 6, color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" }}>
                    {isExpoGo
                      ? "The camera rep counter needs the Workout Ethics development build — it can't run inside Expo Go. You can still log reps by hand."
                      : missingNativeModules
                        ? "This app build doesn't include the camera modules — install the latest development build to use the rep counter. You can still log reps by hand."
                        : trackerSnap?.loadingModel ? "Couldn’t load the pose model. Check your connection and try again." : modelError.message}
                  </Text>
                  {!missingNativeModules ? (
                    <View style={{ marginTop: 18, alignSelf: "stretch" }}>
                      <PrimaryButton
                        title="Try again"
                        onPress={() => {
                          tapHaptic();
                          // Bouncing `running` flips preventLoad off → the hook
                          // re-attempts the model load/download.
                          setTrackerSnap(null);
                          setPipelinePaused(true);
                          setTimeout(() => setPipelinePaused(false), 120);
                        }}
                      />
                    </View>
                  ) : null}
                </View>
              ) : !cameraOn && running ? (
                <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
                  <Loader color={colors.muted} />
                  <Text style={{ marginTop: 12, color: colors.muted, fontSize: 12.5 }}>Warming up the camera…</Text>
                </View>
              ) : null}

              {/* Tracking rep readout */}
              {stage === "tracking" ? (
                <View style={{ position: "absolute", left: 0, right: 0, bottom: 26, alignItems: "center" }} pointerEvents="none">
                  <RepNumber key={status.reps} value={status.reps} ink={colors.ink} />
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "600", letterSpacing: 1.2, textTransform: "uppercase", marginTop: -4 }}>reps</Text>
                </View>
              ) : null}
            </View>

            {/* Bottom panel per stage */}
            <View style={{ paddingTop: 14, paddingBottom: 6 }}>
              {stage === "tips" ? (
                <View>
                  <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
                    <FramingSilhouette silhouette={profile?.setup?.silhouette} ink={colors.ink} width={72} height={58} opacity={0.55} />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ color: colors.ink, fontSize: 13.5, fontWeight: "600" }}>{profile?.setup?.angle} · {profile?.setup?.height}</Text>
                      <Text style={{ marginTop: 3, color: colors.muted, fontSize: 12, lineHeight: 17 }}>Keep {profile?.setup?.joints} in frame.</Text>
                    </View>
                  </View>
                  {downloading ? (
                    <View>
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}>Downloading the pose model…</Text>
                        <Text style={{ color: colors.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>{Math.round((trackerSnap?.downloadProgress || 0) * 100)}%</Text>
                      </View>
                      <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.surfaceAlt, overflow: "hidden" }}>
                        <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.ink, width: `${Math.max(4, Math.round((trackerSnap?.downloadProgress || 0) * 100))}%` }} />
                      </View>
                      <Text style={{ marginTop: 8, color: colors.muted, fontSize: 11 }}>One-time, ~11 MB · stays on your phone</Text>
                    </View>
                  ) : (
                    <PrimaryButton
                      title={trackerSnap?.modelReady ? "Start set" : "Preparing…"}
                      disabled={!trackerSnap?.modelReady || needsPermission || Boolean(modelError)}
                      onPress={startSet}
                    />
                  )}
                </View>
              ) : null}

              {stage === "tracking" ? (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6 }}>
                  <RoundControl icon="remove" label="-1 rep" colors={colors} subtle onPress={() => adjust(-1)} />
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel="Finish set and review counted reps"
                    onPress={finishSet}
                    scaleTo={0.96}
        pressableStyle={{ minWidth: 168, height: 52 }}
                    style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: colors.positiveButton }}
                  >
                    <Text style={{ color: colors.buttonText, fontSize: 15, fontWeight: "700" }}>Finish set</Text>
                  </PressableScale>
                  <RoundControl icon="add" label="+1 rep" colors={colors} subtle onPress={() => adjust(1)} />
                </View>
              ) : null}

              {stage === "review" ? (
                <View style={{ borderRadius: 20, borderCurve: "continuous", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt, padding: 18 }}>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase", textAlign: "center" }}>Counted</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 4 }}>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel="Subtract one rep"
                      onPress={() => adjust(-1)}
                      scaleTo={0.9}
                      pressableStyle={{ width: 48, height: 48 }}
                      style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.control }}
                    >
                      <Ionicons name="remove" size={22} color={colors.controlText} />
                    </PressableScale>
                    <View style={{ width: 110, alignItems: "center" }}>
                      <RepNumber key={status.reps} value={status.reps} ink={colors.ink} />
                    </View>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel="Add one rep"
                      onPress={() => adjust(1)}
                      scaleTo={0.9}
                      pressableStyle={{ width: 48, height: 48 }}
                      style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.control }}
                    >
                      <Ionicons name="add" size={22} color={colors.controlText} />
                    </PressableScale>
                  </View>
                  <View style={{ marginTop: 14, gap: 10 }}>
                    <PrimaryButton title="Use reps" onPress={useReps} />
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Resume counting"
                        onPress={() => { tapHaptic(); setStage("tracking"); }}
                        style={pressable({ flex: 1, height: 46, borderRadius: 999, borderWidth: 1, borderColor: colors.buttonBorder, backgroundColor: colors.button, alignItems: "center", justifyContent: "center" })}
                      >
                        <Text style={{ color: colors.buttonText, fontSize: 14, fontWeight: "600" }}>Resume</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Discard counted reps"
                        onPress={() => { tapHaptic(); onClose?.(); }}
                        style={pressable({ flex: 1, height: 46, borderRadius: 999, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" })}
                      >
                        <Text style={{ color: colors.danger, fontSize: 14, fontWeight: "600" }}>Discard</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : null}
            </View>
          </Animated.View>
        </SafeAreaView>
      </Animated.View>

      <InstructionsSheet visible={guideVisible} profile={profile} exerciseName={exerciseName} onClose={() => setGuideVisible(false)} />
    </Modal>
  );
}
