"use client";

import { useEffect, useRef, useState } from "react";
import { Arrow, Circle, Group, Image as KonvaImage, Layer, Line, Stage, Text } from "react-konva";

import type { AgentArt, UtilityMapCast, UtilityMapCell } from "./types";

interface Props {
  cells: UtilityMapCell[];
  casts: UtilityMapCast[];
  mapImage: string | null;
  agentArt: Record<string, AgentArt>;
  selectedCellId: string | null;
  onSelectCell: (cellId: string) => void;
}

/** Loads images for the canvas. A URL that fails simply stays absent. */
function useImages(urls: string[]) {
  const [images, setImages] = useState<Record<string, HTMLImageElement>>({});
  const requested = useRef(new Set<string>());

  useEffect(() => {
    for (const url of urls) {
      if (requested.current.has(url)) continue;
      requested.current.add(url);
      const image = new window.Image();
      image.onload = () => setImages((current) => ({ ...current, [url]: image }));
      image.onerror = () => requested.current.delete(url);
      image.src = url;
    }
  }, [urls]);

  return images;
}

export default function UtilityMapCanvas({
  cells,
  casts,
  mapImage,
  agentArt,
  selectedCellId,
  onSelectCell,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(640);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const resize = () => setSize(container.clientWidth);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const icons = casts.map((cast) => agentArt[cast.agent]?.icon).filter(Boolean) as string[];
  const images = useImages(mapImage ? [mapImage, ...icons] : icons);
  const map = mapImage ? images[mapImage] : undefined;
  const marker = Math.max(12, size * 0.022);
  // Fade each cast as the total grows, so dense areas stay readable instead of blowing out.
  const heat = Math.min(0.45, 6 / Math.max(1, casts.length));

  // Neighbouring cells can sit almost on top of each other; nudge markers apart so each stays clickable.
  const placed: { x: number; y: number }[] = [];
  const positions = new Map<string, { x: number; y: number }>();
  for (const cell of [...cells].sort((a, b) => b.rounds_with_cast - a.rounds_with_cast)) {
    const spot = { x: cell.x * size, y: cell.y * size };
    for (let tries = 0; tries < 12; tries += 1) {
      const clash = placed.find((other) => Math.hypot(other.x - spot.x, other.y - spot.y) < marker * 2.1);
      if (!clash) break;
      const angle = Math.atan2(spot.y - clash.y, spot.x - clash.x) || tries;
      spot.x = clash.x + Math.cos(angle) * marker * 2.2;
      spot.y = clash.y + Math.sin(angle) * marker * 2.2;
    }
    placed.push(spot);
    positions.set(cell.cell_id, spot);
  }

  function pointer(cursor: string) {
    if (containerRef.current) containerRef.current.style.cursor = cursor;
  }

  return (
    <div ref={containerRef} className="relative aspect-square w-full overflow-hidden rounded-2xl border border-line bg-ink/50">
      <Stage width={size} height={size}>
        <Layer listening={false}>
          {map ? (
            <KonvaImage image={map} width={size} height={size} opacity={0.85} />
          ) : (
            Array.from({ length: 7 }, (_, index) => ((index + 1) * size) / 8).flatMap((at) => [
              <Line key={`v${at}`} points={[at, 0, at, size]} stroke="#1d2c3a" strokeWidth={1} />,
              <Line key={`h${at}`} points={[0, at, size, at]} stroke="#1d2c3a" strokeWidth={1} />,
            ])
          )}
          {casts.map((cast) => (
            <Circle
              key={cast.cast_id}
              x={cast.x * size}
              y={cast.y * size}
              radius={size * 0.055}
              fillRadialGradientStartRadius={0}
              fillRadialGradientEndRadius={size * 0.055}
              fillRadialGradientColorStops={[0, `rgba(255,120,50,${heat})`, 1, "rgba(255,178,62,0)"]}
              globalCompositeOperation="lighter"
            />
          ))}
        </Layer>
        <Layer>
          {casts
            .filter((cast) => cast.cell_id === selectedCellId)
            // One arrow per player and ability is enough to show the usual facing.
            .filter((cast, index, all) => all.findIndex((other) => other.player === cast.player && other.skill === cast.skill) === index)
            .map((cast) => {
              const angle = (cast.direction * Math.PI) / 180;
              const x = cast.x * size;
              const y = cast.y * size;
              return (
                <Arrow
                  key={cast.cast_id}
                  listening={false}
                  points={[x, y, x + Math.cos(angle) * marker * 2.8, y + Math.sin(angle) * marker * 2.8]}
                  stroke="#ece8e1"
                  fill="#ece8e1"
                  opacity={0.65}
                  strokeWidth={1.5}
                  pointerLength={6}
                  pointerWidth={6}
                />
              );
            })}
          {cells.map((cell) => {
            const here = casts.filter((cast) => cast.cell_id === cell.cell_id);
            if (!here.length) return null;
            const uses = (agent: string) => here.filter((cast) => cast.agent === agent).length;
            const top = here.reduce((best, cast) => (uses(cast.agent) > uses(best.agent) ? cast : best));
            const url = agentArt[top.agent]?.icon;
            const icon = url ? images[url] : undefined;
            const selected = cell.cell_id === selectedCellId;
            const ring = top.team_side === "Attack" ? "#ff4655" : "#3fd0b6";
            const mixed = here.some((cast) => cast.team_side !== top.team_side);
            return (
              <Group
                key={cell.cell_id}
                x={positions.get(cell.cell_id)?.x}
                y={positions.get(cell.cell_id)?.y}
                onClick={() => onSelectCell(cell.cell_id)}
                onTap={() => onSelectCell(cell.cell_id)}
                onMouseEnter={() => pointer("pointer")}
                onMouseLeave={() => pointer("default")}
              >
                <Circle radius={marker + (selected ? 4 : 0)} fill="#0f1923" />
                {icon ? (
                  <Group clipFunc={(context) => context.arc(0, 0, marker, 0, Math.PI * 2)}>
                    <KonvaImage image={icon} x={-marker} y={-marker} width={marker * 2} height={marker * 2} />
                  </Group>
                ) : (
                  <Text
                    text={top.agent.slice(0, 2)}
                    x={-marker}
                    y={-marker}
                    width={marker * 2}
                    height={marker * 2}
                    align="center"
                    verticalAlign="middle"
                    fill="#ece8e1"
                    fontSize={marker * 0.9}
                    fontStyle="bold"
                  />
                )}
                <Circle
                  radius={marker + (selected ? 4 : 0)}
                  stroke={selected ? "#ece8e1" : mixed ? "#ffb23e" : ring}
                  strokeWidth={selected ? 3 : 2}
                />
                <Group x={marker * 0.85} y={marker * 0.85}>
                  <Circle radius={marker * 0.6} fill="#ece8e1" />
                  <Text
                    text={String(cell.rounds_with_cast)}
                    x={-marker * 0.6}
                    y={-marker * 0.6}
                    width={marker * 1.2}
                    height={marker * 1.2}
                    align="center"
                    verticalAlign="middle"
                    fill="#0f1923"
                    fontSize={marker * 0.75}
                    fontStyle="bold"
                  />
                </Group>
              </Group>
            );
          })}
        </Layer>
      </Stage>
      {!mapImage && (
        <p className="pointer-events-none absolute left-3 top-3 rounded-sm bg-ink/90 px-3 py-1.5 text-xs text-muted">
          Map art unavailable. Showing schematic positions.
        </p>
      )}
    </div>
  );
}
