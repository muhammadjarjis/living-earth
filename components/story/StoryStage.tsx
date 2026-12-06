"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { globeBudget, SMALL_SCREEN } from "../../lib/globe-budget";
import { poseAt, poseToPosition } from "../../lib/story/camera";
import { latLonToVector3 } from "../../lib/geo";
import { CHAPTERS, INTRO_POSE, type CameraPose } from "../../lib/story/chapters";
import type { RenderMode } from "../../lib/types";
import { Atmosphere } from "../globe/Atmosphere";
import { Earth } from "../globe/Earth";
import { glFactory } from "../globe/renderer";
import { Stars } from "../globe/Stars";
import type { StoryData } from "../../lib/story/copy";
import { ForestMarker } from "./layers/ForestMarker";
import { IceLayer } from "./layers/IceLayer";
import { TemperatureLayer } from "./layers/TemperatureLayer";

type Props = {
  mode: Exclude<RenderMode, "static">;
  progress: RefObject<number>;
  active: number;
  reducedMotion: boolean;
  /** History loaded so far; a chapter's layer appears once its data is here. */
  data: StoryData;
  /** The temperature layer's decade on show changed. */
  onDecade?: (i: number) => void;
  /** The ice layer's year on show changed. */
  onIceYear?: (i: number) => void;
  onError?: () => void;
};

/**
 * The story is history, not "right now": light comes from just above and east of the camera, so the
 * chapter's region is always in daylight (the hero and Explore keep the real sun).
 */
const lightFor = (p: CameraPose): [number, number, number] => latLonToVector3(Math.min(p.lat + 15, 89), p.lon + 25, 1);
/** Light updates in 2° steps of the camera pose (a React render each step, not each frame). */
const lightKey = (p: CameraPose) => `${Math.round(p.lat / 2)}:${Math.round(p.lon / 2)}`;

/** Idle this long after the last progress change → back to frameloop "demand". */
const IDLE_MS = 1000;

/** Client-only (WebGL): load with next/dynamic and ssr: false. The camera follows the scroll (§13). */
export function StoryStage({ mode, progress, active, reducedMotion, data, onDecade, onIceYear, onError }: Props) {
  const [smallScreen] = useState(() => window.matchMedia(SMALL_SCREEN).matches);
  const budget = globeBudget(mode, smallScreen);
  const [sun, setSun] = useState(() => lightFor(INTRO_POSE));
  const gl = useMemo(() => glFactory(() => onError?.()), [onError]);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const [cameraPosition] = useState(() => poseToPosition(INTRO_POSE));
  const forestLabel = useRef<HTMLSpanElement>(null);
  const placeForestLabel = useCallback((x: number, y: number, opacity: number) => {
    const el = forestLabel.current;
    if (!el) return;
    el.style.opacity = String(opacity);
    el.style.transform = `translate(${x}px, ${y}px) translateY(-50%)`;
  }, []);

  return (
    <div
      aria-hidden="true"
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
        frameloop="demand"
        camera={{ fov: 35, near: 0.1, far: 100, position: cameraPosition }}
        gl={gl}
      >
        <Stars />
        <Earth mode={budget.textures} sun={sun} intro={false} onReady={onReady} />
        {data.temperature && active <= 1 && (
          <TemperatureLayer
            data={data.temperature}
            progress={progress}
            active={active}
            reducedMotion={reducedMotion}
            onDecade={onDecade}
          />
        )}
        {data.ice && active <= 2 && (
          <IceLayer
            data={data.ice}
            progress={progress}
            active={active}
            reducedMotion={reducedMotion}
            onYear={onIceYear}
          />
        )}
        <Atmosphere sun={sun} />
        {/* Always mounted once loaded, so it keeps setting the label's opacity (0 outside chapter 4). */}
        {data.forest && (
          <ForestMarker
            centroid={data.forest.centroid}
            progress={progress}
            active={active}
            reducedMotion={reducedMotion}
            onLabel={placeForestLabel}
          />
        )}
        <CameraRig progress={progress} active={active} reducedMotion={reducedMotion} onLight={setSun} />
      </Canvas>
      <span
        ref={forestLabel}
        className="pointer-events-none absolute top-0 left-0 rounded-full bg-scrim px-2 py-0.5 font-mono text-[0.8125rem] font-medium whitespace-nowrap text-foreground"
        style={{ opacity: 0 }}
      >
        Indonesia
      </span>
    </div>
  );
}

/**
 * Puts the camera on poseAt(progress) every frame (reduced motion: on the active chapter's pose,
 * a jump cut). Renders continuously only while the scroll moves: a scroll event switches the loop to
 * "always", and after IDLE_MS without a progress change it goes back to "demand".
 */
function CameraRig({
  progress,
  active,
  reducedMotion,
  onLight,
}: Pick<Props, "progress" | "active" | "reducedMotion"> & {
  onLight: (sun: [number, number, number]) => void;
}) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const setFrameloop = useThree((s) => s.setFrameloop);
  const last = useRef({ p: Number.NaN, t: 0 });
  const lit = useRef("");

  useEffect(() => {
    if (reducedMotion) return;
    const wake = () => setFrameloop("always");
    window.addEventListener("scroll", wake, { passive: true });
    return () => window.removeEventListener("scroll", wake);
  }, [reducedMotion, setFrameloop]);

  useEffect(() => invalidate(), [active, reducedMotion, invalidate]);

  useFrame((state) => {
    const p = reducedMotion ? active : progress.current;
    const pose = reducedMotion ? CHAPTERS[active].pose : poseAt(p);
    camera.position.set(...poseToPosition(pose));
    const key = lightKey(pose);
    if (key !== lit.current) {
      lit.current = key;
      onLight(lightFor(pose));
    }
    camera.lookAt(0, 0, 0);
    const now = performance.now();
    if (p !== last.current.p) last.current = { p, t: now };
    else if (now - last.current.t > IDLE_MS && state.frameloop === "always") setFrameloop("demand");
  });

  return null;
}
