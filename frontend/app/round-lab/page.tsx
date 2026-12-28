"use client";
import { useState } from "react";
import { useCoachView } from "../components/coach-view";
import { MapPlot, Page, useData, useTeamMap } from "../components/shared";
import { useRows } from "../components/store";
import type { UtilityMapResult } from "../utility-map/types";

const RADIUS = 0.08;
type Board = { team: string; map: string; second: number; players: { x: number; y: number }[] };

export default function RoundLab() {
  const { team, map, query, picker } = useTeamMap();
  const [second, setSecond] = useState(30);
  const [plan, setPlan] = useState<{ x: number; y: number }[]>([]);
  const data = useData<UtilityMapResult>(query && `/api/utility-map?${query}&side=Defense&second=${second}`).data;
  const boards = useRows<Board>("boards");
  const savedHere = boards.rows.filter((b) => b.team === team && b.map === map);
  const risk = (p: { x: number; y: number }) =>
    new Set((data?.casts ?? []).filter((c) => Math.hypot(c.x - p.x, c.y - p.y) < RADIUS).map((c) => `${c.match_id}-${c.round_number}`)).size;

  useCoachView({
    team,
    map,
    screen: [
      `Defender casts up to ${second}s. ${plan.length} of our players placed.`,
      ...plan.map((p, i) => `Player ${i + 1}: defender utility cast nearby in ${risk(p)} of ${data?.total_rounds} rounds (estimate)`),
    ],
  });
  return (
    <Page title="Round Lab" controls={<>{picker}
      <label className="text-sm text-muted">Defender casts up to {second}s<input type="range" min="5" max="120" value={second} className="timeline block" onChange={(e) => setSecond(Number(e.target.value))} /></label>
      <button className="chip" onClick={() => setPlan(plan.slice(0, -1))}>Undo</button>
      <button className="chip" onClick={() => setPlan([])}>Clear</button>
      <button className="chip" disabled={!plan.length || !boards.ready} onClick={() => void boards.add({ team, map, second, players: plan })}>Save setup</button></>}>
      {boards.error && <p className="text-sm text-attack" role="alert">{boards.error}</p>}
      {!!savedHere.length && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Saved setups">
          {savedHere.map((board, i) => (
            <span key={board.id} className="flex items-center gap-1">
              <button className="chip" onClick={() => { setPlan(board.players); setSecond(board.second); }}>
                Setup {i + 1}: {board.players.length} players, {board.second}s
              </button>
              <button className="text-xs text-muted underline hover:text-attack" onClick={() => void boards.remove(board.id)}>Remove</button>
            </span>
          ))}
        </div>
      )}
      {data && (
        <p className="heading">
          Based on {data.total_rounds} defense rounds of {team} on {map}
          {data.total_rounds < 10 && <span className="text-heat">. Low sample: fewer than 10 rounds</span>}
        </p>
      )}
      <p className="text-sm text-muted">Click the map to place up to five of your players.</p>
      <MapPlot image={data?.map_image} onPick={(x, y) => plan.length < 5 && setPlan([...plan, { x, y }])}
        dots={plan.map((p, i) => ({ ...p, label: String(i + 1), color: risk(p) ? "#ff4655" : "#3fd0b6" }))} />
      <ul className="glass rounded-3xl p-4">
        {plan.map((p, i) => <li key={i}>Player {i + 1}: defender utility was cast nearby in {risk(p)} of {data?.total_rounds} rounds (estimate)</li>)}
      </ul>
    </Page>
  );
}
