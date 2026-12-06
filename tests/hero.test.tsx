import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { LiveState } from "../lib/live-state";
import type { Fire, Quake, RenderMode } from "../lib/types";

const NOW = Date.UTC(2026, 11, 5, 12, 0);
const minAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

type GlobeProps = {
  mode: RenderMode;
  quakes: Quake[];
  fires: Fire[];
  paused?: boolean;
  onLargestQuakeScreen?: (p: { x: number; y: number; visible: boolean } | null) => void;
  onReady?: () => void;
  onError?: () => void;
};

const mocks = vi.hoisted(() => ({
  mode: "full" as RenderMode | null,
  quakes: { data: null, status: "loading" } as LiveState<Quake>,
  fires: { data: null, status: "loading" } as LiveState<Fire>,
  globe: null as GlobeProps | null,
  /** null: afterFirstPaint runs at once; an array: callbacks wait here until a test runs them. */
  paintQueue: null as (() => void)[] | null,
}));

vi.mock("../components/hero/useLive", () => ({
  useLive: (url: string) => (url.includes("fires") ? mocks.fires : mocks.quakes),
}));
vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => mocks.mode }));
vi.mock("../components/hero/after-first-paint", () => ({
  afterFirstPaint: (cb: () => void) => {
    if (mocks.paintQueue) mocks.paintQueue.push(cb);
    else cb();
    return () => {};
  },
}));
// next/dynamic(() => import("…/GlobeCanvas")) → a stub that records its props (no WebGL in jsdom).
vi.mock("next/dynamic", () => ({
  default: () =>
    function GlobeStub(props: GlobeProps) {
      mocks.globe = props;
      return <div data-testid="globe" />;
    },
}));

import { Hero } from "../components/hero/Hero";
import { LiveDataProvider } from "../components/live/LiveDataProvider";

const renderHero = () =>
  render(
    <LiveDataProvider>
      <Hero />
    </LiveDataProvider>,
  );
import Home from "../app/page";

const quake = (over: Partial<Quake>): Quake => ({
  id: "q",
  lat: 0,
  lon: 0,
  mag: 3,
  depthKm: 5,
  place: "Somewhere",
  time: NOW - 60 * 60_000,
  ...over,
});
const fire: Fire = { lat: 0, lon: 0, frp: 5, confidence: "nominal", acquiredAt: NOW };

const QUAKES = [
  quake({ id: "a", mag: 6.1, depthKm: 10.4, time: NOW - 3 * 3_600_000, place: "112 km SW of Example, Chile" }),
  quake({ id: "b", mag: 4 }),
];
const FIRES = [fire, fire, fire];

function layer<T>(items: T[], status: "ok" | "stale", fetchedMinAgo: number): LiveState<T> {
  return { data: { items, fetchedAt: minAgo(fetchedMinAgo), source: "TEST" }, status };
}
const unavailable = { data: null, status: "unavailable" } as const;

const mockReducedMotion = (reduce: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce && query.includes("reduce"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  mockReducedMotion(true);
  mocks.mode = "full";
  mocks.paintQueue = null;
  mocks.quakes = layer(QUAKES, "ok", 5);
  mocks.fires = layer(FIRES, "ok", 5);
  mocks.globe = null;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Hero: the fire count is capped by the API (MAX_FIRES)", () => {
  const MANY = Array.from({ length: 4000 }, () => fire);
  const NOTE = "top 4,000 by fire power";

  test("at the cap: 4,000+, the note on the age line, and the counter's text names it", () => {
    mocks.fires = layer(MANY, "ok", 5);
    renderHero();
    const counter = screen.getByTestId("counter-region");
    expect(counter.textContent).toContain("4,000+ fires · 2 quakes in the last 24h");
    expect(counter.textContent).toContain(`(${NOTE})`);
    expect(screen.getByText(/^updated 5 min ago/).textContent).toBe(`updated 5 min ago · ${NOTE}`);
  });

  test("the note adds no line: it sits in the age line, inside the reserved status block", () => {
    mocks.fires = layer(MANY, "ok", 5);
    renderHero();
    const block = screen.getByTestId("status-block");
    expect(block.querySelectorAll("p")).toHaveLength(2); // counter + age, as below the cap
  });

  test("lite mode counts the API response, not the globe's own lower cap", () => {
    mocks.mode = "lite";
    mocks.fires = layer(MANY, "ok", 5);
    renderHero();
    expect(screen.getByTestId("counter-region").textContent).toContain("4,000+ fires");
    expect(screen.getByTestId("counter-region").textContent).toContain(NOTE);
  });

  test("below the cap: no note", () => {
    renderHero();
    expect(screen.queryByText(new RegExp(NOTE))).toBeNull();
    expect(screen.getByTestId("counter-region").textContent).not.toContain(NOTE);
  });
});

