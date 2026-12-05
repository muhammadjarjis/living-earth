"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { latLonToVector3 } from "../../lib/geo";
import type { Fire, Quake } from "../../lib/types";

/** DESIGN.md §2 tokens (shader-side copies of the CSS variables). */
export const QUAKE_COLOR = "#FF6A5A";
export const FIRE_COLOR = "#FFB547";

export type GlobePoint = { lat: number; lon: number; size: number; color: string };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Ring radius in globe radii: clamp(0.006 · 1.6^(mag − 2.5), 0.006, 0.06). */
export const quakeSize = (mag: number) => clamp(0.006 * 1.6 ** (mag - 2.5), 0.006, 0.06);

/** Disc radius in globe radii: clamp(0.003 + 0.0009 · √FRP, 0.003, 0.012). */
export const fireSize = (frp: number) => clamp(0.003 + 0.0009 * Math.sqrt(Math.max(frp, 0)), 0.003, 0.012);

export function toQuakePoints(quakes: Quake[]): GlobePoint[] {
  return quakes.map((q) => ({ lat: q.lat, lon: q.lon, size: quakeSize(q.mag), color: QUAKE_COLOR }));
}

export function toFirePoints(fires: Fire[]): GlobePoint[] {
  return fires.map((f) => ({ lat: f.lat, lon: f.lon, size: fireSize(f.frp), color: FIRE_COLOR }));
}

const dummy = new Object3D();
const color = new Color();

/**
 * Place one instance per point on the sphere, facing outward, scaled by `size`, coloured by
 * `color` × `brightness(i)` (additive blending, so a darker colour reads as more transparent).
 */
export function writeInstances(
  mesh: InstancedMesh,
  points: GlobePoint[],
  radius: number,
  brightness: (i: number) => number = () => 1,
  scale: (i: number) => number = () => 1,
): void {
  mesh.count = points.length;
  points.forEach((p, i) => {
    const [x, y, z] = latLonToVector3(p.lat, p.lon, radius);
    dummy.position.set(x, y, z);
    dummy.lookAt(x * 2, y * 2, z * 2); // +z of the geometry points away from the centre
    dummy.scale.setScalar(p.size * scale(i));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(p.color).multiplyScalar(brightness(i)));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** Deterministic per-point phase in [0, 1). */
const phase = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

const PULSE_S = 2.4;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

// Soft round disc for fires, drawn on a 2×2 plane.
const DISC_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(1.0);
    #endif
    #ifdef USE_INSTANCING
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    #else
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #endif
  }
`;
const DISC_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, d);
    gl_FragColor = vec4(vColor * a * a, 1.0);
    #include <colorspace_fragment>
  }
`;

type Shape = "ring" | "disc";

function Geometry({ shape }: { shape: Shape }) {
  return shape === "ring" ? <ringGeometry args={[0.8, 1, 40]} /> : <planeGeometry args={[2, 2]} />;
}

function Material({ shape }: { shape: Shape }) {
  return shape === "ring" ? (
    <meshBasicMaterial
      transparent
      blending={AdditiveBlending}
      depthWrite={false}
      side={DoubleSide}
      toneMapped={false}
    />
  ) : (
    <shaderMaterial
      vertexShader={DISC_VERTEX}
      fragmentShader={DISC_FRAGMENT}
      transparent
      blending={AdditiveBlending}
      depthWrite={false}
    />
  );
}

type Props = {
  points: GlobePoint[];
  /** Sphere radius the points sit on (slightly above the Earth to avoid z-fighting). */
  radius: number;
  /** Quake pulse: an extra ring grows r → 3r and fades over 2.4 s, random phase. */
  pulse?: boolean;
  /** "ring" for quakes (default), "disc" for fires. */
  shape?: Shape;
  /** Fire flicker: brightness 0.75–1.0, per-point period 0.8–1.6 s. */
  flicker?: boolean;
};

/** One InstancedMesh for the layer (`count === points.length`), plus one for the pulse rings. */
export function PointLayer({ points, radius, pulse = false, shape = "ring", flicker = false }: Props) {
  const base = useRef<InstancedMesh>(null);
  const rings = useRef<InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    if (base.current) writeInstances(base.current, points, radius);
    // Pulse rings start invisible (black under additive blending) until the first frame.
    if (rings.current) writeInstances(rings.current, points, radius, () => 0);
    invalidate(); // frameloop "demand" (lite, paused) draws only when asked
  }, [points, radius, flicker, pulse, invalidate]);

  // Fixed orientation and position per point, reused every frame by the animations.
  const frames = useMemo(
    () =>
      points.map((p) => {
        const [x, y, z] = latLonToVector3(p.lat, p.lon, radius);
        dummy.position.set(x, y, z);
        dummy.lookAt(x * 2, y * 2, z * 2);
        return { position: new Vector3(x, y, z), quaternion: dummy.quaternion.clone() as Quaternion };
      }),
    [points, radius],
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (flicker && base.current) {
      const mesh = base.current;
      points.forEach((p, i) => {
        const period = 0.8 + 0.8 * phase(i + 7);
        const b = 0.875 + 0.125 * Math.sin((2 * Math.PI * t) / period + phase(i) * 2 * Math.PI);
        mesh.setColorAt(i, color.set(p.color).multiplyScalar(b));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (pulse && rings.current) {
      const mesh = rings.current;
      const m = new Matrix4();
      const s = new Vector3();
      points.forEach((p, i) => {
        const k = (t / PULSE_S + phase(i)) % 1;
        s.setScalar(p.size * (1 + 2 * easeOut(k)));
        m.compose(frames[i].position, frames[i].quaternion, s);
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color.set(p.color).multiplyScalar(1 - easeOut(k)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  if (points.length === 0) return null;
  return (
    <>
      <instancedMesh
        key={`base-${points.length}`}
        ref={base}
        args={[undefined, undefined, points.length]}
        frustumCulled={false}
      >
        <Geometry shape={shape} />
        <Material shape={shape} />
      </instancedMesh>
      {pulse && (
        <instancedMesh
          key={`pulse-${points.length}`}
          ref={rings}
          args={[undefined, undefined, points.length]}
          frustumCulled={false}
        >
          <Geometry shape="ring" />
          <Material shape="ring" />
        </instancedMesh>
      )}
    </>
  );
}
