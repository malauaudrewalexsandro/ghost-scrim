"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import type { UtilityMapFilters } from "../utility-map/types";
import { createRow } from "./store";

export function useData<T>(url: string | null) {
  const [state, setState] = useState<{ url: string; data?: T; error?: boolean }>({ url: "" });
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: T) => live && setState({ url, data }))
      .catch(() => live && setState({ url, error: true }));
    return () => { live = false; };
  }, [url]);
  return state.url === url ? state : { url: url ?? "" };
}

export function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="min-w-40 text-sm text-muted">
      {label}
      <select className="field mt-1" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

export function useTeamMap() {
  const filters = useData<UtilityMapFilters>("/api/utility-map/filters").data;
  const [pickedTeam, setTeam] = useState("");
  const [pickedMap, setMap] = useState("");
  const team = pickedTeam || filters?.teams[0] || "";
  const maps = filters?.team_maps[team] ?? [];
  const map = maps.includes(pickedMap) ? pickedMap : (maps[0] ?? "");
  const picker = filters && (
    <>
      <Select label="Team" value={team} options={filters.teams} onChange={setTeam} />
      <Select label="Map" value={map} options={maps} onChange={setMap} />
    </>
  );
  const query = team && map ? new URLSearchParams({ team, map }).toString() : null;
  return { filters, team, map, query, picker };
}

/** Where the numbers come from and how recent they are. */
export function DataNote() {
  const data = useData<UtilityMapFilters>("/api/utility-map/filters").data?.data;
  return (
    <span className="rounded-full border border-heat/40 bg-heat/10 px-3 py-1.5 text-xs font-medium text-heat print:hidden">
      {!data ? "GRID match data" : data.maps === 0 ? "No match data yet, see README" : `GRID match data: ${data.maps} maps, ${data.from} to ${data.to}${data.demo ? " (demo excerpt)" : ""}`}
    </span>
  );
}

export function Page({ title, controls, children }: { title: string; controls?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3 pt-5">
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <DataNote />
      </header>
      {controls && <div className="glass flex flex-wrap items-end gap-4 rounded-3xl p-4">{controls}</div>}
      {children}
    </main>
  );
}

export type Dot = { x: number; y: number; label: string; color?: string };

export function MapPlot({ image, dots, onPick }: { image?: string | null; dots: Dot[]; onPick?: (x: number, y: number) => void }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="mx-auto aspect-square w-full max-w-[70vh] rounded-2xl border border-line bg-ink/60"
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        onPick?.((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
      }}
    >
      {image && <image href={image} width="100" height="100" />}
      {dots.map((d, i) => (
        <g key={i} transform={`translate(${d.x * 100} ${d.y * 100})`}>
          <circle r="2.6" fill={d.color ?? "#ffb23e"} />
          <text textAnchor="middle" dy="0.9" fontSize="2.6" fill="#0f1923">{d.label}</text>
        </g>
      ))}
    </svg>
  );
}

export function AddNote({ text }: { text: string }) {
  const source = usePathname();
  const [saved, setSaved] = useState("");
  const [failed, setFailed] = useState("");
  return (
    <button type="button" className="chip" onClick={() => {
      createRow("plan-items", { source, text, ref: text })
        .then(() => { setSaved(text); setFailed(""); })
        .catch(() => setFailed(text));
    }}>{saved === text ? "Added to plan" : failed === text ? "Not saved, try again" : "Add to plan"}</button>
  );
}

export function Bar({ value }: { value: number }) {
  return <span className="block h-1.5 rounded-full bg-raise"><span className="block h-full rounded-full bg-heat" style={{ width: `${value * 100}%` }} /></span>;
}
