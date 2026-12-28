"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { useCoachView } from "../components/coach-view";
import { readPlanItems, uniqueEvidenceRounds, writePlanItems } from "./plan-storage.mjs";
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

function Choices({
  label,
  value,
  options,
  onChange,
  allLabel,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  allLabel?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {(allLabel ? ["", ...options] : options).map((option) => (
          <button
            key={option}
            type="button"
            className="chip"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
          >
            {option || allLabel}
          </button>
        ))}
      </div>
    </fieldset>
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
  const [planItems, setPlanItems] = useState<UtilityMapPlanItem[]>([]);
  const [planReady, setPlanReady] = useState(false);
  const [planStorageError, setPlanStorageError] = useState("");

  useEffect(() => {
    try {
      setPlanItems(readPlanItems(window.sessionStorage));
    } catch {
      setPlanStorageError("Temporary plan storage is unavailable in this browser.");
    } finally {
      setPlanReady(true);
    }
  }, []);

  useEffect(() => {
    if (!planReady) return;

    try {
      const saved = writePlanItems(window.sessionStorage, planItems);
      setPlanStorageError(
        saved ? "" : "Temporary plan could not be saved in this browser session.",
      );
    } catch {
      setPlanStorageError("Temporary plan storage is unavailable in this browser.");
    }
  }, [planItems, planReady]);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/utility-map/filters", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as UtilityMapFilters & { detail?: string };
        if (!response.ok) throw new Error(body.detail ?? "Unable to load filter options.");
        setFilters(body);
        setTeam((current) => current || preferredOption(body.teams, "Bluehaven"));
        setMapName((current) => current || preferredOption(body.maps, "Ascent"));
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
  const roster = filters?.roster[team] ?? [];
  const agentArt = filters?.agent_art ?? {};
  const agentOptions = unique(roster.map((entry) => entry.agent));
  const matching = roster.filter(
    (entry) => (!agent || entry.agent === agent) && (!player || entry.player === player),
  );
  const skillOptions = unique(matching.flatMap((entry) => entry.skills));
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

  function chooseTeam(next: string) {
    setTeam(next);
    setAgent("");
    setPlayer("");
    setSkill("");
    setMapName((current) => preferredOption(filters?.team_maps[next] ?? [], current));
  }

  function chooseAgent(next: string) {
    setAgent(next);
    setPlayer("");
    setSkill("");
  }

  function skillIcon(name: string) {
    for (const entry of roster) {
      const url = agentArt[entry.agent]?.abilities[name.toLowerCase()];
      if (url) return url;
    }
    return null;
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

    setPlanItems((items) => [snapshot, ...items]);
  }

  return (
    <main className="mx-auto max-w-[1560px] px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
        <h1 className="font-display text-3xl font-bold">Utility Map</h1>
        <span className="rounded-full border border-heat/40 bg-heat/10 px-3 py-1.5 text-xs font-medium text-heat">
          Official GRID match data.
        </span>
      </header>

      {filterError ? (
        <p className="mt-6 border-l-2 border-attack bg-panel px-4 py-3 text-sm" role="alert">
          Filters could not load: {filterError} Check that the backend is running, then reload.
        </p>
      ) : !filters ? (
        <p className="mt-6 text-sm text-muted" role="status">Loading teams and maps…</p>
      ) : (
        <div className="glass flex flex-wrap items-end gap-x-8 gap-y-4 rounded-3xl px-5 py-4">
          <Choices label="Opponent" value={team} options={filters.teams} onChange={chooseTeam} />
          <Choices label="Map" value={mapName} options={filters.team_maps[team] ?? []} onChange={setMapName} />
          <Choices label="Side" value={side} options={filters.sides} onChange={setSide} allLabel="Both" />
          <label className="text-sm text-muted">
            <span className="mb-2 block">Patch</span>
            <select className="field" value={patch} onChange={(event) => setPatch(event.target.value)}>
              <option value="">All patches</option>
              {filters.patches.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[230px_minmax(0,1fr)] min-[1400px]:grid-cols-[220px_minmax(0,1fr)_300px]">
        <aside className="glass space-y-6 rounded-3xl p-4" aria-label="Utility filters">
          <fieldset>
            <legend className="heading mb-3">Agent</legend>
            <div className="grid grid-cols-5 gap-1.5 lg:grid-cols-3">
              {agentOptions.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={agent === name}
                  onClick={() => chooseAgent(agent === name ? "" : name)}
                  className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl border p-1.5 text-xs transition-colors ${
                    agent === name ? "border-bone bg-raise" : "border-line text-muted hover:border-muted"
                  }`}
                >
                  <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-ink/60 font-display text-lg">
                    <span className="relative flex h-full w-full items-center justify-center">
                      {name.slice(0, 2)}
                      <Icon url={agentArt[name]?.icon} className="absolute inset-0 h-full w-full bg-ink" />
                    </span>
                  </span>
                  <span className="w-full truncate">{name}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="heading mb-3">Ability</legend>
            <div className="flex flex-wrap gap-1.5 lg:flex-col">
              {["", ...skillOptions].map((name) => (
                <button
                  key={name}
                  type="button"
                  className="chip flex items-center gap-2 text-left"
                  aria-pressed={skill === name}
                  onClick={() => setSkill(name)}
                >
                  {name && <Icon key={name} url={skillIcon(name)} className="h-4 w-4 rounded-lg bg-ink" />}
                  {name || "All abilities"}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="heading mb-2 block">Player</span>
            <select className="field" value={player} onChange={(event) => setPlayer(event.target.value)}>
              <option value="">All players</option>
              {roster
                .filter((entry) => !agent || entry.agent === agent)
                .map((entry) => (
                  <option key={entry.player} value={entry.player}>
                    {entry.player} ({entry.agent})
                  </option>
                ))}
            </select>
          </label>
        </aside>

        <section aria-label="Map" className="glass order-first min-w-0 rounded-3xl p-4 lg:order-none">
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

        <aside className="glass space-y-8 rounded-3xl p-4 lg:col-start-2 min-[1400px]:col-start-auto" aria-label="Evidence and plan">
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
                    disabled={!planReady}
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
            <p className="mb-3 mt-1 text-xs text-muted">Kept in this browser tab only.</p>
            {planStorageError && <p className="mb-3 text-sm text-attack" role="alert">{planStorageError}</p>}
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
                        onClick={() => setPlanItems((items) => items.filter((saved) => saved.id !== item.id))}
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

      <footer className="mt-10 border-t border-line pt-4 text-xs leading-5 text-muted">
        Ghost Scrim isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or
        anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated
        properties are trademarks or registered trademarks of Riot Games, Inc. Map and agent art via valorant-api.com.
      </footer>
    </main>
  );
}
