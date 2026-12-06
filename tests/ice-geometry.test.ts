// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  edgeProfile,
  latestSeptemberYear,
  poleRings,
  polarStereoDef,
  septemberExtents,
} from "../scripts/history/ice-geometry.ts";

type Ring = [number, number][];
const fixture = (name: string) => readFileSync(new URL(`./fixtures/history/${name}`, import.meta.url), "utf8");

// A plain polar plane: distance from the origin = colatitude in degrees, angle = longitude.
const rad = Math.PI / 180;
const project = (lon: number, lat: number): [number, number] => [
  (90 - lat) * Math.cos(lon * rad),
  (90 - lat) * Math.sin(lon * rad),
];
const unproject = (x: number, y: number): [number, number] => [Math.atan2(y, x) / rad, 90 - Math.hypot(x, y)];
const circle = (cx: number, cy: number, r: number, n = 720): Ring =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((i % n) / n) * 2 * Math.PI;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
const lonIndex = (lon: number) => lon + 180;

describe("edgeProfile", () => {
  test("a circle around the pole at colatitude 20° → every meridian's edge ≈ 70°", () => {
    const p = edgeProfile([circle(0, 0, 20)], project, unproject);
    expect(p).toHaveLength(360);
    for (const lat of p) expect(lat).toBeCloseTo(70, 1);
  });

  test("takes the farthest crossing on a meridian, not the nearest", () => {
    // Ring centred 30° from the pole on lon 0: lon 0 crosses it at colatitude 25 and 35.
    const p = edgeProfile([circle(30, 0, 5)], project, unproject);
    expect(p[lonIndex(0)]).toBeCloseTo(55, 1);
  });

  test("a meridian that crosses no ring edge → 90", () => {
    const p = edgeProfile([circle(30, 0, 5)], project, unproject);
    expect(p[lonIndex(-180)]).toBe(90);
    expect(p[lonIndex(90)]).toBe(90);
  });

  test("a hole inside the ice does not change the outer edge", () => {
    const p = edgeProfile([circle(0, 0, 20), circle(0, 0, 10)], project, unproject);
    for (const lat of p) expect(lat).toBeCloseTo(70, 1);
  });

  test("meridians −180 and 179 are both present and join without a seam", () => {
    const p = edgeProfile([circle(3, 4, 20)], project, unproject);
    expect(p[0]).toBeLessThan(90);
    expect(p[359]).toBeLessThan(90);
    expect(Math.abs(p[0] - p[359])).toBeLessThan(1);
    for (let i = 1; i < 360; i++) expect(Math.abs(p[i] - p[i - 1])).toBeLessThan(1);
  });

  test("latitudes are rounded to 0.1°", () => {
    const p = edgeProfile([circle(3, 4, 20)], project, unproject);
    for (const lat of p) expect(Math.round(lat * 10) / 10).toBe(lat);
  });
});

describe("poleRings", () => {
  test("keeps only the outer rings of polygons that contain the pole (origin)", () => {
    const pack = circle(0, 0, 20);
    const hole = circle(0, 0, 5);
    const floe = circle(30, 0, 2);
    expect(poleRings([[pack, hole], [floe]])).toEqual([pack]);
  });

  test("no polygon around the pole → no rings", () => {
    expect(poleRings([[circle(30, 0, 2)]])).toEqual([]);
  });
});

describe("polarStereoDef", () => {
  test("builds the proj4 definition from the .prj's own parameters, centred on the North Pole", () => {
    const def = polarStereoDef(fixture("nsidc-north.prj"));
    expect(def).toBe(
      "+proj=stere +lat_0=90 +lat_ts=70 +lon_0=-45 +x_0=0 +y_0=0 +a=6378273 +rf=298.279411123064 +units=m +no_defs",
    );
  });

  test("reads the newer .prj spelling (capitalised parameter names, 70.0) to the same definition", () => {
    expect(polarStereoDef(fixture("nsidc-north-2026.prj"))).toBe(polarStereoDef(fixture("nsidc-north.prj")));
  });

  test("a .prj that is not a north polar stereographic projection throws", () => {
    expect(() => polarStereoDef('PROJCS["x",PROJECTION["Mercator"]]')).toThrow();
  });
});

describe("latestSeptemberYear", () => {
  test("highest year among the September polygon zips in the NSIDC listing", () => {
    expect(latestSeptemberYear(fixture("nsidc-listing.html"))).toBe(2026);
  });

  test("a listing without polygon zips throws", () => {
    expect(() => latestSeptemberYear("<html></html>")).toThrow();
  });
});

describe("septemberExtents", () => {
  test("picks the September extents (million km²) for the chosen years, in their order", () => {
    expect(septemberExtents(fixture("n_09_extent.csv"), [2026, 1979, 2012])).toEqual([4.81, 7.05, 3.57]);
  });

  test("a missing year throws, naming it", () => {
    expect(() => septemberExtents(fixture("n_09_extent.csv"), [1985])).toThrow(/1985/);
  });
});
