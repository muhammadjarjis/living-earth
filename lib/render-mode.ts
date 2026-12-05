import type { RenderMode } from "./types";

export function chooseRenderMode(c: {
  webgl: boolean;
  reducedMotion: boolean;
  deviceMemoryGb?: number;
  cores?: number;
}): RenderMode {
  if (!c.webgl) return "static";
  if (c.reducedMotion) return "lite";
  if (c.deviceMemoryGb !== undefined && c.deviceMemoryGb <= 4) return "lite";
  if (c.cores !== undefined && c.cores <= 4) return "lite";
  return "full";
}
