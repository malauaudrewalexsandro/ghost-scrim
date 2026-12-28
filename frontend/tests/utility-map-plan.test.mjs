import assert from "node:assert/strict";
import { test } from "node:test";

import {
  planItemsFromRows,
  uniqueEvidenceRounds,
} from "../app/utility-map/plan-storage.mjs";
import {
  evidenceForCell,
  isCurrentUtilityMapResult,
} from "../app/utility-map/query-state.mjs";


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

test("saved rows become plan snapshots, newest first, with the row id to remove them", () => {
  const rows = [
    { id: 1, source: "/utility-map", data: firstItem },
    { id: 2, source: "/utility-map", data: { ...firstItem, id: "plan-2" } },
  ];

  assert.deepEqual(planItemsFromRows(rows), [
    { ...firstItem, id: "plan-2", row_id: 2 },
    { ...firstItem, row_id: 1 },
  ]);
});

test("other menus and malformed rows are ignored safely", () => {
  const rows = [
    { id: 1, source: "/tells", data: firstItem },
    { id: 2, source: "/utility-map", data: { id: "invalid" } },
    { id: 3, source: "/utility-map" },
  ];

  assert.deepEqual(planItemsFromRows(rows), []);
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