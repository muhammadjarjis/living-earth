import { createRef } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Color, PerspectiveCamera } from "three";
import type { GlobePoint } from "../components/globe/PointLayer";
import type { Fire, Quake } from "../lib/types";

// No WebGL in jsdom: the canvas renders its children as plain components with a fake R3F state.
const r3f = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));
const layersSeen = vi.hoisted(() => ({ props: [] as { points: GlobePoint[]; radius: number; pulse?: boolean }[] }));

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => <div data-testid="canvas">{children}</div>,
  useThree: (sel: (s: Record<string, unknown>) => unknown) => sel(r3f.state),
  useFrame: () => {},
}));
vi.mock("@react-three/drei", () => ({ OrbitControls: () => null }));
vi.mock("../components/globe/Earth", () => ({ Earth: () => null }));
const sunSeen = vi.hoisted(() => ({ last: null as unknown }));
vi.mock("../components/globe/Atmosphere", () => ({
  Atmosphere: ({ sun }: { sun: unknown }) => {
    sunSeen.last = sun;
    return null;
  },
}));
vi.mock("../components/globe/Stars", () => ({ Stars: () => null }));
vi.mock("../components/globe/PointLayer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../components/globe/PointLayer")>()),
  PointLayer: (props: { points: GlobePoint[]; radius: number; pulse?: boolean }) => {
    layersSeen.props.push(props);
    return null;
  },
}));

import { QUAKE_COLOR, FIRE_COLOR, quakeSize, fireSize } from "../components/globe/PointLayer";
import { clampDistance, ExploreGlobe, type ExploreGlobeHandle } from "../components/explore/ExploreGlobe";

const quake = (over: Partial<Quake> = {}): Quake => ({
  id: "q",
  lat: 0,
  lon: 0,
  mag: 5,
  depthKm: 10,
  place: "x",
  time: 0,
  ...over,
});
const fire = (over: Partial<Fire> = {}): Fire => ({
  lat: 10,
  lon: 20,
  frp: 9,
  confidence: "nominal",
  acquiredAt: 0,
  ...over,
});

const HIGHLIGHT = `#${new Color("#F3EFE7").multiplyScalar(0.9).getHexString()}`;
let camera: PerspectiveCamera;

