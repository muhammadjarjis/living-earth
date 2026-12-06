import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { afterFirstPaint } from "../components/hero/after-first-paint";

let frames: FrameRequestCallback[];
let idles: { cb: () => void; timeout?: number }[];

beforeEach(() => {
  frames = [];
  idles = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    frames[id - 1] = () => {};
  });
  vi.stubGlobal("requestIdleCallback", (cb: () => void, o?: { timeout?: number }) => idles.push({ cb, timeout: o?.timeout }));
  vi.stubGlobal("cancelIdleCallback", (id: number) => {
    idles[id - 1].cb = () => {};
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("afterFirstPaint", () => {
  test("waits for a frame, then for idle time (with a timeout so it always runs)", () => {
    const cb = vi.fn();
    afterFirstPaint(cb);
    expect(idles).toHaveLength(0); // not before the first frame
    frames[0](0);
    expect(cb).not.toHaveBeenCalled();
    expect(idles).toHaveLength(1);
    expect(idles[0].timeout).toBeGreaterThan(0);
    idles[0].cb();
    expect(cb).toHaveBeenCalledOnce();
  });

  test("cancel before the frame or before idle → never runs", () => {
    const a = vi.fn();
    afterFirstPaint(a)();
    frames[0](0);
    expect(idles).toHaveLength(0);

    const b = vi.fn();
    const cancel = afterFirstPaint(b);
    frames[1](0);
    cancel();
    idles[0].cb();
    expect(b).not.toHaveBeenCalled();
  });

  test("no requestIdleCallback (Safari) → a timer after the frame", () => {
    vi.stubGlobal("requestIdleCallback", undefined);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const cb = vi.fn();
    afterFirstPaint(cb);
    frames[0](0);
    expect(cb).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(cb).toHaveBeenCalledOnce();
  });
});
