import type { RenderMode } from "./types";

/** Equirectangular WebP textures (NASA Blue Marble day, Black Marble night). */
export type TextureSet = { day: string; night: string };

// The only place texture URLs live. Full and lite share no file, so a visit downloads one
// size only. Load them inside the globe after the render mode is known; never preload both.
const TEXTURES: Record<Exclude<RenderMode, "static">, TextureSet> = {
  full: { day: "/textures/earth-day-4096.webp", night: "/textures/earth-night-4096.webp" },
  lite: { day: "/textures/earth-day-2048.webp", night: "/textures/earth-night-2048.webp" },
};

export function texturesFor(mode: Exclude<RenderMode, "static">): TextureSet {
  return TEXTURES[mode];
}

/** Still image for the no-WebGL fallback (≤ 300 KB). */
export const FALLBACK_IMAGE = "/fallback/earth.webp";
