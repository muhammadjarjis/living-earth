import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DataTexture, FloatType, NearestFilter, RedFormat, type ShaderMaterial } from "three";
import type { IceData } from "../../../lib/history/types";
import { TRANSITION } from "../../../lib/story/camera";
import { edgeAt, edgeRows, iceFrame, yearLabelAt } from "../../../lib/story/ice";

/** §13: just above the surface, under the temperature layer's shell. */
const RADIUS = 1.002;

const VERTEX = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vPos = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// uEdges: 360×2 edge latitudes (row 0 current, row 1 = 1979), one per meridian from 180°W; linear
// between meridians, wrapping 359 → 0 (no date-line seam). Inside the edge (poleward) = ice.
// Longitude follows lib/geo latLonToVector3: x = cos φ cos λ, z = −cos φ sin λ.
const FRAGMENT = /* glsl */ `
  uniform sampler2D uEdges;
  uniform float uOpacity;
  varying vec3 vPos;

  float edge(float lon, int row) {
    float x = lon + 180.0;
    float i = floor(x);
    int a = int(mod(i, 360.0));
    int b = int(mod(i + 1.0, 360.0));
    return mix(texelFetch(uEdges, ivec2(a, row), 0).r, texelFetch(uEdges, ivec2(b, row), 0).r, x - i);
  }

  void main() {
    float lat = degrees(asin(clamp(vPos.y, -1.0, 1.0)));
    if (lat < 40.0) discard;
    float lon = degrees(atan(-vPos.z, vPos.x));
    float fill = step(edge(lon, 0), lat) * 0.55;
    // 1979 reference: a 1.5 px line, measured in screen pixels via the latitude's derivative.
    float d = lat - edge(lon, 1);
    float line = (1.0 - smoothstep(0.75, 1.5, abs(d) / max(fwidth(d), 1e-4))) * 0.9;
    float alpha = max(fill, line) * uOpacity;
    if (alpha <= 0.0) discard;
    gl_FragColor = vec4(0.953, 0.937, 0.906, alpha);
  }
`;

type Props = {
  data: IceData;
  /** Story progress (0..4); this layer uses chapter 2's share (iceFrame). */
  progress: RefObject<number>;
  active: number;
  reducedMotion: boolean;
  /** Called when the year on show changes (the label beside the globe). */
  onYear?: (i: number) => void;
};

/** DESIGN.md §13 sea ice: the September pack's outer edge, morphing across the years, over the 1979 line. */
export function IceLayer({ data, progress, active, reducedMotion, onYear }: Props) {
  const invalidate = useThree((s) => s.invalidate);
  const material = useRef<ShaderMaterial>(null);
  const shown = useRef(-1);
  const lastT = useRef(Number.NaN);

  const texture = useMemo(() => {
    const t = new DataTexture(new Float32Array(720), 360, 2, RedFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  const uniforms = useMemo(() => ({ uEdges: { value: texture }, uOpacity: { value: 1 } }), [texture]);
  useEffect(() => invalidate(), [uniforms, active, reducedMotion, invalidate]);

  useFrame(() => {
    const u = material.current?.uniforms;
    if (!u) return;
    const p = progress.current ?? 0;
    const t = reducedMotion ? 1 : iceFrame(p);
    // Fades in during the camera's move from chapter 1, out during the move to chapter 3.
    u.uOpacity.value = reducedMotion
      ? Number(active === 1)
      : Math.min(Math.max((p - (1 - TRANSITION)) / TRANSITION, 0), 1, Math.max((2 - p) / TRANSITION, 0));
    if (t !== lastT.current) {
      lastT.current = t;
      // Through the material (a ref), not the memoised texture: same object, written in place.
      const edges: DataTexture = u.uEdges.value;
      edgeRows(edgeAt(data, t), data.edgeLatDeg[0], edges.image.data as Float32Array);
      edges.needsUpdate = true;
    }
    const i = yearLabelAt(data, t);
    if (i !== shown.current) {
      shown.current = i;
      onYear?.(i);
    }
  });

  return (
    <mesh renderOrder={1}>
      <sphereGeometry args={[RADIUS, 128, 64, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
