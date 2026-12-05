import { latLonToVector3 } from "./geo";

const DAY_MS = 86_400_000;
const DEG = Math.PI / 180;

/**
 * Where the sun is overhead at `date` (DESIGN.md §5). Approximation, error < ~2° in latitude
 * and < 4° in longitude (no equation of time) — enough to place the day–night line.
 */
export function subsolarPoint(date: Date): { lat: number; lon: number } {
  const t = date.getTime();
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = (t - yearStart) / DAY_MS; // 0 at 1 Jan 00:00 UTC
  const lat = -23.44 * Math.cos(((360 / 365) * (dayOfYear + 10)) * DEG);

  const utcHours = (((t % DAY_MS) + DAY_MS) % DAY_MS) / 3_600_000;
  let lon = -15 * (utcHours - 12);
  lon = ((((lon + 180) % 360) + 360) % 360) - 180; // [-180, 180)
  return { lat, lon };
}

/** Unit vector from the Earth's centre to the sun, in the globe's frame (see latLonToVector3). */
export function sunDirection(date: Date): [number, number, number] {
  const { lat, lon } = subsolarPoint(date);
  return latLonToVector3(lat, lon, 1);
}
