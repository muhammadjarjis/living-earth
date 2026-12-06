import { MAX_FIRES } from "./data/firms";
import type { RenderMode } from "./types";

/** Phones: below the 768 px tablet layout. */
export const SMALL_SCREEN = "(max-width: 767.98px)";
const LOW_MAX_FIRES = 1000;

/**
 * How much the globe loads: texture pair ("full" = 4096 px, "lite" = 2048 px) and fire cap.
 * Lite mode and small screens get the smaller budget (less decode, upload and point work on the
 * main thread); motion still follows the render mode.
 */
export function globeBudget(
  mode: Exclude<RenderMode, "static">,
  smallScreen: boolean,
): { textures: Exclude<RenderMode, "static">; maxFires: number } {
  const low = mode === "lite" || smallScreen;
  return { textures: low ? "lite" : "full", maxFires: low ? LOW_MAX_FIRES : MAX_FIRES };
}
