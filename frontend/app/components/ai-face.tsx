"use client";
import { useEffect, useState } from "react";

export type Mood = "santai" | "senang" | "mikir" | "serius" | "kaget";

type Box = [x: number, y: number, width: number, height: number];

const TALK: Box[][] = [
  [[75, 85, 50, 9]],
  [[78, 76, 44, 9], [70, 84, 9, 10], [121, 84, 9, 10], [78, 93, 44, 9]],
  [[78, 70, 44, 9], [70, 78, 9, 22], [121, 78, 9, 22], [78, 99, 44, 9]],
  [[88, 76, 24, 9], [81, 84, 9, 12], [110, 84, 9, 12], [88, 95, 24, 9]],
];
const TALK_ORDER = [0, 1, 2, 1, 3, 0, 2, 1];

function eye(mood: Mood, tick: number, cx: number, side: -1 | 1): Box[] {
  if (mood !== "kaget" && mood !== "senang" && tick % 30 < 2) return [[cx - 25, 36, 50, 9]];
  if (mood === "senang") return [[cx - 24, 40, 18, 9], [cx - 9, 31, 18, 9], [cx + 6, 40, 18, 9]];
  if (mood === "kaget") return [[cx - 17, 18, 34, 9], [cx - 17, 45, 34, 9], [cx - 17, 18, 9, 36], [cx + 8, 18, 9, 36]];
  if (mood === "serius") {
    const slant = side * 6;
    return [[cx - 25, 30 - slant, 20, 9], [cx - 9, 30, 20, 9], [cx + 5, 30 + slant, 20, 9], [cx - 7, 43, 14, 10]];
  }
  const look = mood === "mikir" ? [-12, 0, 12, 0][Math.floor(tick / 5) % 4] : 0;
  const lift = mood === "mikir" && side < 0 ? -9 : 0;
  return [[cx - 25, 32 + lift, 50, 9], [cx - 7 + look, 41 + lift, 14, 10]];
}

function mouth(mood: Mood, tick: number, talking: boolean): Box[] {
  if (talking) return TALK[TALK_ORDER[tick % TALK_ORDER.length]];
  if (mood === "kaget") return [[88, 74, 24, 9], [81, 82, 9, 16], [110, 82, 9, 16], [88, 97, 24, 9]];
  if (mood === "mikir") return [[92, 85, 34, 9]];
  if (mood === "serius") return [[66, 86, 68, 9]];
  return [[48, 72, 20, 9], [64, 80, 20, 9], [80, 89, 40, 9], [116, 80, 20, 9], [132, 72, 20, 9]];
}

export default function AiFace({ mood, talking }: { mood: Mood; talking: boolean }) {
  const [tick, setTick] = useState(2);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 110);
    return () => window.clearInterval(timer);
  }, []);

  const boxes = [...eye(mood, tick, 60, -1), ...eye(mood, tick, 140, 1), ...mouth(mood, tick, talking)];
  return (
    <svg viewBox="0 0 200 120" className="block w-full bg-[#06140b]" role="img" aria-label={`Coach face: ${mood}`}>
      {boxes.map(([x, y, width, height], i) => (
        <rect key={i} x={x} y={y} width={width} height={height} rx="4" fill="#39ff7a" />
      ))}
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={i} x="0" y={i * 4 + (tick % 4)} width="200" height="1.2" fill="#000" opacity="0.28" />
      ))}
    </svg>
  );
}
