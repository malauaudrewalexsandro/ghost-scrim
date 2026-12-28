"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import type { UtilityMapCast, UtilityMapCell, UtilityMapFilters } from "../utility-map/types";
import { useCoachView } from "./coach-view";
import { DataNote } from "./shared";
import { createRow } from "./store";

const MapCanvas = dynamic(() => import("../utility-map/utility-map-canvas"), { ssr: false });

interface Round { match_id: string; round_number: number; site: string; plant_second: number; hit: boolean; casts: UtilityMapCast[] }
interface Tell {
  id: string; signal: string; site: string; hits: number; rounds: number; usual: number; range: [number, number];
  plant_second: number; low_sample: boolean; changing: boolean;
  newer_match: { site: string; hits: number; rounds: number } | null; evidence: Round[];
}
interface Result { total_rounds: number; cutoff: number; map_image: string | null; tells: Tell[] }

const percent = (value: number) => `${Math.round(value * 100)}%`;
const roundName = (r: Round) => `${r.match_id.replace("sample-match-", "M")} R${r.round_number}`;

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) throw new Error("Data could not load. Check that the backend is running, then reload.");
  return response.json() as Promise<T>;
}

export default function TellsView({ self = false }: { self?: boolean }) {
  const [filters, setFilters] = useState<UtilityMapFilters | null>(null);
  const [team, setTeam] = useState("");
  const [mapName, setMapName] = useState("");
  const [patch, setPatch] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [tellId, setTellId] = useState("");
  const [roundKey, setRoundKey] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getJson<UtilityMapFilters>("/api/utility-map/filters", controller.signal)
      .then((body) => {
        setFilters(body);
        setTeam(body.teams[0] ?? "");
        setMapName(body.team_maps[body.teams[0]]?.[0] ?? "");
      })
      .catch((e: Error) => e.name !== "AbortError" && setError(e.message));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!team || !mapName) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ team, map: mapName, ...(patch && { patch }) });
    setResult(null);
    setTellId("");
    setRoundKey("");
    setError("");
    getJson<Result>(`/api/tells?${query}`, controller.signal)
      .then(setResult)
      .catch((e: Error) => e.name !== "AbortError" && setError(e.message));
    return () => controller.abort();
  }, [team, mapName, patch]);

  const tell = result?.tells.find((t) => t.id === tellId) ?? result?.tells[0];
  const round = tell?.evidence.find((r) => roundName(r) === roundKey) ?? tell?.evidence[0];
  const casts = round?.casts ?? [];
  const cells: UtilityMapCell[] = [...new Map(casts.map((c) => [c.cell_id, c])).values()].map((c) => {
    const count = casts.filter((other) => other.cell_id === c.cell_id).length;
    return { cell_id: c.cell_id, cell_x: c.cell_x, cell_y: c.cell_y, x: c.x, y: c.y, cast_count: count, rounds_with_cast: count, total_rounds: 1 };
  });
  const planId = tell ? `${self}|${team}|${mapName}|${patch}|${tell.id}` : "";

  useCoachView({
    team,
    map: mapName,
    patch,
    alert: tell?.low_sample,
    screen: tell ? [`Selected signal: ${tell.signal}, then site ${tell.site} in ${tell.hits} of ${tell.rounds} rounds`] : [],
  });

  async function addToPlan() {
    if (!tell) return;
    const advice = tell.rounds < 10 ? "Too few rounds to act on." : self ? "Vary it." : `Lean ${tell.site}.`;
    try {
      await createRow("plan-items", {
        source: self ? "/self-scout" : "/tells",
        ref: planId,
        team,
        map: mapName,
        text: `${mapName}: ${self ? "our habit" : `${team} habit`} "${tell.signal}" led to ${tell.site} in ${tell.hits} of ${tell.rounds} rounds. ${advice}`,
        data: {
          patch: patch || null, signal: tell.signal, site: tell.site, hits: tell.hits, rounds: tell.rounds,
          evidence: tell.evidence.map(roundName),
        },
      });
      setSaved((ids) => [...ids, planId]);
    } catch {
      setError("The plan could not be saved.");
    }
  }

  return (
    <main className="mx-auto max-w-[1560px] px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <h1 className="font-display text-3xl font-bold">{self ? "Self-Scout" : "Tells"}</h1>
        <DataNote />
      </header>

      {filters && (
        <div className="glass flex flex-wrap gap-4 rounded-3xl p-4">
          {[
            { label: "Team", value: team, options: filters.teams, set: (v: string) => { setTeam(v); setMapName(filters.team_maps[v]?.[0] ?? ""); } },
            { label: "Map", value: mapName, options: filters.team_maps[team] ?? [], set: setMapName },
            { label: "Patch", value: patch, options: ["", ...filters.patches], set: setPatch },
          ].map((f) => (
            <label key={f.label} className="min-w-40 text-sm text-muted">
              {f.label}
              <select className="field mt-1" value={f.value} onChange={(e) => f.set(e.target.value)}>
                {f.options.map((o) => <option key={o} value={o}>{o || "All patches"}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}

      {error && <p className="mt-4 text-sm text-attack" role="alert">{error}</p>}
      {!error && !result && <p className="mt-4 text-sm text-muted" role="status">Loading tells…</p>}
      {result && !tell && <p className="mt-4 text-sm text-muted">No signal appears in 3 or more attack rounds. Choose another map or patch.</p>}

      {result && tell && (
        <div className="mt-4 grid items-start gap-4 xl:grid-cols-[320px_minmax(0,1fr)_320px]">
          <ul className="glass max-h-[75vh] space-y-1 overflow-y-auto rounded-3xl p-3" aria-label="Signals">
            {result.tells.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  aria-pressed={t.id === tell.id}
                  onClick={() => { setTellId(t.id); setRoundKey(""); }}
                  className={`w-full rounded-2xl px-3 py-2 text-left ${t.id === tell.id ? "bg-raise" : "hover:bg-panel"}`}
                >
                  <span className="block text-sm font-medium">{t.signal}</span>
                  <span className="block text-xs text-muted">
                    Site {t.site} in {t.hits} of {t.rounds} rounds
                    {t.low_sample && <span className="text-heat">. Not enough data</span>}
                    {t.changing && <span className="text-attack">. Starting to change</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <section className="glass rounded-3xl p-4" aria-label="Round on the map">
            <div className="mx-auto max-w-[min(100%,70vh)]">
              <p className="mb-3 text-sm text-muted">
                {round && `${roundName(round)}: abilities up to ${result.cutoff}s, then planted ${round.site} at ${round.plant_second}s.`}
              </p>
              <MapCanvas cells={cells} casts={casts} mapImage={result.map_image} agentArt={filters?.agent_art ?? {}} selectedCellId={null} onSelectCell={() => {}} />
              <p className="mt-3 text-xs text-muted">Markers show where players stood when casting, not where abilities landed.</p>
              <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Evidence rounds">
                {tell.evidence.map((r) => (
                  <button key={roundName(r)} type="button" className="chip" aria-pressed={r === round} onClick={() => setRoundKey(roundName(r))}>
                    {roundName(r)} {r.hit ? "✓" : "✗"}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <aside className="glass space-y-4 rounded-3xl p-4">
            <p>
              <span className="font-display text-5xl font-bold">{percent(tell.hits / tell.rounds)}</span>
              <span className="ml-2 text-muted">to site {tell.site}</span>
            </p>
            <dl className="space-y-1 text-sm">
              <div>Rounds: {tell.hits} of {tell.rounds} ({result.total_rounds} attack rounds in total)</div>
              <div>Likely range: {percent(tell.range[0])} to {percent(tell.range[1])}</div>
              <div>Usual share to {tell.site}: {percent(tell.usual)}</div>
              <div>Typical plant: {tell.plant_second}s</div>
              <div className="text-muted">
                {tell.newer_match
                  ? `Newer match check: earlier rounds pointed to ${tell.newer_match.site}, right in ${tell.newer_match.hits} of ${tell.newer_match.rounds}.`
                  : "Not yet tested on a newer match."}
              </div>
            </dl>
            <div className="text-sm">
              <h2 className="heading">Why it may happen</h2>
              <p className="text-muted">This could be setup for a {tell.site} hit. The data shows timing, not intent.</p>
              <h2 className="heading mt-3">{self ? "Vary it" : "Prepare"}</h2>
              <p className="text-muted">
                {tell.low_sample
                  ? "Watch for this signal, but do not change your setup on it yet."
                  : self ? `Opponents can read this. Mix in other timings or hit the other site more often.` : `When you see it, lean towards ${tell.site} and keep one player ready for the other site.`}
              </p>
            </div>
            <button type="button" className="rounded-full bg-attack px-4 py-2 text-sm font-semibold text-ink" onClick={addToPlan}>
              {saved.includes(planId) ? "Added to plan" : "Add to plan"}
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
