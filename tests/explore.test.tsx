import { useImperativeHandle, type Ref } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ExploreGlobeHandle, ExploreSelection } from "../components/explore/ExploreGlobe";
import { describeFire, describeQuake, type ExploreLayers } from "../lib/explore";
import type { LiveState } from "../lib/live-state";
import type { Fire, Quake, RenderMode } from "../lib/types";

type GlobeProps = {
  mode: RenderMode;
  quakes: Quake[];
  fires: Fire[];
  layers: ExploreLayers;
  selected: ExploreSelection | null;
  onSelect: (s: ExploreSelection | null) => void;
  onError?: () => void;
  ref?: Ref<ExploreGlobeHandle>;
};

const mocks = vi.hoisted(() => ({
  mode: "full" as RenderMode | null,
  live: null as unknown as { quakes: LiveState<Quake>; fires: LiveState<Fire> },
  globe: null as GlobeProps | null,
  handle: { zoomBy: vi.fn(), flyTo: vi.fn() },
}));

vi.mock("../components/live/LiveDataProvider", () => ({ useLiveData: () => mocks.live }));
vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => mocks.mode }));
// next/dynamic(() => import("…/ExploreGlobe")) → a stub that records its props and exposes the handle.
vi.mock("next/dynamic", () => ({
  default: () =>
    function GlobeStub(props: GlobeProps) {
      mocks.globe = props;
      useImperativeHandle(props.ref, () => mocks.handle);
      return <div data-testid="globe" />;
    },
}));

import { Explore } from "../components/explore/Explore";

const NOW = Date.UTC(2026, 11, 6, 12, 0, 0);
const quake = (over: Partial<Quake>): Quake => ({
  id: "q",
  lat: 35.7,
  lon: 139.7,
  mag: 4,
  depthKm: 10,
  place: "Somewhere",
  time: NOW - 3_600_000,
  ...over,
});
const fire = (over: Partial<Fire> = {}): Fire => ({
  lat: -3.2,
  lon: -60.1,
  frp: 42.5,
  confidence: "high",
  acquiredAt: NOW - 600_000,
  ...over,
});
const ok = <T,>(items: T[]): LiveState<T> => ({
  data: { items, fetchedAt: new Date(NOW).toISOString(), source: "TEST" },
  status: "ok",
});
const unavailable = <T,>(): LiveState<T> => ({ data: null, status: "unavailable" });

const QUAKES = [quake({ id: "a", mag: 5.4, place: "10 km S of Tokyo, Japan", depthKm: 35 }), quake({ id: "b", mag: 6.1 })];
const FIRES = [fire(), fire({ lat: 1 }), fire({ lat: 2 })];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  mocks.mode = "full";
  mocks.live = { quakes: ok(QUAKES), fires: ok(FIRES) };
  mocks.globe = null;
  mocks.handle.zoomBy.mockReset();
  mocks.handle.flyTo.mockReset();
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false && q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const toggle = (name: RegExp) => screen.getByRole("button", { name });
const panel = () => screen.getByTestId("detail-panel");
const select = (sel: ExploreSelection | null) => act(() => mocks.globe!.onSelect(sel));

