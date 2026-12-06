"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toggleLayer, type ExploreLayers } from "../../lib/explore";
import { FIRE_CAP_NOTE, firesCapped } from "../../lib/format";
import { FALLBACK_IMAGE } from "../../lib/textures";
import type { Fire, Quake } from "../../lib/types";
import { useRenderMode } from "../hero/useRenderMode";
import { useLiveData } from "../live/LiveDataProvider";
import { DetailPanel, type Picked } from "./DetailPanel";
import type { ExploreGlobeHandle, ExploreSelection } from "./ExploreGlobe";
import { LayerToggles } from "./LayerToggles";
import { QuakeList } from "./QuakeList";
import { ZoomButtons } from "./ZoomButtons";

// WebGL is client-only; three.js stays in this lazily mounted chunk, never in the hero's.
const ExploreGlobe = dynamic(() => import("./ExploreGlobe").then((m) => m.ExploreGlobe), { ssr: false });

/** The status line's fire-cap note; the Fires toggle points to it (aria-describedby). */
const FIRE_CAP_ID = "explore-fire-cap";

/** Below the desktop layout the panel sits under the globe: bring it into view after a list pick. */
const NARROW = "(max-width: 1023.98px)";
const REDUCED = "(prefers-reduced-motion: reduce)";
const media = (q: string) => typeof window.matchMedia === "function" && window.matchMedia(q).matches;

/** Fires have no id: the same detection has the same place and time. */
const sameFire = (a: Fire, b: Fire) => a.lat === b.lat && a.lon === b.lon && a.acquiredAt === b.acquiredAt;

