import { describe, expect, test, vi } from "vitest";
import { glFactory } from "../components/globe/renderer";

describe("glFactory: R3F renderer that falls back instead of crashing", () => {
  test("no WebGL 2 context (blocklisted GPU, lost device) → onFail, and a renderer that never comes (no throw)", async () => {
    const canvas = document.createElement("canvas");
    const getContext = vi.spyOn(canvas, "getContext").mockReturnValue(null);
    const onFail = vi.fn();
    const result = glFactory(onFail)({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    expect(getContext).toHaveBeenCalledWith("webgl2", expect.objectContaining({ antialias: true, alpha: true }));
    expect(onFail).toHaveBeenCalledOnce();
    expect(result).toBeInstanceOf(Promise);
    const settled = await Promise.race([result.then(() => "settled", () => "settled"), new Promise((r) => setTimeout(() => r("pending"), 20))]);
    expect(settled).toBe("pending");
  });

  test("asks for the context three would ask for (same attributes, so rendering is unchanged)", () => {
    const canvas = document.createElement("canvas");
    const getContext = vi.spyOn(canvas, "getContext").mockReturnValue(null);
    glFactory(() => {})({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    expect(getContext.mock.calls[0][1]).toEqual({
      alpha: true,
      depth: true,
      stencil: false,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: false,
    });
  });
});
