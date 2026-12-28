"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";

import { useCoachView } from "../components/coach-view";
import { DataNote } from "../components/shared";
import { useRows, type PlanItem } from "../components/store";
import { planItemsFromRows, uniqueEvidenceRounds } from "./plan-storage.mjs";
import { evidenceForCell, isCurrentUtilityMapResult } from "./query-state.mjs";
import type {
  UtilityMapCell,
  UtilityMapFilters,
  UtilityMapPlanItem,
  UtilityMapResult,
} from "./types";

const UtilityMapCanvas = dynamic(() => import("./utility-map-canvas"), {
  ssr: false,
  loading: () => <div className="aspect-square w-full animate-pulse rounded-2xl bg-panel" />,
});

const LOW_SAMPLE_ROUNDS = 10;
/** Must match SETUP in the backend. */
const SETUP = "Setup utility";

function hasSetup(filters: UtilityMapFilters, skills: string[]) {
  return skills.some((name) => filters.setup_skills.includes(name));
}

/** Placed utility first, unless the team has none on this map. */
function defaultSkill(filters: UtilityMapFilters, team: string, map: string) {
  return hasSetup(filters, (filters.roster[team]?.[map] ?? []).flatMap((entry) => entry.skills)) ? SETUP : "";
}

function preferredOption(options: string[], preferred: string) {
  return options.includes(preferred) ? preferred : (options[0] ?? "");
}

function unique(values: string[]) {
  return [...new Set(values)].sort();
}

