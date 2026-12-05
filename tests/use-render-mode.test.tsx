import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { detectRenderMode, useRenderMode } from "../components/hero/useRenderMode";

function stubDevice({ webgl, reduce, memory, cores }: { webgl: boolean; reduce?: boolean; memory?: number; cores: number }) {
  const loseContext = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((() =>
    webgl ? { getExtension: () => ({ loseContext }) } : null) as unknown) as HTMLCanvasElement["getContext"]);
  if (reduce !== undefined) {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce") }));
  }
  vi.stubGlobal("navigator", { ...navigator, deviceMemory: memory, hardwareConcurrency: cores });
  return loseContext;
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

  test("WebGL, strong device → full, and the test context is released", () => {
    const loseContext = stubDevice({ webgl: true, reduce: false, memory: 8, cores: 8 });
    expect(detectRenderMode()).toBe("full");
    expect(loseContext).toHaveBeenCalled();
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