function stubReduced(reduce: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: reduce && q.includes("reduce"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => {
  layersSeen.props = [];
  // Camera on the lat 0 / lon 0 side (+x), looking at the centre; a 100 × 100 canvas.
  camera = new PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(4, 0, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  r3f.state = { camera, size: { width: 100, height: 100 }, invalidate: () => {}, controls: null };
  stubReduced(false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

type Props = Parameters<typeof ExploreGlobe>[0];
const setup = (over: Partial<Props> = {}) => {
  const onSelect = vi.fn();
  const ref = createRef<ExploreGlobeHandle>();
  const utils = render(
    <ExploreGlobe
      ref={ref}
      mode="full"
      quakes={[quake()]}
      fires={[fire()]}
      layers={{ quakes: true, fires: true }}
      selected={null}
      onSelect={onSelect}
      {...over}
    />,
  );
  return { ...utils, onSelect, ref };
};

// Distinct points across renders (the stub sees every re-render).
const lastPoints = () => [...new Map(layersSeen.props.flatMap((p) => p.points).map((p) => [JSON.stringify(p), p])).values()];

describe("clampDistance", () => {
  test("1.6–4 radii", () => {
    expect(clampDistance(0.5)).toBe(1.6);
    expect(clampDistance(9)).toBe(4);
    expect(clampDistance(2.5)).toBe(2.5);
  });
});

describe("ExploreGlobe layers", () => {
  test("quakes off → no quake points rendered; fires still are", () => {
    setup({ layers: { quakes: false, fires: true } });
    const pts = lastPoints();
    expect(pts.some((p) => p.color === QUAKE_COLOR)).toBe(false);
    expect(pts.some((p) => p.color === FIRE_COLOR)).toBe(true);
  });

  test("fires off → no fire points rendered", () => {
    setup({ layers: { quakes: true, fires: false } });
    const pts = lastPoints();
    expect(pts.some((p) => p.color === FIRE_COLOR)).toBe(false);
    expect(pts.some((p) => p.color === QUAKE_COLOR)).toBe(true);
  });

  test("selected adds one highlight ring at the item, #F3EFE7 at 0.9, max(2 × size, 0.02)", () => {
    const q = quake({ lat: 12, lon: 34, mag: 7 }); // quakeSize(7) ≈ 0.05 → 0.1
    setup({ quakes: [quake(), q], selected: { kind: "quake", index: 1 } });
    const hl = lastPoints().filter((p) => p.color !== QUAKE_COLOR && p.color !== FIRE_COLOR);
    expect(hl).toHaveLength(1);
    expect(hl[0]).toMatchObject({ lat: 12, lon: 34, color: HIGHLIGHT });
    expect(hl[0].size).toBeCloseTo(2 * quakeSize(7));

    layersSeen.props = [];
    cleanup();
    setup({ fires: [fire({ lat: -5, lon: 7, frp: 1 })], selected: { kind: "fire", index: 0 } });
    const hl2 = lastPoints().filter((p) => p.color !== QUAKE_COLOR && p.color !== FIRE_COLOR);
    expect(hl2).toEqual([{ lat: -5, lon: 7, size: Math.max(2 * fireSize(1), 0.02), color: HIGHLIGHT }]);
  });

  test("nothing selected → no highlight", () => {
    setup();
    expect(lastPoints().filter((p) => p.color !== QUAKE_COLOR && p.color !== FIRE_COLOR)).toEqual([]);
  });
});

describe("ExploreGlobe click picking", () => {
  const press = (el: Element, x: number, y: number, upX = x, upY = y, ms = 50, button = 0, isPrimary = true) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    fireEvent.pointerDown(el, { clientX: x, clientY: y, button, isPrimary });
    vi.advanceTimersByTime(ms);
    fireEvent.pointerUp(el, { clientX: upX, clientY: upY, button, isPrimary });
  };

  test("a click on a front point selects it (index into the original array)", () => {
    const { container, onSelect } = setup({ quakes: [quake({ lat: 60, lon: 90 }), quake()] });
    press(container.firstElementChild!, 50, 50);
    expect(onSelect).toHaveBeenCalledWith({ kind: "quake", index: 1 });
  });

  test("a click on empty space → null", () => {
    const { container, onSelect } = setup();
    press(container.firstElementChild!, 5, 5);
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  test("the far side of the globe is never picked", () => {
    // lon 180 is behind the globe; it projects to the centre too.
    const { container, onSelect } = setup({ quakes: [quake({ lon: 180 })], fires: [] });
    press(container.firstElementChild!, 50, 50);
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  test("a switched-off layer is never picked", () => {
    const { container, onSelect } = setup({ layers: { quakes: false, fires: true } });
    press(container.firstElementChild!, 50, 50);
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  test("a drag (> 6 px) or a long press (> 300 ms) is not a click", () => {
    const { container, onSelect } = setup();
    press(container.firstElementChild!, 50, 50, 60, 50);
    press(container.firstElementChild!, 50, 50, 50, 50, 400);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("fire indices refer to the original fires array, not the capped one", () => {
    const fires = [fire({ frp: 1, lat: 40, lon: 40 }), fire({ frp: 99, lat: 0, lon: 0 })];
    const { container, onSelect } = setup({ quakes: [], fires });
    press(container.firstElementChild!, 50, 50);
    expect(onSelect).toHaveBeenCalledWith({ kind: "fire", index: 1 });
  });
});

describe("ExploreGlobe click picking: pointers", () => {
  test("a right click or a second finger (not primary) is not a click", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { container, onSelect } = setup();
    const el = container.firstElementChild!;
    fireEvent.pointerDown(el, { clientX: 50, clientY: 50, button: 2, isPrimary: true });
    fireEvent.pointerUp(el, { clientX: 50, clientY: 50, button: 2, isPrimary: true });
    fireEvent.pointerDown(el, { clientX: 50, clientY: 50, button: 0, isPrimary: false });
    fireEvent.pointerUp(el, { clientX: 50, clientY: 50, button: 0, isPrimary: false });
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("a second finger landing during a tap cancels it (pinch start)", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { container, onSelect } = setup();
    const el = container.firstElementChild!;
    fireEvent.pointerDown(el, { clientX: 50, clientY: 50, button: 0, isPrimary: true });
    fireEvent.pointerDown(el, { clientX: 70, clientY: 50, button: 0, isPrimary: false });
    fireEvent.pointerUp(el, { clientX: 50, clientY: 50, button: 0, isPrimary: true });
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("ExploreGlobe time", () => {
  test("sun and the recent/older quake split move on every 60 s, as the hero", () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    const start = Date.now();
    // 6 h minus 30 s old: pulsing now; one minute later it is older than 6 h and stops.
    setup({ quakes: [quake({ time: start - 6 * 3_600_000 + 30_000 })], fires: [] });
    const sunBefore = structuredClone(sunSeen.last);
    expect(layersSeen.props.some((p) => p.pulse && p.points.length === 1)).toBe(true);
    layersSeen.props = [];
    act(() => vi.advanceTimersByTime(60_000));
    expect(sunSeen.last).not.toEqual(sunBefore);
    expect(layersSeen.props.some((p) => p.pulse && p.points.length === 1)).toBe(false);
  });
});

describe("ExploreGlobe handle (reduced motion jumps)", () => {
  test("zoomBy clamps the distance; flyTo keeps the distance and faces the point", () => {
    stubReduced(true);
    const { ref } = setup();
    act(() => ref.current!.zoomBy(0.1));
    expect(camera.position.length()).toBeCloseTo(1.6);
    act(() => ref.current!.zoomBy(10));
    expect(camera.position.length()).toBeCloseTo(4);
    act(() => ref.current!.flyTo(0, 90));
    expect(camera.position.x).toBeCloseTo(0);
    expect(camera.position.y).toBeCloseTo(0);
    expect(camera.position.z).toBeCloseTo(-4);
  });
});
