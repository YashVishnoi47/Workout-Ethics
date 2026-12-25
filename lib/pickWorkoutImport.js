import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { MAX_IMPORT_BYTES } from "../utils/workoutImport";

export const IMPORT_TOO_LARGE_MESSAGE = `That file is too large to import — exports can be up to ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)} MB.`;

// Android reports .json files as octet-stream more often than not, so the
// picker accepts anything and the contents are validated afterwards.
export async function pickWorkoutImport() {
  let result;
  try {
    result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  } catch {
    throw new Error("The file picker could not be opened. Please try again.");
  }
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  if (Number.isFinite(asset.size) && asset.size > MAX_IMPORT_BYTES) throw new Error(IMPORT_TOO_LARGE_MESSAGE);
  const file = new File(asset.uri);
  try {
    const text = await file.text();
    return { name: asset.name || "workout-export.json", text };
  } catch {
    throw new Error("The file could not be read. Try exporting it again.");
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {}
  }
}
