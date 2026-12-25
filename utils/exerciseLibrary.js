import { EXERCISE_CATALOG } from "../data/exerciseCatalog.js";

export const EXERCISE_MUSCLE_GROUPS = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Quads", "Hamstrings", "Glutes", "Calves", "Core", "Full Body", "Other"];
export const EXERCISE_SPLIT_FILTERS = ["All", "Push", "Pull", "Legs", "Core", "Full Body"];

export function normalizeExerciseName(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const byId = new Map();
const byNormalizedName = new Map();

for (const entry of EXERCISE_CATALOG) {
  byId.set(entry.id, entry);
  const names = [entry.name, ...(entry.aliases || [])];
  for (const name of names) {
    const key = normalizeExerciseName(name);
    if (key && !byNormalizedName.has(key)) byNormalizedName.set(key, entry);
  }
}

export function getCatalogExerciseById(id) {
  return byId.get(id) || null;
}

export function findCatalogExercise(value) {
  if (!value) return null;
  if (typeof value === "object") {
    if (value.catalogId && byId.has(value.catalogId)) return byId.get(value.catalogId);
    if (value.id && byId.has(value.id)) return byId.get(value.id);
    return findCatalogExercise(value.name);
  }
  const key = normalizeExerciseName(value);
  return byNormalizedName.get(key) || null;
}

export function canonicalExerciseKey(input) {
  if (!input) return "custom:";
  const direct = typeof input === "object" ? findCatalogExercise(input) : null;
  const entry = direct || findCatalogExercise(typeof input === "object" ? input.name : input);
  if (entry) return `catalog:${entry.id}`;
  const normalized = normalizeExerciseName(typeof input === "object" ? input.name : input);
  return `custom:${normalized}`;
}

export function canonicalExerciseName(input) {
  const entry = findCatalogExercise(input);
  if (entry) return entry.name;
  return String(typeof input === "object" ? input?.name : input || "").trim();
}

export function canonicalMuscleGroup(input, fallback = "Other") {
  const entry = findCatalogExercise(input);
  if (entry) return entry.muscleGroup;
  return String(typeof input === "object" ? input?.muscleGroup : fallback || "Other").trim() || "Other";
}

function haystackFor(entry) {
  return normalizeExerciseName([
    entry.name,
    ...(entry.aliases || []),
    entry.muscleGroup,
    entry.equipment,
    entry.type,
    entry.split,
  ].join(" "));
}

function scoreEntry(entry, normalizedQuery, terms) {
  if (!normalizedQuery) return 10;
  const name = normalizeExerciseName(entry.name);
  const aliases = (entry.aliases || []).map(normalizeExerciseName);
  const haystack = haystackFor(entry);
  if (!terms.every((term) => haystack.includes(term))) return null;
  if (name === normalizedQuery || aliases.includes(normalizedQuery)) return 0;
  if (name.startsWith(normalizedQuery)) return 1;
  if (aliases.some((alias) => alias.startsWith(normalizedQuery))) return 2;
  if (name.includes(normalizedQuery)) return 3;
  return 5;
}

export function searchExerciseCatalog(query = "", { split = "All", muscleGroup = "All", limit = 40 } = {}) {
  const normalizedQuery = normalizeExerciseName(query);
  const terms = normalizedQuery.split(" ").filter(Boolean);
  return EXERCISE_CATALOG
    .map((entry) => {
      if (split !== "All" && entry.split !== split) return null;
      if (muscleGroup !== "All" && entry.muscleGroup !== muscleGroup) return null;
      const score = scoreEntry(entry, normalizedQuery, terms);
      return score == null ? null : { entry, score };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const typeRank = (entry) => entry.type === "Isolation" ? 1 : 0;
      return a.score - b.score || typeRank(a.entry) - typeRank(b.entry) || a.entry.name.localeCompare(b.entry.name);
    })
    .slice(0, limit)
    .map(({ entry }) => entry);
}

export function selectionFromCatalogEntry(entry) {
  return {
    catalogId: entry.id,
    name: entry.name,
    muscleGroup: entry.muscleGroup,
    sets: entry.defaultSets || 3,
    repsMin: entry.repsMin || 8,
    repsMax: entry.repsMax || 12,
  };
}

export function selectionFromCustomName(name) {
  const trimmed = String(name || "").trim();
  const match = findCatalogExercise(trimmed);
  if (match) return selectionFromCatalogEntry(match);
  return {
    catalogId: null,
    name: trimmed,
    muscleGroup: "Other",
    sets: 3,
    repsMin: 8,
    repsMax: 12,
  };
}

export function catalogIdForName(name) {
  return findCatalogExercise(name)?.id || null;
}
