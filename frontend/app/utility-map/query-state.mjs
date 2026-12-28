/**
 * @param {import("./types").UtilityMapResult | null} result
 * @param {import("./types").UtilityMapResult["filters"]} filters
 * @returns {boolean}
 */
export function isCurrentUtilityMapResult(result, filters) {
  if (!result) return false;
  return Object.entries(filters).every(([name, value]) => result.filters[name] === value);
}

/**
 * @param {import("./types").UtilityMapEvidence[]} evidence
 * @param {string | null} cellId
 * @returns {import("./types").UtilityMapEvidence[]}
 */
export function evidenceForCell(evidence, cellId) {
  if (!cellId) return [];
  return evidence.filter((item) => item.cell_id === cellId);
}