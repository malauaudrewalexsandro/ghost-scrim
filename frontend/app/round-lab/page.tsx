"use client";
import { useState } from "react";
import { useCoachView } from "../components/coach-view";
import { MapPlot, Page, useData, useTeamMap } from "../components/shared";
import type { UtilityMapResult } from "../utility-map/types";

const RADIUS = 0.08;

export default function RoundLab() {
  const { team, map, query, picker } = useTeamMap();
  const [second, setSecond] = useState(30);
  const [plan, setPlan] = useState<{ x: number; y: number }[]>([]);
  const data = useData<UtilityMapResult>(query && `/api/utility-map?${query}&side=Defense&second=${second}`).data;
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
      <button className="chip" onClick={() => setPlan([])}>Clear</button></>}>
      <p className="text-sm text-muted">Click the map to place up to five of your players.</p>
      <MapPlot image={data?.map_image} onPick={(x, y) => plan.length < 5 && setPlan([...plan, { x, y }])}
        dots={plan.map((p, i) => ({ ...p, label: String(i + 1), color: risk(p) ? "#ff4655" : "#3fd0b6" }))} />
      <ul className="glass rounded-3xl p-4">
        {plan.map((p, i) => <li key={i}>Player {i + 1}: defender utility was cast nearby in {risk(p)} of {data?.total_rounds} rounds (estimate)</li>)}
      </ul>
    </Page>
  );
}
