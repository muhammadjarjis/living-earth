import { describe, expect, test } from "vitest";
import { chooseRenderMode } from "../lib/render-mode";

describe("chooseRenderMode", () => {
  test("no WebGL → static", () => {
    expect(chooseRenderMode({ webgl: false, reducedMotion: false })).toBe("static");
  });

  test("reduced motion → lite", () => {
    expect(chooseRenderMode({ webgl: true, reducedMotion: true })).toBe("lite");
  });

  test("low memory or few cores → lite", () => {
    expect(chooseRenderMode({ webgl: true, reducedMotion: false, deviceMemoryGb: 2 })).toBe("lite");
    expect(chooseRenderMode({ webgl: true, reducedMotion: false, cores: 2 })).toBe("lite");
  });

  test("capable device → full", () => {
    expect(
      chooseRenderMode({ webgl: true, reducedMotion: false, deviceMemoryGb: 8, cores: 8 }),
    ).toBe("full");
  });

  test("missing memory and cores → full", () => {
    expect(chooseRenderMode({ webgl: true, reducedMotion: false })).toBe("full");
  });
});
