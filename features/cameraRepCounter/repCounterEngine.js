// Pure, deterministic rep counting pipeline. No React Native / Expo imports —
// runs identically in the app and under `node --test`.
//
// Flow per frame: lock one person → pick the cleaner side → gate on landmark
// visibility → EMA-smooth coordinates → measure (angle or normalized
// displacement) → hysteresis state machine with confirm frames, a minimum rep
// duration, and partial-rep detection.
import { requiredLandmarks } from "./exerciseRepProfiles.js";

const SIDES = ["left", "right"];
const LANDMARKS = [
  "nose", "leftEye", "rightEye", "leftEar", "rightEar",
  "leftShoulder", "rightShoulder", "leftElbow", "rightElbow",
  "leftWrist", "rightWrist", "leftHip", "rightHip",
  "leftKnee", "rightKnee", "leftAnkle", "rightAnkle",
];

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const deg = (rad) => (rad * 180) / Math.PI;

function sideName(side, point) {
  return `${side}${point}`; // "left" + "Shoulder" → "leftShoulder"
}

// Angle (deg, 0–180) formed by a-b-c at joint b.
function jointAngle(a, b, c) {
  const ux = a.x - b.x;
  const uy = a.y - b.y;
  const vx = c.x - b.x;
  const vy = c.y - b.y;
  const nu = Math.hypot(ux, uy);
  const nv = Math.hypot(vx, vy);
  if (!nu || !nv) return null;
  return deg(Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (nu * nv)))));
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function boxArea(box) {
  return Math.max(0, box.xmax - box.xmin) * Math.max(0, box.ymax - box.ymin);
}

function boxCenter(box) {
  return { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2 };
}

