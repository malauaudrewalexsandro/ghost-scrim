"use client";
import { useState } from "react";
import { useCoachView } from "../components/coach-view";
import { AddNote, Bar, MapPlot, Page, Select, useData, useTeamMap } from "../components/shared";
import type { UtilityMapCast, UtilityMapResult } from "../utility-map/types";

type Round = { side: string; operator: string | null; traders: string[]; players: string[] };

export default function Players() {
  const { filters, team, map, query, picker } = useTeamMap();
  const [picked, setPlayer] = useState("");
  const [side, setSide] = useState("Defense");
  const [second, setSecond] = useState(120);
  const [skill, setSkill] = useState("");
  // One row per player, listing every agent they played on this map.
  const entries = filters?.roster[team]?.[map] ?? [];
  const roster = [...new Set(entries.map((r) => r.player))].sort().map((name) => ({
    player: name,
    agent: [...new Set(entries.filter((r) => r.player === name).map((r) => r.agent))].join(", "),
  }));
  const player = roster.find((r) => r.player === picked) ?? roster[0];
  const data = useData<UtilityMapResult>(query && player && `/api/utility-map?${query}&player=${player.player}&side=${side}&second=${second}`).data;
  // Only rounds this player was in, so every count on the page shares one total.
  const rounds = (useData<{ rounds: Round[] }>(query && `/api/scouting?${query}`).data?.rounds ?? [])
    .filter((r) => r.side === side && r.players.includes(player?.player ?? ""));
  const casts = (data?.casts ?? []) as (UtilityMapCast & { area?: [string, string] })[];
  const total = data?.total_rounds ?? 0;
  const count = (list: typeof casts) => new Set(list.map((c) => `${c.match_id}-${c.round_number}`)).size;
  const rows = [...new Set(casts.map((c) => c.skill))].map((name) => {
    const all = casts.filter((c) => c.skill === name);
    const byArea = [...new Set(all.map((c) => c.area?.join(" ") ?? ""))].map((a) => ({ a, n: count(all.filter((c) => c.area?.join(" ") === a)) })).sort((x, y) => y.n - x.n);
    const seconds = all.map((c) => c.second).sort((a, b) => a - b);
    return { name, used: count(all), spot: byArea[0], at: seconds[Math.floor(seconds.length / 2)] };
  }).sort((a, b) => b.used - a.used);
  const shown = rows.some((r) => r.name === skill) ? casts.filter((c) => c.skill === skill) : casts;
  const stats = [
    { label: "Holds the Operator", n: rounds.filter((r) => r.operator === player?.player).length },
    { label: "Gets a trade kill", n: rounds.filter((r) => r.traders.includes(player?.player ?? "")).length },
  ];

  useCoachView({
    team,
    map,
    alert: total > 0 && total < 10,
    screen: player ? [
      `Selected player: ${player.player} (${player.agent}), ${side}, ${total} rounds, casts up to ${second}s`,
      ...stats.map((s) => `${s.label}: ${s.n} of ${rounds.length} rounds`),
      ...rows.slice(0, 8).map((r) => `${r.name}: ${r.used} of ${total} rounds, most from ${r.spot.a} (${r.spot.n}), typically ${r.at}s`),
    ] : [],
  });

  return (
    <Page title="Player Tendency" controls={<>{picker}<Select label="Player" value={player?.player ?? ""} options={roster.map((r) => r.player)} onChange={setPlayer} />
      <Select label="Side" value={side} options={["Defense", "Attack"]} onChange={setSide} />
      <label className="text-sm text-muted">Casts up to {second}s<input type="range" min="10" max="120" value={second} className="timeline block" onChange={(e) => setSecond(Number(e.target.value))} /></label></>}>
      <p className="heading">{player?.player}, {player?.agent}, {total} {side.toLowerCase()} rounds</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {stats.map((s) => <div key={s.label} className="glass rounded-3xl p-4"><p className="text-sm text-muted">{s.label}</p><p className="font-display text-3xl">{s.n} of {rounds.length}</p><Bar value={s.n / (rounds.length || 1)} /></div>)}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MapPlot image={data?.map_image} dots={shown.map((c) => ({ x: c.x, y: c.y, label: c.skill[0] }))} />
        <div className="glass space-y-1 rounded-3xl p-3">
          {rows.map((r) => (
            <button key={r.name} className={`block w-full rounded-xl p-2 text-left text-sm ${r.name === skill ? "bg-raise" : ""}`} onClick={() => setSkill(r.name === skill ? "" : r.name)}>
              <span className="mb-1 flex justify-between"><strong>{r.name}</strong><span>{r.used} of {total} rounds</span></span>
              <Bar value={r.used / (total || 1)} />
              <span className="text-xs text-muted">Most from {r.spot.a} ({r.spot.n} rounds), typically at {r.at}s</span>
            </button>
          ))}
          {rows[0] && <AddNote text={`${map} ${side.toLowerCase()}: ${player?.player} uses ${rows[0].name} from ${rows[0].spot.a} in ${rows[0].spot.n} of ${total} rounds.`} />}
          <p className="pt-2 text-xs text-muted">{shown.slice(0, 30).map((c) => `${c.match_id}-R${c.round_number} ${c.second}s`).join(", ")}</p>
        </div>
      </div>
    </Page>
  );
}
