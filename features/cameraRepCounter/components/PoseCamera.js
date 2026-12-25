import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Camera } from "react-native-vision-camera";
import { usePoseRepTracker } from "../hooks/usePoseRepTracker";
import { useRepFeedback } from "../hooks/useRepFeedback";

/**
 * The entire native surface of the rep counter: VisionCamera + ExecuTorch pose
 * model + expo-audio feedback. Loaded lazily via `import()` by
 * CameraRepModal so a device/binary without these modules degrades to the
 * modal's error state instead of crashing the whole route.
 *
 * `onTracker(snapshot)` reports the tracker's state upward whenever it changes;
 * the ref exposes the audio/haptic feedback API for rep events.
 */
export const PoseCamera = forwardRef(function PoseCamera({ running, onDetections, onTracker, style }, ref) {
  const feedback = useRepFeedback();
  const tracker = usePoseRepTracker({ running, onDetections });
  const onTrackerRef = useRef(onTracker);
  onTrackerRef.current = onTracker;

  useImperativeHandle(
    ref,
    () => ({
      repFeedback: feedback.repFeedback,
      partialFeedback: feedback.partialFeedback,
      toggleMuted: feedback.toggleMuted,
    }),
    [feedback]
  );

  const {
    device,
    permission,
    cameraActive,
    modelReady,
    modelError,
    downloadProgress,
    loadingModel,
    frameOutput,
    onError,
  } = tracker;
  const { muted } = feedback;

  useEffect(() => {
    onTrackerRef.current?.({
      device,
      permission,
      cameraActive,
      modelReady,
      modelError,
      downloadProgress,
      loadingModel,
      muted,
    });
  }, [device, permission, cameraActive, modelReady, modelError, downloadProgress, loadingModel, muted]);

  const cameraOn = cameraActive && running;
  const outputs = React.useMemo(() => [frameOutput], [frameOutput]);
  if (!device || !cameraOn) return null;
  return (
    <Camera
      style={style}
      device={device}
      isActive={cameraOn}
      outputs={outputs}
      onError={onError}
      orientationSource="interface"
      resizeMode="cover"
    />
  );
});
