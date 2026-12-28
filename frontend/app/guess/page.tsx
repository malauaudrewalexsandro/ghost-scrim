"use client";
import { useState } from "react";
import { useCoachView } from "../components/coach-view";
import { MapPlot, Page, useData, useTeamMap } from "../components/shared";
import { useRows } from "../components/store";
import type { UtilityMapCast } from "../utility-map/types";

type Round = { match_id: string; round_number: number; site: string; casts: UtilityMapCast[] };
type Tells = { map_image: string | null; tells: { id: string; evidence: Round[] }[] };
type Attempt = { team: string; map: string; match_id: string; round_number: number; guess: string; ai_guess: string; answer: string };

export default function Guess() {
  const { team, map, query, picker } = useTeamMap();
  const data = useData<Tells>(query && `/api/tells?${query}`).data;
  const [turn, setTurn] = useState(0);
  const [guess, setGuess] = useState("");
  const [score, setScore] = useState({ you: 0, ai: 0, played: 0 });
  const rounds = [...new Map((data?.tells ?? []).flatMap((t) => t.evidence).map((r) => [`${r.match_id}-${r.round_number}`, r])).values()];
  const round = rounds[(turn * 7) % (rounds.length || 1)];
  const same = (a: Round, b: Round) => a.match_id === b.match_id && a.round_number === b.round_number;
  // The AI learns only from the other rounds, never from the one being asked.
  const sites = [...new Set(rounds.map((r) => r.site))].sort();
  const votes = (data?.tells ?? []).filter((t) => round && t.evidence.some((r) => same(r, round)))
    .flatMap((t) => t.evidence.filter((r) => !same(r, round)).map((r) => r.site));
  const count = (site: string) => votes.filter((v) => v === site).length;
  const ai = [...sites].sort((a, b) => count(b) - count(a))[0];
  const history = useRows<Attempt>("quiz-attempts");
  const past = history.rows.filter((a) => a.team === team && a.map === map);

  useCoachView({
    team,
    map,
    screen: [
      `Score: coach ${score.you}, quiz AI ${score.ai}, ${score.played} rounds played`,
      `Abilities in the current round: ${round?.casts.map((c) => c.skill).join(", ") || "none"}`,
    ],
  });
  function answer(site: string) {
    setGuess(site);
    setScore({ you: score.you + Number(site === round.site), ai: score.ai + Number(ai === round.site), played: score.played + 1 });
    void history.add({ team, map, match_id: round.match_id, round_number: round.round_number, guess: site, ai_guess: ai, answer: round.site });
  }
  return (
    <Page title="Guess the Enemy" controls={picker}>
      <p className="heading">You {score.you}, AI {score.ai}, after {score.played} rounds</p>
      {!!past.length && (
        <p className="text-sm text-muted">
          Saved history on this map: you {past.filter((a) => a.guess === a.answer).length}, AI {past.filter((a) => a.ai_guess === a.answer).length}, of {past.length} rounds
        </p>
      )}
      {history.error && <p className="text-sm text-attack" role="alert">{history.error}</p>}
      <MapPlot image={data?.map_image} dots={(round?.casts ?? []).map((c) => ({ x: c.x, y: c.y, label: c.agent.slice(0, 1), color: "#ff4655" }))} />
      {round && !guess && <div className="flex justify-center gap-3">{sites.map((s) => <button key={s} className="chip" onClick={() => answer(s)}>Site {s}</button>)}</div>}
      {guess && (
        <div className="text-center">
          <p>They planted at {round.site}. You said {guess}, the AI said {ai}.</p>
          <p className="text-sm text-muted">Abilities shown: {round.casts.map((c) => c.skill).join(", ") || "none"}</p>
          <button className="chip mt-2" onClick={() => { setGuess(""); setTurn(turn + 1); }}>Next round</button>
        </div>
      )}
    </Page>
  );
}
