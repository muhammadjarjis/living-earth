"use client";

import { useRef, type ReactNode } from "react";
import { useNearViewport } from "./useNearViewport";

/** A block of `minHeight` (so nothing shifts) that renders `children` only once near the viewport. */
export function LazyMount({ minHeight, children, id }: { minHeight: string; children: ReactNode; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref);
  return (
    <div ref={ref} id={id} style={{ minHeight }}>
      {near ? children : null}
    </div>
  );
}
