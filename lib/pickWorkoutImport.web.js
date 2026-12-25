import { MAX_IMPORT_BYTES } from "../utils/workoutImport";

export const IMPORT_TOO_LARGE_MESSAGE = `That file is too large to import — exports can be up to ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)} MB.`;

// Web has no system picker API: drive a hidden <input type="file"> and settle
// on change (a file was chosen) or cancel (the dialog was dismissed).
export function pickWorkoutImport() {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.position = "fixed";
    input.style.opacity = "0";
    input.style.pointerEvents = "none";
    let settled = false;
    const settle = (action) => {
      if (settled) return;
      settled = true;
      input.remove();
      action();
    };
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) return settle(() => resolve(null));
      if (file.size > MAX_IMPORT_BYTES) return settle(() => reject(new Error(IMPORT_TOO_LARGE_MESSAGE)));
      file.text()
        .then((text) => settle(() => resolve({ name: file.name || "workout-export.json", text })))
        .catch(() => settle(() => reject(new Error("The file could not be read. Try exporting it again."))));
    });
    input.addEventListener("cancel", () => settle(() => resolve(null)));
    document.body.appendChild(input);
    input.click();
  });
}
