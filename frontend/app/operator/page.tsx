"use client";
import { useState } from "react";
import { useCoachView } from "../components/coach-view";
import { AddNote, Bar, MapPlot, Page, Select, useData, useTeamMap } from "../components/shared";

type Round = { match_id: string; round_number: number; buy: string; side: string; operator: string | null; x?: number; y?: number; area?: string; second?: number };
const WINDOWS: Record<string, [number, number]> = { "Whole round": [0, 120], "0 to 20s": [0, 20], "20 to 40s": [20, 40], "40s and later": [40, 120] };

export default function Operator() {
  const { team, map, query, picker } = useTeamMap();
  const data = useData<{ rounds: Round[]; map_image: string | null }>(query && `/api/scouting?${query}`).data;
  const [side, setSide] = useState("Defense");
  const [time, setTime] = useState("Whole round");
  const [area, setArea] = useState("");
  const rounds = (data?.rounds ?? []).filter((r) => r.side === side);
  const [from, to] = WINDOWS[time];
  const held = rounds.filter((r) => r.operator && r.second! >= from && r.second! < to);
  const areas = [...new Set(held.map((r) => r.area!))].map((a) => ({ a, n: held.filter((r) => r.area === a).length })).sort((x, y) => y.n - x.n);
  const shown = areas.some((x) => x.a === area) ? held.filter((r) => r.area === area) : held;
  const holders = [...new Set(held.map((r) => r.operator!))];

  useCoachView({
    team,
    map,
    alert: rounds.length > 0 && rounds.length < 10,
    screen: [
      `${side}, ${time}: Operator in ${held.length} of ${rounds.length} rounds`,
      ...areas.slice(0, 8).map(({ a, n }) => `Operator at ${a}: ${n} of ${held.length}`),
    ],
  });
  return (
    <Page title="Operator & Economy" controls={<>{picker}<Select label="Side" value={side} options={["Defense", "Attack"]} onChange={setSide} />
      <Select label="Position seen at" value={time} options={Object.keys(WINDOWS)} onChange={setTime} /></>}>
      <p className="heading">Operator in {held.length} of {rounds.length} {side.toLowerCase()} rounds. {holders.map((h) => `${h} ${held.filter((r) => r.operator === h).length}`).join(", ")}</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MapPlot image={data?.map_image} dots={shown.map((r) => ({ x: r.x!, y: r.y!, label: String(r.round_number) }))} />
        <div className="glass space-y-1 rounded-3xl p-3">
          <p className="heading">Where it sets up</p>
          {areas.map(({ a, n }) => (
            <button key={a} className={`block w-full rounded-xl p-2 text-left text-sm ${a === area ? "bg-raise" : ""}`} onClick={() => setArea(a === area ? "" : a)}>
              <span className="mb-1 flex justify-between"><span>{a}</span><span>{n} of {held.length}</span></span><Bar value={n / held.length} />
            </button>
          ))}
          {areas[0] && <AddNote text={`${map}: ${team} Operator on ${side.toLowerCase()} was at ${areas[0].a} in ${areas[0].n} of ${held.length} Operator rounds (${time.toLowerCase()}).`} />}
          <p className="pt-2 text-xs text-muted">Rounds: {shown.map((r) => `${r.match_id}-R${r.round_number} ${r.second}s`).join(", ") || "none"}</p>
        </div>
      </div>
      <table className="glass w-full rounded-3xl text-left text-sm">
        <thead><tr><th className="p-3">Buy type</th><th>Rounds</th><th>With Operator</th></tr></thead>
        <tbody>{["Pistol", "Eco", "Force", "Full"].map((b) => (
          <tr key={b}><td className="p-3">{b}</td><td>{rounds.filter((r) => r.buy === b).length}</td><td>{rounds.filter((r) => r.buy === b && r.operator).length}</td></tr>
        ))}</tbody>
      </table>
    </Page>
  );
}
