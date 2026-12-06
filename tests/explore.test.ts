import { describe, expect, test } from "vitest";
import {
  describeFire,
  describeQuake,
  pickNearest,
  toggleLayer,
  type ExploreLayers,
  type Pickable,
} from "../lib/explore";
import type { Fire, Quake } from "../lib/types";

const now = Date.UTC(2026, 11, 6, 12, 0, 0);

describe("toggleLayer", () => {
  test("flips only the named key and does not mutate its input", () => {
    const layers: ExploreLayers = { quakes: true, fires: true };
    expect(toggleLayer(layers, "fires")).toEqual({ quakes: true, fires: false });
    expect(toggleLayer(layers, "quakes")).toEqual({ quakes: false, fires: true });
    expect(layers).toEqual({ quakes: true, fires: true });
  });
});

describe("pickNearest", () => {
  const item = (kind: Pickable["kind"], x: number, y: number, visible = true, index = 0): Pickable => ({
    kind,
    index,
    x,
    y,
    visible,
  });
  const click = { x: 10, y: 10 };

  test("returns the closer of two items", () => {
    const near = item("fire", 12, 10, true, 1);
    const far = item("quake", 20, 10, true, 0);
    expect(pickNearest(click, [far, near], 20)).toBe(near);
  });

  test("returns null when the nearest is farther than maxPx", () => {
    expect(pickNearest(click, [item("quake", 30, 10)], 10)).toBeNull();
  });

  test("ignores hidden items even when they are nearest", () => {
    const hidden = item("quake", 10, 10, false, 0);
    const shown = item("fire", 15, 10, true, 1);
    expect(pickNearest(click, [hidden, shown], 20)).toBe(shown);
    expect(pickNearest(click, [hidden], 20)).toBeNull();
  });

  test("empty list → null", () => {
    expect(pickNearest(click, [], 20)).toBeNull();
  });

  test("equal distance: the quake wins", () => {
    const fire = item("fire", 13, 10);
    const quake = item("quake", 7, 10);
    expect(pickNearest(click, [fire, quake], 20)).toBe(quake);
    expect(pickNearest(click, [quake, fire], 20)).toBe(quake);
  });
});

describe("describeQuake", () => {
  const q: Quake = {
    id: "us7000x",
    mag: 5.4,
    place: "10 km S of Tokyo, Japan",
    depthKm: 35,
    time: now - 3_600_000,
    lat: 35.7,
    lon: 139.7,
  };

  test("title, rows and USGS link (time is epoch ms)", () => {
    const d = describeQuake(q, now);
    expect(d.title).toBe("M 5.4 · 10 km S of Tokyo, Japan");
    expect(d.rows).toContainEqual(["Depth", "35 km"]);
    expect(d.rows).toContainEqual(["Time", "1 h ago"]);
    expect(d.rows).toContainEqual(["Location", "35.70° N, 139.70° E"]);
    expect(d.href).toBe("https://earthquake.usgs.gov/earthquakes/eventpage/us7000x");
  });

  test("hemispheres: 0 is N/E, -180 is W", () => {
    expect(describeQuake({ ...q, lat: 0, lon: 0 }, now).rows).toContainEqual(["Location", "0.00° N, 0.00° E"]);
    expect(describeQuake({ ...q, lat: 0, lon: -180 }, now).rows).toContainEqual([
      "Location",
      "0.00° N, 180.00° W",
    ]);
  });
});

describe("describeFire", () => {
  test("rows (acquiredAt is epoch ms)", () => {
    const f: Fire = { lat: -3.2, lon: -60.1, frp: 42.5, confidence: "high", acquiredAt: now - 600_000 };
    const d = describeFire(f, now);
    expect(d.title).toBe("42.5 MW fire");
    expect(d.rows).toContainEqual(["Fire power", "42.5 MW"]);
    expect(d.rows).toContainEqual(["Confidence", "High"]);
    expect(d.rows).toContainEqual(["Detected", "10 min ago"]);
    expect(d.rows).toContainEqual(["Location", "3.20° S, 60.10° W"]);
  });
});
