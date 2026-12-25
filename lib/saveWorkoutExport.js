import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export async function saveWorkoutExport(json, filename) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("File sharing is not available on this device.");
  const file = new File(Paths.cache, filename);
  try {
    file.create({ overwrite: true });
    await file.write(json);
    await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: "Export workouts as JSON" });
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
  return "Share sheet closed. If you chose a destination, your JSON file was sent there.";
}
