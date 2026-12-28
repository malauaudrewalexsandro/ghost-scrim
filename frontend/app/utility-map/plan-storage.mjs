export const PLAN_STORAGE_KEY = "ghost-scrim.utility-map.plan";

function isPlanItem(item) {
  return (
    item !== null &&
    typeof item === "object" &&
    typeof item.id === "string" &&
    typeof item.saved_at === "string" &&
    item.filters !== null &&
    typeof item.filters === "object" &&
    item.point !== null &&
    typeof item.point === "object" &&
    typeof item.point.cell_id === "string" &&
    Number.isFinite(item.point.x) &&
    Number.isFinite(item.point.y) &&
    Number.isFinite(item.cast_count) &&
    Number.isFinite(item.rounds_with_cast) &&
    Number.isFinite(item.total_rounds) &&
    Array.isArray(item.evidence_round_ids) &&
    item.evidence_round_ids.every(
      (round) =>
        round !== null &&
        typeof round === "object" &&
        typeof round.match_id === "string" &&
        Number.isInteger(round.round_number),
    )
  );
}

/** @param {{ getItem(key: string): string | null }} storage */
export function readPlanItems(storage) {
  try {
    const saved = storage.getItem(PLAN_STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter(isPlanItem) : [];
  } catch {
    return [];
  }
}

/** @param {{ setItem(key: string, value: string): void }} storage */
export function writePlanItems(storage, items) {
  try {
    storage.setItem(PLAN_STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function uniqueEvidenceRounds(evidence) {
  const rounds = new Map();
  for (const item of evidence) {
    const key = `${item.match_id}:${item.round_number}`;
    rounds.set(key, { match_id: item.match_id, round_number: item.round_number });
  }
  return [...rounds.values()];
}