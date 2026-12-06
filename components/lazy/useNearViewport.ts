"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * True once `ref` is within `margin` of the viewport. With `keep` (default) it stays true and the
 * observer disconnects. Without IntersectionObserver (old browser, jsdom) it turns true at once.
 * Starts false on the server and the first client render, so hydration matches.
 */
export function useNearViewport(
  ref: RefObject<Element | null>,
  { margin = "600px 0px", keep = true }: { margin?: string; keep?: boolean } = {},
): boolean {
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true); // eslint-disable-line react-hooks/set-state-in-effect -- feature fallback, runs once
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        // Several transitions can queue up while the main thread is busy: the latest is the truth.
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.isIntersecting && keep) {
          setNear(true);
          io.disconnect();
        } else if (!keep) {
          setNear(entry.isIntersecting);
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, keep]);

  return near;
}
