"use client";

import dynamic from "next/dynamic";
import { LazyMount } from "../lazy/LazyMount";

// Its own chunk, fetched only when LazyMount renders it (near the viewport): the page's First Load
// JS gains only LazyMount. ssr: false — LazyMount renders nothing on the server anyway.
const Explore = dynamic(() => import("./Explore").then((m) => m.Explore), { ssr: false });

/** Explore below the hero, holding its room (--explore-min-h, DESIGN.md §12) until it mounts. */
export function LazyExplore() {
  return (
    <LazyMount minHeight="var(--explore-min-h)">
      <Explore />
    </LazyMount>
  );
}
