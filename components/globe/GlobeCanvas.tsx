"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Color, Vector3 } from "three";
import { capFires, MAX_FIRES } from "../../lib/data/firms";
import { latLonToVector3 } from "../../lib/geo";
import { largestQuake } from "../../lib/largest-quake";
import { subsolarPoint, sunDirection } from "../../lib/sun";
import type { Fire, Quake, RenderMode } from "../../lib/types";
import { Atmosphere } from "./Atmosphere";
import { Earth } from "./Earth";
import { PointLayer, quakeSize, toFirePoints, toQuakePoints } from "./PointLayer";

const LITE_MAX_FIRES = 1000;
const PULSE_MAX_AGE_MS = 6 * 3_600_000;
const CAMERA_DISTANCE = 3.2;
const ORBIT_TURN_S = 120;
const RESUME_AFTER_S = 4;
const RAMP_S = 1.2;
const INTRO_S = 1.6;
/** Largest-quake marker: second ring at 1.6× in --foreground (#F3EFE7) at 50%. */
const MARKER_COLOR = `#${new Color("#F3EFE7").multiplyScalar(0.5).getHexString()}`;

type Props = {
  mode: Exclude<RenderMode, "static">;
  quakes: Quake[];
  fires: Fire[];
  /** The hero's "Pause rotation" button (DESIGN.md §7): stops orbit, pulse and flicker. */
  paused?: boolean;
};

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getReduced = () => window.matchMedia(REDUCED).matches;

/** Client-only (WebGL). Task 8 loads it with next/dynamic and ssr: false. */
export function GlobeCanvas({ mode, quakes, fires, paused = false }: Props) {
  const reducedMotion = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const full = mode === "full";
  const animate = full && !paused && !reducedMotion;

  // Sun position: now, then once a minute.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const sun = useMemo(() => sunDirection(new Date(now)), [now]);

  // Default view: 35° east of the sub-solar longitude, 15° N (the afternoon side).
  const [cameraPosition] = useState(() => {
    const { lon } = subsolarPoint(new Date());
    return latLonToVector3(15, lon + 35, CAMERA_DISTANCE);
  });

  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  const layers = useMemo(() => {
    const recent = quakes.filter((q) => now - q.time < PULSE_MAX_AGE_MS);
    const older = quakes.filter((q) => now - q.time >= PULSE_MAX_AGE_MS);
    const largest = largestQuake(quakes);
    return {
      recent: toQuakePoints(recent),
      older: toQuakePoints(older),
      fires: toFirePoints(capFires(fires, full ? MAX_FIRES : LITE_MAX_FIRES)),
      marker: largest
        ? [{ lat: largest.lat, lon: largest.lon, size: quakeSize(largest.mag) * 1.6, color: MARKER_COLOR }]
        : [],
    };
  }, [quakes, fires, now, full]);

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
        dpr={full ? [1, 2] : [1, 1.5]}
        frameloop={animate ? "always" : "demand"}
        camera={{ fov: 35, near: 0.1, far: 100, position: cameraPosition }}
        gl={{ antialias: true, alpha: true }}
      >
        <Stars />
        <Earth mode={mode} sun={sun} intro={full && !reducedMotion} onReady={onReady} />
        <Atmosphere sun={sun} />
        <PointLayer points={layers.fires} radius={1.003} shape="disc" flicker={animate} />
        <PointLayer points={layers.older} radius={1.002} />
        <PointLayer points={layers.recent} radius={1.002} pulse={animate} />
        <PointLayer points={layers.marker} radius={1.002} />
        <Controls orbit={animate} />
      </Canvas>
    </div>
  );
}

/**
 * Drag to rotate, no pan, zoom 1.6–4 radii. In full mode the camera orbits the fixed Earth
 * (1 turn / 120 s) so the day–night line stays true; drag stops it, it resumes after 4 s idle
 * with a 1.2 s ease-in.
 */
function Controls({ orbit }: { orbit: boolean }) {
  const clock = useThree((s) => s.clock);
  const dragging = useRef(false);
  // First orbit starts when the 1.6 s intro sweep ends.
  const idleSince = useRef(INTRO_S - RESUME_AFTER_S);
  const axis = useMemo(() => new Vector3(0, 1, 0), []);

  // Resuming after "Pause rotation": ramp up again instead of jumping to full speed.
  useEffect(() => {
    if (orbit && clock.getElapsedTime() > INTRO_S) {
      idleSince.current = clock.getElapsedTime() - RESUME_AFTER_S;
    }
  }, [orbit, clock]);

  useFrame(({ camera, clock }, delta) => {
    if (!orbit || dragging.current) return;
    const idle = clock.getElapsedTime() - idleSince.current - RESUME_AFTER_S;
    if (idle <= 0) return;
    const ramp = Math.min(idle / RAMP_S, 1) ** 2; // ease-in
    // Negative angle: the camera drifts west, so the surface turns eastward like the real Earth.
    camera.position.applyAxisAngle(axis, ((-2 * Math.PI) / ORBIT_TURN_S) * delta * ramp);
  });

  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={1.6}
      maxDistance={4}
      onStart={() => {
        dragging.current = true;
      }}
      onEnd={() => {
        dragging.current = false;
        idleSince.current = clock.getElapsedTime();
      }}
    />
  );
}

/** ~2,000 seeded procedural stars, 0.5–1.5 px, opacity 0.25–0.7, no twinkle. No asset. */
function Stars() {
  const dpr = useThree((s) => s.viewport.dpr);
  const uniforms = useMemo(() => ({ uDpr: { value: dpr } }), [dpr]);
  const geometry = useMemo(() => {
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const count = 2000;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const z = rand() * 2 - 1;
      const t = rand() * 2 * Math.PI;
      const r = Math.sqrt(1 - z * z) * 40;
      positions.set([r * Math.cos(t), z * 40, r * Math.sin(t)], i * 3);
      sizes[i] = 0.5 + rand();
      alphas[i] = 0.25 + 0.45 * rand();
    }
    return { positions, sizes, alphas };
  }, []);

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[geometry.positions, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[geometry.sizes, 1]} />
        <bufferAttribute attach="attributes-aAlpha" args={[geometry.alphas, 1]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={/* glsl */ `
          attribute float aSize;
          attribute float aAlpha;
          uniform float uDpr;
          varying float vAlpha;
          void main() {
            vAlpha = aAlpha;
            gl_PointSize = aSize * uDpr;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={/* glsl */ `
          varying float vAlpha;
          void main() {
            if (length(gl_PointCoord - 0.5) > 0.5) discard;
            gl_FragColor = vec4(vec3(1.0), vAlpha);
            #include <colorspace_fragment>
          }
        `}
      />
    </points>
  );
}
