import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// next/font fallback metrics (size-adjust, ascent/descent overrides) keep the font swap from
// moving text (CLS). Stated per font, so a new font cannot silently go without.
test("every next/font/local font sets adjustFontFallback", () => {
  const src = readFileSync(join(__dirname, "..", "app", "layout.tsx"), "utf8");
  const fonts = src.split("localFont(").slice(1);
  expect(fonts.length).toBe(3);
  for (const f of fonts) expect(f.slice(0, f.indexOf("});"))).toMatch(/adjustFontFallback: "(Arial|Times New Roman)"/);
});