export function createRepCounter(profile, options = {}) {
  const required = requiredLandmarks(profile);
  const confidenceThreshold = options.confidenceThreshold ?? profile.confidenceThreshold ?? 0.45;
  const emaAlpha = options.emaAlpha ?? profile.emaAlpha ?? 0.4;
  const restThreshold = profile.restThreshold ?? 0.15;
  const peakThreshold = profile.peakThreshold ?? 0.85;
  const partialThreshold = profile.partialThreshold ?? 0.55;
  const exitHysteresis = profile.exitHysteresis ?? 0.12;
  const minConfirmFrames = Math.max(1, profile.minConfirmFrames ?? 2);
  const minRepMs = profile.minRepMs ?? 650;
  const baselineFrames = profile.baseline ? (profile.baselineFrames ?? 14) : 0;
  const startValue = profile.startValue ?? 0;
  const endValue = profile.endValue ?? 1;
  const inputSize = options.inputSize || { width: 1, height: 1 };
  // How much better the other side must be, for how long, before switching.
  const sideSwitchMargin = 0.08;
  const sideSwitchFrames = 4;
  // Partial feedback stays visible briefly after the event fires.
  const partialVisibleMs = 1400;

  const state = {
    reps: 0,
    phase: "rest", // rest → concentric → peak → eccentric → rest
    progress: 0,
    maxProgress: 0,
    repStartTs: 0,
    lockedSide: null,
    sideStreak: 0,
    prevCenter: null,
    ema: new Map(), // landmarkName → {x, y}
    conf: new Map(), // landmarkName → raw confidence (ungated smoothing)
    baselineSamples: [],
    baseline: null,
    confirmKey: null,
    confirmCount: 0,
    lastPartialTs: -Infinity,
    lastVisibleTs: null,
    lastMeasure: null,
    events: [],
  };

  // ─── helpers ────────────────────────────────────────────────────────────

  const confirm = (key) => {
    if (state.confirmKey === key) state.confirmCount += 1;
    else {
      state.confirmKey = key;
      state.confirmCount = 1;
    }
    return state.confirmCount >= minConfirmFrames;
  };

  const emit = (event) => state.events.push(event);

  // Highest score * area wins; staying near the previously tracked person adds
  // a continuity bonus so passersby never steal the lock mid-set.
  const pickPerson = (detections) => {
    const diag = Math.hypot(inputSize.width, inputSize.height) || 1;
    let best = null;
    let bestScore = -1;
    for (const detection of detections) {
      if (!detection?.box || !detection?.landmarks) continue;
      const score = (detection.confidence || 0) * (boxArea(detection.box) / (diag * diag) + 0.03);
      let continuity = 1;
      if (state.prevCenter) {
        const center = boxCenter(detection.box);
        const jump = Math.hypot(center.x - state.prevCenter.x, center.y - state.prevCenter.y) / diag;
        continuity = 1 + 0.5 * Math.exp(-(jump * jump) / (2 * 0.12 * 0.12));
      }
      const total = score * continuity;
      if (total > bestScore) {
        bestScore = total;
        best = detection;
      }
    }
    return best;
  };

  const sideConfidence = (detection, side) => {
    let sum = 0;
    let count = 0;
    for (const point of required) {
      const landmark = detection.landmarks[sideName(side, point)];
      if (landmark) {
        sum += landmark.confidence ?? 0;
        count += 1;
      }
    }
    return count ? sum / count : 0;
  };

  // Dynamic side pick with hysteresis: switch only when the other side is
  // clearly better for several frames, and never while a rep is in flight.
  const pickSide = (detection) => {
    if (profile.side && profile.side !== "auto") return profile.side;
    const left = sideConfidence(detection, "left");
    const right = sideConfidence(detection, "right");
    const leftVisible = visible(detection, "left");
    const rightVisible = visible(detection, "right");
    if (!state.lockedSide) {
      const side = leftVisible !== rightVisible ? (leftVisible ? "left" : "right") : (left >= right ? "left" : "right");
      if (leftVisible || rightVisible) state.lockedSide = side;
      return side;
    }
    const current = state.lockedSide === "left" ? left : right;
    const other = state.lockedSide === "left" ? right : left;
    const idle = state.phase === "rest";
    const currentVisible = state.lockedSide === "left" ? leftVisible : rightVisible;
    const otherVisible = state.lockedSide === "left" ? rightVisible : leftVisible;
    if (idle && otherVisible && (!currentVisible || other > current + sideSwitchMargin)) {
      state.sideStreak += 1;
      if (state.sideStreak >= sideSwitchFrames) {
        const next = state.lockedSide === "left" ? "right" : "left";
        state.lockedSide = next;
        state.sideStreak = 0;
        state.ema.clear();
        state.conf.clear();
        state.baseline = null;
        state.baselineSamples = [];
        confirm(null);
        return next;
      }
    } else {
      state.sideStreak = 0;
    }
    return state.lockedSide;
  };

  const visible = (detection, side) =>
    required.every((point) => {
      const landmark = detection.landmarks[sideName(side, point)];
      return landmark && (landmark.confidence ?? 0) >= confidenceThreshold;
    });

  const updateEma = (detection) => {
    for (const name of LANDMARKS) {
      const landmark = detection.landmarks[name];
      state.conf.set(name, landmark?.confidence ?? 0);
      if (!landmark || landmark.confidence < 0.3) continue;
      const smoothed = state.ema.get(name);
      if (!smoothed) {
        state.ema.set(name, { x: landmark.x, y: landmark.y });
      } else {
        smoothed.x += emaAlpha * (landmark.x - smoothed.x);
        smoothed.y += emaAlpha * (landmark.y - smoothed.y);
      }
    }
  };

  const pt = (side, point) => state.ema.get(sideName(side, point)) || null;

  const measure = (side) => {
    const measurement = profile.measurement;
    if (measurement.mode === "angle") {
      const [a, b, c] = measurement.points.map((point) => pt(side, point));
      if (!a || !b || !c) return null;
      return jointAngle(a, b, c);
    }
    // displacement: upward travel of `tracked`, optionally relative to a moving
    // anchor, normalized by the scale-pair distance.
    const tracked = pt(side, measurement.tracked);
    const s0 = pt(side, measurement.scale[0]);
    const s1 = pt(side, measurement.scale[1]);
    if (!tracked || !s0 || !s1) return null;
    const scaleLen = dist(s0, s1);
    if (!scaleLen) return null;
    const raw = measurement.anchor ? pt(side, measurement.anchor).y - tracked.y : -tracked.y;
    return raw / scaleLen;
  };

  const skeletonFor = () => {
    const skeleton = {};
    for (const name of LANDMARKS) {
      const smoothed = state.ema.get(name);
      if (!smoothed) continue;
      skeleton[name] = {
        x: smoothed.x / (inputSize.width || 1),
        y: smoothed.y / (inputSize.height || 1),
        c: state.conf.get(name) ?? 0,
      };
    }
    return skeleton;
  };

  const finishRep = (ts, hitPeak) => {
    const duration = ts - state.repStartTs;
    if (hitPeak && duration >= minRepMs) {
      state.reps += 1;
      emit({ type: "rep", reps: state.reps });
    } else if (state.maxProgress >= partialThreshold || (hitPeak && duration < minRepMs)) {
      state.lastPartialTs = ts;
      emit({ type: "partial", reason: hitPeak && duration < minRepMs ? "fast" : "short" });
    }
    state.phase = "rest";
    state.maxProgress = 0;
  };

  // ─── main entry ──────────────────────────────────────────────────────────

  const processFrame = (detections, timestampMs) => {
    const ts = Number.isFinite(timestampMs) ? timestampMs : 0;
    let trackingQuality = "locked";
    let warningMessage = null;

    // Reacquire after a gap without finishing a rep from the previous pose.
    if (state.lastVisibleTs !== null && ts - state.lastVisibleTs > 900) resetTracking();
    const detection = Array.isArray(detections) && detections.length ? pickPerson(detections) : null;

    if (!detection) {
      confirm(null);
      trackingQuality = "lost";
      warningMessage = "Step into the frame";
    } else {
      state.prevCenter = boxCenter(detection.box);
      const side = pickSide(detection);
      updateEma(detection);
      if (!visible(detection, side)) {
        confirm(null);
        trackingQuality = "occluded";
        warningMessage = "Joint blocked — step back";
      } else {
        state.lastVisibleTs = ts;
        const rawMeasure = measure(side);

        if (rawMeasure == null) {
          trackingQuality = "occluded";
          warningMessage = "Joint blocked — step back";
        } else {
          // Baseline capture: first stable frames establish the rest measure
          // (bench/lying setups vary too much for absolute thresholds).
          if (baselineFrames && state.baseline === null) {
            state.baselineSamples.push(rawMeasure);
            trackingQuality = "warming";
            warningMessage = "Hold still — calibrating";
            if (state.baselineSamples.length >= baselineFrames) {
              state.baseline =
                state.baselineSamples.reduce((sum, value) => sum + value, 0) / state.baselineSamples.length;
            }
          } else {
            const value = profile.baseline ? rawMeasure - (state.baseline ?? 0) : rawMeasure;
            state.lastMeasure = value;
            state.progress = clamp01((value - startValue) / (endValue - startValue));
            const p = state.progress;

            if (state.phase === "rest") {
              if (p > restThreshold) {
                if (confirm("leave-rest")) {
                  state.phase = "concentric";
                  state.repStartTs = ts;
                  state.maxProgress = p;
                }
              } else {
                confirm(null); // out of zone — the streak must be consecutive
              }
            } else if (state.phase === "concentric") {
              state.maxProgress = Math.max(state.maxProgress, p);
              if (p >= peakThreshold) {
                if (confirm("hit-peak")) state.phase = "peak";
              } else if (p <= restThreshold) {
                if (confirm("return-rest")) finishRep(ts, false);
              } else {
                confirm("hold");
              }
            } else if (state.phase === "peak") {
              state.maxProgress = Math.max(state.maxProgress, p);
              if (p <= peakThreshold - exitHysteresis) {
                if (confirm("leave-peak")) state.phase = "eccentric";
              } else {
                confirm(null);
              }
            } else if (state.phase === "eccentric") {
              if (p <= restThreshold) {
                if (confirm("reach-rest")) finishRep(ts, true);
              } else {
                confirm(null);
              }
            }
          }
        }
      }
    }

    const partialRepDetected = ts - state.lastPartialTs < partialVisibleMs;
    return {
      reps: state.reps,
      phase: state.phase,
      progress0to1: state.progress,
      angleDeg: profile.measurement.mode === "angle" ? state.lastMeasure : null,
      measure: state.lastMeasure,
      trackingQuality,
      warningMessage,
      partialRepDetected,
      activeSide: state.lockedSide,
      events: state.events.splice(0),
      skeleton: detection && trackingQuality !== "lost" ? skeletonFor() : null,
    };
  };

  const adjustReps = (delta) => {
    state.reps = Math.max(0, state.reps + Math.trunc(delta || 0));
    return state.reps;
  };

  const resetTracking = () => {
    state.lockedSide = null;
    state.sideStreak = 0;
    state.lastVisibleTs = null;
    state.prevCenter = null;
    state.lastMeasure = null;
    state.conf.clear();
    state.ema.clear();
    state.phase = "rest";
    state.progress = 0;
    state.maxProgress = 0;
    state.baseline = null;
    state.baselineSamples = [];
    state.confirmKey = null;
    state.confirmCount = 0;
    state.lastPartialTs = -Infinity;
    state.events = [];
  };

  const reset = () => {
    resetTracking();
    state.reps = 0;
  };

  return { processFrame, adjustReps, reset };
}
