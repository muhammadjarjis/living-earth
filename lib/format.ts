const count = new Intl.NumberFormat("en-US");

const plural = (n: number, word: string) => `${count.format(n)} ${word}${n === 1 ? "" : "s"}`;

/** "1,204 fires · 37 quakes in the last 24h" */
export function formatCounter(fires: number, quakes: number): string {
  return `${plural(fires, "fire")} · ${plural(quakes, "quake")} in the last 24h`;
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
  return `${plural(n, word)} in the last 24h`;
}
