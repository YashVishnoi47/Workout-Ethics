import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { useCameraDevice, useCameraPermission, useFrameOutput } from "react-native-vision-camera";
import { scheduleOnRN } from "react-native-worklets";
import { models, setTelemetryEnabled, useKeypointDetector } from "react-native-executorch";
import { frameInput } from "../frameMapping";
import { POSE_MODEL_SIZE } from "../pipelineConfig";

setTelemetryEnabled(false);
const POSE_MODEL = models.keypointDetection.YOLO26_POSE[POSE_MODEL_SIZE].DEFAULT;
export const POSE_MODEL_PATH = POSE_MODEL.modelPath;
const android = Platform.OS === "android";

export function usePoseRepTracker({ running, onDetections }) {
  const { status, hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const permission = useMemo(() => ({ status, hasPermission, canRequestPermission, requestPermission }),
    [status, hasPermission, canRequestPermission, requestPermission]);
  const device = useCameraDevice("back");
  const detector = useKeypointDetector(POSE_MODEL, { preventLoad: !running || !hasPermission });
  const detect = detector.detectKeypointsWorklet;
  const [error, setError] = useState(null);
  const [receiving, setReceiving] = useState(false);
  const emitRef = useRef(onDetections);
  const lastFrame = useRef(0);
  const failures = useRef(0);
  const received = useRef(false);
  useEffect(() => {
    emitRef.current = onDetections;
    return () => { emitRef.current = null; };
  }, [onDetections]);

  const report = useCallback((detections, info, message) => {
    if (!emitRef.current) return;
    if (message) {
      if (++failures.current === 3) {
        console.warn("Pose inference failed", message);
        setError(new Error("The camera image couldn’t be processed. Restart tracking to try again."));
      }
      return;
    }
    failures.current = 0;
    lastFrame.current = Date.now();
    if (!received.current) {
      received.current = true;
      setReceiving(true);
    }
    emitRef.current(detections, info);
  }, []);

  const onFrame = useCallback((frame) => {
    "worklet";
    try {
      const now = Date.now();
      if (!detect || now - (globalThis.__repLastInferenceTs || 0) < 70) return;
      globalThis.__repLastInferenceTs = now;
      const input = frameInput(frame, android);
      const detections = detect(input, { confidenceThreshold: 0.25 });
      scheduleOnRN(report, detections, {
        frameW: input.width, frameH: input.height, mirrored: frame.isMirrored, timestamp: now,
      });
    } catch (cause) {
      scheduleOnRN(report, null, null, String(cause));
    } finally {
      frame.dispose();
    }
  }, [detect, report]);

  const frameOutput = useFrameOutput({
    targetResolution: { width: 480, height: 640 },
    pixelFormat: "rgb",
    enablePhysicalBufferRotation: true,
    dropFramesWhileBusy: true,
    onFrame,
  });

  const active = running && hasPermission && !!detect && !error;
  useEffect(() => {
    if (!active) return;
    lastFrame.current = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - lastFrame.current > 8000) {
        setError(new Error("No camera frames received. Close other camera apps and try again."));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [active]);

  const onError = useCallback((cause) => {
    console.warn("Camera unavailable", cause.message);
    setError(new Error("Couldn’t start the camera. Close other camera apps and try again."));
  }, []);

  return {
    device, permission, frameOutput, onError,
    cameraActive: active && !!device,
    modelReady: detector.isReady && receiving && !error,
    modelError: error || detector.error || null,
    downloadProgress: detector.downloadProgress ?? 0,
    loadingModel: !detector.isReady,
  };
}

