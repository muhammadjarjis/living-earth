import { describe, expect, test } from "vitest";
import { latLonToVector3 } from "../lib/geo";

function expectVec(actual: [number, number, number], expected: [number, number, number]) {
  actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 9));
}

describe("latLonToVector3", () => {
  test("poles", () => {
    expectVec(latLonToVector3(90, 0, 1), [0, 1, 0]);
    expectVec(latLonToVector3(-90, 123, 1), [0, -1, 0]);
  });

  test("equator", () => {
    expectVec(latLonToVector3(0, 0, 2), [2, 0, 0]);
    expectVec(latLonToVector3(0, 90, 1), [0, 0, -1]);
  });

  test("antimeridian: lon 180 and -180 meet", () => {
    expectVec(latLonToVector3(0, 180, 1), [-1, 0, 0]);
    expectVec(latLonToVector3(0, -180, 1), [-1, 0, 0]);
  });

  test("edges stay on the sphere with no NaN", () => {
    const radius = 3;
    for (const lat of [-90, 0, 90]) {
      for (const lon of [-180, -179.9, 0, 179.9, 180]) {
        const v = latLonToVector3(lat, lon, radius);
        v.forEach((c) => expect(Number.isNaN(c)).toBe(false));
        expect(Math.hypot(...v)).toBeCloseTo(radius, 9);
      }
    }
  });
});
