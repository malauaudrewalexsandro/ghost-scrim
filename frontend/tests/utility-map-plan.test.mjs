import assert from "node:assert/strict";
import { test } from "node:test";

import {
  PLAN_STORAGE_KEY,
  readPlanItems,
  uniqueEvidenceRounds,
  writePlanItems,
} from "../app/utility-map/plan-storage.mjs";
import {
  evidenceForCell,
  isCurrentUtilityMapResult,
} from "../app/utility-map/query-state.mjs";

function createStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

const firstItem = {
  id: "plan-1",
  saved_at: "2026-12-26T00:00:00.000Z",
  filters: { team: "Redwood", map: "Ascent", second: 30 },
  point: { cell_id: "2-2", x: 0.3, y: 0.3 },
  cast_count: 2,
  rounds_with_cast: 1,
  total_rounds: 4,
  evidence_round_ids: [{ match_id: "sample-match-001", round_number: 1 }],
};

test("plan snapshots survive reads and can be removed from tab storage", () => {
  const storage = createStorage();
  const items = [firstItem, { ...firstItem, id: "plan-2" }];

  assert.equal(writePlanItems(storage, items), true);
  assert.deepEqual(readPlanItems(storage), items);

  assert.equal(writePlanItems(storage, readPlanItems(storage).filter((item) => item.id !== "plan-1")), true);
  assert.deepEqual(readPlanItems(storage).map((item) => item.id), ["plan-2"]);
  assert.ok(storage.getItem(PLAN_STORAGE_KEY));
});

test("malformed or invalid stored entries are ignored safely", () => {
  const storage = createStorage();

  storage.setItem(PLAN_STORAGE_KEY, "not-json");
  assert.deepEqual(readPlanItems(storage), []);

  storage.setItem(PLAN_STORAGE_KEY, JSON.stringify([firstItem, { id: "invalid" }]));
  assert.deepEqual(readPlanItems(storage), [firstItem]);
});

test("evidence rounds are unique even when a round has multiple casts", () => {
  const rounds = uniqueEvidenceRounds([
    { match_id: "sample-match-001", round_number: 1, cast_id: "cast-1" },
    { match_id: "sample-match-001", round_number: 1, cast_id: "cast-2" },
    { match_id: "sample-match-001", round_number: 2, cast_id: "cast-3" },
  ]);

  assert.deepEqual(rounds, [
    { match_id: "sample-match-001", round_number: 1 },
    { match_id: "sample-match-001", round_number: 2 },
  ]);
});

test("stale query results and evidence for another point are excluded", () => {
  const filters = {
    team: "Redwood",
    map: "Ascent",
    side: null,
    agent: "Astra",
    player: null,
    skill: "Nebula",
    patch: null,
    second: 12,
  };
  const result = {
    filters,
    evidence: [
      { cast_id: "cast-1", cell_id: "2-2" },
      { cast_id: "cast-2", cell_id: "5-2" },
    ],
  };

  assert.equal(isCurrentUtilityMapResult(result, filters), true);
  assert.equal(isCurrentUtilityMapResult(result, { ...filters, second: 11 }), false);
  assert.deepEqual(evidenceForCell(result.evidence, "2-2"), [result.evidence[0]]);
  assert.deepEqual(evidenceForCell(result.evidence, null), []);
});

test("storage failures do not crash the page", () => {
  assert.deepEqual(readPlanItems({ getItem() { throw new Error("blocked"); } }), []);
  assert.equal(writePlanItems({ setItem() { throw new Error("blocked"); } }, [firstItem]), false);
});