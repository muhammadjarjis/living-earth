// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// Hansen/GFW measure tree cover loss, which is not the same as deforestation (plan v2, copy rules).
const ROOT = process.cwd();

const files = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? files(p) : [p];
      })
    : [];

test('no "deforestation" in app/, components/, lib/ or public/data/*.json', () => {
  const scanned = [
    ...files(join(ROOT, "app")),
    ...files(join(ROOT, "components")),
    ...files(join(ROOT, "lib")),
    ...files(join(ROOT, "public/data")).filter((f) => f.endsWith(".json")),
  ];
  expect(scanned.length).toBeGreaterThan(0);
  const offenders = scanned.filter((f) => /deforestation/i.test(readFileSync(f, "utf8")));
  expect(offenders).toEqual([]);
});

test('credits and story chapters say "tree cover loss" when they mention forests', () => {
  for (const rel of ["lib/credits.ts", "lib/story/chapters.ts"]) {
    const path = join(ROOT, rel);
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    if (/forest/i.test(text)) expect(text, rel).toMatch(/tree cover loss/i);
  }
});
