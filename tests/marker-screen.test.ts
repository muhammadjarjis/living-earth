import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { markerScreen } from "../components/globe/marker-screen";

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
    // On the limb: normal ⟂ view direction.
    expect(markerScreen(new Vector3(1, 0, 0), camera([0, 0, 4]), 600, 400).visible).toBe(false);
  });
});
