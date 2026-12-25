import { findCatalogExercise, normalizeExerciseName } from "../../utils/exerciseLibrary.js";

// Rep-counting profiles for supported exercises. Landmark names are
// side-agnostic ("Shoulder" → tracked as leftShoulder/rightShoulder); the
// engine picks whichever side is cleaner.
//
// measurement modes:
//   angle        → joint angle (deg) at points[1] of points[0]-points[1]-points[2]
//   displacement → (anchor.y − tracked.y) normalized by the scale pair's length;
//                  with `baseline: true` the rest value is captured from the
//                  first stable frames, so thresholds are body-size independent.
// progress maps measure∈[startValue → endValue] to 0…1 in either direction.
const DEFAULTS = {
  restThreshold: 0.15,
  peakThreshold: 0.85,
  partialThreshold: 0.55,
  minConfirmFrames: 2,
  minRepMs: 700,
  confidenceThreshold: 0.45,
  emaAlpha: 0.4,
  side: "auto",
};

const elbowFlex = (overrides) => ({
  ...DEFAULTS,
  measurement: { mode: "angle", points: ["Shoulder", "Elbow", "Wrist"] },
  startValue: 160,
  endValue: 60,
  ...overrides,
});

const elbowExtend = (overrides) => ({
  ...DEFAULTS,
  measurement: { mode: "angle", points: ["Shoulder", "Elbow", "Wrist"] },
  startValue: 95,
  endValue: 165,
  ...overrides,
});

const kneeFlex = (overrides) => ({
  ...DEFAULTS,
  measurement: { mode: "angle", points: ["Hip", "Knee", "Ankle"] },
  startValue: 165,
  endValue: 95,
  minRepMs: 1100,
  ...overrides,
});

const hipHinge = (overrides) => ({
  ...DEFAULTS,
  measurement: { mode: "angle", points: ["Shoulder", "Hip", "Knee"] },
  startValue: 165,
  endValue: 112,
  minRepMs: 1100,
  ...overrides,
});

const wristTravel = (endValue, overrides) => ({
  ...DEFAULTS,
  measurement: { mode: "displacement", tracked: "Wrist", anchor: "Shoulder", scale: ["Shoulder", "Hip"] },
  baseline: true,
  startValue: 0,
  endValue,
  ...overrides,
});

const SETUP = {
  pressSide: { angle: "45° side view", height: "knee-to-waist height", silhouette: "lying", joints: "shoulder, elbow and wrist" },
  lyingSide: { angle: "Side profile", height: "bench height", silhouette: "lying", joints: "shoulder, elbow and wrist" },
  upperSide: { angle: "Side profile or 45°", height: "chest height", silhouette: "standing", joints: "shoulder, elbow and wrist" },
  lowerSide: { angle: "Pure side profile", height: "waist height", silhouette: "fullbody", joints: "hip, knee and ankle" },
  proneSide: { angle: "Side profile", height: "knee height", silhouette: "prone", joints: "hip, knee and ankle" },
};

const p = (id, profile, setup) => ({ id, ...profile, setup });

