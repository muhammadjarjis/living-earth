import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const css = readFileSync("app/globals.css", "utf8");

/** Text of every `@media (prefers-reduced-motion: no-preference) { … }` block (brace-matched). */
function noPreferenceBlocks(source: string): string[] {
  const blocks: string[] = [];
  const re = /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{/g;
  for (let m = re.exec(source); m; m = re.exec(source)) {
    let depth = 1;
    let i = re.lastIndex;
    for (; i < source.length && depth > 0; i++) depth += source[i] === "{" ? 1 : source[i] === "}" ? -1 : 0;
    blocks.push(source.slice(re.lastIndex, i - 1));
  }
  return blocks;
}

describe("globals.css: motion only without prefers-reduced-motion", () => {
  test("the headline intro animation sits inside the no-preference guard", () => {
    const guarded = noPreferenceBlocks(css).join("\n");
    expect(guarded).toMatch(/\.hero-rise\s*\{[^}]*animation:/);
  });

  test("no animation or transition declared outside that guard", () => {
    let unguarded = css;
    for (const block of noPreferenceBlocks(css)) unguarded = unguarded.replace(block, "");
    expect(unguarded).not.toMatch(/\banimation\s*:/);
    expect(unguarded).not.toMatch(/\btransition\s*:/);
  });
});
