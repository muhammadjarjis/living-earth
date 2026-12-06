// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { FOREST_DATASET_VERSION, TREE_COVER_LOSS_CAVEAT } from "../lib/credits";
import type { ForestData } from "../lib/history/types";
import { CHAPTERS } from "../lib/story/chapters";
import { chapterCopy } from "../lib/story/copy";
import { barsShown, forestCopy, formatMha, markerOpacity, ringPlacement } from "../lib/story/forest";

const data: ForestData = {
  region: "Indonesia",
  canopyThresholdPct: 30,
  years: [2001, 2002, 2003, 2004],
  lossHa: [500_000, 2_422_066, 20_000, 1_234_567],
  centroid: { lat: -2, lon: 118 },
};

describe("formatMha", () => {
  test("one decimal in million hectares; tiny values say <0.1", () => {
    expect(formatMha(1_234_567)).toBe("1.2 Mha");
    expect(formatMha(20_000)).toBe("<0.1 Mha");
    expect(formatMha(50_000)).toBe("0.1 Mha");
    expect(formatMha(27_000_000)).toBe("27.0 Mha");
  });
});

describe("forestCopy", () => {
  test("peak is the argmax; first/last are the array ends; total sums every year", () => {
    const c = forestCopy(data);
    expect(c.lossPeakYear).toBe("2002");
    expect(c.lossPeak).toBe("2.4 Mha");
    expect(c.lossFirstYear).toBe("2001");
    expect(c.lossLastYear).toBe("2004");
    expect(c.lossTotal).toBe("4.2 Mha");
    expect(c.threshold).toBe("30");
    expect(c.caveat).toBe(TREE_COVER_LOSS_CAVEAT);
    expect(c.datasetVersion).toBe(FOREST_DATASET_VERSION);
  });

  test("chapter 4 text: tree cover loss, never deforestation, no placeholder left", () => {
    const { paragraphs, note } = chapterCopy(CHAPTERS[3], { forest: data })!;
    const text = [...paragraphs, note].join(" ");
    expect(text).toContain("tree cover");
    expect(text.toLowerCase()).not.toContain("deforestation");
    expect(text).not.toContain("{");
    expect(text).toContain("Canopy density ≥ 30 %.");
    expect(text).toContain("The largest yearly loss was in 2002: 2.4 Mha.");
  });

  test("the dataset version in the copy is the one recorded in sources.json", () => {
    const sources = JSON.parse(readFileSync("public/data/sources.json", "utf8"));
    expect(sources["gfw-tree-cover-loss"].version).toContain(FOREST_DATASET_VERSION);
  });
});

describe("barsShown", () => {
  test("bars appear over chapter 4's rest (p 3..3.75)", () => {
    expect(barsShown(25, 3)).toBe(0);
    expect(barsShown(25, 3.375)).toBe(13);
    expect(barsShown(25, 3.75)).toBe(25);
    expect(barsShown(25, 4)).toBe(25);
    expect(barsShown(25, 1)).toBe(0);
  });
});

describe("marker", () => {
  test("fades in during the camera's move into chapter 4 (p 2.75..3), stays to the end", () => {
    expect(markerOpacity(2.5)).toBe(0);
    expect(markerOpacity(2.875)).toBeCloseTo(0.5);
    expect(markerOpacity(3)).toBe(1);
    expect(markerOpacity(4)).toBe(1);
  });

  test("ring of 6° of arc: centre on the centroid's normal, radius sin 6°, surface at cos 6° (lifted)", () => {
    const r = ringPlacement({ lat: 0, lon: 0 }, 1.003);
    expect(r.position[0]).toBeCloseTo(Math.cos((6 * Math.PI) / 180) * 1.003);
    expect(r.position[1]).toBeCloseTo(0);
    expect(r.position[2]).toBeCloseTo(0);
    expect(r.radius).toBeCloseTo(Math.sin((6 * Math.PI) / 180) * 1.003);
    expect(r.normal).toEqual([1, 0, 0]);
  });
});
