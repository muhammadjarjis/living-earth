import { timeAgo } from "./format";
import type { Fire, Quake } from "./types";

export type ExploreLayers = { quakes: boolean; fires: boolean };

export function toggleLayer(l: ExploreLayers, k: keyof ExploreLayers): ExploreLayers {
  return { ...l, [k]: !l[k] };
}

/** x/y = CSS px from markerScreen; visible = on the near side of the globe and its layer on. */
export type Pickable = { kind: "quake" | "fire"; index: number; x: number; y: number; visible: boolean };

/** Nearest visible item within maxPx of the click, or null. Ties go to the quake. */
export function pickNearest(click: { x: number; y: number }, items: Pickable[], maxPx: number): Pickable | null {
  let best: Pickable | null = null;
  let bestD = maxPx * maxPx;
  for (const it of items) {
    if (!it.visible) continue;
    const d = (it.x - click.x) ** 2 + (it.y - click.y) ** 2;
    if (d > bestD) continue;
    if (best && d === bestD && !(it.kind === "quake" && best.kind === "fire")) continue;
    best = it;
    bestD = d;
  }
  return best;
}

const coord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(2)}° ${v < 0 ? neg : pos}`;
const location = (lat: number, lon: number) => `${coord(lat, "N", "S")}, ${coord(lon, "E", "W")}`;
const ago = (ms: number, now: number) => timeAgo(new Date(ms).toISOString(), now);

export function describeQuake(
  q: Quake,
  now: number,
): { title: string; rows: [label: string, value: string][]; href: string } {
  return {
    title: `M ${q.mag.toFixed(1)} · ${q.place}`,
    rows: [
      ["Depth", `${Math.round(q.depthKm)} km`],
      ["Time", ago(q.time, now)],
      ["Location", location(q.lat, q.lon)],
    ],
    href: `https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(q.id)}`,
  };
}

export function describeFire(f: Fire, now: number): { title: string; rows: [string, string][] } {
  return {
    title: `${f.frp.toFixed(1)} MW fire`,
    rows: [
      ["Fire power", `${f.frp.toFixed(1)} MW`],
      ["Confidence", f.confidence[0].toUpperCase() + f.confidence.slice(1)],
      ["Detected", ago(f.acquiredAt, now)],
      ["Location", location(f.lat, f.lon)],
    ],
  };
}
