"use client";

import dynamic from "next/dynamic";
import { LazyMount } from "../lazy/LazyMount";

// Its own chunk (with GSAP and the stage), fetched only when LazyMount renders it near the viewport.
const StorySection = dynamic(() => import("./StorySection").then((m) => m.StorySection), { ssr: false });

/** The story below the hero, holding its room (--story-min-h, DESIGN.md §13) until it mounts. */
export function LazyStory() {
  return (
    <LazyMount minHeight="var(--story-min-h)">
      <StorySection />
    </LazyMount>
  );
}
