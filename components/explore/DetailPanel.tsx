import type { Ref } from "react";
import { describeFire, describeQuake } from "../../lib/explore";
import type { Fire, Quake } from "../../lib/types";

export type Picked = { kind: "quake"; item: Quake } | { kind: "fire"; item: Fire };

/**
 * DESIGN.md §12 "Detail panel": fixed 20rem, live region. Kind row with Clear, title (max 3 lines),
 * rows as a <dl>, and "View on USGS" for quakes. Nothing selected: one prompt line.
 */
export function DetailPanel({
  picked,
  now,
  onClear,
  ref,
}: {
  picked: Picked | null;
  now: number;
  onClear: () => void;
  ref?: Ref<HTMLDivElement>;
}) {
  const d: { title: string; rows: [string, string][]; href?: string } | null =
    picked && (picked.kind === "quake" ? describeQuake(picked.item, now) : describeFire(picked.item, now));
  return (
    <div
      ref={ref}
      data-testid="detail-panel"
      aria-live="polite"
      aria-atomic="true"
      className="h-80 overflow-hidden border-t border-[rgb(243_239_231/0.16)] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6"
    >
      {!picked || !d ? (
        <p className="text-muted">Select a point on the globe</p>
      ) : (
        // Keyed: the fade replays for each new point (none with reduced motion, see globals.css).
        <div key={picked.kind === "quake" ? picked.item.id : `${picked.item.lat},${picked.item.lon}`} className="explore-fade">
          <div className="flex h-11 items-center justify-between">
            <p className="flex items-center gap-2 font-mono text-xs tracking-[0.14em] text-muted uppercase">
              <span
                aria-hidden="true"
                className={`size-3 rounded-full ${picked.kind === "quake" ? "border-[1.5px] border-quake" : "bg-fire"}`}
              />
              {picked.kind === "quake" ? "Earthquake" : "Active fire"}
            </p>
            <button
              type="button"
              aria-label="Clear selection"
              onClick={onClear}
              className="-mr-3 min-h-11 min-w-11 px-3 text-sm font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              Clear
            </button>
          </div>
          <h3 className="mt-2 line-clamp-3 text-xl leading-[1.3] font-medium text-foreground">{d.title}</h3>
          <dl className="mt-3">
            {d.rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-t border-[rgb(243_239_231/0.08)] py-2.5">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-mono text-sm text-foreground tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {d.href && (
            <a href={d.href} target="_blank" rel="noopener" className="text-link">
              View on USGS<span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
