import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CHAPTERS } from "../lib/story/chapters";
import type { RenderMode } from "../lib/types";

const mocks = vi.hoisted(() => ({
  mode: "full" as RenderMode | null,
  reduced: false,
  desktop: false,
  stage: null as null | {
    active: number;
    progress: { current: number };
    reducedMotion: boolean;
    data: { temperature?: unknown; ice?: unknown; forest?: unknown };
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
vi.mock("gsap", () => ({
  gsap: { registerPlugin: mocks.registerPlugin },
  default: { registerPlugin: mocks.registerPlugin },
}));
vi.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: { create: mocks.create } }));

import { StorySection } from "../components/story/StorySection";

const FOREST = {
  region: "Indonesia",
  canopyThresholdPct: 30,
  years: [2001, 2002, 2003],
  lossHa: [500_000, 2_422_066, 1_234_567],
  centroid: { lat: -2, lon: 118 },
};

const CO2 = {
  t: [1958.208, 1959.042, 1959.958, 2026.792],
  ppm: [315.7, 315.6, 316.4, 426.69],
  trend: [315, 315.8, 316.2, 429.98],
  siteChange: { from: 2022.917, to: 2023.5, note: "Observations are from the Maunakea Observatories." },
  latest: { t: 2026.792, ppm: 426.69 },
};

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
  mocks.desktop = false;
  mocks.stage = null;
  mocks.create.mockReset().mockImplementation(() => ({ kill: mocks.kill }));
  mocks.kill.mockReset();
  mocks.load.mockReset().mockImplementation((key: string) => {
    const fixtures: Record<string, unknown> = {
      temperature: { meta: TEMP_META, cells: new Uint8Array() },
      ice: ICE,
      co2: CO2,
      forest: FOREST,
    };
    return key in fixtures ? Promise.resolve(fixtures[key]) : new Promise(() => {});
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn((q: string) => ({
      matches: q.includes("reduce") ? mocks.reduced : q.includes("1024") ? mocks.desktop : false,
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
    await waitFor(() =>
      expect(chapter.textContent).toContain("In 1979 it covered 7.05 million km²; in 2026, 4.81 million km²."),
    );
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

  /** Reduced motion / static: an IntersectionObserver stub that reports chapter `i` crossing the middle. */
  const ioAt = (i: number) =>
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(private cb: (e: { isIntersecting: boolean; target: Element }[]) => void) {}
        observe(el: Element) {
          if (el === document.querySelectorAll("#story article")[i] || el.id === "story")
            queueMicrotask(() => act(() => this.cb([{ isIntersecting: true, target: el }])));
        }
        disconnect() {}
      },
    );

  test("chapter 3: CO₂ data loads once chapter 2 is reached; the chart is an image named by its values", async () => {
    render(<StorySection />);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
    expect(mocks.load).not.toHaveBeenCalledWith("co2");
    const second = mocks.create.mock.calls[1][0] as { onUpdate: (s: { progress: number }) => void };
    act(() => second.onUpdate({ progress: 0.1 }));
    const chart = await screen.findByRole("img", { name: /316\.0 ppm.*426\.7 ppm/ });
    expect(document.querySelectorAll("#story article")[2].contains(chart)).toBe(true);
    expect(chart.textContent).toContain("Maunakea");
  });

  test("chapter 3: reduced motion and static mode draw the whole line", async () => {
    ioAt(2);
    mocks.reduced = true;
    render(<StorySection />);
    await screen.findByRole("img", { name: /426\.7 ppm/ });
    const d = document.querySelector("[data-testid=co2-ppm]")!.getAttribute("d")!;
    expect(d.match(/[ML]/g)).toHaveLength(4);
    cleanup();
    mocks.reduced = false;
    mocks.mode = "static";
    render(<StorySection />);
    await screen.findByRole("img", { name: /426\.7 ppm/ });
    expect(document.querySelector("[data-testid=co2-ppm]")!.getAttribute("d")!.match(/[ML]/g)).toHaveLength(4);
  });

  test("a failed chapter shows the §13 message in small muted text", async () => {
    mocks.load.mockImplementation(() => Promise.reject(new Error("x")));
    render(<StorySection />);
    const msgs = await screen.findAllByText("This chapter's data could not be loaded.");
    expect(msgs[0].className).toContain("text-sm");
  });

  test("chapter 3: the line follows the scroll only on desktop (sticky text); mobile draws it whole", async () => {
    const reach = async () => {
      await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
      const third = mocks.create.mock.calls[2][0] as { onUpdate: (s: { progress: number }) => void };
      act(() => third.onUpdate({ progress: 0 }));
      await screen.findByRole("img", { name: /426\.7 ppm/ });
      await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));
      return document.querySelector("[data-testid=co2-ppm]")!.getAttribute("d")!.match(/[ML]/g)?.length ?? 0;
    };
    render(<StorySection />);
    expect(await reach()).toBe(4);
    cleanup();
    mocks.create.mockClear();
    mocks.desktop = true;
    render(<StorySection />);
    expect(await reach()).toBeLessThan(4);
  });

  test("chapter 4: bar chart named by its peak, a hidden year/loss table, every bar under reduced motion", async () => {
    ioAt(3);
    mocks.reduced = true;
    render(<StorySection />);
    const chart = await screen.findByRole("img", { name: /tree cover loss.*2001.*2003.*2002: 2\.4 Mha/i });
    const chapter = document.querySelectorAll("#story article")[3];
    expect(chapter.contains(chart)).toBe(true);
    expect(chart.querySelectorAll("[data-testid=forest-bar]")).toHaveLength(3);
    const table = chapter.querySelector("table")!;
    expect(table.className).toContain("sr-only");
    expect(table.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(screen.getByRole("columnheader", { name: "Tree cover loss (ha)" })).toBeTruthy();
    expect(chapter.textContent!.toLowerCase()).not.toContain("deforestation");
    expect(mocks.stage!.data.forest).toBeTruthy();
  });

  test("chapter 4: on desktop the bars appear with the scroll", async () => {
    mocks.desktop = true;
    render(<StorySection />);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
    const fourth = mocks.create.mock.calls[3][0] as { onUpdate: (s: { progress: number }) => void };
    act(() => fourth.onUpdate({ progress: 0 }));
    const chart = await screen.findByRole("img", { name: /tree cover loss/i });
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));
    expect(chart.querySelectorAll("[data-testid=forest-bar]")).toHaveLength(0);
    act(() => fourth.onUpdate({ progress: 0.75 }));
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));
    expect(chart.querySelectorAll("[data-testid=forest-bar]")).toHaveLength(3);
  });

  test("the stage and ScrollTriggers wait until the section is in view (no WebGL work at page load)", async () => {
    const observers: { cb: (e: { isIntersecting: boolean; target: Element }[]) => void; els: Element[] }[] = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        els: Element[] = [];
        constructor(public cb: (e: { isIntersecting: boolean; target: Element }[]) => void) {
          observers.push(this);
        }
        observe(el: Element) {
          this.els.push(el);
        }
        disconnect() {}
      },
    );
    render(<StorySection />);
    await flush();
    expect(screen.queryByTestId("story-stage")).toBeNull();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
    const section = document.getElementById("story")!;
    const o = observers.find((x) => x.els.includes(section))!;
    act(() => o.cb([{ isIntersecting: true, target: section }]));
    expect(screen.getByTestId("story-stage")).toBeTruthy();
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
  });
});
