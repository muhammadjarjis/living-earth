import type { Co2Data } from "../history/types";
import { TRANSITION } from "./camera";

type Size = { w: number; h: number };
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
/** Consecutive months further apart than this start a new subpath (a gap in the record). */
const MAX_STEP = 1.5 / 12;

/** x: first → last month across [0, w]; y: ppm rounded out to 10, top = high. Ticks per DESIGN.md §13. */
export function co2Scale(data: Co2Data, { w, h }: Size) {
  const [t0, t1] = [data.t[0], data.t[data.t.length - 1]];
  const all = [...data.ppm, ...data.trend];
  const lo = Math.floor(Math.min(...all) / 10) * 10;
  const hi = Math.ceil(Math.max(...all) / 10) * 10;
  const range = (from: number, to: number, step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(from / step) * step; v <= to; v += step) out.push(v);
    return out;
  };
  return {
    x: (t: number) => ((t - t0) / (t1 - t0 || 1)) * w,
    y: (ppm: number) => h - ((ppm - lo) / (hi - lo || 1)) * h,
    xTicks: range(t0, t1, 10),
    yTicks: range(lo, hi, 40),
  };
}

/** SVG path of `ppm` (or `trend`) up to decimal year `upTo`; gaps over 1.5 months break the line. */
export function buildPath(data: Co2Data, upTo: number, size: Size, key: "ppm" | "trend" = "ppm"): string {
  const { x, y } = co2Scale(data, size);
  let d = "";
  for (let i = 0; i < data.t.length && data.t[i] <= upTo; i++) {
    const cmd = i === 0 || data.t[i] - data.t[i - 1] > MAX_STEP ? "M" : "L";
    d += `${cmd}${x(data.t[i]).toFixed(2)} ${y(data[key][i]).toFixed(2)}`;
  }
  return d;
}

/** Chapter 3 (story progress 2..3): the line draws first → last month while the camera rests. */
export function co2Frame(data: Co2Data, p: number): number {
  const [t0, t1] = [data.t[0], data.t[data.t.length - 1]];
  const f = Math.min(Math.max((p - 2) / (1 - TRANSITION), 0), 1);
  return t0 + (t1 - t0) * f;
}

const ppm = (v: number) => `${v.toFixed(1)} ppm`;
const month = (t: number) => {
  const year = Math.floor(t);
  return { year, name: MONTHS[Math.min(Math.floor((t - year) * 12), 11)] };
};

/**
 * Placeholder values for chapter 3's copy. {ppmFirst} is the mean of the first full calendar year
 * (the record starts in March 1958). The source's Maunakea note is shortened to one sentence (§13);
 * an unexpected note is shown as written.
 */
export function co2Copy(data: Co2Data) {
  const firstFull = Math.floor(data.t[0]) + (data.t[0] % 1 > 1 / 12 ? 1 : 0);
  const year = data.ppm.filter((_, i) => Math.floor(data.t[i]) === firstFull);
  const from = month(data.siteChange.from);
  const to = month(data.siteChange.to);
  const now = month(data.latest.t);
  return {
    co2FirstYear: String(firstFull),
    ppmFirst: ppm(year.reduce((s, v) => s + v, 0) / year.length),
    ppmNow: ppm(data.latest.ppm),
    ppmNowMonth: `${now.name} ${now.year}`,
    siteNote: /Maunakea/.test(data.siteChange.note)
      ? `From ${from.name} ${from.year} to ${to.name} ${to.year}, the readings come from Maunakea, as Mauna Loa erupted.`
      : data.siteChange.note,
  };
}
