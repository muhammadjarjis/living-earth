import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { detectRenderMode, useRenderMode } from "../components/hero/useRenderMode";

/** webgl: the browser has the WebGL 2 API (three r187 needs WebGL 2; WebGL 1 alone → static). */
function stubDevice({ webgl, reduce, memory, cores }: { webgl: boolean; reduce?: boolean; memory?: number; cores: number }) {
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
  vi.stubGlobal("WebGL2RenderingContext", webgl ? function WebGL2RenderingContext() {} : undefined);
  if (reduce !== undefined) {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce") }));
  }
  vi.stubGlobal("navigator", { ...navigator, deviceMemory: memory, hardwareConcurrency: cores });
  return getContext;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("detectRenderMode", () => {
  test("no WebGL → static", () => {
    stubDevice({ webgl: false, reduce: false, memory: 8, cores: 8 });
    expect(detectRenderMode()).toBe("static");
  });

  test("WebGL 2, strong device → full, without creating a context (a probe context costs a long task)", () => {
    const getContext = stubDevice({ webgl: true, reduce: false, memory: 8, cores: 8 });
    expect(detectRenderMode()).toBe("full");
    expect(getContext).not.toHaveBeenCalled();
  });

  test("WebGL 1 only → static (three r187 needs WebGL 2)", () => {
    stubDevice({ webgl: false, reduce: false, memory: 8, cores: 8 });
    vi.stubGlobal("WebGLRenderingContext", function WebGLRenderingContext() {});
    expect(detectRenderMode()).toBe("static");
  });

  test("prefers-reduced-motion → lite", () => {
    stubDevice({ webgl: true, reduce: true, memory: 8, cores: 8 });
    expect(detectRenderMode()).toBe("lite");
  });

  test("weak device → lite; missing matchMedia and deviceMemory do not throw", () => {
    stubDevice({ webgl: true, cores: 2 });
    vi.stubGlobal("matchMedia", undefined);
    expect(detectRenderMode()).toBe("lite");
  });
});

test("server render → null (mode unknown), so the server never guesses", () => {
  function Probe() {
    return <p>{String(useRenderMode())}</p>;
  }
  expect(renderToString(<Probe />)).toBe("<p>null</p>");
});
