import { useEffect, useState, type RefObject } from "react";

/** Only here is the chapter text sticky (DESIGN.md §13 layout); below, it scrolls away before a chart could finish. */
const DESKTOP = "(min-width: 1024px)";

/** True once, at mount, on screens where charts follow the scroll. */
export function useDesktop(): boolean {
  const [desktop] = useState(() => typeof window.matchMedia === "function" && window.matchMedia(DESKTOP).matches);
  return desktop;
}

/**
 * `compute(progress.current)`, re-read every animation frame while `live`; React re-renders only when
 * the result changes (compute should return coarse values: a month, a bar count).
 */
export function useScrub<T>(progress: RefObject<number>, compute: (p: number) => T, live: boolean): T {
  const [value, setValue] = useState(() => compute(progress.current ?? 0));
  useEffect(() => {
    if (!live) return;
    let raf = 0;
    const tick = () => {
      const next = compute(progress.current ?? 0);
      setValue((prev) => (Object.is(prev, next) ? prev : next));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, progress, compute]);
  return value;
}

/** Width of the element in CSS px (ResizeObserver), `fallback` before the first measure and in tests. */
export function useWidth(ref: RefObject<HTMLElement | null>, fallback = 340): number {
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}
