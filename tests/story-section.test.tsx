import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CHAPTERS } from "../lib/story/chapters";
import type { RenderMode } from "../lib/types";

const mocks = vi.hoisted(() => ({
  mode: "full" as RenderMode | null,
  reduced: false,
  stage: null as null | {
    active: number;
    progress: { current: number };
    reducedMotion: boolean;
    data: { temperature?: unknown; ice?: unknown };
    onDecade?: (i: number) => void;
    onIceYear?: (i: number) => void;
  },
  load: vi.fn(),
  create: vi.fn(),
  kill: vi.fn(),
  registerPlugin: vi.fn(),
}));

vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => mocks.mode }));
// next/dynamic(() => import("…/StoryStage")) → a stub that records its props.
vi.mock("next/dynamic", () => ({
  default: () =>
    function StageStub(props: NonNullable<typeof mocks.stage>) {
      mocks.stage = props;
      return <div data-testid="story-stage" />;
    },
}));
vi.mock("../lib/history/load", () => ({ loadHistory: mocks.load }));
vi.mock("gsap", () => ({ gsap: { registerPlugin: mocks.registerPlugin }, default: { registerPlugin: mocks.registerPlugin } }));
vi.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: { create: mocks.create } }));

import { StorySection } from "../components/story/StorySection";

const ICE = {
  years: [1979, 2026],
  extentMkm2: [7.05, 4.81],
  stepDeg: 1,
  startLonDeg: -180,
  edgeLatDeg: [Array(360).fill(70), Array(360).fill(80)],
};

const TEMP_META = {
  decades: ["1880s", "1890s", "2020s (to 2026)"],
  startYears: [1880, 1890, 2020],
  width: 180,
  height: 90,
  cellDeg: 2,
  baseline: "1951–1980",
  scale: 0.1,
  nodata: -128,
  lastYear: 2026,
  lastMonth: 10,
  globalMeanC: [null, -0.25, 1.09],
  file: "temperature.bin",
};

