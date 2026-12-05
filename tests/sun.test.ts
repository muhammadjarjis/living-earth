import { describe, expect, test } from "vitest";
import { latLonToVector3 } from "../lib/geo";
import { subsolarPoint, sunDirection } from "../lib/sun";

describe("subsolarPoint", () => {
  test("June solstice: the sun is over the Tropic of Cancer", () => {
    expect(subsolarPoint(new Date("2026-06-21T12:00:00Z")).lat).toBeCloseTo(23.44, 0);
  });

  test("December solstice: the sun is over the Tropic of Capricorn", () => {
    expect(subsolarPoint(new Date("2026-12-21T12:00:00Z")).lat).toBeCloseTo(-23.44, 0);
  });

  test("equinoxes: the sun is close to the equator (approximation error < 2°)", () => {
    expect(Math.abs(subsolarPoint(new Date("2026-03-20T12:00:00Z")).lat)).toBeLessThan(2);
    expect(Math.abs(subsolarPoint(new Date("2026-09-22T12:00:00Z")).lat)).toBeLessThan(2);
  });

  test("longitude follows UTC time: noon over Greenwich, moving 15° west per hour", () => {
    const lon = (iso: string) => subsolarPoint(new Date(iso)).lon;
    expect(lon("2026-12-05T12:00:00Z")).toBeCloseTo(0, 9);
    expect(lon("2026-12-05T18:00:00Z")).toBeCloseTo(-90, 9);
    expect(lon("2026-12-05T06:00:00Z")).toBeCloseTo(90, 9);
    expect(lon("2026-12-05T03:00:00Z")).toBeCloseTo(135, 9); // noon in Tokyo (UTC+9)
    expect(Math.abs(lon("2026-12-05T00:00:00Z"))).toBeCloseTo(180, 9);
  });

  test("longitude stays in [-180, 180]", () => {
    for (let h = 0; h < 24; h += 0.25) {
      const { lon } = subsolarPoint(new Date(Date.UTC(2026, 11, 5) + h * 3_600_000));
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);
    }
  });
});

describe("sunDirection", () => {
  test("is the unit vector to the sub-solar point (same convention as the globe)", () => {
    const date = new Date("2026-06-21T12:00:00Z");
    const { lat, lon } = subsolarPoint(date);
    const dir = sunDirection(date);
    const expected = latLonToVector3(lat, lon, 1);
    dir.forEach((c, i) => expect(c).toBeCloseTo(expected[i], 12));
  });

  test("unit length and no NaN across a year at different hours", () => {
    for (let d = 0; d < 366; d += 7) {
      for (const h of [0, 5.5, 12, 23.99]) {
        const v = sunDirection(new Date(Date.UTC(2026, 0, 1) + (d * 24 + h) * 3_600_000));
        v.forEach((c) => expect(Number.isFinite(c)).toBe(true));
        expect(Math.hypot(...v)).toBeCloseTo(1, 12);
      }
    }
  });
});