/** DESIGN.md §12, option A "Side column". Mount inside <LiveDataProvider> (one poll for the page). */
export function Explore() {
  const { quakes, fires } = useLiveData();
  const [globeFailed, setGlobeFailed] = useState(false);
  const onGlobeError = useCallback(() => setGlobeFailed(true), []);
  const detected = useRenderMode();
  const mode = globeFailed ? "static" : detected;
  const globe = mode === "full" || mode === "lite";

  // Ages in the panel and the list move with time, not only with new data.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const quakeItems = useMemo(() => quakes.data?.items ?? [], [quakes.data]);
  const fireItems = useMemo(() => fires.data?.items ?? [], [fires.data]);
  const [layers, setLayers] = useState<ExploreLayers>({ quakes: true, fires: true });

  // Kept as the point itself, not its index: a data refresh reorders the arrays.
  const [picked, setPicked] = useState<Picked | null>(null);
  const selected = useMemo((): ExploreSelection | null => {
    if (!picked) return null;
    const index =
      picked.kind === "quake"
        ? quakeItems.findIndex((q) => q.id === picked.item.id)
        : fireItems.findIndex((f) => sameFire(f, picked.item));
    return index < 0 ? null : { kind: picked.kind, index };
  }, [picked, quakeItems, fireItems]);
  const current: Picked | null =
    selected &&
    (selected.kind === "quake"
      ? { kind: "quake", item: quakeItems[selected.index] }
      : { kind: "fire", item: fireItems[selected.index] });

  const globeRef = useRef<ExploreGlobeHandle>(null);
  const togglesRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const onSelect = useCallback(
    (sel: ExploreSelection | null) =>
      setPicked(
        sel &&
          (sel.kind === "quake"
            ? { kind: "quake", item: quakeItems[sel.index] }
            : { kind: "fire", item: fireItems[sel.index] }),
      ),
    [quakeItems, fireItems],
  );

  // Clear and Esc: the Clear button disappears, so focus goes to the first enabled toggle.
  const clear = useCallback(() => {
    setPicked(null);
    togglesRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, []);

  // Esc while a point is selected, wherever focus is (after a click on the globe it stays on the
  // body). Listening only while selected: Esc otherwise stays the page's (no preventDefault).
  const hasSelection = current !== null;
  useEffect(() => {
    if (!hasSelection) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      clear();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [hasSelection, clear]);

  const onToggle = (k: keyof ExploreLayers) => {
    const next = toggleLayer(layers, k);
    setLayers(next);
    if (current && !next[current.kind === "quake" ? "quakes" : "fires"]) setPicked(null);
  };

  // The list is the keyboard path to every quake: picking one with the quake layer off turns it on.
  const onActivate = (q: Quake) => {
    if (!layers.quakes) setLayers({ ...layers, quakes: true });
    setPicked({ kind: "quake", item: q });
    globeRef.current?.flyTo(q.lat, q.lon);
    if (media(NARROW)) {
      panelRef.current?.scrollIntoView({ block: "nearest", behavior: media(REDUCED) ? "auto" : "smooth" });
    }
  };

  const quakesUnavailable = quakes.status === "unavailable";
  const firesUnavailable = fires.status === "unavailable";
  // The API's count, not the globe's lower client cap: at MAX_FIRES the toggle says "4,000+".
  const fireCap = fires.data !== null && firesCapped(fireItems.length);
  const statusParts = [
    quakesUnavailable && { text: "Live quake data unavailable" },
    firesUnavailable && { text: "Live fire data unavailable" },
    fireCap && { text: `Fires: ${FIRE_CAP_NOTE}`, id: FIRE_CAP_ID },
  ].filter((s): s is { text: string; id?: string } => Boolean(s));

  return (
    <section
      id="explore"
      aria-labelledby="explore-title"
      className="hero-pad min-h-(--explore-min-h) py-16 lg:py-24"
    >
      <div className="max-w-[40rem]">
        <h2
          id="explore-title"
          className="font-display text-[clamp(2.25rem,2.5vw+1.25rem,3.5rem)] leading-none font-normal text-foreground"
        >
          Explore the last 24 hours
        </h2>
        <p className="mt-3 max-w-[60ch] leading-[1.6] text-muted">
          Turn the globe, zoom in, and select any earthquake or fire to see what happened, where and when.
        </p>
      </div>

      <div className="explore-grid mt-10">
        <div className="explore-toggles">
          <LayerToggles
            ref={togglesRef}
            layers={layers}
            onToggle={onToggle}
            info={{
              quakes: { count: quakes.data ? quakeItems.length : null, unavailable: quakesUnavailable },
              fires: {
                count: fires.data ? fireItems.length : null,
                unavailable: firesUnavailable,
                describedBy: fireCap ? FIRE_CAP_ID : undefined,
              },
            }}
          />
        </div>

        <div className="explore-stage">
          {/* Box and hint stick together on desktop: a sticky box alone slides over the hint. */}
          <div className="explore-sticky">
            <div className="explore-globe-box">
              {globe && (
                <ExploreGlobe
                  ref={globeRef}
                  mode={mode}
                  quakes={quakeItems}
                  fires={fireItems}
                  layers={layers}
                  selected={selected}
                  onSelect={onSelect}
                  onError={onGlobeError}
                />
              )}
              {mode === "static" && (
                <Image src={FALLBACK_IMAGE} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-contain" />
              )}
              {globe && <ZoomButtons onZoom={(f) => globeRef.current?.zoomBy(f)} />}
            </div>
            {globe && (
              <p className="mt-4 text-sm leading-[1.5] text-muted lg:mt-3">
                <span className="pointer-coarse:hidden">Drag to rotate · Ctrl/⌘ + scroll to zoom</span>
                <span className="hidden pointer-coarse:inline">Drag to rotate · pinch to zoom</span>
              </p>
            )}
          </div>
        </div>

        {/* Reserved even when empty, so a feed failing later moves nothing (CLS); both feeds down
            may wrap to two lines on a phone rather than run into the panel. */}
        <p className="explore-status min-h-5 text-sm leading-5 text-muted">
          {statusParts.map((s, i) => (
            <span key={s.text}>
              {i > 0 && " · "}
              <span id={s.id}>{s.text}</span>
            </span>
          ))}
        </p>

        <div className="explore-panel">
          <DetailPanel ref={panelRef} picked={current} now={now} onClear={clear} />
        </div>

        <div className="explore-list">
          <QuakeList
            quakes={quakeItems}
            status={quakes.status}
            selectedId={current?.kind === "quake" ? current.item.id : null}
            now={now}
            onActivate={onActivate}
          />
        </div>
      </div>
    </section>
  );
}
