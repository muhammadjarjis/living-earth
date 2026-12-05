"use client";

import { useEffect, useState } from "react";
import { nextLiveState, type LiveState } from "../../lib/live-state";
import type { LiveResponse } from "../../lib/types";

function isLiveResponse<T>(body: unknown): body is LiveResponse<T> {
  const b = body as Partial<LiveResponse<T>> | null;
  return Array.isArray(b?.items) && typeof b?.fetchedAt === "string";
}

/** Polls `url` on mount and every `intervalMs`; a failed poll keeps the last good data. */
export function useLive<T>(url: string, intervalMs = 600_000): LiveState<T> {
  const [state, setState] = useState<LiveState<T>>({ data: null, status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      let outcome: { ok: true; body: LiveResponse<T> } | { ok: false };
      try {
        const res = await fetch(url, { signal: controller.signal });
        const body: unknown = res.ok ? await res.json() : null;
        outcome = isLiveResponse<T>(body) ? { ok: true, body } : { ok: false };
      } catch {
        outcome = { ok: false };
      }
      if (!controller.signal.aborted) setState((prev) => nextLiveState(prev, outcome));
    }

    load();
    const id = setInterval(load, intervalMs);
    return () => {
      clearInterval(id);
      controller.abort();
    };
  }, [url, intervalMs]);

  return state;
}
