// Web stub — the camera/ML pipeline is native-only. Keeps the public hook
// signature identical so callers never branch on platform.
export function usePoseRepTracker() {
  return {
    device: null,
    permission: { hasPermission: false, canRequestPermission: false, requestPermission: async () => false },
    frameOutput: null,
    cameraActive: false,
    modelReady: false,
    modelError: null,
    downloadProgress: 0,
    resizerReady: false,
  };
}
