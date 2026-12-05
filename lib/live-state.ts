import type { LiveResponse } from "./types";

export type LiveState<T> = {
  data: LiveResponse<T> | null;
  status: "loading" | "ok" | "stale" | "unavailable";
};

/** Fold one fetch outcome into the state. A failure keeps the last good data (stale). */
export function nextLiveState<T>(
  prev: LiveState<T>,
  outcome: { ok: true; body: LiveResponse<T> } | { ok: false },
): LiveState<T> {
  if (outcome.ok) return { data: outcome.body, status: "ok" };
  return prev.data ? { data: prev.data, status: "stale" } : { data: null, status: "unavailable" };
}

/** Data older than this is never shown as live, whatever the status says (DESIGN.md §8). */
export const LIVE_MAX_AGE_MS = 30 * 60_000;

/** `ok` and fetched ≤ 30 min ago. `status: "ok"` alone is not enough: a server cache can be old. */
export function isFresh<T>(state: LiveState<T>, now: number): boolean {
  if (state.status !== "ok" || !state.data) return false;
  return now - Date.parse(state.data.fetchedAt) <= LIVE_MAX_AGE_MS;
}

/**
 * Top-bar indicator. LIVE only when both layers are fresh; when exactly one is, say which
 * ("LIVE · quakes only") instead of claiming both. Loading is never LIVE.
 */
export function liveIndicator<Q, F>(
  quakes: LiveState<Q>,
  fires: LiveState<F>,
  now: number,
): { live: boolean; text: string } {
  if (quakes.status === "loading" || fires.status === "loading") return { live: false, text: "LOADING" };
  const q = isFresh(quakes, now);
  const f = isFresh(fires, now);
  if (q && f) return { live: true, text: "LIVE" };
  if (q) return { live: true, text: "LIVE · quakes only" };
  if (f) return { live: true, text: "LIVE · fires only" };
  return { live: false, text: "DELAYED" };
}
