"use client";
import { useEffect, useSyncExternalStore } from "react";

/** What the open menu tells the coach. Nothing is sent until the user asks. */
export type CoachView = { team?: string; map?: string; patch?: string; screen?: string[]; alert?: boolean };

const EMPTY: CoachView = {};
let current = EMPTY;
const listeners = new Set<() => void>();

function publish(view: CoachView) {
  current = view;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useCoachView(view: CoachView) {
  const key = JSON.stringify(view);
  useEffect(() => {
    publish(JSON.parse(key) as CoachView);
    return () => publish(EMPTY);
  }, [key]);
}

export function useCurrentCoachView() {
  return useSyncExternalStore(subscribe, () => current, () => EMPTY);
}
