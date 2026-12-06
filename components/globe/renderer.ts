import type { ComponentProps } from "react";
import type { Canvas } from "@react-three/fiber";
import { WebGLRenderer } from "three";

/** What R3F passes to a `gl` factory (its own type; R3F does not export it). */
type GLProp = NonNullable<ComponentProps<typeof Canvas>["gl"]>;
type DefaultGLProps = Parameters<Extract<GLProp, (...args: never[]) => unknown>>[0];

/**
 * R3F `gl` factory. The render-mode probe only checks that WebGL 2 exists (creating a probe context
 * is a long main-thread task), so the real context can still fail here (blocklisted GPU, lost
 * device). Then `onFail` runs and the renderer never arrives, so nothing throws: the hero falls
 * back to the still poster. Otherwise three gets the very context created here (same canvas,
 * same attributes — those three itself would ask for).
 */
export function glFactory(onFail: () => void) {
  return (defaults: DefaultGLProps): Promise<WebGLRenderer> => {
    const canvas = defaults.canvas as HTMLCanvasElement; // <Canvas> always passes its DOM canvas
    const context = canvas.getContext("webgl2", {
      alpha: true, // three always asks for alpha and handles `alpha: false` itself
      depth: defaults.depth ?? true,
      stencil: defaults.stencil ?? false,
      antialias: defaults.antialias ?? false,
      premultipliedAlpha: defaults.premultipliedAlpha ?? true,
      preserveDrawingBuffer: defaults.preserveDrawingBuffer ?? false,
      powerPreference: defaults.powerPreference ?? "default",
      failIfMajorPerformanceCaveat: defaults.failIfMajorPerformanceCaveat ?? false,
    });
    if (!context) {
      onFail();
      return new Promise<never>(() => {});
    }
    return Promise.resolve(new WebGLRenderer(defaults));
  };
}
