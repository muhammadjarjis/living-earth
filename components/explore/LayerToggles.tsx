import type { Ref } from "react";
import type { ExploreLayers } from "../../lib/explore";

import { formatFireCount } from "../../lib/format";

/** describedBy: id of a visible note about this layer (the fire cap). */
export type LayerInfo = { count: number | null; unavailable: boolean; describedBy?: string };

const count = new Intl.NumberFormat("en-US");

const LAYERS = [
  { key: "quakes", label: "Earthquakes", on: "border-quake", shape: "border-[1.5px] border-current", color: "text-quake" },
  { key: "fires", label: "Fires", on: "border-fire", shape: "bg-current", color: "text-fire" },
] as const;

/** DESIGN.md §12 "Layer toggles": pills with aria-pressed; disabled (count "—") when the feed is unavailable. */
export function LayerToggles({
  layers,
  info,
  onToggle,
  ref,
}: {
  layers: ExploreLayers;
  info: Record<keyof ExploreLayers, LayerInfo>;
  onToggle: (k: keyof ExploreLayers) => void;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className="flex flex-wrap gap-2">
      {LAYERS.map(({ key, label, on, shape, color }) => {
        const { count: n, unavailable, describedBy } = info[key];
        const pressed = layers[key] && !unavailable;
        const border = unavailable
          ? "border-dashed border-[rgb(243_239_231/0.16)]"
          : pressed
            ? on
            : "border-[rgb(243_239_231/0.16)]";
        return (
          <button
            key={key}
            type="button"
            aria-pressed={pressed}
            aria-describedby={describedBy}
            disabled={unavailable}
            onClick={() => onToggle(key)}
            className={`flex h-11 items-center gap-2.5 rounded-full border bg-scrim px-3.5 text-sm font-medium enabled:hover:bg-[rgb(243_239_231/0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${border} ${pressed ? "text-foreground" : "text-muted"}`}
          >
            <span
              aria-hidden="true"
              className={`size-3 shrink-0 rounded-full ${shape} ${pressed ? color : "text-muted opacity-50"}`}
            />
            <span>{label}</span>{" "}
            <span className="font-mono text-[0.8125rem] tabular-nums">
              {unavailable || n === null ? "—" : key === "fires" ? formatFireCount(n) : count.format(n)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
