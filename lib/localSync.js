// Offline builds have no connection, background jobs or settings panel.
export const provider = null;
export const SyncSettings = () => null;
export const isConnected = async () => false;
export function useWorkoutSync() {
  return {};
}
