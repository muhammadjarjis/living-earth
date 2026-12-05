"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatCounter, formatLayerCounter, timeAgo } from "../../lib/format";
import { largestQuake } from "../../lib/largest-quake";
import { liveIndicator, type LiveState } from "../../lib/live-state";
import type { Fire, Quake } from "../../lib/types";
import type { ScreenPoint } from "../globe/GlobeCanvas";
import { StaticEarth } from "./StaticEarth";
import { useLive } from "./useLive";
import { useRenderMode } from "./useRenderMode";

// WebGL is client-only; the bundle loads only once the mode is full or lite.
const GlobeCanvas = dynamic(() => import("../globe/GlobeCanvas").then((m) => m.GlobeCanvas), { ssr: false });

const COUNT_UP_MS = 800;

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
  const mode = useRenderMode();
  const reducedMotion = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const quakes = useLive<Quake>("/api/quakes");
  const fires = useLive<Fire>("/api/fires");
  // Fires also carry `satellite` (FiresResponse); the hero does not show it (DESIGN.md has no slot).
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
  const counter = hasCount
    ? counterText(qn === undefined ? qn : Math.round(qn * k), fn === undefined ? fn : Math.round(fn * k))
    : null;
  const counting = hasCount && k < 1;

  const indicator = liveIndicator(quakes, fires, now);
  const age = settled ? ageLine(quakes, fires, now) : null;

  const callout = largest && {
    line1: `M${largest.mag.toFixed(1)} · ${Math.round(largest.depthKm)} km deep · ${timeAgo(new Date(largest.time).toISOString(), now)}`,
    spoken: `Largest earthquake in the last 24 hours: magnitude ${largest.mag.toFixed(1)}, ${Math.round(largest.depthKm)} km deep, ${timeAgo(new Date(largest.time).toISOString(), now)}, ${largest.place}`,
    place: largest.place,
  };

  // Desktop callout label: placed by writing to the DOM, not React state (it moves every frame).
  const labelRef = useRef<HTMLDivElement>(null);
  const onLargestQuakeScreen = useCallback((p: ScreenPoint | null) => {
    const el = labelRef.current;
    if (!el) return;
    if (p) el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    el.style.opacity = p?.visible ? "1" : "0";
  }, []);

  const globe = mode === "full" || mode === "lite";

  return (
    <section className="relative isolate min-h-[max(100svh,640px)] overflow-hidden bg-background">
      <div className="globe-box">
        {globe && (
          <GlobeCanvas
            mode={mode}
            quakes={quakeItems}
            fires={fireItems}
            paused={paused}
            onLargestQuakeScreen={onLargestQuakeScreen}
          />
        )}
        {mode === "static" && <StaticEarth />}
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
                {/* 1 px leader from the marker to the label at (+48, −32): length 57.7 px, −33.7°. */}
                <span className="absolute top-0 left-0 h-px w-[57.7px] origin-left -rotate-[33.69deg] bg-muted" />
                <span className="absolute top-[-32px] left-[48px] -translate-y-1/2 border border-[rgb(243_239_231/0.16)] bg-scrim px-3 py-2 font-mono text-[0.8125rem] leading-[1.45] whitespace-nowrap">
                  <span className="block text-foreground">{callout.line1}</span>
                  <span className="block text-muted">{callout.place}</span>
                </span>
              </>
            )}
          </div>
        )}
      </div>

      <div aria-hidden="true" className="hero-scrim-desktop pointer-events-none absolute inset-0 hidden lg:block" />

      <div className="pointer-events-none relative flex min-h-[max(100svh,640px)] flex-col">
        <div className="hero-top pointer-events-auto flex flex-col pb-8 lg:flex-1 lg:pb-0">
          <header className="hero-pad flex min-h-16 items-center justify-between gap-4 pt-2">
            <p className="font-mono text-xs leading-none font-medium tracking-[0.14em] uppercase">Living Earth</p>
            <div className="flex items-center gap-3">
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
                  className="grid size-11 place-items-center rounded-full text-foreground hover:bg-[rgb(243_239_231/0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                    {paused ? <path d="M3 1.5v11L12.5 7z" /> : <path d="M2.5 1.5h3v11h-3zM8.5 1.5h3v11h-3z" />}
                  </svg>
                </button>
              )}
            </div>
          </header>

          <div className="hero-pad flex flex-col pt-6 lg:my-auto lg:pt-0">
            <div className="max-w-[34rem]">
              <h1 className="hero-rise font-display text-[clamp(3rem,6vw+1rem,7.5rem)] leading-[0.95] font-normal tracking-[-0.01em]">
                Earth,{" "}
                <br />
                right now.
              </h1>

              <div
                data-testid="counter-region"
                aria-live="polite"
                aria-busy={counting}
                className="mt-6 text-sm leading-[1.5] text-muted"
              >
                {counter && (
                  <p className="font-mono text-[clamp(1rem,0.6vw+0.8rem,1.25rem)] leading-[1.4] font-medium text-foreground tabular-nums">
                    {counter}
                  </p>
                )}
                {!settled && <p>Loading live data…</p>}
                {quakes.status === "unavailable" && <p>Live quake data unavailable</p>}
                {fires.status === "unavailable" && <p>Live fire data unavailable</p>}
              </div>
              {age && <p className="text-sm leading-[1.5] text-muted">{age}</p>}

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

        <div className="flex-1 lg:hidden" />

        <div className="hero-pad pointer-events-auto bg-scrim pt-2 pb-3 text-sm leading-[1.5] text-muted lg:bg-transparent lg:pb-6">
          <ul className="flex flex-col sm:flex-row sm:gap-x-6 lg:flex-col">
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
          </ul>
          <p className="flex flex-wrap items-center gap-x-6">
            <a href="#credits" className="hero-link">
              Data: USGS · NASA FIRMS · Imagery: NASA
            </a>
            <a href="#credits" className="hero-link">
              ↓ Data &amp; credits
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
