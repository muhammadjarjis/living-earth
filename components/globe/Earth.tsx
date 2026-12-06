"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, NoColorSpace, SRGBColorSpace, TextureLoader, Vector3, type ShaderMaterial, type Texture } from "three";
import { texturesFor } from "../../lib/textures";
import type { RenderMode } from "../../lib/types";

/**
 * Sphere resolution. three's SphereGeometry UVs already match latLonToVector3 for an
 * equirectangular map (u = 0.5 is Greenwich, v = 1 the North Pole), so the mesh is not rotated
 * (tests/earth-mapping.test.ts).
 */
export const EARTH_SEGMENTS = { width: 128, height: 64 };

const CITY_LIGHTS = "#9FB3CC";
const ATMOSPHERE = "#7DB7FF";
/** Intro: dot(N, S) is shifted by this much at the start, so the globe begins fully dark. */
const SWEEP_START = 2.2;
const SWEEP_MS = 1600;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosW = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// DESIGN.md §5: lit = smoothstep(-0.12, 0.18, N·S); day = albedo · (0.06 + max(N·S, 0));
// night = city-lights · pow(mask, 1.4) · 1.2 · (1 − lit); thin rim, stronger on the lit side.
const FRAGMENT = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform vec3 uSunDir;
  uniform vec3 uCity;
  uniform vec3 uAtmos;
  uniform float uSweep;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vec3 N = normalize(vNormalW);
    vec3 S = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vPosW);
    float ns = dot(N, S) - uSweep;
    float lit = smoothstep(-0.12, 0.18, ns);
    vec3 day = texture2D(uDay, vUv).rgb * (0.06 + max(ns, 0.0));
    float mask = texture2D(uNight, vUv).r;
    vec3 night = uCity * pow(mask, 1.4) * 1.2 * (1.0 - lit);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.6 * mix(0.35, 1.0, lit);
    gl_FragColor = vec4(day * lit + night + uAtmos * rim, 1.0);
    #include <colorspace_fragment>
  }
`;

type Props = {
  /** Texture pair to load (lib/globe-budget.ts: small screens get "lite" even in full mode). */
  mode: Exclude<RenderMode, "static">;
  /** Unit vector to the sun (lib/sun.ts). */
  sun: [number, number, number];
  /** Full mode without reduced motion: sweep the terminator in from full night. */
  intro: boolean;
  /** Called once both textures have loaded (or failed), so the canvas can fade in. */
  onReady: () => void;
};

export function Earth({ mode, sun, intro, onReady }: Props) {
  const material = useRef<ShaderMaterial>(null);
  const invalidate = useThree((s) => s.invalidate);
  const [maps, setMaps] = useState<{ day: Texture; night: Texture } | null>(null);
  const introStart = useRef<number | null>(null);

  const uniforms = useMemo(
    () => ({
      uDay: { value: null as Texture | null },
      uNight: { value: null as Texture | null },
      uSunDir: { value: new Vector3() },
      uCity: { value: new Color(CITY_LIGHTS) },
      uAtmos: { value: new Color(ATMOSPHERE) },
      uSweep: { value: intro ? SWEEP_START : 0 },
    }),
    // Built once; later changes go through the material ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Load only this mode's pair (lite never downloads the 4096 files), dispose on unmount.
  useEffect(() => {
    let cancelled = false;
    const loaded: Texture[] = [];
    const loader = new TextureLoader();
    const { day, night } = texturesFor(mode);
    Promise.all([loader.loadAsync(day), loader.loadAsync(night)])
      .then(([d, n]) => {
        if (cancelled) {
          d.dispose();
          n.dispose();
          return;
        }
        loaded.push(d, n);
        d.colorSpace = SRGBColorSpace;
        d.anisotropy = 4;
        n.colorSpace = NoColorSpace; // grayscale mask
        setMaps({ day: d, night: n });
      })
      .catch(() => {
        // Keep the data points visible over a dark globe rather than showing nothing.
        if (!cancelled) onReady();
      });
    return () => {
      cancelled = true;
      loaded.forEach((t) => t.dispose());
    };
  }, [mode, onReady]);

  useEffect(() => {
    const m = material.current;
    if (!m || !maps) return;
    m.uniforms.uDay.value = maps.day;
    m.uniforms.uNight.value = maps.night;
    introStart.current = null;
    onReady();
    invalidate();
  }, [maps, onReady, invalidate]);

  useEffect(() => {
    material.current?.uniforms.uSunDir.value.set(...sun);
    invalidate();
  }, [sun, invalidate]);

  useFrame(({ clock }) => {
    const m = material.current;
    if (!m || !maps) return;
    if (!intro) {
      m.uniforms.uSweep.value = 0;
      return;
    }
    introStart.current ??= clock.getElapsedTime();
    const k = Math.min((clock.getElapsedTime() - introStart.current) / (SWEEP_MS / 1000), 1);
    m.uniforms.uSweep.value = SWEEP_START * (1 - k) ** 3; // ease-out
  });

  return (
    <mesh>
      <sphereGeometry args={[1, EARTH_SEGMENTS.width, EARTH_SEGMENTS.height]} />
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={VERTEX} fragmentShader={FRAGMENT} />
    </mesh>
  );
}
