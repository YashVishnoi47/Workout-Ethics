import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

async function loadSaver(relativePath, mocks) {
  const source = (await readFile(new URL(relativePath, import.meta.url), "utf8"))
    .replace(/^import .*;\r?\n/gm, "")
    .replace("export async function", "async function");
  const context = vm.createContext(mocks);
  vm.runInContext(`${source}\nglobalThis.save = saveWorkoutExport;`, context);
  return context.save;
}

test("native saver awaits the complete UTF-8 file before sharing and retains it for the receiving app", async () => {
  const events = [];
  const json = '{"notes":"日本語","weightKg":82.125}';
  const file = { uri: "file:///cache/workout.json", exists: true, create: () => events.push("create"), write: async (text) => { await Promise.resolve(); assert.equal(text, json); events.push("written"); }, delete: () => events.push("deleted") };
  const save = await loadSaver("../lib/saveWorkoutExport.js", {
    File: function () { return file; }, Paths: { cache: "cache" },
    Sharing: { isAvailableAsync: async () => true, shareAsync: async (uri, options) => { assert.deepEqual(events, ["create", "written"]); assert.equal(uri, file.uri); assert.equal(options.mimeType, "application/json"); events.push("shared"); } },
  });
  await save(json, "workout.json");
  assert.deepEqual(events, ["create", "written", "shared"]);
});

test("native saver reports unsupported sharing without creating a file", async () => {
  const save = await loadSaver("../lib/saveWorkoutExport.js", { Sharing: { isAvailableAsync: async () => false } });
  await assert.rejects(save("{}", "workout.json"), /not available/);
});

test("native saver reports write failure, cleans up its file, and never opens sharing", async () => {
  let deleted = false;
  const save = await loadSaver("../lib/saveWorkoutExport.js", {
    File: function () { return { exists: true, create() {}, write: async () => { throw new Error("Disk full"); }, delete: () => { deleted = true; } }; },
    Paths: { cache: "cache" }, Sharing: { isAvailableAsync: async () => true, shareAsync: () => assert.fail("must not share incomplete JSON") },
  });
  await assert.rejects(save("{}", "workout.json"), /Disk full/);
  assert.equal(deleted, true);
});

test("web saver downloads the exact JSON blob and releases its object URL", async () => {
  let downloadedBlob;
  let cleanup;
  const events = [];
  const link = { click: () => events.push("clicked"), remove: () => events.push("removed") };
  const save = await loadSaver("../lib/saveWorkoutExport.web.js", {
    Blob,
    URL: { createObjectURL: (blob) => { downloadedBlob = blob; return "blob:test"; }, revokeObjectURL: (url) => { assert.equal(url, "blob:test"); events.push("revoked"); } },
    document: { createElement: () => link, body: { appendChild: () => events.push("attached") } },
    setTimeout: (callback) => { cleanup = callback; },
  });
  const json = '{"notes":"日本語\\nexact","weightKg":82.125}';
  await save(json, "workout.json");
  assert.equal(await downloadedBlob.text(), json);
  assert.equal(link.download, "workout.json");
  assert.equal(link.href, "blob:test");
  cleanup();
  assert.deepEqual(events, ["attached", "clicked", "removed", "revoked"]);
});
