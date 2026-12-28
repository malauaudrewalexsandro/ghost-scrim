"use client";
import { useState } from "react";
import { useCoachView } from "../components/coach-view";
import { AddNote, Bar, MapPlot, Page, Select, useData, useTeamMap } from "../components/shared";
import { usePreference } from "../components/store";
import type { UtilityMapCast, UtilityMapResult } from "../utility-map/types";

const DEFAULT_TEAM = process.env.NEXT_PUBLIC_OUR_TEAM ?? "Cloud9";
type Cast = UtilityMapCast & { area?: [string, string] };
type Tell = { id: string; signal: string; site: string; hits: number; rounds: number; usual: number; evidence: { match_id: string; round_number: number; casts: Cast[] }[] };
type Habit = { id: string; side: string; title: string; hits: number; rounds: number; fix: string; casts: Cast[] };

export default function SelfScout() {
  const { filters } = useTeamMap();
  const [chosen, chooseTeam] = usePreference("our_team");
  const teams = filters?.teams ?? [];
  const team = [chosen, DEFAULT_TEAM].find((name) => teams.includes(name)) ?? teams[0] ?? "";
  const maps = filters?.team_maps[team] ?? [];
  const [picked, setMap] = useState("");
  const map = maps.includes(picked) ? picked : (maps[0] ?? "");
  const query = team && map ? new URLSearchParams({ team, map }).toString() : null;
  const attack = useData<{ map_image: string | null; tells: Tell[] }>(query && `/api/tells?${query}`).data;
  const defense = useData<UtilityMapResult>(query && `/api/utility-map?${query}&side=Defense`).data;
  const [id, setId] = useState("");

  // Defense habit: the same player using the same ability from the same place.
  const groups = new Map<string, Cast[]>();
  for (const c of (defense?.casts ?? []) as Cast[]) {
    const key = `${c.player}: ${c.skill} at ${c.area?.join(" ")}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const habits: Habit[] = [
    ...(attack?.tells ?? []).filter((t) => t.rounds >= 10 && t.hits / t.rounds > 0.5).map((t) => ({
      id: t.id, side: "Attack", title: `${t.signal}, then site ${t.site}`, hits: t.hits, rounds: t.rounds,
      fix: `Run the same opening and finish on a site other than ${t.site} in some rounds.`,
      casts: t.evidence.flatMap((r) => r.casts),
    })),
    ...[...groups].map(([key, casts]) => ({
      id: key, side: "Defense", title: key, casts, rounds: defense?.total_rounds ?? 0,
      hits: new Set(casts.map((c) => `${c.match_id}-${c.round_number}`)).size,
      fix: "Move this setup to a second spot in some rounds.",
    })),
  ].filter((h) => h.rounds >= 10 && h.hits / h.rounds >= 0.4).sort((a, b) => b.hits / b.rounds - a.hits / a.rounds).slice(0, 10);
  const habit = habits.find((h) => h.id === id) ?? habits[0];

  useCoachView({
    team,
    map,
    screen: habits.map((h) => `${h === habit ? "SELECTED " : ""}our ${h.side} habit: ${h.title}, ${h.hits} of ${h.rounds} rounds`),
  });

  return (
    <Page title="Self-Scout" controls={<><Select label="Our team" value={team} options={teams} onChange={chooseTeam} />
      <Select label="Map" value={map} options={maps} onChange={setMap} />
      {defense && <p className="text-sm text-muted">{defense.total_rounds} defense rounds in this data</p>}</>}>
      {!habit ? <p className="text-muted">Loading habits, or none repeats often enough on this map.</p> : (
        <>
          <p className="heading">Easiest to read: {habit.title} ({habit.hits} of {habit.rounds} rounds)</p>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <ol className="glass max-h-[70vh] overflow-y-auto rounded-3xl p-3">
              {habits.map((h, i) => (
                <li key={h.id}><button className={`w-full rounded-2xl p-3 text-left text-sm ${h === habit ? "bg-raise" : ""}`} onClick={() => setId(h.id)}>
                  <span className="mb-1 flex justify-between gap-3"><span>{i + 1}. {h.title}</span><span className="shrink-0 text-muted">{h.side}, {h.hits}/{h.rounds}</span></span>
                  <Bar value={h.hits / h.rounds} />
                </button></li>
              ))}
            </ol>
            <div className="space-y-3">
              <MapPlot image={attack?.map_image} dots={habit.casts.map((c) => ({ x: c.x, y: c.y, label: c.agent[0], color: habit.side === "Attack" ? "#ff4655" : "#3fd0b6" }))} />
              <p><strong>How to vary it:</strong> {habit.fix}</p>
              <AddNote text={`${map}, our habit "${habit.title}" (${habit.hits} of ${habit.rounds}). ${habit.fix}`} />
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
