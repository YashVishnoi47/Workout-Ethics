// Rep counting engine regression tests. Run with:
//   node --test features/cameraRepCounter/repCounterEngine.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRepCounter } from "./repCounterEngine.js";
import { findRepProfile } from "./exerciseRepProfiles.js";

// Model input is 216×384 (upright). A synthetic person stands center-frame.
const W = 216;
const H = 384;
const CX = 108;

// Curl-like profile: shoulder–elbow–wrist angle, 170° (extended) → 40° (flexed).
const CURL = {
  id: "test-curl",
  name: "Test Curl",
  measurement: { mode: "angle", points: ["Shoulder", "Elbow", "Wrist"] },
  startValue: 170,
  endValue: 40,
  restThreshold: 0.12,
  peakThreshold: 0.88,
  partialThreshold: 0.55,
  exitHysteresis: 0.12,
  minConfirmFrames: 2,
  minRepMs: 600,
  confidenceThreshold: 0.4,
  emaAlpha: 1, // deterministic: no smoothing unless a test overrides it
};

// Landmark positions for an upright figure; arm angle θ (deg) drives the wrist.
function landmarks(angleDeg, confidence = 0.9, jitter = 0) {
  const rad = (angleDeg * Math.PI) / 180;
  const j = () => (jitter ? (Math.random() - 0.5) * 2 * jitter : 0);
  const shoulder = { x: CX - 14 + j(), y: 120 + j(), confidence };
  const elbow = { x: CX - 14 + j(), y: 200 + j(), confidence };
  const wrist = {
    x: elbow.x + 60 * Math.sin(rad) + j(),
    y: elbow.y - 60 * Math.cos(rad) + j(),
    confidence,
  };
  const mirror = (p, dx = 0) => ({ x: W - p.x + dx + j(), y: p.y + j(), confidence });
  return {
    nose: { x: CX + j(), y: 40 + j(), confidence },
    leftEye: { x: CX - 4 + j(), y: 36 + j(), confidence },
    rightEye: { x: CX + 4 + j(), y: 36 + j(), confidence },
    leftEar: { x: CX - 10 + j(), y: 40 + j(), confidence },
    rightEar: { x: CX + 10 + j(), y: 40 + j(), confidence },
    leftShoulder: shoulder,
    rightShoulder: mirror(shoulder),
    leftElbow: elbow,
    rightElbow: mirror(elbow),
    leftWrist: wrist,
    rightWrist: mirror(wrist),
    leftHip: { x: CX - 12 + j(), y: 250 + j(), confidence },
    rightHip: { x: CX + 12 + j(), y: 250 + j(), confidence },
    leftKnee: { x: CX - 12 + j(), y: 320 + j(), confidence },
    rightKnee: { x: CX + 12 + j(), y: 320 + j(), confidence },
    leftAnkle: { x: CX - 12 + j(), y: 370 + j(), confidence },
    rightAnkle: { x: CX + 12 + j(), y: 370 + j(), confidence },
  };
}

function detection(angleDeg, { confidence = 0.9, dx = 0, boxScale = 1, jitter = 0 } = {}) {
  const lm = landmarks(angleDeg, confidence, jitter);
  const bw = 90 * boxScale;
  const bh = 330 * boxScale;
  return {
    box: { xmin: CX + dx - bw / 2, ymin: 30, xmax: CX + dx + bw / 2, ymax: 30 + bh },
    confidence: 0.9,
    landmarks: lm,
  };
}

// Feed a sequence of joint angles at ~14 fps and return the last status.
function feed(counter, angles, opts = {}) {
  let ts = opts.startTs ?? 1000;
  const stepMs = opts.stepMs ?? 70;
  const dx = opts.dx ?? 0;
  const statuses = [];
  const events = [];
  for (const angle of angles) {
    const dets = angle === null ? [] : [detection(angle, { ...opts, dx })];
    const status = counter.processFrame(dets, ts);
    events.push(...status.events);
    statuses.push(status);
    ts += stepMs;
  }
  return { status: statuses[statuses.length - 1], statuses, events, nextTs: ts };
}

const flat = (angle, n) => Array(n).fill(angle);
const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n);

// One controlled rep: extended → flexed → extended. ~20 frames ≈ 1.4 s.
function repAngles(holdPeak = 3) {
  return [...ramp(170, 40, 7), ...flat(40, holdPeak), ...ramp(40, 170, 8), ...flat(170, 3)];
}

test("counts clean full-range reps", () => {
  const counter = createRepCounter(CURL, { inputSize: { width: W, height: H } });
  const angles = [...flat(170, 4), ...repAngles(), ...repAngles(), ...repAngles()];
  const { status, events } = feed(counter, angles);
  assert.equal(status.reps, 3);
  assert.equal(events.filter((e) => e.type === "rep").length, 3);
  assert.equal(events.some((e) => e.type === "partial"), false);
  assert.equal(status.phase, "rest");
});

