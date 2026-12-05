import type { Quake } from "./types";

/** Highest magnitude; ties go to the newest. Null when there are no quakes (DESIGN.md §6). */
export function largestQuake(quakes: Quake[]): Quake | null {
  let best: Quake | null = null;
  for (const q of quakes) {
    if (!best || q.mag > best.mag || (q.mag === best.mag && q.time > best.time)) best = q;
  }
  return best;
}
