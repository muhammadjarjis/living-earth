import { describe, expect, test } from "vitest";
import { Color, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from "three";
import {
  FIRE_COLOR,
  QUAKE_COLOR,
  fireSize,
  quakeSize,
  toFirePoints,
  toQuakePoints,
  writeInstances,
  type GlobePoint,
} from "../components/globe/PointLayer";
import { latLonToVector3 } from "../lib/geo";
import type { Fire, Quake } from "../lib/types";

const quake = (mag: number, lat = 35.7, lon = 139.7): Quake => ({
  id: `q${mag}`,
  lat,
  lon,
  mag,
  depthKm: 10,
  place: "x",
  time: 0,
});
const fire = (frp: number, lat = -3.1, lon = -60): Fire => ({
  lat,
  lon,
  frp,
  confidence: "nominal",
  acquiredAt: 0,
});

describe("toQuakePoints", () => {
  test("a bigger magnitude gives a bigger ring", () => {
    const [m3, m6] = toQuakePoints([quake(3), quake(6)]);
    expect(m6.size).toBeGreaterThan(m3.size);
  });

  test("size is monotonic in magnitude", () => {
    const sizes = toQuakePoints([2, 2.5, 3, 4, 5, 6, 7, 8, 9.5].map((m) => quake(m))).map((p) => p.size);
    sizes.slice(1).forEach((s, i) => expect(s).toBeGreaterThanOrEqual(sizes[i]));
  });

  test("DESIGN.md sizes: M2.5 → 0.006, M5 → 0.019, M7 → 0.050, clamped to [0.006, 0.06]", () => {
    expect(quakeSize(2.5)).toBeCloseTo(0.006, 4);
    expect(quakeSize(5)).toBeCloseTo(0.019, 3);
    expect(quakeSize(7)).toBeCloseTo(0.05, 3);
    expect(quakeSize(0)).toBe(0.006);
    expect(quakeSize(10)).toBe(0.06);
  });

  test("keeps lat/lon unchanged and uses the quake colour", () => {
    const [p] = toQuakePoints([quake(5, -17.8, 179.9)]);
    expect(p).toMatchObject({ lat: -17.8, lon: 179.9, color: QUAKE_COLOR });
  });

  test("empty input → no points", () => {
    expect(toQuakePoints([])).toEqual([]);
  });
});

describe("toFirePoints", () => {
  test("more fire power gives a bigger point", () => {
    const [small, big] = toFirePoints([fire(4), fire(36)]);
    expect(big.size).toBeGreaterThan(small.size);
  });

  test("DESIGN.md sizes: 0.003 + 0.0009·√FRP, clamped to [0.003, 0.012]", () => {
    expect(fireSize(0)).toBe(0.003);
    expect(fireSize(25)).toBeCloseTo(0.0075, 10);
    expect(fireSize(100)).toBeCloseTo(0.012, 10);
    expect(fireSize(10_000)).toBe(0.012);
  });

  test("keeps lat/lon unchanged and uses the fire colour", () => {
    const [p] = toFirePoints([fire(10, 61.5, 129.7)]);
    expect(p).toMatchObject({ lat: 61.5, lon: 129.7, color: FIRE_COLOR });
  });

  test("empty input → no points", () => {
    expect(toFirePoints([])).toEqual([]);
  });
});

describe("writeInstances", () => {
  const points: GlobePoint[] = [
    { lat: 35.7, lon: 139.7, size: 0.02, color: QUAKE_COLOR }, // Tokyo
    { lat: 51.5, lon: 0, size: 0.01, color: FIRE_COLOR }, // London / Greenwich
    { lat: 90, lon: 0, size: 0.005, color: FIRE_COLOR }, // pole: lookAt edge case
    { lat: 0, lon: -180, size: 0.005, color: QUAKE_COLOR },
  ];
  const meshFor = (n: number) => new InstancedMesh(new PlaneGeometry(), new MeshBasicMaterial(), n);

  test("one instance per point, placed on the sphere, scaled by size, facing outward", () => {
    const mesh = meshFor(points.length);
    writeInstances(mesh, points, 1.002);

    expect(mesh.count).toBe(points.length);
    const m = new Matrix4();
    const pos = new Vector3();
    const rot = new Quaternion();
    const scale = new Vector3();
    points.forEach((p, i) => {
      mesh.getMatrixAt(i, m);
      expect(m.elements.every(Number.isFinite)).toBe(true);
      m.decompose(pos, rot, scale);
      const expected = latLonToVector3(p.lat, p.lon, 1.002);
      pos.toArray().forEach((c, k) => expect(c).toBeCloseTo(expected[k], 6)); // Float32 storage
      expect(scale.x).toBeCloseTo(p.size, 6);
      // the geometry's +z (its face normal) points away from the centre
      const facing = new Vector3(0, 0, 1).applyQuaternion(rot);
      expect(facing.dot(pos.clone().normalize())).toBeCloseTo(1, 6);
    });
  });

  test("per-instance colour", () => {
    const mesh = meshFor(points.length);
    writeInstances(mesh, points, 1);
    const c = new Color();
    mesh.getColorAt(0, c);
    expect(c.getHexString()).toBe(new Color(QUAKE_COLOR).getHexString());
    mesh.getColorAt(1, c);
    expect(c.getHexString()).toBe(new Color(FIRE_COLOR).getHexString());
  });

  test("brightness scales the colour (used for flicker and pulse fade)", () => {
    const mesh = meshFor(1);
    writeInstances(mesh, [points[0]], 1, () => 0.5);
    const c = new Color();
    mesh.getColorAt(0, c);
    const base = new Color(QUAKE_COLOR);
    expect(c.r).toBeCloseTo(base.r * 0.5, 6);
    expect(c.g).toBeCloseTo(base.g * 0.5, 6);
  });

  test("empty input → zero instances", () => {
    const mesh = meshFor(0);
    writeInstances(mesh, [], 1);
    expect(mesh.count).toBe(0);
  });
});
