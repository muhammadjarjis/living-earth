// @vitest-environment node
import { describe, expect, test } from "vitest";
import { lerpPose, poseAt, poseToPosition, type CameraPose } from "../lib/story/camera";
import { CHAPTERS } from "../lib/story/chapters";

const a: CameraPose = { lat: 0, lon: 170, distance: 3 };
const b: CameraPose = { lat: 0, lon: -170, distance: 3 };
const between = (x: number, p: number, q: number) => x > Math.min(p, q) && x < Math.max(p, q);

describe("lerpPose", () => {
  test("longitude goes the short way across ±180°, never through 0", () => {
    const lon = lerpPose(a, b, 0.5).lon;
    expect(Math.abs(Math.abs(lon) - 180)).toBeLessThan(1e-9);
    expect(lerpPose(a, b, 0.25).lon).toBeCloseTo(175);
    expect(lerpPose(a, b, 0.75).lon).toBeCloseTo(-175);
  });

  test("t = 0 gives a, t = 1 gives b; result lon is in (−180, 180]", () => {
    expect(lerpPose(a, b, 0)).toEqual(a);
    expect(lerpPose(a, b, 1)).toEqual(b);
    expect(lerpPose({ lat: 0, lon: -170, distance: 3 }, { lat: 0, lon: 170, distance: 3 }, 0.5).lon).toBe(180);
  });

  test("latitude and distance are linear", () => {
    const p = lerpPose({ lat: 10, lon: 0, distance: 2 }, { lat: 30, lon: 0, distance: 4 }, 0.5);
    expect(p.lat).toBeCloseTo(20);
    expect(p.distance).toBeCloseTo(3);
  });
});

describe("poseAt", () => {
  test("inside a chapter the camera rests at its pose", () => {
    expect(poseAt(0)).toEqual(CHAPTERS[0].pose);
    expect(poseAt(0.5)).toEqual(CHAPTERS[0].pose);
    expect(poseAt(1)).toEqual(CHAPTERS[1].pose);
    expect(poseAt(1.6)).toEqual(CHAPTERS[1].pose);
  });

  test("in the last 25 % of a chapter it moves toward the next pose", () => {
    const p = poseAt(0.9);
    const [c0, c1] = [CHAPTERS[0].pose, CHAPTERS[1].pose];
    expect(between(p.lat, c0.lat, c1.lat)).toBe(true);
    expect(between(p.distance, c0.distance, c1.distance)).toBe(true);
  });

  test("clamps below 0 and above N to the first and last poses", () => {
    expect(poseAt(-1)).toEqual(CHAPTERS[0].pose);
    expect(poseAt(99)).toEqual(CHAPTERS[CHAPTERS.length - 1].pose);
    expect(poseAt(CHAPTERS.length)).toEqual(CHAPTERS[CHAPTERS.length - 1].pose);
  });
});

test("poseToPosition is a point at the pose's distance from the centre", () => {
  const [x, y, z] = poseToPosition({ lat: 78, lon: -40, distance: 2.6 });
  expect(Math.hypot(x, y, z)).toBeCloseTo(2.6);
});
