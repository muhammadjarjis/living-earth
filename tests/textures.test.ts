import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { FALLBACK_IMAGE, texturesFor } from "../lib/textures";
import { webpSize } from "./webp-size";

const ROOT = join(__dirname, "..");
const pub = (url: string) => join(ROOT, "public", url);

describe("texturesFor", () => {
  test("full mode uses only the 4096 px pair", () => {
    const t = texturesFor("full");
    for (const url of [t.day, t.night]) {
      expect(url).toMatch(/-4096\.webp$/);
      expect(webpSize(pub(url)).width).toBe(4096);
    }
  });

  test("lite mode uses only the 2048 px pair", () => {
    const t = texturesFor("lite");
    for (const url of [t.day, t.night]) {
      expect(url).toMatch(/-2048\.webp$/);
      expect(webpSize(pub(url)).width).toBe(2048);
    }
  });

  test("the two modes share no file, so one visit never downloads both sizes", () => {
    const full = Object.values(texturesFor("full"));
    const lite = Object.values(texturesFor("lite"));
    expect(full.filter((u) => lite.includes(u))).toEqual([]);
  });

  test("fallback still exists", () => {
    expect(statSync(pub(FALLBACK_IMAGE)).isFile()).toBe(true);
  });
});

describe("texture paths are referenced only through lib/textures.ts", () => {
  const SOURCE_DIRS = ["app", "components", "lib"];
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = join(dir, e.name);
      if (e.isDirectory()) return walk(p);
      return /\.(ts|tsx|css)$/.test(e.name) ? [p] : [];
    });

  test("no other source file names a texture (no preload or hard-coded URL of both sizes)", () => {
    const offenders = SOURCE_DIRS.flatMap((d) => walk(join(ROOT, d)))
      .filter((f) => relative(ROOT, f) !== join("lib", "textures.ts"))
      .filter((f) => /earth-(day|night)-\d+\.webp|\/textures\//.test(readFileSync(f, "utf8")))
      .map((f) => relative(ROOT, f));
    expect(offenders).toEqual([]);
  });
});