describe("Explore section", () => {
  test("a labelled section with id explore", () => {
    render(<Explore />);
    const section = screen.getByRole("region", { name: "Explore the last 24 hours" });
    expect(section.id).toBe("explore");
  });

  test("toggles: buttons with aria-pressed and counts; pressing one flips the globe's layers", () => {
    render(<Explore />);
    expect(toggle(/^Earthquakes 2$/).getAttribute("aria-pressed")).toBe("true");
    expect(toggle(/^Fires 3$/).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle(/^Fires/));
    expect(toggle(/^Fires/).getAttribute("aria-pressed")).toBe("false");
    expect(mocks.globe?.layers).toEqual({ quakes: true, fires: false });
  });

  test("panel: empty → prompt; quake → describeQuake title, rows and USGS link; fire → fire rows", () => {
    render(<Explore />);
    expect(panel().getAttribute("aria-live")).toBe("polite");
    expect(within(panel()).getByText("Select a point on the globe")).toBeTruthy();

    select({ kind: "quake", index: 0 });
    const d = describeQuake(QUAKES[0], NOW);
    expect(within(panel()).getByText(d.title)).toBeTruthy();
    expect(within(panel()).getByText("35 km")).toBeTruthy();
    expect(within(panel()).getByRole("link", { name: /View on USGS/ }).getAttribute("href")).toBe(d.href);
    expect(mocks.globe?.selected).toEqual({ kind: "quake", index: 0 });

    select({ kind: "fire", index: 0 });
    const f = describeFire(FIRES[0], NOW);
    expect(within(panel()).getByRole("heading", { name: f.title })).toBeTruthy();
    expect(within(panel()).getByText("42.5 MW")).toBeTruthy();
    expect(within(panel()).queryByRole("link")).toBeNull();
  });

  test("switching off the selected point's layer clears the selection", () => {
    render(<Explore />);
    select({ kind: "fire", index: 1 });
    fireEvent.click(toggle(/^Fires/));
    expect(within(panel()).getByText("Select a point on the globe")).toBeTruthy();
    expect(mocks.globe?.selected).toBeNull();
  });

  test("switching off the other layer keeps the selection", () => {
    render(<Explore />);
    select({ kind: "fire", index: 1 });
    fireEvent.click(toggle(/^Earthquakes/));
    expect(mocks.globe?.selected).toEqual({ kind: "fire", index: 1 });
  });

  test("Clear (only while selected) clears and moves focus to the first enabled toggle", () => {
    render(<Explore />);
    expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
    select({ kind: "quake", index: 0 });
    const clear = screen.getByRole("button", { name: "Clear selection" });
    clear.focus();
    fireEvent.click(clear);
    expect(within(panel()).getByText("Select a point on the globe")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
    expect(document.activeElement).toBe(toggle(/^Earthquakes/));
  });

  test("Esc inside Explore clears and moves focus; Esc with nothing selected does nothing", () => {
    mocks.live = { quakes: unavailable(), fires: ok(FIRES) };
    render(<Explore />);
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    zoomIn.focus();
    const idle = fireEvent.keyDown(zoomIn, { key: "Escape" });
    expect(idle).toBe(true); // not prevented
    expect(document.activeElement).toBe(zoomIn);

    select({ kind: "fire", index: 2 });
    fireEvent.keyDown(zoomIn, { key: "Escape" });
    expect(within(panel()).getByText("Select a point on the globe")).toBeTruthy();
    // Earthquakes is disabled (unavailable) → the first enabled toggle is Fires.
    expect(document.activeElement).toBe(toggle(/^Fires/));
  });

  test("Esc from the body (after a click on the globe) clears while a point is selected", () => {
    render(<Explore />);
    select({ kind: "quake", index: 0 });
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    const notPrevented = fireEvent.keyDown(document.body, { key: "Escape" });
    expect(notPrevented).toBe(false); // handled → preventDefault
    expect(within(panel()).getByText("Select a point on the globe")).toBeTruthy();
    expect(document.activeElement).toBe(toggle(/^Earthquakes/));
  });

  test("Esc from the body with nothing selected does nothing (no preventDefault)", () => {
    render(<Explore />);
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
    expect(document.activeElement).toBe(document.body);
  });

  test("the document Esc listener is removed when the selection goes and on unmount", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const { unmount } = render(<Explore />);
    const keydowns = (spy: typeof add) => spy.mock.calls.filter(([type]) => type === "keydown").map(([, fn]) => fn);
    expect(keydowns(add)).toHaveLength(0);
    select({ kind: "quake", index: 0 });
    expect(keydowns(add)).toHaveLength(1);
    select(null);
    expect(keydowns(remove)).toEqual(keydowns(add));
    select({ kind: "quake", index: 1 });
    unmount();
    expect(keydowns(remove)).toEqual(keydowns(add));
    add.mockRestore();
    remove.mockRestore();
  });

  test("0 quakes → 'No earthquakes in the last 24 h'; fires unavailable → message and disabled toggle", () => {
    mocks.live = { quakes: ok([]), fires: unavailable() };
    render(<Explore />);
    expect(screen.getByText("No earthquakes in the last 24 h")).toBeTruthy();
    expect(screen.getByText("Live fire data unavailable")).toBeTruthy();
    expect((toggle(/^Fires/) as HTMLButtonElement).disabled).toBe(true);
    expect(toggle(/^Fires/).textContent).toContain("—");
    expect((toggle(/^Earthquakes 0$/) as HTMLButtonElement).disabled).toBe(false);
  });

  test("quakes unavailable → the list says so", () => {
    mocks.live = { quakes: unavailable(), fires: ok(FIRES) };
    render(<Explore />);
    expect(screen.getAllByText("Live quake data unavailable").length).toBeGreaterThan(0);
  });

  test("QuakeList: the 10 largest as buttons, biggest first; activating one selects it and flies there", () => {
    const many = Array.from({ length: 12 }, (_, i) => quake({ id: `q${i}`, mag: 3 + i * 0.1, lat: i, lon: i * 2 }));
    mocks.live = { quakes: ok(many), fires: ok([]) };
    render(<Explore />);
    const list = screen.getByRole("list", { name: "Largest earthquakes" });
    const rows = within(list).getAllByRole("button");
    expect(rows).toHaveLength(10);
    expect(rows[0].getAttribute("aria-label")).toBe("M 4.1, Somewhere, 1 h ago");
    fireEvent.click(rows[0]);
    expect(mocks.globe?.selected).toEqual({ kind: "quake", index: 11 });
    expect(mocks.handle.flyTo).toHaveBeenCalledWith(11, 22);
    expect(rows[0].getAttribute("aria-current")).toBe("true");
  });

  test("QuakeList with the quake layer off turns it on, then selects and flies there", () => {
    render(<Explore />);
    fireEvent.click(toggle(/^Earthquakes/));
    expect(toggle(/^Earthquakes/).getAttribute("aria-pressed")).toBe("false");
    const list = screen.getByRole("list", { name: "Largest earthquakes" });
    fireEvent.click(within(list).getAllByRole("button")[1]); // QUAKES[0], M 5.4 (second largest)
    expect(toggle(/^Earthquakes/).getAttribute("aria-pressed")).toBe("true");
    expect(mocks.globe?.layers).toEqual({ quakes: true, fires: true });
    expect(mocks.globe?.selected).toEqual({ kind: "quake", index: 0 });
    expect(within(panel()).getByText(describeQuake(QUAKES[0], NOW).title)).toBeTruthy();
    expect(mocks.handle.flyTo).toHaveBeenCalledWith(QUAKES[0].lat, QUAKES[0].lon);
  });

  test("the hint sticks with the globe box (one sticky block), so the canvas never covers it", () => {
    render(<Explore />);
    const sticky = screen.getByTestId("globe").closest(".explore-sticky");
    expect(sticky).toBeTruthy();
    expect(sticky!.contains(screen.getByText(/Ctrl\/⌘ \+ scroll to zoom/))).toBe(true);
    // The hint comes after the box in the block (12 px under it, DESIGN.md §12).
    expect(sticky!.lastElementChild!.textContent).toContain("Drag to rotate");
  });

  test("zoom buttons call zoomBy(0.8) / zoomBy(1.25)", () => {
    render(<Explore />);
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(mocks.handle.zoomBy.mock.calls).toEqual([[0.8], [1.25]]);
  });

  test("fires at the API cap: toggle shows 4,000+, the status line names the cap, the toggle points to it", () => {
    mocks.live = { quakes: ok(QUAKES), fires: ok(Array.from({ length: 4000 }, () => fire())) };
    render(<Explore />);
    const fires = toggle(/^Fires 4,000\+$/);
    const note = document.getElementById(fires.getAttribute("aria-describedby")!);
    expect(note?.textContent).toBe("Fires: top 4,000 by fire power");
  });

  test("fires below the cap: plain count, no note", () => {
    render(<Explore />);
    expect(toggle(/^Fires 3$/).hasAttribute("aria-describedby")).toBe(false);
    expect(screen.queryByText(/top 4,000 by fire power/)).toBeNull();
  });

  test("hint near the globe", () => {
    render(<Explore />);
    expect(screen.getByText(/Ctrl\/⌘ \+ scroll to zoom/)).toBeTruthy();
  });

  test("static mode → no globe and no zoom; the list and counts still render", () => {
    mocks.mode = "static";
    render(<Explore />);
    expect(screen.queryByTestId("globe")).toBeNull();
    expect(screen.queryByRole("button", { name: "Zoom in" })).toBeNull();
    expect(toggle(/^Earthquakes 2$/)).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Largest earthquakes" })).getAllByRole("button")).toHaveLength(2);
  });

  test("the globe failing (no WebGL 2 context) falls back to static", () => {
    render(<Explore />);
    act(() => mocks.globe!.onError!());
    mocks.globe = null;
    expect(screen.queryByTestId("globe")).toBeNull();
  });

  test("a data refresh keeps the selected quake, even when its index changes", () => {
    const { rerender } = render(<Explore />);
    select({ kind: "quake", index: 0 }); // id "a"
    const title = describeQuake(QUAKES[0], NOW).title;
    mocks.live = { quakes: ok([quake({ id: "c", mag: 3 }), { ...QUAKES[0] }]), fires: ok(FIRES) };
    rerender(<Explore />);
    expect(within(panel()).getByText(title)).toBeTruthy();
    expect(mocks.globe?.selected).toEqual({ kind: "quake", index: 1 });
  });
});
