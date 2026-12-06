// @vitest-environment node
import { describe, expect, test } from "vitest";
import type { Co2Data } from "../lib/history/types";
import { CHAPTERS } from "../lib/story/chapters";
import { chapterCopy } from "../lib/story/copy";
import { buildPath, co2Copy, co2Frame, co2Scale } from "../lib/story/co2-path";

const series = (t: number[], ppm: number[]): Co2Data => ({
  t,
  ppm,
  trend: ppm.map((p) => p + 0.5),
  siteChange: {
    from: 2022.917,
    to: 2023.5,
    note: "Due to the eruption of the Mauna Loa Volcano, measurements were suspended. Observations from December 2022 to July 4, 2023 are from a site at the Maunakea Observatories.",
  },
  latest: { t: t[t.length - 1], ppm: ppm[ppm.length - 1] },
});
const size = { w: 300, h: 200 };
const coords = (d: string) => [...d.matchAll(/[ML] ?(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

describe("buildPath", () => {
  const d3 = series([2000.042, 2000.125, 2000.208], [370, 371, 372]);

  test("3 points: one M then L, inside the box, first point at the left edge, rising upward", () => {
    const d = buildPath(d3, 2001, size);
    expect(d.startsWith("M")).toBe(true);
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.match(/L/g)).toHaveLength(2);
    const pts = coords(d);
    expect(pts[0][0]).toBeCloseTo(0);
    expect(pts[2][0]).toBeCloseTo(300);
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(300);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(200);
    }
    expect(pts[2][1]).toBeLessThan(pts[0][1]);
  });

  test("drawn only up to upTo; before the first month → empty", () => {
    expect(buildPath(d3, 1999, size)).toBe("");
    expect(coords(buildPath(d3, 2000.13, size))).toHaveLength(2);
  });

  test("a gap over 1.5 months starts a new subpath", () => {
    const gap = series([2000.042, 2000.125, 2000.375, 2000.458], [370, 371, 372, 373]);
    expect(buildPath(gap, 2001, size).match(/M/g)).toHaveLength(2);
  });

  test("trend is a second series on the same scale", () => {
    expect(buildPath(d3, 2001, size, "trend")).not.toBe(buildPath(d3, 2001, size));
  });
});

describe("co2Scale", () => {
  test("y domain rounds out to 10 ppm; four ticks every 40 ppm", () => {
    const s = co2Scale(series([1958.2, 2026.8], [312.42, 432.34]), size);
    expect(s.yTicks).toEqual([320, 360, 400, 440]);
    expect(s.y(310)).toBeCloseTo(200);
    expect(s.y(440)).toBeCloseTo(0);
    expect(s.xTicks).toEqual([1960, 1970, 1980, 1990, 2000, 2010, 2020]);
  });
});

describe("co2Frame", () => {
  test("chapter 3 rest (p 2..2.75) draws first→last month; before/after clamps", () => {
    const d = series([1958.2, 2026.8], [312, 432]);
    expect(co2Frame(d, 2)).toBeCloseTo(1958.2);
    expect(co2Frame(d, 2.75)).toBeCloseTo(2026.8);
    expect(co2Frame(d, 3.5)).toBeCloseTo(2026.8);
    expect(co2Frame(d, 1)).toBeCloseTo(1958.2);
  });
});

describe("co2Copy", () => {
  const d = series(
    [1958.208, ...Array.from({ length: 12 }, (_, m) => 1959 + (m + 0.5) / 12), 2026.7917],
    [315.71, ...Array.from({ length: 12 }, (_, m) => 315 + m * 0.2), 426.69],
  );

  test("first full year's mean, latest to one decimal with its month, one-sentence site note", () => {
    const c = co2Copy(d);
    expect(c.co2FirstYear).toBe("1959");
    expect(c.ppmFirst).toBe("316.1 ppm");
    expect(c.ppmNow).toBe("426.7 ppm");
    expect(c.ppmNowMonth).toBe("October 2026");
    expect(c.siteNote).toBe("From December 2022 to July 2023, the readings come from Maunakea, as Mauna Loa erupted.");
    expect(Object.values(c).join(" ")).not.toMatch(/NaN|undefined/);
  });

  test("an unexpected source note is shown as written", () => {
    const odd = { ...d, siteChange: { ...d.siteChange, note: "Something else happened." } };
    expect(co2Copy(odd).siteNote).toBe("Something else happened.");
  });

  test("chapter 3 text is filled from the data", () => {
    const { paragraphs, note } = chapterCopy(CHAPTERS[2], { co2: d })!;
    expect(paragraphs[0]).toContain("since 1959: 316.1 ppm then, 426.7 ppm in October 2026.");
    expect(note).toContain("Maunakea");
  });
});
