import type { Fire } from "../types";
import { createCooldown } from "./cooldown";

export const MAX_FIRES = 4000;

/**
 * FIRMS VIIRS near-real-time sources, tried in this order; the first with ≥ 1 valid fire wins.
 * A source can return only the CSV header for a period (e.g. Suomi NPP outages), so one is not enough.
 */
export const FIRMS_SOURCES = ["VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT", "VIIRS_SNPP_NRT"] as const;
export type FirmsSource = (typeof FIRMS_SOURCES)[number];

/**
 * After every source failed, /api/fires answers 502 without calling FIRMS for 60 s (instead of up
 * to 3 fetches and 15 s per request). Module state, so per server instance: another instance (or a
 * cold start) still tries once; the 502's 60 s CDN cache covers the rest.
 */
export const firesFailureCooldown = createCooldown(60_000);

const CONFIDENCE: Record<string, Fire["confidence"]> = { l: "low", n: "nominal", h: "high" };

/** "" → NaN (Number("") would be 0). */
const num = (s: string | undefined) => (s === undefined || s.trim() === "" ? NaN : Number(s));

/** acq_date "YYYY-MM-DD" + acq_time "HHMM" (leading zeros may be missing) → UTC epoch ms. */
function utcEpoch(date: string, time: string): number {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!d || !/^\d{1,4}$/.test(time)) return NaN;
  const hhmm = time.padStart(4, "0");
  const hh = Number(hhmm.slice(0, 2));
  const mm = Number(hhmm.slice(2));
  if (hh > 23 || mm > 59) return NaN;
  return Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), hh, mm);
}

function readHeader(csv: string) {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length === 0) return null;
  const header = lines[0].split(",").map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  const idx = {
    lat: col("latitude"),
    lon: col("longitude"),
    frp: col("frp"),
    confidence: col("confidence"),
    date: col("acq_date"),
    time: col("acq_time"),
  };
  if (Object.values(idx).some((i) => i < 0)) return null;
  return { lines, header, idx };
}

/**
 * True when the text starts with a FIRMS CSV header, even with no rows. Tells an empty source
 * (try the next one) from an error body like "Invalid MAP_KEY." or HTML.
 */
export function isFirmsCsv(csv: string): boolean {
  return readHeader(csv) !== null;
}

/** FIRMS area CSV → Fire[]. Non-CSV text (error messages, HTML) and broken rows give no fires. */
export function parseFirmsCsv(csv: string): Fire[] {
  const parsed = readHeader(csv);
  if (!parsed) return [];
  const { lines, header, idx } = parsed;

  const fires: Fire[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(",").map((c) => c.trim());
    if (cells.length !== header.length) continue;

    const lat = num(cells[idx.lat]);
    const lon = num(cells[idx.lon]);
    const frp = num(cells[idx.frp]);
    const confidence = CONFIDENCE[cells[idx.confidence]];
    const acquiredAt = utcEpoch(cells[idx.date], cells[idx.time]);
    if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) continue;
    if (!Number.isFinite(frp) || !confidence || !Number.isFinite(acquiredAt)) continue;

    fires.push({ lat, lon, frp, confidence, acquiredAt });
  }
  return fires;
}

/** The `max` fires with the highest frp, highest first. */
export function capFires(fires: Fire[], max: number): Fire[] {
  return [...fires].sort((a, b) => b.frp - a.frp).slice(0, max);
}
