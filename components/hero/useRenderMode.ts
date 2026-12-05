"use client";

import { useSyncExternalStore } from "react";
import { chooseRenderMode } from "../../lib/render-mode";
import type { RenderMode } from "../../lib/types";

/** Probe the browser once: WebGL via a throwaway canvas, reduced motion, memory, cores. */
export function detectRenderMode(): RenderMode {
  let webgl = false;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
    webgl = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // free the probe context now
  } catch {
    webgl = false;
  }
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
