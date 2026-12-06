import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Font swaps must not move the layout (CLS). Read from app/layout.tsx, one block per localFont().
const src = readFileSync(join(__dirname, "..", "app", "layout.tsx"), "utf8");
const blocks = src
  .split("localFont(")
  .slice(1)
  .map((b) => b.slice(0, b.indexOf("});")));
const font = (variable: string) => {
  const b = blocks.find((x) => x.includes(`variable: "${variable}"`));
  if (!b) throw new Error(`no localFont with ${variable}`);
  return b;
};

describe("next/font settings (CLS)", () => {
  test("three local fonts", () => {
    expect(blocks).toHaveLength(3);
  });

  test("Instrument Serif (headline): swap, with metrics-adjusted Times New Roman fallback", () => {
    const b = font("--font-instrument-serif");
    expect(b).toMatch(/display: "swap"/);
    expect(b).toMatch(/adjustFontFallback: "Times New Roman"/);
  });

  test("Hanken Grotesk (body): optional — no late swap; Arial-adjusted fallback if it is not in time", () => {
    const b = font("--font-hanken-grotesk");
    expect(b).toMatch(/display: "optional"/);
    expect(b).toMatch(/adjustFontFallback: "Arial"/);
  });

  test("JetBrains Mono: optional, and a real monospace fallback (Arial metrics would change the wrap)", () => {
    const b = font("--font-jetbrains-mono");
    expect(b).toMatch(/display: "optional"/);
    expect(b).toMatch(/adjustFontFallback: false/);
    expect(b).toMatch(/fallback: \["ui-monospace", "SF Mono", "Menlo"/);
  });
});
