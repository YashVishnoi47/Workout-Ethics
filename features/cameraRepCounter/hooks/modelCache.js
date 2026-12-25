import RNBlobUtil from "react-native-blob-util";
import { getResourceCachePath } from "react-native-executorch";
import { POSE_MODEL_PATH } from "./usePoseRepTracker";

const cachePath = () => getResourceCachePath(POSE_MODEL_PATH);

// Whether the pose model already sits in the on-device cache. Used only to show
// / hide the quiet "Delete downloaded model" affordance in Settings.
export async function isPoseModelCached() {
  try {
    return await RNBlobUtil.fs.exists(cachePath());
  } catch {
    return false;
  }
}

export async function getPoseModelSize() {
  try {
    const stat = await RNBlobUtil.fs.stat(cachePath());
    return Number(stat?.size) || 0;
  } catch {
    return 0;
  }
}

export async function deletePoseModelCache() {
  try {
    const path = cachePath();
    if (await RNBlobUtil.fs.exists(path)) {
      await RNBlobUtil.fs.unlink(path);
      return true;
    }
  } catch {}
  return false;
}
