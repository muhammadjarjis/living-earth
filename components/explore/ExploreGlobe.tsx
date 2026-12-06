"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentRef,
  type PointerEvent,
  type Ref,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Color, Quaternion, Vector3, type Camera } from "three";
import { pickNearest, type ExploreLayers, type Pickable } from "../../lib/explore";
import { latLonToVector3 } from "../../lib/geo";
import { globeBudget, SMALL_SCREEN } from "../../lib/globe-budget";
import { subsolarPoint, sunDirection } from "../../lib/sun";
import type { Fire, Quake, RenderMode } from "../../lib/types";
import { Atmosphere } from "../globe/Atmosphere";
import { Earth } from "../globe/Earth";
import { markerScreen } from "../globe/marker-screen";
import { fireSize, PointLayer, quakeSize, toFirePoints, toQuakePoints, type GlobePoint } from "../globe/PointLayer";
import { glFactory } from "../globe/renderer";
import { Stars } from "../globe/Stars";
import { requireModifierForWheelZoom } from "../globe/wheel-guard";
import { useNearViewport } from "../lazy/useNearViewport";

const MIN_DISTANCE = 1.6;
const MAX_DISTANCE = 4;
/** Zoom range in globe radii (DESIGN.md §12). */
export const clampDistance = (d: number) => Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, d));

/** Selected point ring: --foreground (#F3EFE7) at 0.9, additive like the hero's marker. */
const HIGHLIGHT_COLOR = `#${new Color("#F3EFE7").multiplyScalar(0.9).getHexString()}`;
const PULSE_MAX_AGE_MS = 6 * 3_600_000;
const POINT_RADIUS = 1.002;
/** A pointer-up within 6 px and 300 ms of its pointer-down is a click; anything else is a drag. */
const CLICK_PX = 6;
const CLICK_MS = 300;
const PICK_PX = 18;
/** --ease-out cubic-bezier(0.22, 1, 0.36, 1) ≈ easeOutQuint; --ease-in-out (0.65, 0, 0.35, 1) ≈ easeInOutCubic. */
const easeOut = (t: number) => 1 - (1 - t) ** 5;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export type ExploreGlobeHandle = { zoomBy(factor: number): void; flyTo(lat: number, lon: number): void };
export type ExploreSelection = { kind: "quake" | "fire"; index: number };

type Props = {
  mode: Exclude<RenderMode, "static">;
  quakes: Quake[];
  fires: Fire[];
  layers: ExploreLayers;
  selected: ExploreSelection | null;
  /** A click on a visible point → that point (index into `quakes`/`fires`); on empty space → null. */
  onSelect: (sel: ExploreSelection | null) => void;
  /** No WebGL 2 context after all; the section then falls back to its static image. */
  onError?: () => void;
  ref?: Ref<ExploreGlobeHandle>;
};

type Scene = { camera: Camera; size: { width: number; height: number } };

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getReduced = () => window.matchMedia(REDUCED).matches;

/** The `max` strongest fires (as the hero's capFires), as indices into `fires` so a pick maps back. */
const strongestFires = (fires: Fire[], max: number) =>
  fires
    .map((_, i) => i)
    .sort((a, b) => fires[b].frp - fires[a].frp)
    .slice(0, max);

const onPoint = new Vector3();