/** The two most used abilities at a position, plus how many others. */
function topSkills(casts: { skill: string }[]) {
  const counts = new Map<string, number>();
  for (const { skill } of casts) counts.set(skill, (counts.get(skill) ?? 0) + 1);
  const names = [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  return names.length > 2 ? [...names.slice(0, 2), `+${names.length - 2}`] : names;
}

function Icon({ url, className }: { url: string | null | undefined; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className={className} onError={() => setFailed(true)} />;
}

function Dropdown({
  label,
  value,
  onChange,
  icon,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon?: string | null;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0 text-sm text-muted">
      <span className="mb-2 block">{label}</span>
      <span className="flex items-center gap-2">
        <Icon key={icon} url={icon} className="h-8 w-8 shrink-0 rounded-lg bg-ink" />
        <select className="field min-w-0" value={value} onChange={(event) => onChange(event.target.value)}>
          {children}
        </select>
      </span>
    </label>
  );
}

export default function UtilityMapPage() {
  const [filters, setFilters] = useState<UtilityMapFilters | null>(null);
  const [team, setTeam] = useState("");
  const [mapName, setMapName] = useState("");
  const [side, setSide] = useState("Defense");
  const [agent, setAgent] = useState("");
  const [player, setPlayer] = useState("");
  const [skill, setSkill] = useState("");
  const [patch, setPatch] = useState("");
  const [second, setSecond] = useState(120);
  const [querySecond, setQuerySecond] = useState(120);
  const [result, setResult] = useState<UtilityMapResult | null>(null);
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [filterError, setFilterError] = useState("");
  const [resultError, setResultError] = useState("");
  const [loading, setLoading] = useState(false);
  const plan = useRows<PlanItem>("plan-items");
  const planItems: (UtilityMapPlanItem & { row_id: number })[] = planItemsFromRows(plan.rows);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/utility-map/filters", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as UtilityMapFilters & { detail?: string };
        if (!response.ok) throw new Error(body.detail ?? "Unable to load filter options.");
        setFilters(body);
        const first = body.teams[0] ?? "";
        setTeam(first);
        const firstMap = body.team_maps[first]?.[0] ?? "";
        setMapName(firstMap);
        setSkill(defaultSkill(body, first, firstMap));
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setFilterError(error instanceof Error ? error.message : "Unable to load filter options.");
      });

    return () => controller.abort();
  }, []);

  // Wait for the slider to settle before asking the backend again.
  useEffect(() => {
    const timer = window.setTimeout(() => setQuerySecond(second), 150);
    return () => window.clearTimeout(timer);
  }, [second]);

  useEffect(() => {
    setSelectedCellId(null);
  }, [team, mapName, side, agent, player, skill, patch]);

  useEffect(() => {
    if (!filters || !team || !mapName) return;

    const controller = new AbortController();
    const parameters = new URLSearchParams({ team, map: mapName, second: String(querySecond) });
    for (const [name, value] of Object.entries({ side, agent, player, skill, patch })) {
      if (value) parameters.set(name, value);
    }

    setResultError("");
    setLoading(true);

    fetch(`/api/utility-map?${parameters.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json()) as UtilityMapResult & { detail?: string };
        if (!response.ok) throw new Error(body.detail ?? "Unable to load Utility Map data.");
        setResult(body);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setResultError(error instanceof Error ? error.message : "Unable to load Utility Map data.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [filters, team, mapName, side, agent, player, skill, patch, querySecond]);

  const activeFilters = {
    team,
    map: mapName,
    side: side || null,
    agent: agent || null,
    player: player || null,
    skill: skill || null,
    patch: patch || null,
    second,
  };
  const currentResult = isCurrentUtilityMapResult(result, activeFilters) ? result : null;
  const selectedCell = currentResult?.cells.find((cell) => cell.cell_id === selectedCellId) ?? null;
  const selectedEvidence = evidenceForCell(currentResult?.evidence ?? [], selectedCellId);
  // While a new query loads, keep drawing the previous result for the same team and map.
  const shown = result && result.filters.team === team && result.filters.map === mapName ? result : null;
  const mapRoster = filters?.roster[team]?.[mapName] ?? [];
  const patchOptions = unique(mapRoster.map((entry) => entry.patch));
  const roster = mapRoster.filter((entry) => !patch || entry.patch === patch);
  const agentArt = filters?.agent_art ?? {};
  const agentOptions = unique(roster.map((entry) => entry.agent));
  const playerOptions = unique(roster.filter((entry) => !agent || entry.agent === agent).map((entry) => entry.player));
  const matching = roster.filter(
    (entry) => (!agent || entry.agent === agent) && (!player || entry.player === player),
  );
  const rank = (name: string) => {
    const index = filters?.skill_order.indexOf(name) ?? -1;
    return index < 0 ? Number.MAX_SAFE_INTEGER : index;
  };
  const skillGroups = unique(matching.map((entry) => entry.agent)).map((name) => ({
    agent: name,
    skills: unique(matching.filter((entry) => entry.agent === name).flatMap((entry) => entry.skills))
      .sort((a, b) => rank(a) - rank(b)),
  }));
  const skillAgent = skillGroups.find((group) => group.skills.includes(skill))?.agent;
  const offersSetup = !!filters && hasSetup(filters, skillGroups.flatMap((group) => group.skills));
  const roundsWithCast = uniqueEvidenceRounds(currentResult?.evidence ?? []).length;
  const totalRounds = currentResult?.total_rounds ?? 0;
  const maxSecond = shown?.max_second ?? 120;

  useCoachView({
    team,
    map: mapName,
    patch,
    alert: totalRounds > 0 && totalRounds < LOW_SAMPLE_ROUNDS,
    screen: currentResult ? [
      `Filters: side ${side || "both"}, agent ${agent || "all"}, player ${player || "all"}, ability ${skill || "all"}, up to ${second}s`,
      `Cast in ${roundsWithCast} of ${totalRounds} rounds`,
      ...[...currentResult.cells]
        .sort((a, b) => b.rounds_with_cast - a.rounds_with_cast)
        .slice(0, 8)
        .map((cell) => {
          const here = currentResult.casts.filter((cast) => cast.cell_id === cell.cell_id);
          const names = unique(here.map((cast) => cast.player)).join(", ");
          const picked = cell.cell_id === selectedCellId ? "SELECTED " : "";
          return `${picked}position: ${topSkills(here).join(", ")} by ${names}, ${cell.rounds_with_cast} of ${cell.total_rounds} rounds`;
        }),
    ] : [],
  });

  /** Agents differ per team, map and patch, so changing one of those clears the picks below it. */
  function resetPicks(nextTeam: string, nextMap: string) {
    setAgent("");
    setPlayer("");
    setSkill(filters ? defaultSkill(filters, nextTeam, nextMap) : "");
  }

  function chooseTeam(next: string) {
    const nextMap = preferredOption(filters?.team_maps[next] ?? [], mapName);
    setTeam(next);
    setMapName(nextMap);
    setPatch("");
    resetPicks(next, nextMap);
  }

  function chooseMap(next: string) {
    setMapName(next);
    setPatch("");
    resetPicks(team, next);
  }

  function choosePatch(next: string) {
    setPatch(next);
    resetPicks(team, mapName);
  }

  function chooseAgent(next: string) {
    setAgent(next);
    setPlayer("");
    setSkill("");
  }

  function addSelectedPointToPlan() {
    if (!currentResult || !selectedCell) return;

    const snapshot: UtilityMapPlanItem = {
      id: crypto.randomUUID(),
      saved_at: new Date().toISOString(),
      filters: currentResult.filters,
      point: {
        cell_id: selectedCell.cell_id,
        x: selectedCell.x,
        y: selectedCell.y,
      },
      cast_count: selectedCell.cast_count,
      rounds_with_cast: selectedCell.rounds_with_cast,
      total_rounds: selectedCell.total_rounds,
      evidence_round_ids: uniqueEvidenceRounds(selectedEvidence),
    };

    const { filters: saved } = snapshot;
    void plan.add({
      source: "/utility-map",
      ref: snapshot.id,
      team: saved.team,
      map: saved.map,
      text: `${saved.map}: ${saved.team} cast ${saved.skill ?? "utility"} from a saved position in ${snapshot.rounds_with_cast} of ${snapshot.total_rounds} rounds. Check it before committing.`,
      data: snapshot,
    });
  }

  return (
    <main className="mx-auto max-w-[1560px] px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
        <h1 className="font-display text-3xl font-bold">Utility Map</h1>
        <DataNote />
      </header>

      {filterError ? (
        <p className="mt-6 border-l-2 border-attack bg-panel px-4 py-3 text-sm" role="alert">
          Filters could not load: {filterError} Check that the backend is running, then reload.
        </p>
      ) : !filters ? (
        <p className="mt-6 text-sm text-muted" role="status">Loading teams and maps…</p>
      ) : (
        <div className="glass grid grid-cols-2 gap-x-4 gap-y-3 rounded-3xl px-5 py-4 md:grid-cols-4 min-[1400px]:grid-cols-7">
          <Dropdown label="Opponent" value={team} onChange={chooseTeam}>
            {filters.teams.map((option) => <option key={option} value={option}>{option}</option>)}
          </Dropdown>
          <Dropdown label="Map" value={mapName} onChange={chooseMap}>
            {(filters.team_maps[team] ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
          </Dropdown>
          <Dropdown label="Side" value={side} onChange={setSide}>
            <option value="">Both</option>
            {filters.sides.map((option) => <option key={option} value={option}>{option}</option>)}
          </Dropdown>
          <Dropdown label="Patch" value={patch} onChange={choosePatch}>
            <option value="">All patches</option>
            {patchOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </Dropdown>
          <Dropdown label="Agent" value={agent} onChange={chooseAgent} icon={agentArt[agent]?.icon}>
            <option value="">All agents</option>
            {agentOptions.map((name) => <option key={name} value={name}>{name}</option>)}
          </Dropdown>
          <Dropdown
            label="Ability"
            value={skill}
            onChange={setSkill}
            icon={skillAgent ? agentArt[skillAgent]?.abilities[skill.toLowerCase()] : null}
          >
            <option value="">All abilities</option>
            {offersSetup && <option value={SETUP}>{SETUP}</option>}
            {skillGroups.map((group) => (
              <optgroup key={group.agent} label={group.agent}>
                {group.skills.map((name) => <option key={name} value={name}>{name}</option>)}
              </optgroup>
            ))}
          </Dropdown>
          <Dropdown label="Player" value={player} onChange={(next) => { setPlayer(next); setSkill(""); }}>
            <option value="">All players</option>
            {playerOptions.map((name) => (
              <option key={name} value={name}>
                {name} ({unique(roster.filter((entry) => entry.player === name).map((entry) => entry.agent)).join(", ")})
              </option>
            ))}
          </Dropdown>
        </div>
      )}

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="Map" className="glass min-w-0 rounded-3xl p-4">
          <div className="mx-auto max-w-[min(100%,78vh)]">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-4xl font-bold">{mapName || "Map"}</h2>
              <p className="text-right text-sm text-muted" role="status">
                {currentResult ? (
                  <>
                    Cast in <strong className="font-display text-3xl font-bold text-bone">{roundsWithCast}</strong> of{" "}
                    <strong className="font-display text-3xl font-bold text-bone">{totalRounds}</strong> rounds
                  </>
                ) : loading ? "Updating…" : null}
              </p>
            </div>
            {totalRounds > 0 && totalRounds < LOW_SAMPLE_ROUNDS && (
              <p className="mb-3 text-sm text-heat">Low sample: fewer than {LOW_SAMPLE_ROUNDS} rounds.</p>
            )}

            <UtilityMapCanvas
              cells={shown?.cells ?? []}
              casts={shown?.casts ?? []}
              mapImage={shown?.map_image ?? null}
              agentArt={agentArt}
              selectedCellId={selectedCellId}
              onSelectCell={setSelectedCellId}
            />

            <div className="mt-3 rounded-2xl border border-line bg-panel px-4 py-3">
              <label htmlFor="round-second" className="flex items-baseline justify-between text-sm text-muted">
                <span>Show casts from round start up to</span>
                <span className="font-display text-2xl font-bold text-bone">{second}s</span>
              </label>
              <div className="mt-2 flex h-9 items-end gap-px" aria-hidden="true">
                {Array.from({ length: 60 }, (_, index) => {
                  const times = shown?.timeline ?? [];
                  const count = (bin: number) => times.filter((time) => Math.min(59, Math.floor(time / 2)) === bin).length;
                  const peak = Math.max(1, ...Array.from({ length: 60 }, (_, bin) => count(bin)));
                  return (
                    <span
                      key={index}
                      className={`flex-1 ${index * 2 <= second ? "bg-heat" : "bg-line"}`}
                      style={{ height: `${(count(index) / peak) * 100}%`, minHeight: 2 }}
                    />
                  );
                })}
              </div>
              <input
                id="round-second"
                className="timeline mt-1 block w-full"
                type="range"
                min="0"
                max={maxSecond}
                value={second}
                onChange={(event) => setSecond(Number(event.target.value))}
              />
            </div>

            <p className="mt-3 text-xs leading-5 text-muted">
              Markers show where the player stood when casting, not where the ability landed. The number is
              rounds with a cast there. Ring colour: <span className="text-attack">attack</span>,{" "}
              <span className="text-defense">defense</span>, <span className="text-heat">both</span>.
            </p>
            {resultError && (
              <p className="mt-3 border-l-2 border-attack bg-panel px-4 py-3 text-sm" role="alert">
                Results could not load: {resultError} Check that the backend is running.
              </p>
            )}
          </div>
        </section>

        <aside className="glass space-y-8 rounded-3xl p-4" aria-label="Evidence and plan">
          <section aria-labelledby="evidence-heading">
            <h2 id="evidence-heading" className="heading mb-3">Evidence</h2>
            {selectedCell && currentResult && !loading ? (
              <div className="overflow-hidden rounded-2xl border border-line bg-panel">
                <div className="flex items-center justify-between gap-3 border-b border-line p-4">
                  <p>
                    <span className="font-display text-3xl font-bold">
                      {selectedCell.rounds_with_cast} of {selectedCell.total_rounds}
                    </span>{" "}
                    <span className="text-sm text-muted">rounds</span>
                  </p>
                  <button
                    type="button"
                    className="shrink-0 whitespace-nowrap rounded-full bg-attack px-4 py-2 text-sm font-semibold text-ink hover:bg-bone disabled:opacity-50"
                    disabled={!plan.ready}
                    onClick={addSelectedPointToPlan}
                  >
                    Add to plan
                  </button>
                </div>
                <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                  {selectedEvidence.map((item) => (
                    <li key={item.cast_id} className="grid grid-cols-[3rem_1fr_auto] items-center gap-3 px-4 py-2 text-sm">
                      <span className="font-display text-lg font-semibold">R{item.round_number}</span>
                      <span className="min-w-0">
                        <span className="block truncate">{item.player}, {item.skill}</span>
                        <span className="block text-xs text-muted">
                          {item.match_id.replace("sample-match-", "Match ")}, {item.team_side.toLowerCase()}
                        </span>
                      </span>
                      <span className="tabular-nums text-muted">{item.second}s</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : currentResult && !currentResult.cells.length ? (
              <p className="text-sm text-muted">No casts match. Move the time slider later or clear a filter.</p>
            ) : (
              <p className="text-sm text-muted">Pick a position on the map or in the list to see its rounds.</p>
            )}

            {!!currentResult?.cells.length && (
              <ul className="mt-4 max-h-64 space-y-1 overflow-y-auto" aria-label="Positions, most rounds first">
                {[...currentResult.cells]
                  .sort((a: UtilityMapCell, b: UtilityMapCell) => b.rounds_with_cast - a.rounds_with_cast)
                  .map((cell) => {
                    const here = currentResult.casts.filter((cast) => cast.cell_id === cell.cell_id);
                    return (
                      <li key={cell.cell_id}>
                        <button
                          type="button"
                          aria-pressed={selectedCellId === cell.cell_id}
                          onClick={() => setSelectedCellId(cell.cell_id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm ${
                            selectedCellId === cell.cell_id ? "bg-raise" : "hover:bg-panel"
                          }`}
                        >
                          <span className="truncate">
                            {topSkills(here).join(", ")}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted">{cell.rounds_with_cast} rounds</span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>

          <section aria-labelledby="plan-heading">
            <h2 id="plan-heading" className="heading">Plan ({planItems.length})</h2>
            <p className="mb-3 mt-1 text-xs text-muted">Saved, and listed in Game Plan.</p>
            {plan.error && <p className="mb-3 text-sm text-attack" role="alert">{plan.error}</p>}
            {planItems.length ? (
              <ul className="space-y-2">
                {planItems.map((item) => {
                  const summary = [
                    item.filters.team,
                    item.filters.map,
                    item.filters.side ?? "both sides",
                    item.filters.agent,
                    item.filters.player,
                    item.filters.skill,
                    item.filters.patch,
                  ].filter(Boolean).join(", ");
                  return (
                    <li key={item.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-panel px-3 py-2">
                      <div className="min-w-0">
                        <p className="font-medium">{item.rounds_with_cast} of {item.total_rounds} rounds</p>
                        <p className="text-xs text-muted">{summary}, up to {item.filters.second}s</p>
                        <p className="mt-1 text-xs text-muted">
                          {item.evidence_round_ids
                            .map((round) => `${round.match_id.replace("sample-match-", "M")} R${round.round_number}`)
                            .join(", ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="shrink-0 text-xs text-muted underline hover:text-attack"
                        onClick={() => void plan.remove(item.row_id)}
                      >
                        Remove
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nothing saved yet.</p>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
