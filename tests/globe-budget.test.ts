import { describe, expect, test } from "vitest";
import { MAX_FIRES } from "../lib/data/firms";
import { globeBudget, SMALL_SCREEN } from "../lib/globe-budget";

describe("globeBudget: texture size and fire cap (main-thread work on load)", () => {
  test("full mode on a large screen → 4096 textures, all 4,000 fires", () => {
    expect(globeBudget("full", false)).toEqual({ textures: "full", maxFires: MAX_FIRES });
  });

  test("full mode on a small screen → 2048 textures and the lower fire cap (motion unchanged)", () => {
    expect(globeBudget("full", true)).toEqual({ textures: "lite", maxFires: 1000 });
  });

  test("lite mode → 2048 textures and the lower cap at any size", () => {
    expect(globeBudget("lite", false)).toEqual({ textures: "lite", maxFires: 1000 });
    expect(globeBudget("lite", true)).toEqual({ textures: "lite", maxFires: 1000 });
  });

  test("small screen = phones (below the 768 px tablet layout)", () => {
    expect(SMALL_SCREEN).toBe("(max-width: 767.98px)");
  });
});
