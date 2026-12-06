"use client";

import { useCallback, useRef, useState, type RefObject } from "react";
import type { Co2Data } from "../../lib/history/types";
import { buildPath, co2Copy, co2Frame, co2Scale } from "../../lib/story/co2-path";
import { useDesktop, useScrub, useWidth } from "./chart-hooks";

const M = { top: 12, right: 64, bottom: 22, left: 34 };
const WIDE = "(min-width: 768px)";

type Props = {
  data: Co2Data;
  progress: RefObject<number>;
  /** Draw the line with the scroll (full/lite, motion allowed); otherwise it is drawn in full. */
  animate: boolean;
  /** Chapter 3 is (about to be) on screen: only then does the line follow the scroll. */
  live: boolean;
};

/** DESIGN.md §13 CO₂ chart: monthly ppm (thin), trend (thick), the Maunakea months, the latest point. */
export function Co2Chart({ data, progress, animate: allowed, live }: Props) {
  const desktop = useDesktop();
  const animate = allowed && desktop;
  const box = useRef<HTMLDivElement>(null);
  const w = useWidth(box);
  const [h] = useState(() => (typeof window.matchMedia === "function" && window.matchMedia(WIDE).matches ? 220 : 180));
  const last = data.t[data.t.length - 1];
  // One React render per month drawn, not per frame.
  const month = useCallback(
    (p: number) => {
      const v = co2Frame(data, p);
      return v >= last ? last : Math.floor(v * 12) / 12;
    },
    [data, last],
  );
  const scrolled = useScrub(progress, month, animate && live);
  const upTo = animate ? scrolled : last;

  const iw = w - M.left - M.right;
  const ih = h - M.top - M.bottom;
  const size = { w: iw, h: ih };
  const { x, y, xTicks, yTicks } = co2Scale(data, size);
  const copy = co2Copy(data);
  const done = upTo >= last;
  const band = [x(data.siteChange.from), x(data.siteChange.to)];

  return (
    <div ref={box} className="mt-5 w-full">
      <svg
        role="img"
        aria-label={`Carbon dioxide at Mauna Loa: ${copy.ppmFirst} in ${copy.co2FirstYear}, ${copy.ppmNow} in ${copy.ppmNowMonth}.`}
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="block max-w-full overflow-visible font-mono text-xs"
      >
        <g transform={`translate(${M.left} ${M.top})`}>
          <rect
            x={band[0]}
            y={0}
            width={Math.max(band[1] - band[0], 1)}
            height={ih}
            fill="var(--muted)"
            opacity={0.15}
          />
          <text x={band[1]} y={-2} textAnchor="end" fill="var(--muted)" className="font-sans">
            Maunakea
          </text>
          <line x1={0} y1={ih} x2={iw} y2={ih} stroke="var(--muted)" strokeOpacity={0.4} />
          <line x1={0} y1={0} x2={0} y2={ih} stroke="var(--muted)" strokeOpacity={0.4} />
          {xTicks.map((t) => (
            <text key={t} x={x(t)} y={ih + 16} textAnchor="middle" fill="var(--muted)">
              {t}
            </text>
          ))}
          {yTicks.map((v) => (
            <text key={v} x={-6} y={y(v)} dy="0.32em" textAnchor="end" fill="var(--muted)">
              {v}
            </text>
          ))}
          <path
            data-testid="co2-ppm"
            d={buildPath(data, upTo, size)}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={1}
          />
          <path d={buildPath(data, upTo, size, "trend")} fill="none" stroke="var(--foreground)" strokeWidth={2} />
          {done && (
            <>
              <circle cx={x(data.latest.t)} cy={y(data.latest.ppm)} r={2} fill="var(--foreground)" />
              <text x={x(data.latest.t) + 6} y={y(data.latest.ppm)} dy="0.32em" fill="var(--foreground)">
                {copy.ppmNow}
              </text>
            </>
          )}
        </g>
      </svg>
    </div>
  );
}
