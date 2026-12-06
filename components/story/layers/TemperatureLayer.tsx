import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DataArrayTexture, NearestFilter, RedFormat, UnsignedByteType, Vector3, type ShaderMaterial } from "three";
import type { TemperatureHistory } from "../../../lib/history/load";
import { anomalyColor, decadeFor, temperatureFrame } from "../../../lib/story/temperature";

/** Just above the Earth (radius 1), under the atmosphere shell (1.025). */
const RADIUS = 1.004;

const VERTEX = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vPos = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Cells: byte = Int8 tenths of °C + 128; 0 = no data (transparent). Rows north→south, columns from 180°W.
// Longitude follows lib/geo latLonToVector3: x = cos φ cos λ, z = −cos φ sin λ.
const FRAGMENT = /* glsl */ `
  precision highp sampler2DArray;
  uniform sampler2DArray uCells;
  uniform float uFrom;
  uniform float uTo;
  uniform float uMix;
  uniform float uFade;
  uniform vec3 uRamp[6];
  varying vec3 vPos;

  vec4 cell(float layer, ivec2 xy) {
    float v = texelFetch(uCells, ivec3(xy, int(layer)), 0).r * 255.0;
    if (v < 0.5) return vec4(0.0);
    float a = (v - 128.0) * 0.1;
    float x = clamp(a + 2.0, 0.0, 5.0);
    int i = int(min(floor(x), 4.0));
    vec3 c = mix(uRamp[i], uRamp[i + 1], x - float(i));
    return vec4(c, min(0.8, 0.2 + 0.2 * abs(a)));
  }

  void main() {
    float lat = degrees(asin(clamp(vPos.y, -1.0, 1.0)));
    float lon = degrees(atan(-vPos.z, vPos.x));
    ivec2 xy = ivec2(clamp(floor((lon + 180.0) / 2.0), 0.0, 179.0), clamp(floor((90.0 - lat) / 2.0), 0.0, 89.0));
    vec4 a = cell(uFrom, xy);
    vec4 b = cell(uTo, xy);
    float alpha = mix(a.a, b.a, uMix);
    if (alpha <= 0.0) discard;
    vec3 rgb = mix(a.rgb * a.a, b.rgb * b.a, uMix) / alpha;
    gl_FragColor = vec4(rgb, alpha * uFade);
  }
`;

type Props = {
  data: TemperatureHistory;
  /** Story progress (0..4); this layer uses chapter 1's share (temperatureFrame). */
  progress: RefObject<number>;
  reducedMotion: boolean;
  active: number;
  /** Called when the decade on show changes (the label beside the globe). */
  onDecade?: (i: number) => void;
};

/** DESIGN.md §13 temperature anomalies per decade, blended between neighbours as chapter 1 scrolls. */
export function TemperatureLayer({ data, progress, reducedMotion, active, onDecade }: Props) {
  const invalidate = useThree((s) => s.invalidate);
  const material = useRef<ShaderMaterial>(null);
  const count = data.meta.decades.length;
  const shown = useRef(-1);

  const texture = useMemo(() => {
    const t = new DataArrayTexture(data.cells, data.meta.width, data.meta.height, count);
    t.format = RedFormat;
    t.type = UnsignedByteType;
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    return t;
  }, [data, count]);
  useEffect(() => () => texture.dispose(), [texture]);

  const uniforms = useMemo(
    () => ({
      uCells: { value: texture },
      uFrom: { value: 0 },
      uTo: { value: 0 },
      uMix: { value: 0 },
      uFade: { value: 1 },
      uRamp: { value: [-2, -1, 0, 1, 2, 3].map((c) => new Vector3(...anomalyColor(c))) },
    }),
    [texture],
  );

  useEffect(() => invalidate(), [uniforms, active, reducedMotion, invalidate]);

  useFrame(() => {
    const u = material.current?.uniforms;
    if (!u) return;
    const f = reducedMotion ? { t: 1, fade: active === 0 ? 1 : 0 } : temperatureFrame(progress.current ?? 0);
    const d = decadeFor(f.t, count);
    u.uFrom.value = d.from;
    u.uTo.value = d.to;
    u.uMix.value = d.mix;
    u.uFade.value = f.fade;
    const i = d.mix < 0.5 ? d.from : d.to;
    if (i !== shown.current) {
      shown.current = i;
      onDecade?.(i);
    }
  });

  return (
    <mesh renderOrder={1}>
      <sphereGeometry args={[RADIUS, 128, 64]} />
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
