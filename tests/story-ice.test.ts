// @vitest-environment node
import { describe, expect, test } from "vitest";
import type { IceData } from "../lib/history/types";
import { CHAPTERS } from "../lib/story/chapters";
import { chapterCopy } from "../lib/story/copy";
import { edgeAt, edgeRows, iceCopy, iceFrame, yearLabelAt } from "../lib/story/ice";

const ring = (f: (i: number) => number) => Array.from({ length: 360 }, (_, i) => f(i));
const data: IceData = {
  years: [1979, 2000, 2026],
  extentMkm2: [7.05, 6.25, 4.81],
  stepDeg: 1,
  startLonDeg: -180,
  edgeLatDeg: [ring(() => 70), ring((i) => 72 + (i % 2)), ring(() => 90)],
};

describe("edgeAt / yearLabelAt", () => {
  test("ends are the first and last year; 0.5 lands on the middle year", () => {
    expect(edgeAt(data, 0)).toEqual(data.edgeLatDeg[0]);
    expect(edgeAt(data, 1)).toEqual(data.edgeLatDeg[2]);
    expect(edgeAt(data, 0.5)).toEqual(data.edgeLatDeg[1]);
  });

  test("in between: element-wise linear blend", () => {
    const e = edgeAt(data, 0.25);
    expect(e[0]).toBeCloseTo(71);
    expect(e[1]).toBeCloseTo(71.5);
    expect(edgeAt(data, -1)).toEqual(data.edgeLatDeg[0]);
  });

  test("year label is the nearest year", () => {
    expect(yearLabelAt(data, 0)).toBe(0);
    expect(yearLabelAt(data, 0.2)).toBe(0);
    expect(yearLabelAt(data, 0.3)).toBe(1);
    expect(yearLabelAt(data, 1)).toBe(2);
  });
});

describe("iceFrame: years advance while the camera rests in chapter 2", () => {
  test("p 1..1.75 → t 0..1; outside chapter 2 → clamped", () => {
    expect(iceFrame(0.9)).toBe(0);
    expect(iceFrame(1)).toBe(0);
    expect(iceFrame(1.375)).toBe(0.5);
    expect(iceFrame(1.75)).toBe(1);
    expect(iceFrame(3)).toBe(1);
  });
});

describe("edgeRows: the shader's 360×2 edge texture, written in place", () => {
  test("row 0 = the current edge, row 1 = the 1979 reference; same buffer every call", () => {
    const out = new Float32Array(720);
    const r = edgeRows(edgeAt(data, 0.25), data.edgeLatDeg[0], out);
    expect(r).toBe(out);
    expect(out[0]).toBeCloseTo(71);
    expect(out[1]).toBeCloseTo(71.5);
    expect(out[360]).toBe(70);
    expect(out[719]).toBe(70);
  });
});

describe("ice copy", () => {
  test("first and last extents from the data, never NaN", () => {
    const c = iceCopy(data);
    expect(c.iceExtentFirst).toBe("7.05");
    expect(c.iceExtentLast).toBe("4.81");
    expect(c.iceFirstYear).toBe("1979");
    expect(c.iceLastYear).toBe("2026");
    expect(Object.values(c).join(" ")).not.toContain("NaN");
  });

  test("chapter 2 text is filled from the data", () => {
    const { paragraphs } = chapterCopy(CHAPTERS[1], { ice: data })!;
    expect(paragraphs.join(" ")).toContain("In 1979 it covered 7.05 million km²; in 2026, 4.81 million km².");
    expect(chapterCopy(CHAPTERS[1], {})).toBeNull();
  });
});
