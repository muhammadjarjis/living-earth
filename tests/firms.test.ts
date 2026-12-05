import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { MAX_FIRES, capFires, isFirmsCsv, parseFirmsCsv } from "../lib/data/firms";
import type { Fire } from "../lib/types";

const csv = readFileSync(join(process.cwd(), "tests/fixtures/firms-viirs.csv"), "utf8");
const HEADER = csv.split("\n")[0];

describe("parseFirmsCsv", () => {
  test("maps the fixture: 5 fires, confidence and UTC acquiredAt", () => {
    expect(parseFirmsCsv(csv)).toEqual([
      { lat: -33.81, lon: 151.2, frp: 12.5, confidence: "nominal", acquiredAt: Date.UTC(2026, 11, 4, 9, 30) },
      { lat: 10.5, lon: -3.2, frp: 1.1, confidence: "low", acquiredAt: Date.UTC(2026, 11, 4, 0, 5) },
      { lat: -3.1, lon: -60, frp: 45.3, confidence: "high", acquiredAt: Date.UTC(2026, 11, 4, 17, 45) },
      { lat: 61.5, lon: 129.7, frp: 3.8, confidence: "nominal", acquiredAt: Date.UTC(2026, 11, 4, 3, 12) },
      { lat: 0, lon: 179.9, frp: 20, confidence: "high", acquiredAt: Date.UTC(2026, 11, 4, 23, 59) },
    ]);
  });

  test("handles CRLF line endings", () => {
    expect(parseFirmsCsv(csv.replace(/\n/g, "\r\n"))).toHaveLength(5);
  });

  test("non-CSV text → []", () => {
    expect(parseFirmsCsv("")).toEqual([]);
    expect(parseFirmsCsv("Invalid MAP_KEY.")).toEqual([]);
    expect(parseFirmsCsv("<html><body>Service Unavailable</body></html>")).toEqual([]);
  });

  test("drops broken rows instead of producing NaN", () => {
    const broken = [
      HEADER,
      "12.5,40.1,330,0.4,0.4,2026-12-04", // too few columns
      "abc,40.1,330,0.4,0.4,2026-12-04,0930,N,VIIRS,n,2.0NRT,295,12.5,D", // lat not a number
      "12.5,,330,0.4,0.4,2026-12-04,0930,N,VIIRS,n,2.0NRT,295,12.5,D", // lon empty
      "12.5,40.1,330,0.4,0.4,2026-12-04,0930,N,VIIRS,x,2.0NRT,295,12.5,D", // unknown confidence
      "12.5,40.1,330,0.4,0.4,not-a-date,0930,N,VIIRS,n,2.0NRT,295,12.5,D", // bad date
      "12.5,40.1,330,0.4,0.4,2026-12-04,0930,N,VIIRS,h,2.0NRT,295,7,D", // valid
    ].join("\n");

    const fires = parseFirmsCsv(broken);
    expect(fires).toEqual([
      { lat: 12.5, lon: 40.1, frp: 7, confidence: "high", acquiredAt: Date.UTC(2026, 11, 4, 9, 30) },
    ]);
  });
});

describe("capFires", () => {
  const fire = (frp: number): Fire => ({ lat: 0, lon: 0, frp, confidence: "nominal", acquiredAt: 0 });

  test("keeps the highest frp first", () => {
    const fires = [5, 1, 9, 3, 7, 2, 10, 4, 8, 6].map(fire);
    expect(capFires(fires, 3).map((f) => f.frp)).toEqual([10, 9, 8]);
  });

  test("does not mutate its input", () => {
    const fires = [5, 1, 9].map(fire);
    const before = structuredClone(fires);
    capFires(fires, 2);
    expect(fires).toEqual(before);
  });

  test("MAX_FIRES is 4000", () => {
    expect(MAX_FIRES).toBe(4000);
  });
});

describe("isFirmsCsv", () => {
  test("a valid header with no rows is still FIRMS CSV (an empty source, not an error)", () => {
    expect(isFirmsCsv(HEADER + "\n")).toBe(true);
    expect(isFirmsCsv(csv)).toBe(true);
  });

  test("error text, HTML and empty bodies are not", () => {
    expect(isFirmsCsv("")).toBe(false);
    expect(isFirmsCsv("Invalid MAP_KEY.")).toBe(false);
    expect(isFirmsCsv("<html><body>Service Unavailable</body></html>")).toBe(false);
  });
});
