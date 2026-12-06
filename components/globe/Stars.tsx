"use client";

import { useMemo } from "react";
import { useThree } from "@react-three/fiber";

/** ~2,000 seeded procedural stars, 0.5–1.5 px, opacity 0.25–0.7, no twinkle. No asset. */
export function Stars() {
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
