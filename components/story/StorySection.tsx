"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { CHAPTERS } from "../../lib/story/chapters";
import { useRenderMode } from "../hero/useRenderMode";
import { useStoryProgress } from "./useStoryProgress";

// WebGL is client-only; three.js and GSAP stay in this lazily mounted chunk, never in the hero's.
const StoryStage = dynamic(() => import("./StoryStage").then((m) => m.StoryStage), { ssr: false });

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  if (typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener?.("change", cb);
  return () => mq.removeEventListener?.("change", cb);
};
const getReduced = () => typeof window.matchMedia === "function" && window.matchMedia(REDUCED).matches;

/** DESIGN.md §13, option A "Margin notes": chapter text left, sticky globe right (on top below 1024 px). */
export function StorySection() {
  const [stageFailed, setStageFailed] = useState(false);
  const onStageError = useCallback(() => setStageFailed(true), []);
  const detected = useRenderMode();
  const mode = stageFailed ? "static" : detected;
  const globe = mode === "full" || mode === "lite";
  const reducedMotion = useSyncExternalStore(subscribeReduced, getReduced, () => false);

  const sectionRef = useRef<HTMLElement>(null);
  const chapterRefs = useRef<(HTMLElement | null)[]>([]);
  const { progress, active } = useStoryProgress(sectionRef, chapterRefs, { enabled: globe && !reducedMotion });

  return (
    <section ref={sectionRef} id="story" aria-labelledby="story-title" className="story hero-pad">
      <div className="story-head">
        <h2 id="story-title" className="font-display text-[clamp(2.25rem,2.5vw+1.25rem,3.5rem)] leading-none font-normal">
          How we got here
        </h2>
        <p className="mt-3 max-w-[60ch] text-base leading-[1.6] text-muted">
          Four records, measured for decades, show how the planet has changed.
        </p>
      </div>
      <div className={globe ? "story-grid" : "story-grid story-grid--text"}>
        {globe && (
          <div className="story-stage">
            <div className="story-globe-box">
              <StoryStage
                mode={mode}
                progress={progress}
                active={active}
                reducedMotion={reducedMotion}
                onError={onStageError}
              />
            </div>
          </div>
        )}
        <div className="story-chapters">
          {CHAPTERS.map((c, i) => (
            <article
              key={c.id}
              ref={(el) => {
                chapterRefs.current[i] = el;
              }}
              aria-labelledby={`story-${c.id}`}
              className="story-chapter"
            >
              <div className="story-text">
                <p className="font-mono text-xs font-medium tracking-[0.14em] text-muted uppercase">{c.kicker}</p>
                <h3
                  id={`story-${c.id}`}
                  className="mt-3 font-display text-[clamp(1.75rem,1.5vw+1.25rem,2.5rem)] leading-[1.05] font-normal"
                >
                  {c.title}
                </h3>
                {c.paragraphs.map((p) => (
                  <p key={p} className="mt-4 max-w-[34rem] text-base leading-[1.6]">
                    {p}
                  </p>
                ))}
                <p className="mt-3 max-w-[34rem] text-sm leading-[1.5] text-muted">{c.note}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
