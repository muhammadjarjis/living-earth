import type { Fire } from "../types";

export const MAX_FIRES = 4000;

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

/** FIRMS area CSV → Fire[]. Non-CSV text (error messages, HTML) and broken rows give no fires. */
export function parseFirmsCsv(csv: string): Fire[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length === 0) return [];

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
  if (Object.values(idx).some((i) => i < 0)) return [];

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
