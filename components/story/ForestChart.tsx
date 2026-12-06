"use client";

import { useCallback, useRef, type RefObject } from "react";
import type { ForestData } from "../../lib/history/types";
import { barsShown, forestCopy, formatMha } from "../../lib/story/forest";
import { useDesktop, useScrub, useWidth } from "./chart-hooks";

const H = 200;
const M = { top: 18, right: 8, bottom: 22, left: 8 };
const GAP = 2;

type Props = {
  data: ForestData;
  progress: RefObject<number>;
  /** Bars appear with the scroll (full/lite, motion allowed); otherwise all are shown. */
  animate: boolean;
  /** Chapter 4 is (about to be) on screen: only then do the bars follow the scroll. */
  live: boolean;
};

/** DESIGN.md §13 tree cover loss bars: one per year, the peak year labelled; a hidden table follows. */
export function ForestChart({ data, progress, animate: allowed, live }: Props) {
  const desktop = useDesktop();
  const animate = allowed && desktop;
  const box = useRef<HTMLDivElement>(null);
  const w = useWidth(box);
  const count = data.years.length;
  const bars = useCallback((p: number) => barsShown(count, p), [count]);
  const scrolled = useScrub(progress, bars, animate && live);
  const shown = animate ? scrolled : count;

  const copy = forestCopy(data);
  const iw = w - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const max = Math.max(...data.lossHa);
  const peak = data.lossHa.indexOf(max);
  const bw = Math.max(iw / count - GAP, 1);
  const x = (i: number) => i * (iw / count) + GAP / 2;
  const y = (ha: number) => ih - (ha / max) * ih;

  return (
    <div ref={box} className="mt-5 w-full">
      <svg
        role="img"
        aria-label={`Tree cover loss in Indonesia each year, ${copy.lossFirstYear} to ${copy.lossLastYear}; largest in ${copy.lossPeakYear}: ${copy.lossPeak}.`}
        width={w}
        height={H}
        viewBox={`0 0 ${w} ${H}`}
        className="block max-w-full overflow-visible font-mono text-xs"
      >
        <g transform={`translate(${M.left} ${M.top})`}>
          <line x1={0} y1={ih} x2={iw} y2={ih} stroke="var(--muted)" strokeOpacity={0.4} />
          {data.years.map((year, i) =>
            i < shown ? (
              <rect
                key={year}
                data-testid="forest-bar"
                x={x(i)}
                y={y(data.lossHa[i])}
                width={bw}
                height={ih - y(data.lossHa[i])}
                fill="var(--foreground)"
                opacity={i === peak ? 1 : 0.85}
              />
            ) : null,
          )}
          {peak < shown && (
            <text x={x(peak) + bw / 2} y={y(max) - 6} textAnchor="middle" fill="var(--foreground)">
              {formatMha(max)}
            </text>
          )}
          {data.years.map((year, i) =>
            year % 5 === 0 ? (
              <text key={year} x={x(i) + bw / 2} y={ih + 16} textAnchor="middle" fill="var(--muted)">
                {year}
              </text>
            ) : null,
          )}
        </g>
      </svg>
      <table className="sr-only">
        <caption>Tree cover loss in Indonesia by year</caption>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">Tree cover loss (ha)</th>
          </tr>
        </thead>
        <tbody>
          {data.years.map((year, i) => (
            <tr key={year}>
              <td>{year}</td>
              <td>{Math.round(data.lossHa[i]).toLocaleString("en-US")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
