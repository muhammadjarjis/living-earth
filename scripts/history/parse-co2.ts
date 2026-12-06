import type { Co2Data } from "../../lib/history/types.ts";

const MISSING = -99.99;
/** December 2022 to July 2023 (decimal years), the months the header says came from Maunakea. */
const SITE_CHANGE = { from: 2022.917, to: 2023.5 };

const headerLines = (text: string) =>
  text
    .split("\n")
    .filter((l) => l.startsWith("#"))
    .map((l) => l.replace(/^#\s?/, "").trim());

/** Header paragraph starting at the line that matches `start`, up to the next empty line, as one line. */
function paragraph(lines: string[], start: RegExp): string | null {
  const i = lines.findIndex((l) => start.test(l));
  if (i < 0) return null;
  const end = lines.findIndex((l, j) => j > i && l === "");
  return lines
    .slice(i, end < 0 ? undefined : end)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** NOAA GML co2_mm_mlo.txt → Co2Data. Drops missing months (-99.99); keeps interpolated ones. */
export function parseCo2(text: string): Co2Data {
  const note = paragraph(headerLines(text), /^NOTE:/)?.replace(/^NOTE:\s*/, "");
  if (!note || !note.includes("Maunakea")) throw new Error("co2: the header's Maunakea note was not found");

  const t: number[] = [];
  const ppm: number[] = [];
  const trend: number[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("#") || !line.trim()) continue;
    const cols = line.trim().split(/\s+/).map(Number);
    const [, , decimal, average, deseasonalised] = cols;
    if (cols.length < 5 || cols.some(Number.isNaN)) throw new Error(`co2: bad data line: ${line}`);
    if (average === MISSING || deseasonalised === MISSING) continue;
    if (t.length && decimal <= t[t.length - 1]) throw new Error(`co2: dates not increasing at ${decimal}`);
    t.push(decimal);
    ppm.push(average);
    trend.push(deseasonalised);
  }
  if (!t.length) throw new Error("co2: no data lines");
  return { t, ppm, trend, siteChange: { ...SITE_CHANGE, note }, latest: { t: t[t.length - 1], ppm: ppm[ppm.length - 1] } };
}

/** The file's own version line and data-use sentence (copied, never written by hand). */
export function co2Header(text: string): { version: string; licence: string } {
  const lines = headerLines(text);
  const version = lines.find((l) => l.startsWith("File Creation:"));
  const use = paragraph(lines, /^These data are made freely available/);
  const licence = use?.match(/^.*?insights\./)?.[0];
  if (!version || !licence) throw new Error("co2: header version or data-use sentence not found");
  return { version, licence };
}
