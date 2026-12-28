"use client";
import { useEffect, useState } from "react";
import { useCoachView } from "../components/coach-view";
import { Page } from "../components/shared";

type Item = Record<string, any>;

function read(key: string): Item[] {
  try { return JSON.parse(window.sessionStorage.getItem(key) ?? "[]"); } catch { return []; }
}

function draft(): string[] {
  const tells = read("ghost-scrim.tells.plan").map((t) =>
    `${t.map}: ${t.self ? "our habit" : `${t.team} habit`} "${t.signal}" led to ${t.site} in ${t.hits} of ${t.rounds} rounds. ${t.rounds < 10 ? "Too few rounds to act on." : t.self ? "Vary it." : `Lean ${t.site}.`}`);
  const utility = read("ghost-scrim.utility-map.plan").map((u) =>
    `${u.filters.map}: ${u.filters.team} cast ${u.filters.skill ?? "utility"} from a saved position in ${u.rounds_with_cast} of ${u.total_rounds} rounds. Check it before committing.`);
  return [...read("ghost-scrim.notes.plan") as unknown as string[], ...tells, ...utility];
}

export default function GamePlan() {
  const [lines, setLines] = useState<string[]>([]);
  const [players, setPlayers] = useState(false);
  useEffect(() => setLines(draft()), []);
  const shown = players ? lines.slice(0, 3) : lines;
  useCoachView({ screen: lines.length ? lines : ["No points saved yet."] });
  return (
    <Page title={players ? "Game Plan for players" : "Game Plan"}>
      <div className="flex gap-2 print:hidden">
        <button className="chip" aria-pressed={players} onClick={() => setPlayers(!players)}>Player version (first 3 points)</button>
        <button className="chip" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      {!lines.length && <p className="text-muted">Nothing saved yet. Use Add to plan in Tells or Utility Map, in this tab.</p>}
      {shown.map((line, i) => (
        <textarea key={i} className="field" rows={2} aria-label={`Point ${i + 1}`} value={line}
          onChange={(e) => setLines(lines.map((l, n) => (n === i ? e.target.value : l)))} />
      ))}
    </Page>
  );
}
