// @vitest-environment node
import { expect, test } from "vitest";
import { CHAPTERS, INTRO_POSE } from "../lib/story/chapters";

test("four chapters in the order temperature, ice, co2, forest", () => {
  expect(CHAPTERS.map((c) => c.id)).toEqual(["temperature", "ice", "co2", "forest"]);
});

test("every pose (and the intro) is within 1.6–4 radii, with a valid lat/lon", () => {
  for (const p of [INTRO_POSE, ...CHAPTERS.map((c) => c.pose)]) {
    expect(p.distance).toBeGreaterThanOrEqual(1.6);
    expect(p.distance).toBeLessThanOrEqual(4);
    expect(Math.abs(p.lat)).toBeLessThanOrEqual(90);
    expect(p.lon).toBeGreaterThan(-180);
    expect(p.lon).toBeLessThanOrEqual(180);
  }
});

test("DESIGN.md §13 copy: kickers, titles, and placeholders for every number", () => {
  expect(CHAPTERS.map((c) => c.kicker)).toEqual(["1 · Temperature", "2 · Sea ice", "3 · Carbon dioxide", "4 · Forests"]);
  expect(CHAPTERS[3].title).toBe("Tree cover loss in Indonesia");
  const text = CHAPTERS.map((c) => [...c.paragraphs, c.note].join(" ")).join(" ");
  for (const ph of ["{firstMean}", "{lastMean}", "{iceExtentFirst}", "{iceExtentLast}", "{ppmNow}", "{lossPeakYear}", "{lossPeak}"])
    expect(text).toContain(ph);
  expect(text).not.toMatch(/\d\.\d/); // no hard-coded data numbers
});

test("no chapter text says deforestation", () => {
  expect(JSON.stringify(CHAPTERS)).not.toMatch(/deforestation/i);
});
