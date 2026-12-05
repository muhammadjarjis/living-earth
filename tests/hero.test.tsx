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
};

const mocks = vi.hoisted(() => ({
  mode: "full" as RenderMode | null,
  quakes: { data: null, status: "loading" } as LiveState<Quake>,
  fires: { data: null, status: "loading" } as LiveState<Fire>,
  globe: null as GlobeProps | null,
}));

vi.mock("../components/hero/useLive", () => ({
  useLive: (url: string) => (url.includes("fires") ? mocks.fires : mocks.quakes),
}));
vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => mocks.mode }));
// next/dynamic(() => import("…/GlobeCanvas")) → a stub that records its props (no WebGL in jsdom).
vi.mock("next/dynamic", () => ({
  default: () =>
    function GlobeStub(props: GlobeProps) {
      mocks.globe = props;
      return <div data-testid="globe" />;
    },
}));

import { Hero } from "../components/hero/Hero";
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
  mocks.quakes = layer(QUAKES, "ok", 5);
  mocks.fires = layer(FIRES, "ok", 5);
  mocks.globe = null;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Hero: counter and status (DESIGN.md §8)", () => {
  test("both layers ok → formatCounter text, updated 5 min ago, ● LIVE", () => {
    render(<Hero />);
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
    expect(screen.getByText("updated 5 min ago")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("● LIVE");
  });

  test("fires unavailable, quakes ok → message, quake count stays, honest partial LIVE", () => {
    mocks.fires = unavailable;
    render(<Hero />);
    expect(screen.getByText("Live fire data unavailable")).toBeTruthy();
    expect(screen.getByText("2 quakes in the last 24h")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("● LIVE · quakes only");
  });

  test("stale → old count plus (last update 2 h ago), ○ DELAYED", () => {
    mocks.quakes = layer(QUAKES, "stale", 125);
    mocks.fires = layer(FIRES, "stale", 125);
    render(<Hero />);
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
    expect(screen.getByText("(last update 2 h ago)")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ DELAYED");
  });

  test("one layer stale, the other ok → each age is named", () => {
    mocks.fires = layer(FIRES, "stale", 125);
    render(<Hero />);
    expect(screen.getByText("quakes updated 5 min ago · fires (last update 2 h ago)")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("● LIVE · quakes only");
  });

  test("status ok but fetchedAt 45 min old (old server cache) → updated 45 min ago, never LIVE", () => {
    mocks.quakes = layer(QUAKES, "ok", 45);
    mocks.fires = layer(FIRES, "ok", 45);
    render(<Hero />);
    expect(screen.getByText("updated 45 min ago")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ DELAYED");
  });

  test("both unavailable → both messages, no counter", () => {
    mocks.quakes = unavailable;
    mocks.fires = unavailable;
    render(<Hero />);
    expect(screen.getByText("Live quake data unavailable")).toBeTruthy();
    expect(screen.getByText("Live fire data unavailable")).toBeTruthy();
    expect(screen.queryByText(/in the last 24h/)).toBeNull();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ DELAYED");
  });

  test("loading → a loading line, never LIVE", () => {
    mocks.quakes = { data: null, status: "loading" };
    mocks.fires = { data: null, status: "loading" };
    render(<Hero />);
    expect(screen.getByText("Loading live data…")).toBeTruthy();
    expect(screen.getByTestId("live-indicator").textContent).toBe("○ LOADING");
  });

  test("counter and messages sit in a polite live region; the ticking age does not", () => {
    render(<Hero />);
    const region = screen.getByText("3 fires · 2 quakes in the last 24h").closest("[aria-live]");
    expect(region?.getAttribute("aria-live")).toBe("polite");
    expect(screen.getByText("updated 5 min ago").closest("[aria-live]")).toBeNull();
  });

  test("motion allowed → the counter counts up once and ends on the exact text", async () => {
    mockReducedMotion(false);
    render(<Hero />);
    const region = screen.getByTestId("counter-region");
    expect(region.getAttribute("aria-busy")).toBe("true");
    await vi.waitFor(() => expect(region.getAttribute("aria-busy")).toBe("false"), { timeout: 3000 });
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
  });
});

describe("Hero: render modes", () => {
  test("static → StaticEarth image, no GlobeCanvas, same text", () => {
    mocks.mode = "static";
    render(<Hero />);
    expect(screen.getByAltText("Earth from space")).toBeTruthy();
    expect(screen.queryByTestId("globe")).toBeNull();
    expect(screen.getByText("3 fires · 2 quakes in the last 24h")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pause rotation" })).toBeNull();
  });

  test("full → GlobeCanvas with the data; Pause toggles aria-pressed and only `paused`", () => {
    render(<Hero />);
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

  test("lite → GlobeCanvas, no Pause button (nothing rotates)", () => {
    mocks.mode = "lite";
    render(<Hero />);
    expect(mocks.globe?.mode).toBe("lite");
    expect(screen.queryByRole("button", { name: "Pause rotation" })).toBeNull();
  });

  test("mode not known yet (server render) → dark placeholder, no globe, no image", () => {
    mocks.mode = null;
    mocks.quakes = { data: null, status: "loading" }; // as useLive returns on the server
    mocks.fires = { data: null, status: "loading" };
    const html = renderToString(<Hero />);
    expect(html).toMatch(/Earth,.*right now\./);
    expect(html).toContain("Loading live data…");
    expect(html).not.toContain("<img");
    expect(html).not.toContain('data-testid="globe"');
  });
});

describe("Hero: largest-quake callout (DESIGN.md §6)", () => {
  const SR =
    "Largest earthquake in the last 24 hours: magnitude 6.1, 10 km deep, 3 h ago, 112 km SW of Example, Chile";

  test("screen-reader sentence and the visible plain-text block", () => {
    render(<Hero />);
    expect(screen.getByText(SR)).toBeTruthy();
    expect(screen.getAllByText("M6.1 · 10 km deep · 3 h ago").length).toBeGreaterThan(0);
    expect(screen.getByText("Largest:")).toBeTruthy();
  });

  test("hidden when quakes are unavailable or empty", () => {
    mocks.quakes = unavailable;
    render(<Hero />);
    expect(screen.queryByText(/Largest earthquake/)).toBeNull();
    cleanup();
    mocks.quakes = layer([], "ok", 5);
    render(<Hero />);
    expect(screen.queryByText(/Largest earthquake/)).toBeNull();
  });

  test("desktop label follows the marker position the globe reports", () => {
    render(<Hero />);
    const label = screen.getByTestId("callout-label");
    expect(label.style.opacity).toBe("0");
    act(() => mocks.globe?.onLargestQuakeScreen?.({ x: 120, y: 80, visible: true }));
    expect(label.style.transform).toBe("translate(120px, 80px)");
    expect(label.style.opacity).toBe("1");
    act(() => mocks.globe?.onLargestQuakeScreen?.({ x: 120, y: 80, visible: false }));
    expect(label.style.opacity).toBe("0");
  });
});

describe("Hero: page structure and accessibility", () => {
  test("page has a main landmark and the h1", () => {
    render(<Home />);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Earth, right now.");
  });

  test("legend uses words and shapes; credit line links to #credits", () => {
    render(<Hero />);
    expect(screen.getByText("Earthquake · size = magnitude")).toBeTruthy();
    expect(screen.getByText("Active fire · size = fire power (FRP)")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Data: USGS · NASA FIRMS · Imagery: NASA" }).getAttribute("href")).toBe(
      "#credits",
    );
  });
});