// ─── Push ────────────────────────────────────────────────────────────────────
const PUSH_PROFILES = [
  p("push-up", elbowFlex({
    startValue: 165, endValue: 90, minRepMs: 900,
    catalogIds: ["push-up"], aliases: ["pushup", "push ups", "pushups", "press up", "press-up"],
  }), { ...SETUP.proneSide, angle: "Side profile", height: "floor level — prop the phone low", joints: "shoulder, elbow, wrist and hip" }),
  p("bench-press", wristTravel(0.55, {
    minRepMs: 900,
    catalogIds: ["barbell-bench-press", "machine-chest-press", "close-grip-bench-press"],
    aliases: ["bench press", "bb bench press", "flat bench press", "flat barbell press", "barbell bench", "close grip bench", "chest press machine"],
  }), SETUP.pressSide),
  p("incline-bench-press", wristTravel(0.55, {
    minRepMs: 900,
    catalogIds: ["incline-barbell-bench-press"],
    aliases: ["incline bench press", "incline barbell press", "incline bb bench"],
  }), SETUP.pressSide),
  p("dumbbell-bench-press", wristTravel(0.6, {
    minRepMs: 900,
    catalogIds: ["dumbbell-bench-press", "incline-dumbbell-press"],
    aliases: ["dumbbell bench press", "flat dumbbell press", "db bench press", "dumbbell press", "incline dumbbell press", "incline db press"],
  }), SETUP.pressSide),
  p("overhead-press", elbowExtend({
    startValue: 100, minRepMs: 900,
    catalogIds: ["overhead-press", "machine-shoulder-press"],
    aliases: ["ohp", "military press", "barbell overhead press", "shoulder press", "barbell shoulder press", "press"],
  }), SETUP.upperSide),
  p("dumbbell-shoulder-press", elbowExtend({
    startValue: 100, minRepMs: 900,
    catalogIds: ["seated-dumbbell-shoulder-press", "arnold-press"],
    aliases: ["dumbbell shoulder press", "seated shoulder press", "db shoulder press", "arnold press", "seated dumbbell press"],
  }), SETUP.upperSide),
  p("lateral-raise", {
    ...DEFAULTS,
    measurement: { mode: "angle", points: ["Hip", "Shoulder", "Elbow"] },
    startValue: 15, endValue: 78, minRepMs: 700,
    catalogIds: ["lateral-raise", "cable-lateral-raise"],
    aliases: ["lateral raises", "side raise", "side lateral raise", "dumbbell lateral raise", "cable side raise"],
  }, SETUP.upperSide),
  p("front-raise", {
    ...DEFAULTS,
    measurement: { mode: "angle", points: ["Hip", "Shoulder", "Elbow"] },
    startValue: 12, endValue: 80, minRepMs: 700,
    catalogIds: ["front-raise"],
    aliases: ["front raises", "dumbbell front raise"],
  }, SETUP.upperSide),
  p("triceps-pushdown", elbowExtend({
    catalogIds: ["cable-triceps-pushdown", "rope-triceps-pushdown"],
    aliases: ["triceps pushdown", "tricep pushdown", "cable pushdown", "rope pushdown", "pushdown"],
  }), SETUP.upperSide),
  p("overhead-triceps-extension", elbowExtend({
    startValue: 90,
    catalogIds: ["overhead-triceps-extension"],
    aliases: ["overhead tricep extension", "dumbbell overhead triceps extension", "overhead extension", "french press"],
  }), SETUP.upperSide),
  p("triceps-kickback", elbowExtend({
    catalogIds: ["dumbbell-kickback"],
    aliases: ["triceps kickback", "kickback", "db kickback"],
  }), SETUP.upperSide),
  p("skull-crusher", elbowFlex({
    startValue: 160, endValue: 75, minRepMs: 800,
    catalogIds: ["skull-crusher"],
    aliases: ["skullcrusher", "skull crushers", "lying triceps extension", "french curl"],
  }), SETUP.lyingSide),
  p("dip", elbowFlex({
    startValue: 160, endValue: 95, minRepMs: 900,
    catalogIds: ["chest-dip", "triceps-dip"],
    aliases: ["dips", "chest dip", "chest dips", "tricep dip", "triceps dip", "bench dip", "bar dip"],
  }), { ...SETUP.upperSide, angle: "Side profile", height: "chest height" }),
  p("upright-row", wristTravel(0.5, {
    minRepMs: 800,
    catalogIds: ["upright-row"],
    aliases: ["upright rows", "barbell upright row"],
  }), SETUP.upperSide),
];

