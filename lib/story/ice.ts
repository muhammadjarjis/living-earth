import type { IceData } from "../history/types";
import { TRANSITION } from "./camera";

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/** Edge latitudes at t (0..1 across the years, evenly by index): linear blend of the two surrounding years. */
export function edgeAt(data: IceData, t: number): number[] {
  const x = clamp01(t) * (data.years.length - 1);
  const i = Math.min(Math.floor(x), data.years.length - 2);
  const f = x - i;
  const [a, b] = [data.edgeLatDeg[i], data.edgeLatDeg[i + 1]];
  return a.map((v, k) => v + (b[k] - v) * f);
}

/** Index of the year nearest to t. */
export const yearLabelAt = (data: IceData, t: number): number => Math.round(clamp01(t) * (data.years.length - 1));

/** Chapter 2 (story progress 1..2): years advance while the camera rests, then hold the latest year. */
export const iceFrame = (p: number): number => clamp01((p - 1) / (1 - TRANSITION));

/** The layer's 360×2 texture: row 0 the current edge, row 1 the 1979 reference. Writes into `out`. */
export function edgeRows(current: number[], reference: number[], out: Float32Array): Float32Array {
  out.set(current, 0);
  out.set(reference, 360);
  return out;
}

const extent = (v: number) => v.toFixed(2);

/** Placeholder values for chapter 2's copy (extent in million km², from extentMkm2). */
export function iceCopy(data: IceData) {
  const last = data.years.length - 1;
  return {
    iceFirstYear: String(data.years[0]),
    iceExtentFirst: extent(data.extentMkm2[0]),
    iceLastYear: String(data.years[last]),
    iceExtentLast: extent(data.extentMkm2[last]),
    yearLabel: (i: number) => ({ year: String(data.years[i]), extent: extent(data.extentMkm2[i]) }),
  };
}
