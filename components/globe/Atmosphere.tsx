"use client";

import { useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { AdditiveBlending, BackSide, Color, Vector3, type ShaderMaterial } from "three";

const ATMOSPHERE = "#7DB7FF";

const VERTEX = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosW = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// DESIGN.md §5: intensity = pow(0.72 − N·V, 3), one hue, fading to 25% on the night side.
const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSunDir;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    float intensity = pow(clamp(0.72 - dot(N, V), 0.0, 1.5), 3.0);
    float day = mix(0.25, 1.0, smoothstep(-0.25, 0.25, dot(N, normalize(uSunDir))));
    gl_FragColor = vec4(uColor * intensity * day, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Back-side glow shell, radius 1.025, additive, no depth write. */
export function Atmosphere({ sun }: { sun: [number, number, number] }) {
  const material = useRef<ShaderMaterial>(null);
  const invalidate = useThree((s) => s.invalidate);
  const uniforms = useMemo(
    () => ({ uColor: { value: new Color(ATMOSPHERE) }, uSunDir: { value: new Vector3() } }),
    [],
  );

  useEffect(() => {
    material.current?.uniforms.uSunDir.value.set(...sun);
    invalidate();
  }, [sun, invalidate]);

  return (
    <mesh>
      <sphereGeometry args={[1.025, 96, 48]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        side={BackSide}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
