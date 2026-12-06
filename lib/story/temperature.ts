import type { TemperatureMeta } from "../history/types";
import { TRANSITION } from "./camera";

/** Which two decades a chapter progress t (0..1) shows, and how far it has blended from one to the next. */
export function decadeFor(t: number, count: number): { from: number; to: number; mix: number } {
  const x = Math.min(Math.max(t, 0), 1) * (count - 1);
  const from = Math.floor(x);
  if (from >= count - 1) return { from: count - 1, to: count - 1, mix: 0 };
  // Resting exactly on a decade (the chapter's first frame) shows that decade alone.
  if (x === 0) return { from: 0, to: 0, mix: 0 };
  return { from, to: from + 1, mix: x - from };
}

/**
 * Chapter 1 at story progress p: decades advance (t 0..1) while the camera rests, then the layer
 * holds the last decade and fades out while the camera moves to chapter 2's pose.
 */
export function temperatureFrame(p: number): { t: number; fade: number } {
  const rest = 1 - TRANSITION;
  const clamp = (x: number) => Math.min(Math.max(x, 0), 1);
  return { t: clamp(p / rest), fade: clamp((1 - p) / TRANSITION) };
}

/** DESIGN.md §13 anomaly ramp, one stop per whole °C from −2 to +3. */
const RAMP = ["#2C6BAC", "#7AAFD8", "#E9E4DA", "#F4B36B", "#E2703A", "#B5332A"].map((h) =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255),
);
const RAMP_MIN = -2;

/** Linear RGB (0..1) for an anomaly in °C, clamped to the ramp's ends. */
export function anomalyColor(c: number): number[] {
  const x = Math.min(Math.max(c - RAMP_MIN, 0), RAMP.length - 1);
  const i = Math.min(Math.floor(x), RAMP.length - 2);
  const f = x - i;
  return RAMP[i].map((v, k) => v + (RAMP[i + 1][k] - v) * f);
}

/** "+1.0 °C" / "−0.2 °C": sign always shown, one decimal, true minus sign. */
export function formatAnomaly(c: number): string {
  // Rounds half away from zero, the same for both signs (−0.25 → −0.3, like +0.25 → +0.3).
  const r = Math.round(Math.abs(c) * 10) / 10;
  return `${c < 0 && r > 0 ? "−" : "+"}${r.toFixed(1)} °C`;
}

export function temperatureCopy(meta: TemperatureMeta) {
  const known = meta.globalMeanC.flatMap((m, i) => (m == null ? [] : [i]));
  const first = known[0] ?? 0;
  const last = known[known.length - 1] ?? meta.decades.length - 1;
  const mean = (i: number) => {
    const m = meta.globalMeanC[i];
    return m == null ? "no global mean" : formatAnomaly(m);
  };
  return {
    firstDecade: meta.decades[first],
    firstMean: mean(first),
    lastDecade: meta.decades[last],
    lastMean: mean(last),
    decadeLabel: (i: number) => `${meta.decades[i]} · ${mean(i)}`,
  };
}