// ─── Pull ────────────────────────────────────────────────────────────────────
const PULL_PROFILES = [
  p("pull-up", elbowFlex({
    startValue: 165, endValue: 65, minRepMs: 1000,
    catalogIds: ["pull-up"],
    aliases: ["pullup", "pull ups", "pullups", "pullup"],
  }), { ...SETUP.upperSide, joints: "shoulder, elbow and wrist — both arms fully in frame" }),
  p("chin-up", elbowFlex({
    startValue: 165, endValue: 65, minRepMs: 1000,
    catalogIds: ["chin-up"],
    aliases: ["chinup", "chin ups", "chinups"],
  }), { ...SETUP.upperSide, joints: "shoulder, elbow and wrist — both arms fully in frame" }),
  p("lat-pulldown", elbowFlex({
    startValue: 160, endValue: 70, minRepMs: 900,
    catalogIds: ["lat-pulldown"],
    aliases: ["pulldown", "cable lat pulldown", "lat pull down"],
  }), SETUP.upperSide),
  p("barbell-row", elbowFlex({
    startValue: 160, endValue: 75, minRepMs: 800,
    catalogIds: ["bent-over-barbell-row", "t-bar-row", "chest-supported-row"],
    aliases: ["barbell row", "bent over row", "bb row", "t bar row", "tbar row", "machine row", "chest supported row"],
  }), SETUP.upperSide),
  p("dumbbell-row", elbowFlex({
    startValue: 160, endValue: 75, minRepMs: 800,
    catalogIds: ["one-arm-dumbbell-row", "incline-dumbbell-row"],
    aliases: ["dumbbell row", "db row", "one arm row", "single arm dumbbell row", "chest supported dumbbell row"],
  }), SETUP.upperSide),
  p("seated-cable-row", elbowFlex({
    startValue: 160, endValue: 75, minRepMs: 800,
    catalogIds: ["seated-cable-row"],
    aliases: ["cable row", "seated row", "low row", "low cable row"],
  }), SETUP.upperSide),
  p("face-pull", elbowFlex({
    startValue: 160, endValue: 70, minRepMs: 700,
    catalogIds: ["face-pull"],
    aliases: ["face pull", "face pulls", "cable face pull", "rope face pull"],
  }), SETUP.upperSide),
  p("straight-arm-pulldown", {
    ...DEFAULTS,
    measurement: { mode: "angle", points: ["Hip", "Shoulder", "Wrist"] },
    startValue: 90, endValue: 28, minRepMs: 800,
    catalogIds: ["straight-arm-cable-pulldown"],
    aliases: ["straight arm pulldown", "straight arm lat pulldown", "stiff arm pulldown"],
  }, SETUP.upperSide),
  p("biceps-curl", elbowFlex({
    startValue: 160, endValue: 55, minRepMs: 650,
    catalogIds: ["barbell-curl", "strict-curl", "cable-curl"],
    aliases: ["bicep curl", "biceps curl", "curl", "barbell curl", "barbell bicep curl", "ez curl", "ez bar curl", "strict curl", "cable curl"],
  }), SETUP.upperSide),
  p("dumbbell-curl", elbowFlex({
    startValue: 160, endValue: 55, minRepMs: 650,
    catalogIds: ["dumbbell-curl", "incline-dumbbell-curl", "concentration-curl"],
    aliases: ["dumbbell curl", "db curl", "alternating dumbbell curl", "alternating curl", "incline curl", "concentration curl"],
  }), SETUP.upperSide),
  p("hammer-curl", elbowFlex({
    startValue: 160, endValue: 55, minRepMs: 650,
    catalogIds: ["hammer-curl"],
    aliases: ["hammer curls", "dumbbell hammer curl", "hammer"],
  }), SETUP.upperSide),
  p("preacher-curl", elbowFlex({
    startValue: 155, endValue: 55, minRepMs: 650,
    catalogIds: ["preacher-curl"],
    aliases: ["preacher curl", "machine preacher curl", "preacher"],
  }), SETUP.upperSide),
  p("deadlift", hipHinge({
    startValue: 168, endValue: 105, minRepMs: 1200,
    catalogIds: ["deadlift", "sumo-deadlift"],
    aliases: ["deadlift", "conventional deadlift", "sumo deadlift", "dl"],
  }), { ...SETUP.lowerSide, joints: "shoulder, hip and knee" }),
];