test("smooths jitter instead of double counting", () => {
  const counter = createRepCounter({ ...CURL, emaAlpha: 0.4 }, { inputSize: { width: W, height: H } });
  const angles = [...flat(170, 4), ...repAngles(), ...repAngles()];
  const { status, events } = feed(counter, angles, { jitter: 2.5 });
  assert.equal(status.reps, 2);
  assert.equal(events.filter((e) => e.type === "rep").length, 2);
});

test("occluded and empty frames never fire phantom reps", () => {
  const counter = createRepCounter(CURL, { inputSize: { width: W, height: H } });
  const angles = [
    ...flat(170, 4),
    ...ramp(170, 40, 7),
    ...flat(null, 8), // camera loses the person mid-rep
    ...flat(40, 3),
    ...ramp(40, 170, 8),
    ...flat(170, 3), // settle — reaching rest needs two consecutive frames
  ];
  const { status, statuses, events } = feed(counter, angles);
  assert.equal(status.reps, 1);
  assert.equal(events.filter((e) => e.type === "rep").length, 1);
  assert.ok(statuses.some((s) => s.trackingQuality === "lost"));
});

test("low-confidence joints gate visibility without counting", () => {
  const counter = createRepCounter(CURL, { inputSize: { width: W, height: H } });
  const { status, statuses } = feed(counter, repAngles(), { confidence: 0.2 });
  assert.equal(status.reps, 0);
  assert.ok(statuses.every((s) => s.trackingQuality === "occluded" || s.trackingQuality === "lost" || s.phase === "rest"));
});

test("partial reps are flagged but not counted", () => {
  const counter = createRepCounter(CURL, { inputSize: { width: W, height: H } });
  // Travel ~62% of the way (angle ≈ 89° vs 170→40 range) then come back down.
  const angles = [...flat(170, 4), ...ramp(170, 89, 6), ...flat(89, 2), ...ramp(89, 170, 7), ...flat(170, 4)];
  const { status, events } = feed(counter, angles);
  assert.equal(status.reps, 0);
  assert.ok(events.some((e) => e.type === "partial"));
  assert.equal(status.partialRepDetected, true);
});

test("bounces that are too fast are rejected", () => {
  const counter = createRepCounter(CURL, { inputSize: { width: W, height: H } });
  // Same range but only ~500 ms of travel — below minRepMs.
  const angles = [...flat(170, 4), ...ramp(170, 40, 4), ...ramp(40, 170, 3)];
  const { status, events } = feed(counter, angles, { stepMs: 70 });
  assert.equal(status.reps, 0);
  assert.equal(events.filter((e) => e.type === "rep").length, 0);
});

test("a passerby never steals the person lock mid-set", () => {
  const counter = createRepCounter(CURL, { inputSize: { width: W, height: H } });
  let ts = 1000;
  const repEvents = [];
  // Lifter holds at flex; a second person appears off-center between frames.
  for (const angle of [...flat(170, 4), ...ramp(170, 40, 7), ...flat(40, 4)]) {
    const status = counter.processFrame([detection(angle)], ts);
    repEvents.push(...status.events);
    ts += 70;
  }
  // Passerby appears: bigger score (closer to camera) but far from the lock.
  for (const angle of [...ramp(40, 170, 8), ...flat(170, 3)]) {
    const status = counter.processFrame([detection(angle), detection(170, { dx: 250, boxScale: 1.6, confidence: 0.9 })], ts);
    repEvents.push(...status.events);
    ts += 70;
  }
  assert.equal(repEvents.filter((e) => e.type === "rep").length, 1);
});

test("adjustReps clamps at zero and reset returns to a clean count", () => {
  const counter = createRepCounter(CURL, { inputSize: { width: W, height: H } });
  feed(counter, [...flat(170, 4), ...repAngles()]);
  assert.equal(counter.adjustReps(-1), 0);
  assert.equal(counter.adjustReps(-1), 0);
  feed(counter, repAngles());
  counter.reset();
  const { status } = feed(counter, flat(170, 3));
  assert.equal(status.reps, 0);
  assert.equal(status.phase, "rest");
});

test("registry aliases resolve real exercise names", () => {
  assert.equal(findRepProfile("BB Bench Press")?.id, "bench-press");
  assert.equal(findRepProfile("Barbell Bench Press")?.id, "bench-press");
  assert.equal(findRepProfile("Romanian Deadlift")?.id, "romanian-deadlift");
  assert.equal(findRepProfile("Lat Pulldown")?.id, "lat-pulldown");
  assert.equal(findRepProfile("Some Random Mobility Drill"), null);
});