describe("Hero: counter and status (DESIGN.md §8)", () => {
  test("both layers ok → formatCounter text, updated 5 min ago, ● LIVE", () => {
    renderHero();
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
    expect(screen.getByText("updated 5 min ago")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("● LIVE");
  });

  test("fires unavailable, quakes ok → message, quake count stays, honest partial LIVE", () => {
    mocks.fires = unavailable;
    renderHero();
    expect(screen.getByText("Live fire data unavailable")).toBeTruthy();
    expect(screen.getByText("2 quakes in the last 24h")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("● LIVE · quakes only");
  });

  test("stale → old count plus (last update 2 h ago), ○ DELAYED", () => {
    mocks.quakes = layer(QUAKES, "stale", 125);
    mocks.fires = layer(FIRES, "stale", 125);
    renderHero();
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
    expect(screen.getByText("(last update 2 h ago)")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ DELAYED");
  });

  test("one layer stale, the other ok → each age is named", () => {
    mocks.fires = layer(FIRES, "stale", 125);
    renderHero();
    expect(screen.getByText("quakes updated 5 min ago · fires (last update 2 h ago)")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("● LIVE · quakes only");
  });

  test("status ok but fetchedAt 45 min old (old server cache) → updated 45 min ago, never LIVE", () => {
    mocks.quakes = layer(QUAKES, "ok", 45);
    mocks.fires = layer(FIRES, "ok", 45);
    renderHero();
    expect(screen.getByText("updated 45 min ago")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ DELAYED");
  });

  test("both unavailable → both messages, no counter", () => {
    mocks.quakes = unavailable;
    mocks.fires = unavailable;
    renderHero();
    expect(screen.getByText("Live quake data unavailable")).toBeTruthy();
    expect(screen.getByText("Live fire data unavailable")).toBeTruthy();
    expect(screen.queryByText(/in the last 24h/)).toBeNull();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ DELAYED");
  });

  test("loading → a loading line, never LIVE", () => {
    mocks.quakes = { data: null, status: "loading" };
    mocks.fires = { data: null, status: "loading" };
    renderHero();
    expect(screen.getByText("Loading live data…")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ LOADING");
  });

  test("counter and messages sit in a polite live region; the ticking age does not", () => {
    renderHero();
    const region = screen.getByText("3 fires · 2 quakes in the last 24h").closest("[aria-live]");
    expect(region?.getAttribute("aria-live")).toBe("polite");
    expect(screen.getByText("updated 5 min ago").closest("[aria-live]")).toBeNull();
  });

  test("motion allowed → the counter counts up once and ends on the exact text", async () => {
    mockReducedMotion(false);
    renderHero();
    const region = screen.getByTestId("counter-region");
    expect(region.getAttribute("aria-busy")).toBe("true");
    await vi.waitFor(() => expect(region.getAttribute("aria-busy")).toBe("false"), { timeout: 3000 });
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
  });

  test("during the count-up an invisible copy of the final text holds its size (no re-wrap, CLS)", async () => {
    mocks.fires = layer(Array(4000).fill(fire), "ok", 5);
    mockReducedMotion(false);
    renderHero();
    const ghost = screen.getByTestId("counter-final");
    expect(ghost.textContent).toBe("4,000+ fires · 2 quakes in the last 24h"); // at the cap (MAX_FIRES)
    expect(ghost.className).toMatch(/\binvisible\b/);
    expect(ghost.getAttribute("aria-hidden")).toBe("true");
    const region = screen.getByTestId("counter-region");
    await vi.waitFor(() => expect(region.getAttribute("aria-busy")).toBe("false"), { timeout: 3000 });
    expect(screen.queryByTestId("counter-final")).toBeNull();
  });

  test("count-up never shows a false 0 for a layer that has data", () => {
    mockReducedMotion(false);
    renderHero(); // first frame, before any animation frame ran
    expect(screen.getByTestId("counter-region").textContent).not.toMatch(/\b0 (fires|quakes)\b/);
  });

  test("a real count of 0 is still shown as 0", () => {
    mocks.fires = layer([], "ok", 5);
    renderHero();
    expect(screen.getByText("0 fires · 2 quakes in the last 24h")).toBeTruthy();
  });

  test("the status block reserves its height at every width (CLS): 2 counter lines on phones, 1 from sm", () => {
    mocks.quakes = { data: null, status: "loading" };
    mocks.fires = { data: null, status: "loading" };
    renderHero();
    const cls = screen.getByTestId("status-block").className.split(/\s+/);
    // Phones: the counter wraps to two lines (~40 mono characters), so reserve both.
    expect(cls).toContain("min-h-[calc(1.5rem+clamp(1rem,0.6vw+0.8rem,1.25rem)*2.8+1.3125rem)]");
    expect(cls).toContain("sm:min-h-[calc(1.5rem+clamp(1rem,0.6vw+0.8rem,1.25rem)*1.4+1.3125rem)]");
  });

  test("the mobile callout's two lines are reserved from the server render (CLS)", () => {
    mocks.mode = null;
    mocks.quakes = { data: null, status: "loading" };
    mocks.fires = { data: null, status: "loading" };
    const html = renderToString(<LiveDataProvider><Hero /></LiveDataProvider>);
    // mt-3 + 2 lines of 0.8125rem × 1.45; desktop with a globe shows the label on the globe instead.
    expect(html).toMatch(/data-testid="callout-slot" class="[^"]*\bmin-h-\[calc\(0\.75rem\+0\.8125rem\*2\.9\)\]/);
    expect(html).toMatch(/data-testid="callout-slot" class="[^"]*\blg:min-h-0\b/);
    // The Pause button's 44 px are held too, so the live pill does not grow when it appears.
    expect(html).toMatch(/data-testid="pause-slot"[^>]*class="size-11"/);
  });
});

describe("Hero: render modes", () => {
  test("static → StaticEarth image, no GlobeCanvas, same text", () => {
    mocks.mode = "static";
    renderHero();
    const img = screen.getByAltText("Earth from space");
    // The likely LCP element in static mode: fetched at once, high priority.
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(screen.queryByTestId("globe")).toBeNull();
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pause rotation" })).toBeNull();
  });

  test("full → GlobeCanvas with the data; Pause toggles aria-pressed and only `paused`", () => {
    renderHero();
    expect(screen.getByTestId("globe")).toBeTruthy();
    expect(mocks.globe?.mode).toBe("full");
    expect(mocks.globe?.quakes).toBe(QUAKES);
    expect(mocks.globe?.fires).toBe(FIRES);
    expect(mocks.globe?.paused).toBe(false);

    const button = screen.getByRole("button", { name: "Pause rotation" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    const before = mocks.globe;
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(mocks.globe?.paused).toBe(true);
    expect(mocks.globe?.mode).toBe("full");
    expect(mocks.globe?.quakes).toBe(before?.quakes);
    expect(mocks.globe?.onLargestQuakeScreen).toBe(before?.onLargestQuakeScreen);
  });

  test("the globe (three.js, WebGL) mounts only after the first paint, when the browser is idle (TBT)", () => {
    mocks.paintQueue = [];
    renderHero();
    expect(screen.queryByTestId("globe")).toBeNull();
    expect(screen.getByAltText("Earth from space")).toBeTruthy(); // the poster holds the box meanwhile
    expect(mocks.paintQueue).toHaveLength(1);
    act(() => mocks.paintQueue![0]());
    expect(screen.getByTestId("globe")).toBeTruthy();
  });

  test("the globe's WebGL context fails → static: poster stays, no canvas, no Pause, no drag hint", () => {
    renderHero();
    expect(screen.getByRole("button", { name: "Pause rotation" })).toBeTruthy();
    act(() => mocks.globe?.onError?.());
    expect(screen.queryByTestId("globe")).toBeNull();
    expect(screen.getByAltText("Earth from space")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pause rotation" })).toBeNull();
    expect(screen.queryByText(/Drag to rotate/)).toBeNull();
  });

  test("lite → GlobeCanvas, no Pause button (nothing rotates)", () => {
    mocks.mode = "lite";
    renderHero();
    expect(mocks.globe?.mode).toBe("lite");
    expect(screen.queryByRole("button", { name: "Pause rotation" })).toBeNull();
  });

  test("mode not known yet (server render) → the still Earth poster in the globe box (LCP), no globe", () => {
    mocks.mode = null;
    mocks.quakes = { data: null, status: "loading" }; // as useLive returns on the server
    mocks.fires = { data: null, status: "loading" };
    const html = renderToString(<LiveDataProvider><Hero /></LiveDataProvider>);
    expect(html).toMatch(/Earth,.*right now\./);
    expect(html).toContain("Loading live data…");
    expect(html).toMatch(/data-rect="box" class="globe-box"><img[^>]*alt="Earth from space"/);
    expect(html).toMatch(/<img[^>]*fetchPriority="high"/i);
    expect(html).not.toMatch(/<img[^>]*loading="lazy"/);
    expect(html).not.toContain('data-testid="globe"');
  });

  test("full/lite → the poster stays under the canvas until the globe is ready, then goes after its 400 ms fade", async () => {
    vi.useRealTimers();
    renderHero();
    expect(screen.getByAltText("Earth from space")).toBeTruthy();
    expect(screen.getByTestId("globe")).toBeTruthy();
    // Poster first, canvas after it: the canvas paints on top.
    const box = screen.getByTestId("globe").parentElement!;
    expect(box.firstElementChild?.tagName).toBe("IMG");
    await new Promise((r) => setTimeout(r, 450));
    expect(screen.getByAltText("Earth from space")).toBeTruthy(); // not ready → still there
    act(() => mocks.globe?.onReady?.());
    expect(screen.getByAltText("Earth from space")).toBeTruthy(); // canvas still fading in
    await vi.waitFor(() => expect(screen.queryByAltText("Earth from space")).toBeNull(), { timeout: 1000 });
  });
});

describe("Hero: largest-quake callout (DESIGN.md §6)", () => {
  const SR =
    "Largest earthquake in the last 24 hours: magnitude 6.1, 10 km deep, 3 h ago, 112 km SW of Example, Chile";

  test("screen-reader sentence and the visible plain-text block", () => {
    renderHero();
    expect(screen.getByText(SR)).toBeTruthy();
    expect(screen.getAllByText("M6.1 · 10 km deep · 3 h ago").length).toBeGreaterThan(0);
    expect(screen.getByText("Largest:")).toBeTruthy();
  });

  test("hidden when quakes are unavailable or empty", () => {
    mocks.quakes = unavailable;
    renderHero();
    expect(screen.queryByText(/Largest earthquake/)).toBeNull();
    cleanup();
    mocks.quakes = layer([], "ok", 5);
    renderHero();
    expect(screen.queryByText(/Largest earthquake/)).toBeNull();
  });

  test("desktop label follows the marker position the globe reports", () => {
    renderHero();
    const label = screen.getByTestId("callout-label");
    expect(label.style.opacity).toBe("0");
    act(() => mocks.globe?.onLargestQuakeScreen?.({ x: 120, y: 80, visible: true }));
    // jsdom has no layout: no bounds, so the default (+48, −32) offset.
    expect(screen.getByTestId("callout-box").style.transform).toBe("translate(168px, 48px)");
    expect(screen.getByTestId("callout-leader").style.transform).toBe("translate(120px, 80px) rotate(-33.69deg)");
    expect(label.style.opacity).toBe("1");
    act(() => mocks.globe?.onLargestQuakeScreen?.({ x: 120, y: 80, visible: false }));
    expect(label.style.opacity).toBe("0");
  });

  test("desktop label flips left near the hero's right edge (laid out like 1440 × 900)", () => {
    const rects: Record<string, Partial<DOMRect>> = {
      section: { left: 0, top: 0, right: 1440, bottom: 900, width: 1440, height: 900 },
      box: { left: 494, top: 41, right: 1349, bottom: 896, width: 855, height: 855 },
    };
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const r = rects[this.dataset.rect ?? ""] ?? {};
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, ...r } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(44);
    renderHero();
    // Marker at x 800 in the box = 1294 px on screen; 1294 + 48 + 300 > 1440 − 8 → flip.
    act(() => mocks.globe?.onLargestQuakeScreen?.({ x: 800, y: 300, visible: true }));
    expect(screen.getByTestId("callout-box").style.transform).toBe("translate(452px, 246px)");
    vi.restoreAllMocks();
  });
});

describe("Hero: the globe gets pointer input (drag, zoom)", () => {
  // jsdom has no hit-testing, so this checks the structure: the text layer over the globe is
  // pointer-events-none, and only controls or content-width text blocks opt back in.
  test("only buttons, links and content-width blocks take pointer events", () => {
    const { container } = renderHero();
    const overlay = screen.getByTestId("hero-overlay");
    expect(overlay.className).toContain("pointer-events-none");
    const auto = [...container.querySelectorAll<HTMLElement>('[class*="pointer-events-auto"]')];
    expect(auto.length).toBeGreaterThan(0);
    for (const el of auto) {
      const ok = el.tagName === "A" || el.tagName === "BUTTON" || el.classList.contains("w-fit");
      expect(ok, `${el.tagName}.${el.className}`).toBe(true);
    }
    expect(screen.getByRole("button", { name: "Pause rotation" }).className).toContain("pointer-events-auto");
    for (const link of screen.getAllByRole("link")) expect(link.className).toContain("pointer-events-auto");
  });

  test("scrims and the callout label never catch pointer events", () => {
    const { container } = renderHero();
    for (const el of container.querySelectorAll<HTMLElement>('[class*="hero-scrim"], [data-testid="callout-label"]')) {
      expect(el.className).toContain("pointer-events-none");
    }
  });

  test("header status sits on the scrim pill, so the globe zoomed under it cannot hurt contrast", () => {
    renderHero();
    expect(screen.getByTestId("live-indicator").parentElement?.className).toContain("bg-scrim");
  });
});

describe("Hero: zoom hint (wheel zoom needs Ctrl/⌘)", () => {
  const HINT = "Drag to rotate · Ctrl/⌘ + scroll to zoom";

  test("shown with a globe, for fine pointers only, hidden from screen readers", () => {
    renderHero();
    const hint = screen.getByText(HINT);
    expect(hint.className).toContain("pointer-fine:");
    expect(hint.className).toContain("hidden");
    expect(hint.closest("[aria-hidden='true']")).toBeTruthy();
  });

  test("in the server render too (most devices get a globe), so the legend does not grow later (desktop CLS)", () => {
    mocks.mode = null;
    mocks.quakes = { data: null, status: "loading" };
    mocks.fires = { data: null, status: "loading" };
    expect(renderToString(<LiveDataProvider><Hero /></LiveDataProvider>)).toContain(HINT);
  });

  test("not shown in static mode (nothing to drag)", () => {
    mocks.mode = "static";
    renderHero();
    expect(screen.queryByText(HINT)).toBeNull();
  });
});

describe("Hero: the globe pauses while the hero is off screen", () => {
  let fire: ((isIntersecting: boolean) => void) | null = null;
  let rootMargin: string | undefined;

  beforeEach(() => {
    fire = null;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
          rootMargin = options?.rootMargin;
          fire = (isIntersecting) =>
            act(() => cb([{ isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
        }
        observe() {}
        disconnect() {}
      },
    );
  });

  test("off screen → paused even without the user; back on screen → running again", () => {
    renderHero();
    expect(rootMargin).toBe("0px");
    fire!(true);
    expect(mocks.globe?.paused).toBe(false);
    fire!(false);
    expect(mocks.globe?.paused).toBe(true);
    fire!(true);
    expect(mocks.globe?.paused).toBe(false);
  });

  test("scrolling never changes the user's Pause button", () => {
    renderHero();
    fire!(true);
    const button = screen.getByRole("button", { name: "Pause rotation" });
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");

    fire!(false);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fire!(true);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(mocks.globe?.paused).toBe(true); // the user's pause still holds on screen

    fireEvent.click(button);
    fire!(false);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(mocks.globe?.paused).toBe(true);
  });
});

describe("Hero: page structure and accessibility", () => {
  test("page has a main landmark and the h1", () => {
    render(<Home />);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Earth, right now.");
  });

  test("legend uses words and shapes; credit line links to #credits", () => {
    renderHero();
    expect(screen.getByText("Earthquake · size = magnitude")).toBeTruthy();
    expect(screen.getByText("Active fire · size = fire power (FRP)")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Data: USGS · NASA FIRMS · Imagery: NASA" }).getAttribute("href")).toBe(
      "#credits",
    );
  });
});
