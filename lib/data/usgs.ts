import type { Quake } from "../types";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** USGS GeoJSON → Quake[]. Drops features with missing mag or coordinates. */
export function parseUsgsQuakes(json: unknown): Quake[] {
  const features = (json as { features?: unknown } | null)?.features;
  if (!Array.isArray(features)) return [];

  const quakes: Quake[] = [];
  for (const f of features) {
    const p = f?.properties;
    const [lon, lat, depthKm] = Array.isArray(f?.geometry?.coordinates) ? f.geometry.coordinates : [];
    if (typeof f?.id !== "string" || !isNum(p?.mag) || !isNum(p?.time)) continue;
    if (!isNum(lat) || !isNum(lon) || !isNum(depthKm)) continue;
    quakes.push({
      id: f.id,
      lat,
      lon,
      mag: p.mag,
      depthKm,
      place: typeof p.place === "string" ? p.place : "",
      time: p.time,
    });
  }
  return quakes;
}