beforeEach(() => {
  mocks.mode = "full";
  mocks.reduced = false;
  mocks.stage = null;
  mocks.create.mockReset().mockImplementation(() => ({ kill: mocks.kill }));
  mocks.kill.mockReset();
  mocks.load.mockReset().mockImplementation((key: string) =>
    key === "temperature"
      ? Promise.resolve({ meta: TEMP_META, cells: new Uint8Array() })
      : key === "ice"
        ? Promise.resolve(ICE)
        : new Promise(() => {}),
  );
  vi.stubGlobal(
    "matchMedia",
    vi.fn((q: string) => ({
      matches: q.includes("reduce") ? mocks.reduced : false,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const flush = () => act(async () => {});

describe("StorySection", () => {
  test("section, heading and all four chapters' text are in the DOM before any scroll", () => {
    render(<StorySection />);
    const section = document.getElementById("story")!;
    expect(section.getAttribute("aria-labelledby")).toBe("story-title");
    expect(screen.getByRole("heading", { level: 2, name: "How we got here" })).toBeTruthy();
    for (const c of CHAPTERS) {
      expect(screen.getByRole("heading", { level: 3, name: c.title })).toBeTruthy();
      expect(screen.getByText(c.kicker)).toBeTruthy();
    }
    expect(document.querySelectorAll("#story article")).toHaveLength(4);
  });

  test("full mode: one ScrollTrigger per chapter, progress written to a ref (0..4)", async () => {
    render(<StorySection />);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
    expect(mocks.registerPlugin).toHaveBeenCalled();
    expect(screen.getByTestId("story-stage")).toBeTruthy();
    const third = mocks.create.mock.calls[2][0] as { onUpdate: (s: { progress: number }) => void };
    act(() => third.onUpdate({ progress: 0.5 }));
    expect(mocks.stage!.progress.current).toBe(2.5);
    expect(mocks.stage!.active).toBe(2);
  });

  test("reduced motion: no ScrollTrigger, the stage is told to jump", async () => {
    mocks.reduced = true;
    render(<StorySection />);
    await flush();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.stage!.reducedMotion).toBe(true);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
  });

  test("static mode: no stage, no ScrollTrigger, all four chapters render", async () => {
    mocks.mode = "static";
    render(<StorySection />);
    await flush();
    expect(screen.queryByTestId("story-stage")).toBeNull();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
  });

  test("unmount kills every ScrollTrigger", async () => {
    const { unmount } = render(<StorySection />);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
    unmount();
    expect(mocks.kill).toHaveBeenCalledTimes(4);
  });

  test("a GSAP load failure leaves the chapters readable and throws nothing", async () => {
    mocks.registerPlugin.mockImplementationOnce(() => {
      throw new Error("chunk load failed");
    });
    render(<StorySection />);
    await flush();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
  });

  test("chapter 1: data loads on mount; its text shows the computed numbers, never a placeholder", async () => {
    render(<StorySection />);
    const chapter = document.querySelector("#story article")!;
    expect(chapter.textContent).not.toContain("{");
    await waitFor(() => expect(chapter.textContent).toContain("+1.1 °C"));
    expect(mocks.load).toHaveBeenCalledWith("temperature");
    expect(chapter.textContent).toContain("−0.3 °C");
    expect(chapter.querySelector("[data-testid=temperature-legend]")!.textContent).toMatch(/−2.*\+3 °C.*No data/);
    expect(chapter.textContent).not.toContain("{");
    expect(mocks.stage!.data.temperature).toBeTruthy();
  });

  test("chapter 1: a failed load says so and gives the stage no layer data", async () => {
    mocks.load.mockImplementation((key: string) =>
      key === "temperature" ? Promise.reject(new Error("history_unavailable:temperature")) : new Promise(() => {}),
    );
    render(<StorySection />);
    await screen.findByText("This chapter's data could not be loaded.");
    expect(mocks.stage!.data.temperature).toBeUndefined();
  });

  test("decade counter follows the stage; reduced motion shows the last decade", async () => {
    render(<StorySection />);
    await waitFor(() => expect(mocks.stage!.data.temperature).toBeTruthy());
    expect(screen.getByTestId("story-decade").textContent).toBe("1880s · no global mean");
    act(() => mocks.stage!.onDecade!(1));
    expect(screen.getByTestId("story-decade").textContent).toBe("1890s · −0.3 °C");
    cleanup();
    mocks.reduced = true;
    render(<StorySection />);
    await waitFor(() => expect(screen.getByTestId("story-decade").textContent).toBe("2020s (to 2026) · +1.1 °C"));
  });

  test("chapter 2: ice copy and year label (latest year under reduced motion)", async () => {
    mocks.reduced = true;
    render(<StorySection />);
    const chapter = document.querySelectorAll("#story article")[1];
    await waitFor(() => expect(chapter.textContent).toContain("In 1979 it covered 7.05 million km²; in 2026, 4.81 million km²."));
    expect(mocks.stage!.data.ice).toBeTruthy();
    // reduced motion: active comes from the IntersectionObserver; label only while chapter 2 is active
    expect(screen.queryByTestId("story-year")).toBeNull();
  });

  test("chapter 2: year label follows the stage while chapter 2 is active", async () => {
    render(<StorySection />);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
    const second = mocks.create.mock.calls[1][0] as { onUpdate: (s: { progress: number }) => void };
    act(() => second.onUpdate({ progress: 0.1 }));
    await waitFor(() => expect(mocks.stage!.data.ice).toBeTruthy());
    expect(screen.getByTestId("story-year").textContent).toBe("1979September extent: 7.05 million km²");
    act(() => mocks.stage!.onIceYear!(1));
    expect(screen.getByTestId("story-year").textContent).toBe("2026September extent: 4.81 million km²");
    expect(screen.queryByTestId("story-decade")).toBeNull();
  });
});
