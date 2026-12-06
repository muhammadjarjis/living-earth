import { useMemo } from "react";
import { timeAgo } from "../../lib/format";
import type { Quake } from "../../lib/types";

const LIST_SIZE = 10;

/** Highest magnitude first; ties go to the newest (as largestQuake). */
const largest = (quakes: Quake[]) =>
  [...quakes].sort((a, b) => b.mag - a.mag || b.time - a.time).slice(0, LIST_SIZE);

/**
 * DESIGN.md §12: the keyboard path to every quake. Desktop rows are one line (44 px), mobile two
 * (64 px); the block keeps the room of 10 rows.
 */
export function QuakeList({
  quakes,
  status,
  selectedId,
  now,
  onActivate,
}: {
  quakes: Quake[];
  status: "loading" | "ok" | "stale" | "unavailable";
  selectedId: string | null;
  now: number;
  onActivate: (q: Quake) => void;
}) {
  const rows = useMemo(() => largest(quakes), [quakes]);
  const message =
    status === "unavailable"
      ? "Live quake data unavailable"
      : status !== "loading" && rows.length === 0
        ? "No earthquakes in the last 24 h"
        : null;

  return (
    <div>
      <h3 id="explore-list-title" className="flex h-10 items-center font-medium text-foreground lg:h-8">
        Largest earthquakes
      </h3>
      <div className="min-h-160 lg:min-h-110">
        {message ? (
          <p className="text-muted">{message}</p>
        ) : (
          <ul aria-labelledby="explore-list-title">
            {rows.map((q) => {
              const ago = timeAgo(new Date(q.time).toISOString(), now);
              const mag = `M ${q.mag.toFixed(1)}`;
              const current = q.id === selectedId;
              return (
                <li key={q.id}>
                  <button
                    type="button"
                    aria-label={`Magnitude ${q.mag.toFixed(1)}, ${q.place}, ${ago}`}
                    aria-current={current ? "true" : undefined}
                    onClick={() => onActivate(q)}
                    className={`grid h-16 w-full content-center items-center gap-x-3 border-t border-[rgb(243_239_231/0.08)] px-3 text-left hover:bg-[rgb(243_239_231/0.04)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground lg:h-11 lg:grid-cols-[3.5rem_minmax(0,1fr)_auto] ${current ? "bg-[rgb(243_239_231/0.06)] shadow-[inset_2px_0_0_var(--foreground)]" : ""}`}
                  >
                    <span className="font-mono text-[0.8125rem] lg:text-sm lg:font-medium">
                      <span className="text-quake">{mag}</span>
                      <span className="text-muted lg:hidden">
                        {" "}
                        · {Math.round(q.depthKm)} km · {ago}
                      </span>
                    </span>
                    <span className="truncate text-sm text-foreground">{q.place}</span>
                    <span className="hidden text-right font-mono text-[0.8125rem] text-muted lg:block">{ago}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
