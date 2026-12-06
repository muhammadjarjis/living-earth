// @vitest-environment node
import { describe, expect, test } from "vitest";
import type { TemperatureMeta } from "../lib/history/types";
import { chapterCopy, fill } from "../lib/story/copy";
import { CHAPTERS } from "../lib/story/chapters";
import { anomalyColor, decadeFor, formatAnomaly, temperatureCopy, temperatureFrame } from "../lib/story/temperature";

const meta = (globalMeanC: (number | null)[]): TemperatureMeta => ({
  decades: globalMeanC.map((_, i) => (i === globalMeanC.length - 1 ? `${1880 + i * 10}s (to 2026)` : `${1880 + i * 10}s`)),
  startYears: globalMeanC.map((_, i) => 1880 + i * 10),
  width: 180,
  height: 90,
  cellDeg: 2,
  baseline: "1951–1980",
  scale: 0.1,
  nodata: -128,
  lastYear: 2026,
  lastMonth: 10,
  globalMeanC,
  file: "temperature.bin",
});

describe("decadeFor", () => {
  test("ends of the chapter rest on the first and last decade", () => {
    expect(decadeFor(0, 15)).toEqual({ from: 0, to: 0, mix: 0 });
    expect(decadeFor(1, 15)).toEqual({ from: 14, to: 14, mix: 0 });
  });

  test("in between: two neighbouring decades and the blend", () => {
    const d = decadeFor(0.5, 15);
    expect([6, 7]).toContain(d.from);
    expect(d.to).toBe(d.from + 1);
    expect(d.mix).toBeGreaterThanOrEqual(0);
    expect(d.mix).toBeLessThan(1);
    expect(decadeFor(0.25, 5)).toEqual({ from: 1, to: 2, mix: 0 });
  });

  test("clamps outside 0..1", () => {
    expect(decadeFor(-1, 15)).toEqual({ from: 0, to: 0, mix: 0 });
    expect(decadeFor(2, 15)).toEqual({ from: 14, to: 14, mix: 0 });
  });
});

describe("temperatureFrame: decades scrub while the camera rests, the layer fades during the move", () => {
  test("rest 0..0.75 → t 0..1 at full strength; move 0.75..1 → last decade fading out", () => {
    expect(temperatureFrame(0)).toEqual({ t: 0, fade: 1 });
    expect(temperatureFrame(0.375)).toEqual({ t: 0.5, fade: 1 });
    expect(temperatureFrame(0.75)).toEqual({ t: 1, fade: 1 });
    expect(temperatureFrame(0.875)).toEqual({ t: 1, fade: 0.5 });
    expect(temperatureFrame(1)).toEqual({ t: 1, fade: 0 });
    expect(temperatureFrame(2.5)).toEqual({ t: 1, fade: 0 });
  });
});

describe("anomalyColor (DESIGN.md §13 ramp)", () => {
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  test("stops and clamping", () => {
    expect(anomalyColor(0)).toEqual(hex("#E9E4DA"));
    expect(anomalyColor(-2)).toEqual(hex("#2C6BAC"));
    expect(anomalyColor(3)).toEqual(hex("#B5332A"));
    expect(anomalyColor(-5)).toEqual(anomalyColor(-2));
    expect(anomalyColor(9)).toEqual(anomalyColor(3));
  });

  test("linear between stops", () => {
    const [a, b] = [hex("#E9E4DA"), hex("#F4B36B")];
    anomalyColor(0.5).forEach((c, i) => expect(c).toBeCloseTo((a[i] + b[i]) / 2));
  });
});

describe("formatAnomaly / temperatureCopy", () => {
  test("sign always shown, one decimal, true minus sign", () => {
    expect(formatAnomaly(0.95)).toBe("+1.0 °C");
    expect(formatAnomaly(-0.24)).toBe("−0.2 °C");
    expect(formatAnomaly(0)).toBe("+0.0 °C");
    expect(formatAnomaly(-0.04)).toBe("+0.0 °C");
    expect(formatAnomaly(-0.25)).toBe("−0.3 °C");
  });

  test("first mean skips leading nulls; last mean is the real last value", () => {
    const c = temperatureCopy(meta([null, -0.2, null, 0.95]));
    expect(c.firstMean).toBe("−0.2 °C");
    expect(c.firstDecade).toBe("1890s");
    expect(c.lastMean).toBe("+1.0 °C");
    expect(c.lastDecade).toBe("1910s (to 2026)");
  });

  test("a decade without a global mean says so, never 0.0 °C", () => {
    const c = temperatureCopy(meta([null, -0.2, null, 0.95]));
    expect(c.decadeLabel(0)).toBe("1880s · no global mean");
    expect(c.decadeLabel(0)).not.toMatch(/0\.0/);
    expect(c.decadeLabel(1)).toBe("1890s · −0.2 °C");
  });
});

describe("chapter 1 text", () => {
  test("filled from the data: the computed numbers, no placeholder left", () => {
    const t = CHAPTERS[0];
    const m = meta([-0.24, -0.25, 0.39, 1.09]);
    const { paragraphs, note } = chapterCopy(t, { temperature: { meta: m, cells: new Uint8Array() } })!;
    const text = [...paragraphs, note].join(" ");
    expect(text).not.toContain("{");
    expect(text).toContain("−0.2 °C");
    expect(text).toContain("+1.1 °C");
    expect(text).toContain("1910s (to 2026)");
  });

  test("before the data loads the copy keeps its placeholders out of view (null)", () => {
    expect(chapterCopy(CHAPTERS[0], {})).toBeNull();
  });

  test("fill leaves unknown placeholders untouched", () => {
    expect(fill("a {x} b {y}", { x: "1" })).toBe("a 1 b {y}");
  });
});
