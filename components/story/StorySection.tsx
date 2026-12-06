"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loadHistory } from "../../lib/history/load";
import { CHAPTERS } from "../../lib/story/chapters";
import { CHAPTER_DATA, chapterCopy, type StoryData } from "../../lib/story/copy";
import { iceCopy } from "../../lib/story/ice";
import { temperatureCopy } from "../../lib/story/temperature";
import { useRenderMode } from "../hero/useRenderMode";
import { Co2Chart } from "./Co2Chart";
import { ForestChart } from "./ForestChart";
import { useNearViewport } from "../lazy/useNearViewport";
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
  // The WebGL stage and ScrollTrigger start only once the section is in view: LazyMount mounts the
  // section 600 px early (≈ page load, right under the hero), and the canvas cost TBT there.
  const inView = useNearViewport(sectionRef, { margin: "0px 0px" });
  const { progress, active } = useStoryProgress(sectionRef, chapterRefs, {
    enabled: globe && !reducedMotion && inView,
  });
  const { data, failed } = useChapterData(active, !globe);
  const [decade, setDecade] = useState(0);
  const temperature = data.temperature && temperatureCopy(data.temperature.meta);
  const decadeShown = reducedMotion && data.temperature ? data.temperature.meta.decades.length - 1 : decade;
  const [iceYear, setIceYear] = useState(0);
  const ice = data.ice && iceCopy(data.ice);
  const iceShown = reducedMotion && data.ice ? data.ice.years.length - 1 : iceYear;

  return (
    <section ref={sectionRef} id="story" aria-labelledby="story-title" className="story hero-pad">
      <div className="story-head">
        <h2
          id="story-title"
          className="font-display text-[clamp(2.25rem,2.5vw+1.25rem,3.5rem)] leading-none font-normal"
        >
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
              {inView && (
                <StoryStage
                  mode={mode}
                  progress={progress}
                  active={active}
                  reducedMotion={reducedMotion}
                  data={data}
                  onDecade={setDecade}
                  onIceYear={setIceYear}
                  onError={onStageError}
                />
              )}
            </div>
            {temperature && active === 0 && (
              <p data-testid="story-decade" aria-live="off" className="story-decade font-mono text-base font-medium">
                {temperature.decadeLabel(decadeShown)}
              </p>
            )}
            {ice && active === 1 && (
              <p data-testid="story-year" aria-live="off" className="story-decade text-center">
                <span className="font-mono text-base font-medium">{ice.yearLabel(iceShown).year}</span>
                <span className="block font-sans text-sm text-muted">
                  September extent: {ice.yearLabel(iceShown).extent} million km²
                </span>
              </p>
            )}
          </div>
        )}
        <div className="story-chapters">
          {CHAPTERS.map((c, i) => {
            const copy = chapterCopy(c, data);
            return (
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
                  {copy ? (
                    <>
                      {copy.paragraphs.map((p) => (
                        <p key={p} className="mt-4 max-w-[34rem] text-base leading-[1.6]">
                          {p}
                        </p>
                      ))}
                      {c.id === "temperature" && <TemperatureLegend />}
                      {c.id === "forest" && data.forest && (
                        <ForestChart
                          data={data.forest}
                          progress={progress}
                          animate={globe && !reducedMotion}
                          live={Math.abs(active - 3) <= 1}
                        />
                      )}
                      {c.id === "co2" && data.co2 && (
                        <Co2Chart
                          data={data.co2}
                          progress={progress}
                          animate={globe && !reducedMotion}
                          live={Math.abs(active - 2) <= 1}
                        />
                      )}
                      <p className="mt-3 max-w-[34rem] text-sm leading-[1.5] text-muted">{copy.note}</p>
                    </>
                  ) : (
                    <p className="mt-4 max-w-[34rem] text-sm leading-[1.5] text-muted">
                      {failed.has(CHAPTER_DATA[c.id])
                        ? "This chapter's data could not be loaded."
                        : "Loading the record…"}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Loads each chapter's data file once the reader is within one chapter of it (a prefetch); before the
 * first scroll that is chapters 1–2. Without a globe (`all`) the page is text and charts only, so every
 * file loads at once (about 60 KB gzip in all). A failed file is remembered, not retried.
 */
function useChapterData(active: number, all: boolean) {
  const [data, setData] = useState<StoryData>({});
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const started = useRef(new Set<string>());

  useEffect(() => {
    CHAPTERS.forEach((c, i) => {
      const key = CHAPTER_DATA[c.id];
      if ((!all && Math.abs(i - active) > 1) || started.current.has(key)) return;
      started.current.add(key);
      loadHistory(key).then(
        (d) => setData((prev) => ({ ...prev, [key]: d })),
        () => setFailed((prev) => new Set(prev).add(key)),
      );
    });
  }, [active, all]);

  return { data, failed };
}

const RAMP_STOPS = ["#2C6BAC", "#7AAFD8", "#E9E4DA", "#F4B36B", "#E2703A", "#B5332A"];

/** DESIGN.md §13 temperature legend: the ramp, its ticks, and the "No data" swatch. */
function TemperatureLegend() {
  return (
    <div data-testid="temperature-legend" className="mt-5 max-w-[20rem] font-mono text-xs text-muted">
      <div
        className="h-3 rounded-[2px]"
        style={{
          background: `linear-gradient(to right, ${RAMP_STOPS.join(", ")})`,
        }}
      />
      <div className="mt-1 flex justify-between">
        {["−2", "−1", "0", "+1", "+2", "+3 °C"].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="size-3 border border-muted" />
        <span>No data</span>
      </div>
    </div>
  );
}
