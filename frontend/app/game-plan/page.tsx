"use client";
import { useState } from "react";
import { useCoachView } from "../components/coach-view";
import { Page } from "../components/shared";
import { useRows, type PlanItem } from "../components/store";

export default function GamePlan() {
  const { rows, ready, error, update, remove } = useRows<PlanItem>("plan-items");
  const [players, setPlayers] = useState(false);
  const shown = players ? rows.slice(0, 3) : rows;
  useCoachView({ screen: rows.length ? rows.map((r) => r.text) : ["No points saved yet."] });
  return (
    <Page title={players ? "Game Plan for players" : "Game Plan"}>
      <div className="flex gap-2 print:hidden">
        <button className="chip" aria-pressed={players} onClick={() => setPlayers(!players)}>Player version (first 3 points)</button>
        <button className="chip" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      {error && <p className="text-sm text-attack" role="alert">{error}</p>}
      {ready && !rows.length && <p className="text-muted">Nothing saved yet. Use Add to plan in any menu.</p>}
      {shown.map((item, i) => (
        <div key={item.id} className="flex items-start gap-2">
          {/* Edits are saved when the field loses focus. */}
          <textarea className="field" rows={2} maxLength={2000} aria-label={`Point ${i + 1}`} defaultValue={item.text}
            onBlur={(e) => e.target.value !== item.text && void update(item.id, { text: e.target.value })} />
          <button className="chip print:hidden" aria-label={`Remove point ${i + 1}`} onClick={() => void remove(item.id)}>Remove</button>
        </div>
      ))}
    </Page>
  );
}
