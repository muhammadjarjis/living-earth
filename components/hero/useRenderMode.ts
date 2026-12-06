"use client";

import { useSyncExternalStore } from "react";
import { chooseRenderMode } from "../../lib/render-mode";
import type { RenderMode } from "../../lib/types";

/**
 * Probe the browser once: WebGL 2 (three r187 needs it), reduced motion, memory, cores. WebGL is
 * checked by its API only — a throwaway context would block the main thread during hydration (TBT);
 * if the globe's real context then fails, the hero falls back to static (components/globe/renderer.ts).
 */
export function detectRenderMode(): RenderMode {
  const webgl = typeof window.WebGL2RenderingContext === "function";
  const reducedMotion =
    typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return chooseRenderMode({ webgl, reducedMotion, deviceMemoryGb: nav.deviceMemory, cores: nav.hardwareConcurrency });
}

// Decided once per page load and never changed: the globe must not switch mode after it loads.
let decided: RenderMode | undefined;
const getMode = () => (decided ??= detectRenderMode());
const getServerMode = () => null;
const subscribe = () => () => {};

/**
 * null on the server and during hydration (so server and client HTML match), then the client's
 * mode. The caller shows a placeholder of the same size until it is known.
 */
export function useRenderMode(): RenderMode | null {
  return useSyncExternalStore(subscribe, getMode, getServerMode);
}
