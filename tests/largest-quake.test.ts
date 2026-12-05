import { describe, expect, test } from "vitest";
import { largestQuake } from "../lib/largest-quake";
import type { Quake } from "../lib/types";

const q = (id: string, mag: number, time: number): Quake => ({
  id,
  lat: 0,
  lon: 0,
  mag,
  depthKm: 10,
  place: id,
  time,
});

describe("largestQuake", () => {
  test("picks the highest magnitude", () => {
    expect(largestQuake([q("a", 4.1, 3), q("b", 6.2, 1), q("c", 5, 2)])?.id).toBe("b");
  });

  test("ties go to the newest quake", () => {
    expect(largestQuake([q("old", 6, 100), q("new", 6, 200), q("mid", 6, 150)])?.id).toBe("new");
  });

  test("empty list → null", () => {
    expect(largestQuake([])).toBeNull();
  });
});
