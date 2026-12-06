import { readFileSync } from "node:fs";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { placeCallout } from "../components/globe/callout-placement";
import { MIN_FACING, markerScreen } from "../components/globe/marker-screen";

function camera(at: [number, number, number]) {
  const c = new PerspectiveCamera(35, 1, 0.1, 100);
  c.position.set(...at);
  c.lookAt(0, 0, 0);
  c.updateMatrixWorld();
  return c;
}

describe("markerScreen", () => {
  test("marker facing the camera at the centre → box centre, visible", () => {
    const p = markerScreen(new Vector3(0, 0, 1), camera([0, 0, 4]), 600, 400);
    expect(p.x).toBeCloseTo(300);
    expect(p.y).toBeCloseTo(200);
    expect(p.visible).toBe(true);
  });

  test("y grows downward in CSS pixels", () => {
    const up = markerScreen(new Vector3(0, 0.5, 0.866), camera([0, 0, 4]), 600, 400);
    expect(up.y).toBeLessThan(200);
  });

  test("far side or near the limb (dot(normal, view) < 0.15) → not visible", () => {
    expect(markerScreen(new Vector3(0, 0, -1), camera([0, 0, 4]), 600, 400).visible).toBe(false);
    // Past the horizon seen from (0, 0, 4): dot(normal, view) ≈ −0.24.
    expect(markerScreen(new Vector3(1, 0, 0), camera([0, 0, 4]), 600, 400).visible).toBe(false);
  });
});

describe("markerScreen: the 0.15 facing threshold", () => {
  // Camera at (0, 0, 4); point (sin t, 0, cos t) on the unit globe, u = cos t:
  // dot(normal, view) = (4u − 1) / √(17 − 8u). Find u where it equals 0.15 by bisection.
  const facing = (u: number) => (4 * u - 1) / Math.sqrt(17 - 8 * u);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (facing(mid) < MIN_FACING) lo = mid;
    else hi = mid;
  }
  const at = (u: number) => new Vector3(Math.sqrt(1 - u * u), 0, u);

  test("just above the threshold → visible, just below → hidden", () => {
    expect(facing(hi + 0.002)).toBeGreaterThan(0.15);
    expect(facing(lo - 0.002)).toBeLessThan(0.15);
    expect(markerScreen(at(hi + 0.002), camera([0, 0, 4]), 600, 400).visible).toBe(true);
    expect(markerScreen(at(lo - 0.002), camera([0, 0, 4]), 600, 400).visible).toBe(false);
  });
});

describe("placeCallout (label at +48, −32 from the marker; flip and clamp)", () => {
  const size = { width: 300, height: 44 };
  const bounds = { left: 8, top: 8, right: 900, bottom: 800 };

  test("room on the right → label right of the marker, leader up-right", () => {
    const p = placeCallout({ x: 100, y: 200 }, size, bounds);
    expect(p).toMatchObject({ left: 148, top: 146, flipped: false });
    expect(p.line.length).toBeCloseTo(57.69, 2);
    expect(p.line.angle).toBeCloseTo(-33.69, 2);
  });

  test("label would cross the right edge → flips to the left of the marker", () => {
    const p = placeCallout({ x: 700, y: 200 }, size, bounds);
    expect(p).toMatchObject({ left: 352, top: 146, flipped: true });
    // Leader ends at the label's right edge: (652, 168), up-left.
    expect(p.line.length).toBeCloseTo(57.69, 2);
    expect(p.line.angle).toBeCloseTo(-146.31, 2);
  });

  test("clamped vertically inside the bounds; the leader still reaches the label", () => {
    const top = placeCallout({ x: 100, y: 20 }, size, bounds);
    expect(top.top).toBe(8);
    expect(top.line.length).toBeCloseTo(Math.hypot(48, 10), 2); // anchor (148, 30)
    expect(placeCallout({ x: 100, y: 830 }, size, bounds).top).toBe(800 - 44);
  });

  test("no room on either side → clamped to the bounds, never off-screen", () => {
    const p = placeCallout({ x: 450, y: 200 }, { width: 880, height: 44 }, bounds);
    expect(p.left).toBeGreaterThanOrEqual(8);
    expect(p.left + 880).toBeLessThanOrEqual(900);
  });

  test("no three.js import: the hero (initial bundle) uses it, three must stay in the lazy globe", () => {
    const source = readFileSync("components/globe/callout-placement.ts", "utf8");
    // from "three" · import "three" · import("three") · require("three"), and three/... subpaths.
    const THREE = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']three(?:\/[^"']*)?["']/;
    expect(source).not.toMatch(THREE);
    for (const bad of ['import "three";', "import('three')", 'require("three")', 'import { X } from "three/src/x"'])
      expect(bad, bad).toMatch(THREE);
    expect('import { x } from "three-stdlib-free"').not.toMatch(THREE);
  });

  test("bounds unknown (not laid out yet) → the default offset", () => {
    expect(placeCallout({ x: 100, y: 200 }, size, null)).toMatchObject({ left: 148, top: 146, flipped: false });
  });
});
