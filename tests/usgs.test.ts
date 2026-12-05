import { describe, expect, test } from "vitest";
import { parseUsgsQuakes } from "../lib/data/usgs";
import fixture from "./fixtures/usgs-2.5-day.json";

describe("parseUsgsQuakes", () => {
  test("maps the fixture and drops the quake with mag null", () => {
    expect(parseUsgsQuakes(fixture)).toEqual([
      {
        id: "us7000abcd",
        lat: 23.7,
        lon: 121.9,
        mag: 4.7,
        depthKm: 10.5,
        place: "45 km SE of Hualien City, Taiwan",
        time: 1764910000000,
      },
      {
        id: "us7000efgh",
        lat: -17.8,
        lon: 179.9,
        mag: 5.1,
        depthKm: 580.2,
        place: "Fiji region",
        time: 1764900000000,
      },
    ]);
  });

  test("bad input → []", () => {
    expect(parseUsgsQuakes(null)).toEqual([]);
    expect(parseUsgsQuakes({})).toEqual([]);
    expect(parseUsgsQuakes({ features: "x" })).toEqual([]);
  });
});
