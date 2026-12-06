"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Scroll progress through the story, 0..chapters: chapter index + how far through it. Written to a
 * ref on every ScrollTrigger tick (no React render per scroll event); `active` is state and changes
 * only when the chapter does. With `enabled: false` (reduced motion) no ScrollTrigger is made: an
 * IntersectionObserver sets `active` (and progress to that whole number) when a chapter crosses the
 * middle of the viewport. If GSAP fails to load, nothing scrubs and the text stays as it is.
 */
export function useStoryProgress(
  sectionRef: RefObject<HTMLElement | null>,
  chapterRefs: RefObject<(HTMLElement | null)[]>,
  opts: { enabled: boolean },
): { progress: RefObject<number>; active: number } {
  const progress = useRef(0);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const { enabled } = opts;

  useEffect(() => {
    const chapters = chapterRefs.current.filter((el): el is HTMLElement => el !== null);
    if (!sectionRef.current || chapters.length === 0) return;
    const show = (i: number) => {
      if (i !== activeRef.current) {
        activeRef.current = i;
        setActive(i);
      }
    };

    if (!enabled) {
      if (typeof IntersectionObserver !== "function") return;
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            const i = chapters.indexOf(e.target as HTMLElement);
            progress.current = i;
            show(i);
          }
        },
        { rootMargin: "-50% 0px -50% 0px" },
      );
      chapters.forEach((el) => io.observe(el));
      return () => io.disconnect();
    }

    let cancelled = false;
    let triggers: { kill: () => void }[] = [];
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        triggers = chapters.map((el, i) =>
          ScrollTrigger.create({
            trigger: el,
            start: "top center",
            end: "bottom center",
            onUpdate: (self: { progress: number }) => {
              progress.current = i + self.progress;
              show(i);
            },
          }),
        );
      })
      .catch(() => {}); // no GSAP: chapters stay readable, the camera stays on chapter 1
    return () => {
      cancelled = true;
      triggers.forEach((t) => t.kill());
    };
  }, [enabled, sectionRef, chapterRefs]);

  return { progress, active };
}
