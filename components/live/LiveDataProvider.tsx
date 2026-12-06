"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { LiveState } from "../../lib/live-state";
import type { Fire, Quake } from "../../lib/types";
import { useLive } from "../hero/useLive";

type LiveData = { quakes: LiveState<Quake>; fires: LiveState<Fire> };

const LiveDataContext = createContext<LiveData | null>(null);

/**
 * The page's one poll of /api/quakes and /api/fires, shared by the hero and the credits (the
 * satellite name). Server components passed as children stay server-rendered.
 */
export function LiveDataProvider({ children }: { children: ReactNode }) {
  const quakes = useLive<Quake>("/api/quakes");
  const fires = useLive<Fire>("/api/fires");
  const value = useMemo(() => ({ quakes, fires }), [quakes, fires]);
  return <LiveDataContext value={value}>{children}</LiveDataContext>;
}

/** The shared live data; throws outside <LiveDataProvider> (a second poll would be a bug). */
export function useLiveData(): LiveData {
  const value = useContext(LiveDataContext);
  if (!value) throw new Error("useLiveData must be used inside <LiveDataProvider>");
  return value;
}

/** Like useLiveData, but null outside the provider (for optional extras such as the satellite). */
export function useOptionalLiveData(): LiveData | null {
  return useContext(LiveDataContext);
}