// ─── Legs ────────────────────────────────────────────────────────────────────
const LEG_PROFILES = [
  p("squat", kneeFlex({
    catalogIds: ["barbell-back-squat", "front-squat", "hack-squat"],
    aliases: ["squat", "squats", "back squat", "barbell squat", "front squat", "hack squat"],
  }), SETUP.lowerSide),
  p("goblet-squat", kneeFlex({
    catalogIds: ["goblet-squat"],
    aliases: ["goblet squats", "dumbbell goblet squat"],
  }), SETUP.lowerSide),
  p("split-squat", kneeFlex({
    endValue: 90,
    catalogIds: ["bulgarian-split-squat"],
    aliases: ["bulgarian split squat", "split squat", "rear foot elevated split squat", "bulgarian"],
  }), SETUP.lowerSide),
  p("lunge", kneeFlex({
    endValue: 95, minRepMs: 900,
    catalogIds: ["lunge"],
    aliases: ["lunges", "walking lunge", "forward lunge", "reverse lunge", "static lunge"],
  }), SETUP.lowerSide),
  p("step-up", kneeFlex({
    endValue: 105, minRepMs: 900,
    catalogIds: ["step-up"],
    aliases: ["step up", "step ups", "dumbbell step up"],
  }), SETUP.lowerSide),
  p("leg-press", kneeFlex({
    startValue: 160, endValue: 90,
    catalogIds: ["leg-press"],
    aliases: ["leg press", "machine leg press", "45 degree leg press"],
  }), { ...SETUP.lowerSide, angle: "45° side view" }),
  p("romanian-deadlift", hipHinge({
    endValue: 112,
    catalogIds: ["romanian-deadlift", "single-leg-rdl", "good-morning"],
    aliases: ["rdl", "romanian deadlift", "stiff leg deadlift", "single leg rdl", "single leg romanian deadlift", "good morning"],
  }), { ...SETUP.lowerSide, joints: "shoulder, hip and knee" }),
  p("back-extension", hipHinge({
    endValue: 110,
    catalogIds: ["back-extension"],
    aliases: ["back extensions", "hyperextension", "hyperextensions", "45 degree back extension"],
  }), SETUP.proneSide),
  p("leg-curl", kneeFlex({
    startValue: 165, endValue: 60, minRepMs: 800,
    catalogIds: ["lying-leg-curl", "seated-hamstring-curl"],
    aliases: ["leg curl", "lying leg curl", "lying hamstring curl", "seated leg curl", "hamstring curl"],
  }), { ...SETUP.proneSide, joints: "hip, knee and ankle" }),
  p("leg-extension", {
    ...DEFAULTS,
    measurement: { mode: "angle", points: ["Hip", "Knee", "Ankle"] },
    startValue: 90, endValue: 165, minRepMs: 800,
    catalogIds: ["leg-extension"],
    aliases: ["leg extension", "machine leg extension", "leg extensions"],
  }, { ...SETUP.lowerSide, joints: "hip, knee and ankle" }),
  p("hip-thrust", {
    ...DEFAULTS,
    measurement: { mode: "angle", points: ["Shoulder", "Hip", "Knee"] },
    startValue: 112, endValue: 170, minRepMs: 900,
    catalogIds: ["hip-thrust", "glute-bridge", "single-leg-hip-thrust"],
    aliases: ["hip thrust", "hip thrusts", "barbell hip thrust", "glute bridge", "glute bridges", "single leg hip thrust"],
  }, { ...SETUP.lyingSide, joints: "shoulder, hip and knee" }),
  p("calf-raise", {
    ...DEFAULTS,
    measurement: { mode: "displacement", tracked: "Ankle", anchor: null, scale: ["Knee", "Ankle"] },
    baseline: true,
    startValue: 0, endValue: 0.18, minRepMs: 600,
    catalogIds: ["standing-calf-raise", "single-leg-calf-raise", "seated-calf-raise", "leg-press-calf-raise"],
    aliases: ["calf raise", "calf raises", "standing calf raise", "calves raise", "heel raise", "seated calf raise", "single leg calf raise"],
  }, { ...SETUP.lowerSide, height: "knee height", joints: "knee and ankle — keep feet in frame" }),
  p("kettlebell-swing", hipHinge({
    endValue: 115, minRepMs: 700,
    catalogIds: ["kettlebell-swing"],
    aliases: ["kettlebell swing", "kettlebell swings", "kb swing"],
  }), { ...SETUP.lowerSide, joints: "shoulder, hip and knee" }),
];

export const REP_PROFILES = [...PUSH_PROFILES, ...PULL_PROFILES, ...LEG_PROFILES];

const byId = new Map(REP_PROFILES.map((profile) => [profile.id, profile]));
const byAlias = new Map();
for (const profile of REP_PROFILES) {
  for (const alias of profile.aliases || []) {
    const key = normalizeExerciseName(alias);
    if (key && !byAlias.has(key)) byAlias.set(key, profile);
  }
}

// Longest alias first so "incline dumbbell press" wins over "press" style
// overlaps during contains-matching.
const aliasEntries = [...byAlias.entries()].sort((a, b) => b[0].length - a[0].length);

/**
 * Resolve an exercise (name string or {name, catalogId}) to a rep profile.
 * Order: catalog identity → exact alias → longest contained alias → null.
 */
export function findRepProfile(input) {
  if (!input) return null;
  const catalog = findCatalogExercise(input);
  const name = typeof input === "object" ? input.name : input;
  if (catalog) {
    const match = REP_PROFILES.find((profile) => (profile.catalogIds || []).includes(catalog.id));
    if (match) return match;
  }
  const key = normalizeExerciseName(name);
  if (!key) return null;
  const direct = byAlias.get(key);
  if (direct) return direct;
  for (const [alias, profile] of aliasEntries) {
    if (alias.length >= 4 && key.includes(alias)) return profile;
  }
  return null;
}

export function getRepProfileById(id) {
  return byId.get(id) || null;
}

// Landmark names the engine must track for a profile, side-agnostic.
export function requiredLandmarks(profile) {
  const measurement = profile.measurement;
  const names = new Set(measurement.points || []);
  if (measurement.tracked) names.add(measurement.tracked);
  if (measurement.anchor) names.add(measurement.anchor);
  for (const point of measurement.scale || []) names.add(point);
  return [...names];
}
