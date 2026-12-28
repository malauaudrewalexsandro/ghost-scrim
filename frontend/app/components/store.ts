"use client";
import { useEffect, useState } from "react";

/** Saved rows. Collection names are listed in backend/app/store.py. */
export type Saved<T> = T & { id: number };
export type PlanItem = { source: string; team?: string | null; map?: string | null; text: string; ref?: string | null; data?: object };

async function call<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetch(`/api/store/${path}`, {
    method,
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error("The database could not be reached.");
  return response.json() as Promise<T>;
}

export const listRows = <T,>(name: string) => call<Saved<T>[]>(name);
export const createRow = <T extends object>(name: string, row: T) => call<Saved<T>>(name, "POST", row);
export const updateRow = <T,>(name: string, id: number, changes: Partial<T>) => call<Saved<T>>(`${name}/${id}`, "PATCH", changes);
export const deleteRow = (name: string, id: number) => call(`${name}/${id}`, "DELETE");
export const clearRows = (name: string) => call(name, "DELETE");

/** The rows of one collection, kept in step with what this page adds and removes. */
export function useRows<T extends object>(name: string) {
  const [rows, setRows] = useState<Saved<T>[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listRows<T>(name)
      .then((found) => { setRows(found); setReady(true); })
      .catch((e: Error) => setError(e.message));
  }, [name]);

  async function attempt(work: () => Promise<void>) {
    try {
      await work();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return {
    rows,
    ready,
    error,
    add: (row: T) => attempt(async () => {
      const saved = await createRow(name, row);
      setRows((list) => [...list.filter((r) => r.id !== saved.id), saved]);
    }),
    update: (id: number, changes: Partial<T>) => attempt(async () => {
      const saved = await updateRow<T>(name, id, changes);
      setRows((list) => list.map((r) => (r.id === id ? saved : r)));
    }),
    remove: (id: number) => attempt(async () => {
      await deleteRow(name, id);
      setRows((list) => list.filter((r) => r.id !== id));
    }),
  };
}

/** One saved setting, such as our team. Empty until loaded or never set. */
export function usePreference(key: string) {
  const [value, setValue] = useState("");

  useEffect(() => {
    listRows<{ key: string; value: string }>("preferences")
      .then((rows) => setValue((current) => current || (rows.find((r) => r.key === key)?.value ?? "")))
      .catch(() => {});
  }, [key]);

  function save(next: string) {
    setValue(next);
    // The choice still works for this visit if the database is down.
    void createRow("preferences", { key, value: next }).catch(() => {});
  }

  return [value, save] as const;
}
