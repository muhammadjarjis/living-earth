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
