// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parseGfwLoss } from "../scripts/history/parse-gfw.ts";

// Real header and first 6 rows of the GFW download (gadm__tcl__iso_change v20260407, Indonesia,
// canopy threshold 30 %, fetched 2026-12-06). Broken variants below are built from it in memory.
const csv = readFileSync(join(process.cwd(), "tests/fixtures/history/gfw-indonesia.csv"), "utf8");
const lines = csv.trimEnd().split("\n");

describe("parseGfwLoss", () => {
  const d = parseGfwLoss(csv);

  test("one year and one loss value per row, equal length", () => {
    expect(d.years).toEqual([2001, 2002, 2003, 2004, 2005, 2006]);
    expect(d.lossHa).toHaveLength(d.years.length);
    expect(d.lossHa[0]).toBeCloseTo(744083.9965, 3);
  });

  test("years ascending and contiguous; all values finite and >= 0", () => {
    for (let i = 1; i < d.years.length; i++) expect(d.years[i]).toBe(d.years[i - 1] + 1);
    for (const v of d.lossHa) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
    }
  });

  test("a missing or unparseable value throws an Error naming the row", () => {
    const missing = [...lines.slice(0, 3), '"IDN",2003,,444613984.9', ...lines.slice(4)].join("\n");
    expect(() => parseGfwLoss(missing)).toThrow(/row 4/);
    const junk = [...lines.slice(0, 2), '"IDN",2002,n/a,1', ...lines.slice(3)].join("\n");
    expect(() => parseGfwLoss(junk)).toThrow(/row 3/);
  });

  test("negative loss or a gap in years throws", () => {
    const negative = [lines[0], '"IDN",2001,-5,1'].join("\n");
    expect(() => parseGfwLoss(negative)).toThrow(/row 2/);
    const gap = [lines[0], lines[1], lines[3]].join("\n");
    expect(() => parseGfwLoss(gap)).toThrow(/row 3/);
  });

  test("a wrong header throws", () => {
    expect(() => parseGfwLoss(['"iso","year","area__ha"', '"IDN",2001,5'].join("\n"))).toThrow(/header/);
    expect(() => parseGfwLoss(lines[0])).toThrow(/no data/);
  });
});
