// @vitest-environment node
import { describe, expect, test } from "vitest";
import {
  cellIndex,
  decadeLabels,
  decadeMeans,
  globalMean,
  monthsFromUnits,
  toCellGrid,
} from "../scripts/history/parse-gistemp.ts";

const W = 4;
const H = 2; // tiny synthetic grid: row 0 = lat 45 (north), row 1 = lat -45
const months = (years: number[]) => years.flatMap((year) => Array.from({ length: 12 }, () => ({ year })));

/** 24 months, each cell filled by `f(cell, month)`; NaN = missing. */
function field(f: (cell: number, m: number) => number, n = 24): Float32Array {
  const a = new Float32Array(n * W * H);
  for (let m = 0; m < n; m++) for (let c = 0; c < W * H; c++) a[m * W * H + c] = f(c, m);
  return a;
}

describe("cellIndex (2° grid, rows north→south, columns west→east)", () => {
  test("corners, centre and the ±90 / ±180 edges", () => {
    expect(cellIndex(89, -179)).toBe(0);
    expect(cellIndex(-89, 179)).toBe(90 * 180 - 1);
    expect(cellIndex(0, 0)).toBe(45 * 180 + 90);
    expect(cellIndex(90, 180)).toBe(179);
    expect(cellIndex(-90, -180)).toBe(89 * 180);
  });
});

describe("decadeMeans", () => {
  const values = [1.234, NaN, 0, 20, -20, 1, NaN, 1];
  const monthly = field((c, m) => {
    if (c === 1) return m < 10 ? 2 : NaN; // 10 of 24 months (~40 %) → no data
    if (c === 5) return m < 12 ? 1 : 2; // mean 1.5
    if (c === 6) return NaN; // never present
    if (c === 7) return m < 12 ? 3 : NaN; // exactly 50 % → kept
    return values[c];
  });
  const { decades, cells } = decadeMeans(monthly, months([2000, 2001]), W, H);

  test("one decade, one Int8 value per cell", () => {
    expect(decades).toEqual([2000]);
    expect(cells).toHaveLength(1);
    expect(cells[0]).toBeInstanceOf(Int8Array);
    expect(cells[0]).toHaveLength(W * H);
  });

  test("a cell present in all months → mean ×10 rounded", () => {
    expect(cells[0][0]).toBe(12);
    expect(cells[0][5]).toBe(15);
  });

  test("below 50 % of months → -128; exactly 50 % is kept; never present → -128", () => {
    expect(cells[0][1]).toBe(-128);
    expect(cells[0][7]).toBe(30);
    expect(cells[0][6]).toBe(-128);
  });

  test("exactly 0.0 °C stays 0, not no-data", () => {
    expect(cells[0][2]).toBe(0);
  });

  test("clamped to ±127 (never -128 from a real value)", () => {
    expect(cells[0][3]).toBe(127);
    expect(cells[0][4]).toBe(-127);
  });

  test("coverage counts each decade's own months", () => {
    // 2009 (2000s) and 2010 (2010s); the cell has data only in 2010.
    const m = field((c, i) => (c === 0 && i >= 12 ? 0.5 : NaN));
    const r = decadeMeans(m, months([2009, 2010]), W, H);
    expect(r.decades).toEqual([2000, 2010]);
    expect(r.cells[0][0]).toBe(-128);
    expect(r.cells[1][0]).toBe(5);
  });
});

describe("globalMean (cos-latitude weighted, °C)", () => {
  test("uniform 1.0 °C → 1.0", () => {
    expect(globalMean(new Int8Array(W * H).fill(10), H, W)).toBeCloseTo(1.0, 6);
  });

  test("1.0 north of the equator, no data south → 1.0 (no-data cells carry no weight)", () => {
    const c = new Int8Array(W * H).fill(-128);
    c.fill(10, 0, W);
    expect(globalMean(c, H, W)).toBeCloseTo(1.0, 6);
  });

  test("weights follow cos(latitude)", () => {
    // 3 rows: 60 N, 0, 60 S (cellDeg 60) → weights 0.5, 1, 0.5
    const c = Int8Array.from([10, 0, 0]);
    expect(globalMean(c, 3, 1)).toBeCloseTo(0.25, 6);
  });

  test("all no data → null", () => {
    expect(globalMean(new Int8Array(W * H).fill(-128), H, W)).toBeNull();
  });
});

describe("toCellGrid (NetCDF time × lat × lon shorts → cell order, °C)", () => {
  // File order: lat south→north (-45, 45), lon west→east. One month.
  const lat = [-45, 45];
  const lon = [-135, -45, 45, 135];
  const idx = (la: number, lo: number) => (la > 0 ? 0 : 1) * W + (lo + 180 - 45) / 90;

  test("flips rows to north→south, applies scale, fill value → NaN (not 0)", () => {
    const raw = Int16Array.from([100, 200, 32767, 0, -50, 1, 2, 3]); // south row, then north row
    const g = toCellGrid(raw, lat, lon, 1, { scale: 0.01, fill: 32767 }, idx);
    expect(Array.from(g.slice(0, 4))).toEqual([-0.5, 0.01, 0.02, 0.03].map(Math.fround));
    expect(g[4]).toBeCloseTo(1);
    expect(g[5]).toBeCloseTo(2);
    expect(Number.isNaN(g[6])).toBe(true);
    expect(g[7]).toBe(0);
  });
});

describe("monthsFromUnits", () => {
  test("GISTEMP 'days since 1800-01-01 00:00:00' → year and month", () => {
    const t = monthsFromUnits([29233, 29264, 82832], "days since 1800-01-01 00:00:00");
    expect(t).toEqual([
      { year: 1880, month: 1 },
      { year: 1880, month: 2 },
      { year: 2026, month: 10 },
    ]);
  });

  test("other units throw", () => {
    expect(() => monthsFromUnits([1], "months since 1800-01-01")).toThrow(/units/);
  });
});

describe("decadeLabels", () => {
  test("a partial last decade is labelled '2020s (to YYYY)'", () => {
    expect(decadeLabels([1880, 1890, 2020], 2026, 10)).toEqual(["1880s", "1890s", "2020s (to 2026)"]);
  });

  test("a complete last decade keeps its plain label", () => {
    expect(decadeLabels([2000, 2010], 2019, 12)).toEqual(["2000s", "2010s"]);
  });
});
