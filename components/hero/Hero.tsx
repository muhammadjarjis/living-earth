"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FIRE_CAP_NOTE, firesCapped, formatCounter, formatLayerCounter, timeAgo } from "../../lib/format";
import { largestQuake } from "../../lib/largest-quake";
import { liveIndicator, type LiveState } from "../../lib/live-state";
import type { Fire, Quake } from "../../lib/types";
import type { ScreenPoint } from "../globe/GlobeCanvas";
import { placeCallout } from "../globe/callout-placement";
import { useNearViewport } from "../lazy/useNearViewport";
import { useLiveData } from "../live/LiveDataProvider";
import { afterFirstPaint } from "./after-first-paint";
import { StaticEarth } from "./StaticEarth";
import { useRenderMode } from "./useRenderMode";

// WebGL is client-only; the bundle loads only once the mode is full or lite and the first frame is
// painted (the poster holds the box meanwhile), so three.js stays off the critical path.
const GlobeCanvas = dynamic(() => import("../globe/GlobeCanvas").then((m) => m.GlobeCanvas), { ssr: false });

const COUNT_UP_MS = 800;
/** GlobeCanvas's fade-in; the poster under it goes after this. */
const GLOBE_FADE_MS = 400;
/** The callout label keeps this far from the hero's edges (the hero clips its overflow). */
const LABEL_EDGE_PX = 8;

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  if (typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getReduced = () => typeof window.matchMedia === "function" && window.matchMedia(REDUCED).matches;

/** Counts 0 → 1 once over 800 ms (ease-out) after `start`; 1 at once when motion is reduced. */
function useCountUp(start: boolean, animate: boolean): number {
  const [progress, setProgress] = useState(0);
  const finished = useRef(false);
  useEffect(() => {
    if (!start || !animate || finished.current) return;
    let raf = 0;
    let t0: number | undefined;
    const tick = (t: number) => {
      t0 ??= t;
      const k = Math.min((t - t0) / COUNT_UP_MS, 1);
      if (k === 1) finished.current = true;
      setProgress(k);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, animate]);
  return animate ? 1 - (1 - progress) ** 3 : 1;
}

function counterText(quakes: number | undefined, fires: number | undefined): string | null {
  if (quakes !== undefined && fires !== undefined) return formatCounter(fires, quakes);
  if (quakes !== undefined) return formatLayerCounter(quakes, "quake");
  if (fires !== undefined) return formatLayerCounter(fires, "fire");
  return null;
}

const oldest = (states: LiveState<unknown>[]) =>
  states.map((s) => s.data!.fetchedAt).sort((a, b) => Date.parse(a) - Date.parse(b))[0];

/**
 * Age from `fetchedAt`, never from `status`: "updated 5 min ago", "(last update 2 h ago)", or, when
 * one layer is fresh and the other stale, "quakes updated 5 min ago · fires (last update 2 h ago)".
 */
function ageLine(quakes: LiveState<Quake>, fires: LiveState<Fire>, now: number): string | null {
  const layers = [
    { name: "quakes", state: quakes as LiveState<unknown> },
    { name: "fires", state: fires as LiveState<unknown> },
  ].filter((l) => l.state.data);
  if (layers.length === 0) return null;
  const mixed = layers.length === 2 && quakes.status !== fires.status;
  const ok = layers.filter((l) => l.state.status === "ok");
  const stale = layers.filter((l) => l.state.status === "stale");
  const parts: string[] = [];
  if (ok.length) parts.push(`${mixed ? `${ok[0].name} ` : ""}updated ${timeAgo(oldest(ok.map((l) => l.state)), now)}`);
  if (stale.length) {
    parts.push(`${mixed ? `${stale[0].name} ` : ""}(last update ${timeAgo(oldest(stale.map((l) => l.state)), now)})`);
  }
  return parts.join(" · ");
}

export function Hero() {
  // The globe's real WebGL context can still fail (the probe only checks the API): then static.
  const [globeFailed, setGlobeFailed] = useState(false);
  const onGlobeError = useCallback(() => setGlobeFailed(true), []);
  const detected = useRenderMode();
  const mode = globeFailed ? "static" : detected;
  const reducedMotion = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const { quakes, fires } = useLiveData();
  // The hero credit line stays "NASA FIRMS"; the satellite name is shown in the credits section.
  const [paused, setPaused] = useState(false);

  // Ages and the 30-min LIVE limit move with time, not only with new data.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Stable arrays for the globe: new only when a fetch brings new data.
  const quakeItems = useMemo(() => quakes.data?.items ?? [], [quakes.data]);
  const fireItems = useMemo(() => fires.data?.items ?? [], [fires.data]);
  const largest = useMemo(() => largestQuake(quakeItems), [quakeItems]);

  const settled = quakes.status !== "loading" && fires.status !== "loading";
  const qn = quakes.data?.items.length;
  const fn = fires.data?.items.length;
  const hasCount = settled && (qn !== undefined || fn !== undefined);
  const k = useCountUp(hasCount, !reducedMotion);
  // During the count-up a layer that has data never reads 0 (that would look like a real "0 fires");
  // a true count of 0 stays 0.
  const scaled = (n: number | undefined) => (n === undefined || n === 0 ? n : Math.max(1, Math.round(n * k)));
  const counter = hasCount ? counterText(scaled(qn), scaled(fn)) : null;
  // The API's own count (not the globe's lower client cap): at MAX_FIRES it is "4,000+", with a note.
  const capped = hasCount && fn !== undefined && firesCapped(fn);
  const counting = hasCount && k < 1;

  const indicator = liveIndicator(quakes, fires, now);
  const age = settled ? ageLine(quakes, fires, now) : null;

  const callout = largest && {
    line1: `M${largest.mag.toFixed(1)} · ${Math.round(largest.depthKm)} km deep · ${timeAgo(new Date(largest.time).toISOString(), now)}`,
    spoken: `Largest earthquake in the last 24 hours: magnitude ${largest.mag.toFixed(1)}, ${Math.round(largest.depthKm)} km deep, ${timeAgo(new Date(largest.time).toISOString(), now)}, ${largest.place}`,
    place: largest.place,
  };

  // Desktop callout label: placed by writing to the DOM, not React state (it moves every frame).
  // Flipped left / clamped so the hero (overflow hidden) never cuts it off.
  const sectionRef = useRef<HTMLElement>(null);
  // Off screen the globe stops (no orbit, pulse or flicker, frameloop on demand). The user's Pause
  // button keeps its own state; without IntersectionObserver the hero counts as on screen.
  const heroInView = useNearViewport(sectionRef, { margin: "0px", keep: false });
  const globeBoxRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const labelBoxRef = useRef<HTMLSpanElement>(null);
  const leaderRef = useRef<HTMLSpanElement>(null);
  const onLargestQuakeScreen = useCallback((p: ScreenPoint | null) => {
    const wrap = labelRef.current;
    if (!wrap) return;
    wrap.style.opacity = p?.visible ? "1" : "0";
    const box = labelBoxRef.current;
    const leader = leaderRef.current;
    if (!p?.visible || !box || !leader) return;
    // Hero edges in globe-box pixels (the marker's coordinates); null before layout.
    const s = sectionRef.current?.getBoundingClientRect();
    const g = globeBoxRef.current?.getBoundingClientRect();
    const bounds =
      s && g && s.width > 0
        ? {
            left: s.left - g.left + LABEL_EDGE_PX,
            top: s.top - g.top + LABEL_EDGE_PX,
            right: s.right - g.left - LABEL_EDGE_PX,
            bottom: s.bottom - g.top - LABEL_EDGE_PX,
          }
        : null;
    const place = placeCallout(p, { width: box.offsetWidth, height: box.offsetHeight }, bounds);
    box.style.transform = `translate(${Math.round(place.left)}px, ${Math.round(place.top)}px)`;
    leader.style.width = `${place.line.length.toFixed(1)}px`;
    leader.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${place.line.angle.toFixed(2)}deg)`;
  }, []);

  const globe = mode === "full" || mode === "lite";

  const [painted, setPainted] = useState(false);
  useEffect(() => (globe ? afterFirstPaint(() => setPainted(true)) : undefined), [globe]);

  // The poster stays under the canvas until the canvas has faded in over it.
  const [globeReady, setGlobeReady] = useState(false);
  const [globeShown, setGlobeShown] = useState(false);
  const onGlobeReady = useCallback(() => setGlobeReady(true), []);
  useEffect(() => {
    if (!globeReady) return;
    const id = setTimeout(() => setGlobeShown(true), GLOBE_FADE_MS);
    return () => clearTimeout(id);
  }, [globeReady]);

  return (
    <section
      id="hero"
      ref={sectionRef}
      data-rect="section"
      className="relative isolate min-h-[max(100svh,640px)] overflow-hidden bg-background"
    >
      <div ref={globeBoxRef} data-rect="box" className="globe-box">
        {/* From the server render on: the box is never empty and the poster is the LCP element. */}
        {!(globe && globeShown) && <StaticEarth />}
        {globe && painted && (
          <GlobeCanvas
            mode={mode}
            quakes={quakeItems}
            fires={fireItems}
            paused={paused || !heroInView}
            onLargestQuakeScreen={onLargestQuakeScreen}
            onReady={onGlobeReady}
            onError={onGlobeError}
          />
        )}
        {globe && (
          <div
            ref={labelRef}
            data-testid="callout-label"
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 hidden transition-opacity duration-200 motion-reduce:transition-none lg:block"
            style={{ opacity: 0 }}
          >
            {callout && (
              <>
                {/* 1 px leader from the marker to the label's near edge; both placed by placeCallout. */}
                <span
                  ref={leaderRef}
                  data-testid="callout-leader"
                  className="absolute top-0 left-0 h-px origin-left bg-muted"
                />
                <span
                  ref={labelBoxRef}
                  data-testid="callout-box"
                  className="absolute top-0 left-0 border border-[rgb(243_239_231/0.16)] bg-scrim px-3 py-2 font-mono text-[0.8125rem] leading-[1.45] whitespace-nowrap"
                >
                  <span className="block text-foreground">{callout.line1}</span>
                  <span className="block text-muted">{callout.place}</span>
                </span>
              </>
            )}
          </div>
        )}
      </div>

      <div aria-hidden="true" className="hero-scrim-desktop pointer-events-none absolute inset-0 hidden lg:block" />

      {/* Text layer over the globe: lets pointer input through (drag, zoom), except on controls
          and content-width text blocks (pointer-events-auto with w-fit). */}
      <div data-testid="hero-overlay" className="pointer-events-none relative flex min-h-[max(100svh,640px)] flex-col">
        <div className="hero-top flex flex-col pb-8 lg:flex-1 lg:pb-0">
          <header className="hero-pad flex min-h-16 items-center justify-between gap-4 pt-2">
            <p className="font-mono text-xs leading-none font-medium tracking-[0.14em] uppercase">Living Earth</p>
            {/* On the scrim: a globe zoomed in under the header cannot lower the contrast. */}
            <div
              className={`flex min-h-11 items-center gap-1 rounded-full bg-scrim pl-4 ${mode === "full" || mode === null ? "" : "pr-4"}`}
            >
              <span
                data-testid="live-indicator"
                className={`font-mono text-xs leading-none font-medium tracking-[0.14em] uppercase ${indicator.live ? "text-foreground" : "text-muted"}`}
              >
                <span aria-hidden="true" className={indicator.live ? "text-live" : undefined}>
                  {indicator.live ? "●" : "○"}
                </span>{" "}
                {indicator.text}
              </span>
              {mode === "full" && (
                <button
                  type="button"
                  aria-label="Pause rotation"
                  aria-pressed={paused}
                  onClick={() => setPaused((p) => !p)}
                  className="pointer-events-auto grid size-11 place-items-center rounded-full text-foreground hover:bg-[rgb(243_239_231/0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                    {paused ? <path d="M3 1.5v11L12.5 7z" /> : <path d="M2.5 1.5h3v11h-3zM8.5 1.5h3v11h-3z" />}
                  </svg>
                </button>
              )}
              {/* Until the mode is known: the Pause button's room (most devices get full), so the
                  pill does not grow when it appears (CLS). */}
              {mode === null && <span data-testid="pause-slot" aria-hidden="true" className="size-11" />}
            </div>
          </header>

          <div className="hero-pad flex flex-col pt-6 lg:my-auto lg:pt-0">
            <div className="pointer-events-auto w-fit max-w-[34rem]">
              <h1 className="hero-rise font-display text-[clamp(3rem,6vw+1rem,7.5rem)] leading-[0.95] font-normal tracking-[-0.01em]">
                Earth,{" "}
                <br />
                right now.
              </h1>

              {/* Room for the counter and the age line is reserved from the server render, so nothing
                  moves when data arrives (CLS; on desktop the headline is centred with it). Phones:
                  the counter wraps to two lines. */}
              <div
                data-testid="status-block"
                className="min-h-[calc(1.5rem+clamp(1rem,0.6vw+0.8rem,1.25rem)*2.8+1.3125rem)] sm:min-h-[calc(1.5rem+clamp(1rem,0.6vw+0.8rem,1.25rem)*1.4+1.3125rem)]"
              >
                <div
                  data-testid="counter-region"
                  aria-live="polite"
                  aria-busy={counting}
                  className="mt-6 text-sm leading-[1.5] text-muted"
                >
                  {counter && (
                    <p className="font-mono text-[clamp(1rem,0.6vw+0.8rem,1.25rem)] leading-[1.4] font-medium text-foreground tabular-nums">
                      {counting ? (
                        // The final text, invisible, sizes the cell: the growing numbers never
                        // re-wrap the line and push the age line down (CLS).
                        <span className="grid">
                          <span data-testid="counter-final" aria-hidden="true" className="invisible [grid-area:1/1]">
                            {counterText(qn, fn)}
                          </span>
                          <span className="[grid-area:1/1]">{counter}</span>
                        </span>
                      ) : (
                        counter
                      )}
                      {/* Spoken with the count; the visible note is on the age line (no extra line, CLS). */}
                      {capped && <span className="sr-only"> ({FIRE_CAP_NOTE})</span>}
                    </p>
                  )}
                  {!settled && <p>Loading live data…</p>}
                  {quakes.status === "unavailable" && <p>Live quake data unavailable</p>}
                  {fires.status === "unavailable" && <p>Live fire data unavailable</p>}
                </div>
                {age && (
                  <p className="text-sm leading-[1.5] text-muted">
                    {age}
                    {capped && <span aria-hidden="true"> · {FIRE_CAP_NOTE}</span>}
                  </p>
                )}
              </div>

              {/* Its two lines are reserved before the data arrives (CLS); desktop with a globe
                  puts the label on the globe instead. */}
              <div data-testid="callout-slot" className="min-h-[calc(0.75rem+0.8125rem*2.9)] lg:min-h-0">
                {callout && (
                  <>
                    <p className="sr-only">{callout.spoken}</p>
                    <div
                      aria-hidden="true"
                      className={`mt-3 font-mono text-[0.8125rem] leading-[1.45] ${globe ? "lg:hidden" : ""}`}
                    >
                      <p>
                        <span className="text-muted">Largest:</span> <span>{callout.line1}</span>
                      </p>
                      <p className="text-muted">{callout.place}</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 lg:hidden" />

        <div className="hero-pad bg-scrim pt-2 pb-3 text-sm leading-[1.5] text-muted lg:bg-transparent lg:pb-6">
          <ul className="pointer-events-auto flex w-fit flex-col sm:flex-row sm:gap-x-6 lg:flex-col">
            <li>
              <span aria-hidden="true" className="text-quake">
                ◯
              </span>{" "}
              <span>Earthquake · size = magnitude</span>
            </li>
            <li>
              <span aria-hidden="true" className="text-fire">
                ●
              </span>{" "}
              <span>Active fire · size = fire power (FRP)</span>
            </li>
            {/* Mouse/trackpad only: a plain wheel scrolls the page, so say how to zoom. Also before
                the mode is known (most devices get a globe), so the legend does not grow later (CLS). */}
            {(globe || mode === null) && (
              <li aria-hidden="true" className="hidden pointer-fine:list-item">
                Drag to rotate · Ctrl/⌘ + scroll to zoom
              </li>
            )}
          </ul>
          <p className="flex flex-wrap items-center gap-x-6">
            <a href="#credits" className="text-link pointer-events-auto">
              Data: USGS · NASA FIRMS · Imagery: NASA
            </a>
            <a href="#credits" className="text-link pointer-events-auto">
              ↓ Data &amp; credits
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
