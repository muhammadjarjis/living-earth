// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { expect, test } from "vitest";

const DATA = join(process.cwd(), "public/data");
const BUDGET = 500_000; // bytes gzip, all historical data together (plan v2, Global Constraints)

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

test("public/data/ stays under 500,000 bytes gzip in total", () => {
  const all = files(DATA);
  expect(all.length).toBeGreaterThan(0); // sources.json at least
  const total = all.reduce((sum, f) => sum + gzipSync(readFileSync(f)).length, 0);
  expect(total).toBeLessThan(BUDGET);
});