/** Client-only (WebGL): load with next/dynamic and ssr: false. Free orbit, no auto-rotation. */
export function ExploreGlobe({ mode, quakes, fires, layers, selected, onSelect, onError, ref }: Props) {
  const reducedMotion = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const box = useRef<HTMLDivElement>(null);
  // Pulse and flicker need every frame; only while the globe is actually on screen.
  const onScreen = useNearViewport(box, { margin: "0px", keep: false });
  const animate = mode === "full" && !reducedMotion;
  const [smallScreen] = useState(() => window.matchMedia(SMALL_SCREEN).matches);
  const budget = globeBudget(mode, smallScreen);
  // Sun position and the recent/older quake split: now, then once a minute (as the hero).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const sun = useMemo(() => sunDirection(new Date(now)), [now]);
  // The hero's default view (DESIGN.md §5): 35° east of the sub-solar longitude, 15° N, 4 radii.
  const [cameraPosition] = useState(() => latLonToVector3(15, subsolarPoint(new Date(now)).lon + 35, MAX_DISTANCE));
  const gl = useMemo(() => glFactory(() => onError?.()), [onError]);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const scene = useRef<Scene | null>(null);

  const points = useMemo(() => {
    const fireIndices = strongestFires(fires, budget.maxFires);
    return {
      recent: toQuakePoints(quakes.filter((q) => now - q.time < PULSE_MAX_AGE_MS)),
      older: toQuakePoints(quakes.filter((q) => now - q.time >= PULSE_MAX_AGE_MS)),
      fireIndices,
      fires: toFirePoints(fireIndices.map((i) => fires[i])),
    };
  }, [quakes, fires, now, budget.maxFires]);

  const highlight = useMemo((): GlobePoint[] => {
    if (!selected || !layers[selected.kind === "quake" ? "quakes" : "fires"]) return [];
    const item = selected.kind === "quake" ? quakes[selected.index] : fires[selected.index];
    if (!item) return [];
    const size = "mag" in item ? quakeSize(item.mag) : fireSize(item.frp);
    return [{ lat: item.lat, lon: item.lon, size: Math.max(2 * size, 0.02), color: HIGHLIGHT_COLOR }];
  }, [selected, layers, quakes, fires]);

  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  // Only the primary pointer's main button: a right click or a second finger (pinch) is no pick.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    down.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, t: Date.now() } : null;
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = down.current;
    down.current = null;
    const s = scene.current;
    if (!start || !s || !e.isPrimary || e.button !== 0) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_PX || Date.now() - start.t > CLICK_MS) return;
    const rect = e.currentTarget.getBoundingClientRect();
    s.camera.updateMatrixWorld();
    const project = (lat: number, lon: number) =>
      markerScreen(onPoint.set(...latLonToVector3(lat, lon, POINT_RADIUS)), s.camera, s.size.width, s.size.height);
    const items: Pickable[] = [];
    if (layers.quakes) quakes.forEach((q, index) => items.push({ kind: "quake", index, ...project(q.lat, q.lon) }));
    if (layers.fires) {
      points.fireIndices.forEach((index) =>
        items.push({ kind: "fire", index, ...project(fires[index].lat, fires[index].lon) }),
      );
    }
    const hit = pickNearest({ x: e.clientX - rect.left, y: e.clientY - rect.top }, items, PICK_PX);
    onSelect(hit && { kind: hit.kind, index: hit.index });
  };

  return (
    <div
      ref={box}
      aria-hidden="true"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      style={{
        position: "absolute",
        inset: 0,
        opacity: ready ? 1 : 0,
        transition: reducedMotion ? "none" : "opacity 400ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <Canvas
        flat
        dpr={mode === "full" ? [1, 2] : [1, 1.5]}
        frameloop={animate && onScreen ? "always" : "demand"}
        camera={{ fov: 35, near: 0.1, far: 100, position: cameraPosition }}
        gl={gl}
      >
        <Stars />
        <Earth mode={budget.textures} sun={sun} intro={false} onReady={onReady} />
        <Atmosphere sun={sun} />
        {layers.fires && <PointLayer points={points.fires} radius={1.003} shape="disc" flicker={animate} />}
        {layers.quakes && (
          <>
            <PointLayer points={points.older} radius={POINT_RADIUS} />
            <PointLayer points={points.recent} radius={POINT_RADIUS} pulse={animate} />
          </>
        )}
        <PointLayer points={highlight} radius={1.004} />
        <Controls damping={!reducedMotion} />
        <Rig sceneRef={scene} handle={ref} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}

/**
 * Drag to rotate, no pan, zoom 1.6–4 radii, damping 0.08 (off with reduced motion). As in the hero:
 * `touch-action: pan-y` gives vertical swipes back to page scroll, and a plain wheel scrolls the page
 * (zoom needs Ctrl/⌘ + wheel or a pinch).
 */
function Controls({ damping }: { damping: boolean }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  useEffect(() => {
    const el = controls.current?.domElement;
    if (el) el.style.touchAction = "pan-y";
  });
  useEffect(() => {
    const el = controls.current?.domElement;
    return el ? requireModifierForWheelZoom(el) : undefined;
  }, []);
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping={damping}
      dampingFactor={0.08}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
    />
  );
}

type Tween = { from: Vector3; turn: Quaternion; toLength: number; start: number; ms: number; ease: (t: number) => number };

/** Shares the camera with the picking code and drives zoomBy/flyTo (tweened, or a jump with reduced motion). */
function Rig({
  sceneRef,
  handle,
  reducedMotion,
}: {
  sceneRef: RefObject<Scene | null>;
  handle?: Ref<ExploreGlobeHandle>;
  reducedMotion: boolean;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useThree((s) => s.controls) as { update(): void } | null;
  const tween = useRef<Tween | null>(null);

  useEffect(() => {
    sceneRef.current = { camera, size };
  }, [sceneRef, camera, size]);

  useImperativeHandle(handle, () => {
    const go = (to: Vector3, ms: number, ease: (t: number) => number) => {
      if (reducedMotion) {
        tween.current = null;
        camera.position.copy(to);
        controls?.update();
        invalidate();
        return;
      }
      const from = camera.position.clone();
      const turn = new Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
      tween.current = { from, turn, toLength: to.length(), start: performance.now(), ms, ease };
      invalidate();
    };
    return {
      zoomBy: (factor) =>
        go(camera.position.clone().setLength(clampDistance(camera.position.length() * factor)), 400, easeOut),
      flyTo: (lat, lon) =>
        go(new Vector3(...latLonToVector3(lat, lon, camera.position.length())), 800, easeInOut),
    };
  }, [camera, controls, invalidate, reducedMotion]);

  const partial = useMemo(() => new Quaternion(), []);
  useFrame(() => {
    const t = tween.current;
    if (!t) return;
    const k = Math.min((performance.now() - t.start) / t.ms, 1);
    const e = t.ease(k);
    partial.identity().slerp(t.turn, e);
    const length = t.from.length() + (t.toLength - t.from.length()) * e;
    camera.position.copy(t.from).applyQuaternion(partial).setLength(length);
    controls?.update();
    if (k < 1) invalidate();
    else tween.current = null;
  });

  return null;
}
