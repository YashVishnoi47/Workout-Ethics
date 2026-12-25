// Web stub — no native filesystem / model cache on web.
export async function isPoseModelCached() {
  return false;
}
export async function getPoseModelSize() {
  return 0;
}
export async function deletePoseModelCache() {
  return false;
}
