import { useRef } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LazyMount } from "../components/lazy/LazyMount";
import { useNearViewport } from "../components/lazy/useNearViewport";

type Fire = (entries: Partial<IntersectionObserverEntry>[]) => void;

let observers: { fire: Fire; options?: IntersectionObserverInit; disconnect: ReturnType<typeof vi.fn> }[] = [];

function stubObserver() {
  observers = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      disconnect = vi.fn();
      observe = vi.fn();
      unobserve = vi.fn();
      constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        observers.push({
          options,
          disconnect: this.disconnect,
          fire: (entries) =>
            act(() => cb(entries as IntersectionObserverEntry[], this as unknown as IntersectionObserver)),
        });
      }
    },
  );
}

const last = () => observers[observers.length - 1];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LazyMount", () => {
  beforeEach(stubObserver);

  test("children are not rendered before the observer fires", () => {
    render(
      <LazyMount minHeight="80vh">
        <p>inside</p>
      </LazyMount>,
    );
    expect(screen.queryByText("inside")).toBeNull();
    expect(last().options?.rootMargin).toBe("600px 0px");
  });

  test("rendered after isIntersecting, and stays after it leaves", () => {
    render(
      <LazyMount minHeight="80vh">
        <p>inside</p>
      </LazyMount>,
    );
    last().fire([{ isIntersecting: true }]);
    expect(screen.getByText("inside")).toBeTruthy();
    last().fire([{ isIntersecting: false }]);
    expect(screen.getByText("inside")).toBeTruthy();
  });

  test("the observer disconnects once it fires with keep, and on unmount", () => {
    const { unmount } = render(
      <LazyMount minHeight="80vh">
        <p>inside</p>
      </LazyMount>,
    );
    const first = last();
    first.fire([{ isIntersecting: true }]);
    expect(first.disconnect).toHaveBeenCalled();

    render(
      <LazyMount minHeight="10px">
        <p>other</p>
      </LazyMount>,
    );
    const second = last();
    unmount();
    cleanup();
    expect(second.disconnect).toHaveBeenCalled();
  });

  test("the placeholder keeps style.minHeight and the id", () => {
    const { container } = render(
      <LazyMount minHeight="80vh" id="explore">
        <p>inside</p>
      </LazyMount>,
    );
    const box = container.firstElementChild as HTMLElement;
    expect(box.style.minHeight).toBe("80vh");
    expect(box.id).toBe("explore");
    last().fire([{ isIntersecting: true }]);
    expect(box.style.minHeight).toBe("80vh");
  });
});

describe("useNearViewport with keep: false", () => {
  beforeEach(stubObserver);

  function Probe() {
    const ref = useRef<HTMLDivElement>(null);
    const near = useNearViewport(ref, { margin: "0px", keep: false });
    return <div ref={ref}>{near ? "near" : "far"}</div>;
  }

  test("two queued entries: the latest wins", () => {
    render(<Probe />);
    last().fire([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(screen.getByText("near")).toBeTruthy();
    last().fire([{ isIntersecting: true }, { isIntersecting: false }]);
    expect(screen.getByText("far")).toBeTruthy();
  });
});

describe("LazyMount without IntersectionObserver", () => {
  test("children render at once", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    render(
      <LazyMount minHeight="80vh">
        <p>inside</p>
      </LazyMount>,
    );
    expect(screen.getByText("inside")).toBeTruthy();
  });
});
