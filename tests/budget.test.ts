import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { webpSize } from "./webp-size";

const TEXTURES = join(__dirname, "..", "public", "textures");
const FALLBACK = join(__dirname, "..", "public", "fallback", "earth.webp");

describe("texture budget", () => {
  const files = readdirSync(TEXTURES);
  const images = files.filter((f) => f.endsWith(".webp"));

  test("all files in public/textures/ together are under 2,000,000 bytes", () => {
    const total = files.reduce((sum, f) => sum + statSync(join(TEXTURES, f)).size, 0);
    expect(total).toBeLessThan(2_000_000);
  });

  test("textures are WebP only, with credits next to them", () => {
    expect(images.length).toBeGreaterThan(0);
    expect(files.filter((f) => !f.endsWith(".webp"))).toEqual(["CREDITS.md"]);
  });

  test.each(images)("%s is at most 4096 px wide and 2:1 equirectangular", (f) => {
    const { width, height } = webpSize(join(TEXTURES, f));
    expect(width).toBeLessThanOrEqual(4096);
    expect(width).toBe(height * 2);
  });

  test("fallback still is a WebP of at most 300 KB", () => {
    expect(statSync(FALLBACK).size).toBeLessThanOrEqual(300_000);
    expect(webpSize(FALLBACK).width).toBeGreaterThan(0);
  });
});
