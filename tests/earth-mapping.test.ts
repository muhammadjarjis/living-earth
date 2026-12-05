import { describe, expect, test } from "vitest";
import { SphereGeometry, Vector3 } from "three";
import { EARTH_SEGMENTS } from "../components/globe/Earth";
import { latLonToVector3 } from "../lib/geo";

/**
 * The day/night textures are equirectangular: u = 0 is longitude −180°, u = 0.5 is Greenwich,
 * v = 1 (top, with three's default flipY) is the North Pole. If every sphere vertex sits where
 * latLonToVector3 puts that vertex's (lat, lon), the data points line up with the map and the
 * Earth mesh needs no extra rotation.
 */
const uvToLatLon = (u: number, v: number) => ({ lat: v * 180 - 90, lon: u * 360 - 180 });

describe("Earth texture mapping matches latLonToVector3", () => {
  const geo = new SphereGeometry(1, EARTH_SEGMENTS.width, EARTH_SEGMENTS.height);
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");

  test("every vertex: position = latLonToVector3(lat, lon) of its texture coordinate", () => {
    for (let i = 0; i < pos.count; i++) {
      const { lat, lon } = uvToLatLon(uv.getX(i), uv.getY(i));
      const expected = latLonToVector3(lat, lon, 1);
      expect(pos.getX(i)).toBeCloseTo(expected[0], 6);
      expect(pos.getY(i)).toBeCloseTo(expected[1], 6);
      expect(pos.getZ(i)).toBeCloseTo(expected[2], 6);
    }
  });

  test.each([
    ["Tokyo", 35.7, 139.7],
    ["Greenwich / London", 51.5, 0],
  ])("%s: the nearest vertex samples the map at that place", (_name, lat, lon) => {
    const target = new Vector3(...latLonToVector3(lat, lon, 1));
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const d = target.distanceTo(new Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
      if (d < bestDist) [best, bestDist] = [i, d];
    }
    const got = uvToLatLon(uv.getX(best), uv.getY(best));
    const step = 360 / EARTH_SEGMENTS.width; // one vertex step in degrees
    expect(Math.abs(got.lat - lat)).toBeLessThanOrEqual(step);
    expect(Math.abs(got.lon - lon)).toBeLessThanOrEqual(step);
  });
});
