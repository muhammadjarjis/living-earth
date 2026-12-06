import { MAX_FIRES } from "./data/firms";

const count = new Intl.NumberFormat("en-US");

const plural = (n: number, word: string) => `${count.format(n)} ${word}${n === 1 ? "" : "s"}`;

/** /api/fires keeps only the MAX_FIRES with the highest FRP: at the cap the count is a floor, not a total. */
export const firesCapped = (n: number) => n >= MAX_FIRES;

/** "1,204"; "4,000+" at the cap. */
export const formatFireCount = (n: number) => (firesCapped(n) ? `${count.format(MAX_FIRES)}+` : count.format(n));

/** Shown next to "4,000+" (hero age line, Explore status line). */
export const FIRE_CAP_NOTE = `top ${count.format(MAX_FIRES)} by fire power`;

const fireCount = (n: number) => `${formatFireCount(n)} fire${n === 1 ? "" : "s"}`;

/** "1,204 fires · 37 quakes in the last 24h" */
export function formatCounter(fires: number, quakes: number): string {
  return `${fireCount(fires)} · ${plural(quakes, "quake")} in the last 24h`;
}

/** "just now" (< 1 min, invalid or future time), "5 min ago", "2 h ago". */
export function timeAgo(iso: string, now: number): string {
  const diffMs = now - Date.parse(iso);
  if (!(diffMs >= 60_000)) return "just now"; // also catches NaN and a clock behind the server
  const min = Math.floor(diffMs / 60_000);
  return min < 60 ? `${min} min ago` : `${Math.floor(min / 60)} h ago`;
}

/** One layer only, when the other is unavailable: "37 quakes in the last 24h". */
export function formatLayerCounter(n: number, word: "fire" | "quake"): string {
  return `${word === "fire" ? fireCount(n) : plural(n, word)} in the last 24h`;
}
